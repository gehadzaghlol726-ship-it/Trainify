import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Check,
  Link2,
  Loader2,
  Lock,
  Save,
  Users,
  X,
} from 'lucide-react';
import {
  getCommitteeDirectory,
  getLocalCommitteeMembersSync,
  SaveCourseInput,
} from '../../db/queries';
import {
  Course,
  CourseCategory,
  CourseStatusType,
  CourseTrack,
} from '../../types/course';
import { CommitteeMemberRecord, CourseRecord } from '../../types/database';
import { Button } from '../ui/Button';
import { EASE_OUT_EXPO } from '../ui/MotionPrimitives';

interface CourseFormModalProps {
  isOpen: boolean;
  editingCourse: Course | null;
  initialWhatsappLink: string;
  onClose: () => void;
  onSubmit: (input: SaveCourseInput) => Promise<void>;
}

function filterTeachableMembers(
  list: CommitteeMemberRecord[]
): CommitteeMemberRecord[] {
  return list.filter(
    (m) =>
      m.isActive !== false &&
      (m.role === 'instructor' ||
        m.role === 'hse' ||
        m.id === 'admin-gehad' ||
        m.role === 'admin')
  );
}

function getInitialInstructorIds(
  course: Course | null,
  members: CommitteeMemberRecord[]
): string[] {
  if (!course) return ['inst-nesma'];
  const asRecord = course as Partial<CourseRecord>;
  if (Array.isArray(asRecord.instructorIds) && asRecord.instructorIds.length > 0) {
    return asRecord.instructorIds;
  }
  const matched = members
    .filter((m) =>
      course.instructors.includes(m.fullName.replace(/^(?:م\/|د\/)\s*/, '').trim())
    )
    .map((m) => m.id);
  return matched;
}

function getInitialLectures(course: Course | null): {
  total: number;
  completed: number;
} {
  if (!course) return { total: 8, completed: 0 };
  const asRecord = course as Partial<CourseRecord>;
  if (
    typeof asRecord.totalLectures === 'number' &&
    typeof asRecord.completedLectures === 'number'
  ) {
    return {
      total: asRecord.totalLectures,
      completed: asRecord.completedLectures,
    };
  }
  return { total: 8, completed: 0 };
}

export function CourseFormModal({
  isOpen,
  editingCourse,
  initialWhatsappLink,
  onClose,
  onSubmit,
}: CourseFormModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CourseCategory>('course');
  const [statusType, setStatusType] = useState<CourseStatusType>('open');
  const [track, setTrack] = useState<CourseTrack>('tech');
  const [schedule, setSchedule] = useState('');
  const [description, setDescription] = useState('');
  const [selectedInstructorIds, setSelectedInstructorIds] = useState<string[]>(
    []
  );
  const [totalLectures, setTotalLectures] = useState<number>(8);
  const [completedLectures, setCompletedLectures] = useState<number>(0);
  const [highlightsText, setHighlightsText] = useState('');
  const [whatsappGroupLink, setWhatsappGroupLink] = useState('');
  const [teachableMembers, setTeachableMembers] = useState<
    CommitteeMemberRecord[]
  >(() => filterTeachableMembers(getLocalCommitteeMembersSync(false)));
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const syncList = filterTeachableMembers(getLocalCommitteeMembersSync(false));
    setTeachableMembers(syncList);

    if (editingCourse) {
      const lectures = getInitialLectures(editingCourse);
      setTitle(editingCourse.title);
      setCategory(editingCourse.category);
      setStatusType(editingCourse.statusType);
      setTrack(editingCourse.track);
      setSchedule(editingCourse.schedule);
      setDescription(editingCourse.description);
      setSelectedInstructorIds(getInitialInstructorIds(editingCourse, syncList));
      setTotalLectures(lectures.total);
      setCompletedLectures(lectures.completed);
      setHighlightsText((editingCourse.highlights || []).join('\n'));
      setWhatsappGroupLink(initialWhatsappLink || '');
    } else {
      setTitle('');
      setCategory('course');
      setStatusType('open');
      setTrack('tech');
      setSchedule('أونلاين – مرتين أسبوعياً');
      setDescription('');
      setSelectedInstructorIds([]);
      setTotalLectures(8);
      setCompletedLectures(0);
      setHighlightsText('');
      setWhatsappGroupLink('');
    }
    setErrorMessage(null);
    setSaving(false);

    void getCommitteeDirectory(false).then((all) => {
      if (!active) return;
      const filtered = filterTeachableMembers(all);
      if (filtered.length > 0) {
        setTeachableMembers(filtered);
        if (editingCourse) {
          setSelectedInstructorIds((prev) =>
            prev.length > 0
              ? prev
              : getInitialInstructorIds(editingCourse, filtered)
          );
        }
      }
    });

    return () => {
      active = false;
    };
  }, [isOpen, editingCourse, initialWhatsappLink]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, saving, onClose]);

  const remainingPreview = useMemo(
    () => Math.max(0, totalLectures - completedLectures),
    [totalLectures, completedLectures]
  );

  const toggleInstructor = (memberId: string) => {
    setSelectedInstructorIds((prev) =>
      prev.includes(memberId)
        ? prev.filter((id) => id !== memberId)
        : prev.length < 10
          ? [...prev, memberId]
          : prev
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (title.trim().length < 2) {
      setErrorMessage('يرجى كتابة اسم الكورس أو الورشة بشكل واضح.');
      return;
    }
    if (selectedInstructorIds.length === 0) {
      setErrorMessage('يرجى اختيار محاضر واحد على الأقل من قائمة اللجنة.');
      return;
    }
    if (schedule.trim().length < 2) {
      setErrorMessage('يرجى تحديد الموعد والمدة الزمنية للبرنامج.');
      return;
    }
    if (description.trim().length < 5) {
      setErrorMessage('يرجى إدخال وصف مختصر لمحتوى البرنامج.');
      return;
    }
    if (totalLectures < 1 || totalLectures > 200) {
      setErrorMessage('يجب أن يكون إجمالي المحاضرات بين 1 و200 محاضرة.');
      return;
    }
    if (completedLectures < 0 || completedLectures > totalLectures) {
      setErrorMessage(
        'عدد المحاضرات المشروحة لا يمكن أن يتجاوز إجمالي المحاضرات.'
      );
      return;
    }

    const trimmedWhatsapp = whatsappGroupLink.trim();
    if (trimmedWhatsapp && !trimmedWhatsapp.startsWith('https://')) {
      setErrorMessage(
        'رابط جروب الواتساب يجب أن يكون رابطاً آمناً يبدأ بـ https://'
      );
      return;
    }

    const highlights = highlightsText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        category,
        statusType,
        track,
        schedule: schedule.trim(),
        description: description.trim(),
        instructorIds: selectedInstructorIds,
        totalLectures,
        completedLectures,
        highlights,
        whatsappGroupLink: trimmedWhatsapp,
      });
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'تعذر حفظ بيانات البرنامج، يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="course-modal-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-slate-900/55 backdrop-blur-[1px]"
            onClick={() => {
              if (!saving) onClose();
            }}
          />

          {/* Slide-over Drawer Panel */}
          <motion.div
            initial={{ x: -460, opacity: 0.9 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -460, opacity: 0.9 }}
            transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
            className="relative z-10 w-full max-w-2xl bg-white h-full shadow-2xl border-r border-slate-200 flex flex-col"
          >
        {/* Drawer Header */}
        <div className="px-6 py-4 bg-[#14213D] text-white flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2
              id="course-modal-title"
              className="text-base sm:text-lg font-extrabold"
            >
              {editingCourse
                ? `تعديل: ${editingCourse.title}`
                : 'إضافة كورس أو ورشة عمل جديدة'}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              تنعكس التعديلات فوراً على الصفحة الرئيسية وصفحة الكورسات العامة.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="إغلاق النافذة"
            className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-6 py-5 space-y-5"
        >
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs sm:text-sm text-rose-800 flex items-start gap-2.5"
            >
              <AlertCircle
                size={17}
                className="text-rose-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Category + Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="course-category"
                className="block text-xs font-bold text-[#14213D]"
              >
                نوع البرنامج
              </label>
              <select
                id="course-category"
                value={category}
                onChange={(e) => {
                  const nextCat = e.target.value as CourseCategory;
                  setCategory(nextCat);
                  if (nextCat === 'workshop' && !editingCourse) {
                    setTotalLectures(1);
                    setCompletedLectures(0);
                  }
                }}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-[#14213D] font-semibold focus:outline-none focus:bg-white focus:border-[#2563EB]"
              >
                <option value="course">كورس تدريبي</option>
                <option value="workshop">ورشة عمل</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="course-status"
                className="block text-xs font-bold text-[#14213D]"
              >
                حالة الإتاحة الحالية
              </label>
              <select
                id="course-status"
                value={statusType}
                onChange={(e) =>
                  setStatusType(e.target.value as CourseStatusType)
                }
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-[#14213D] font-semibold focus:outline-none focus:bg-white focus:border-[#2563EB]"
              >
                <option value="open">متاح للتسجيل</option>
                <option value="ongoing">جاري التنفيذ</option>
                <option value="upcoming">قريباً</option>
                <option value="completed">مكتمل</option>
              </select>
            </div>
          </div>

          {/* Title */}
          <div className="space-y-1.5">
            <label
              htmlFor="course-title"
              className="block text-xs font-bold text-[#14213D]"
            >
              عنوان الكورس أو الورشة
            </label>
            <input
              id="course-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: كورس تطوير تطبيقات الويب (Front-End)"
              className="w-full h-10 px-3.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
            />
          </div>

          {/* Track + Schedule */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="course-track"
                className="block text-xs font-bold text-[#14213D]"
              >
                المسار التخصصي
              </label>
              <select
                id="course-track"
                value={track}
                onChange={(e) => setTrack(e.target.value as CourseTrack)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm text-[#14213D] font-semibold focus:outline-none focus:bg-white focus:border-[#2563EB]"
              >
                <option value="tech">تكنولوجي (البرمجة والذكاء الاصطناعي)</option>
                <option value="engineering">هندسي (الأنظمة والتحكم والسيارات)</option>
                <option value="office">مهارات رقمية وتطبيقات مكتبية</option>
                <option value="safety">السلامة والصحة المهنية (HSE)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="course-schedule"
                className="block text-xs font-bold text-[#14213D]"
              >
                الموعد والمدة الزمنية
              </label>
              <input
                id="course-schedule"
                type="text"
                required
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
                placeholder="مثال: أونلاين – مرتين أسبوعياً"
                className="w-full h-10 px-3.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
              />
            </div>
          </div>

          {/* Lecture Counters */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#14213D]">
                عداد المحاضرات (المشروحة والمتبقية)
              </span>
              <span className="text-xs font-bold text-[#2563EB] tabular-nums">
                المتبقي تلقائياً: {remainingPreview} محاضرة
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label
                  htmlFor="course-total-lectures"
                  className="block text-xs font-semibold text-slate-600"
                >
                  إجمالي المحاضرات
                </label>
                <input
                  id="course-total-lectures"
                  type="number"
                  min={1}
                  max={200}
                  value={totalLectures}
                  onChange={(e) => {
                    const nextTotal = Math.max(
                      1,
                      Math.min(200, Number(e.target.value) || 1)
                    );
                    setTotalLectures(nextTotal);
                    if (completedLectures > nextTotal) {
                      setCompletedLectures(nextTotal);
                    }
                  }}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm font-bold text-[#14213D] tabular-nums focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="course-completed-lectures"
                  className="block text-xs font-semibold text-slate-600"
                >
                  المحاضرات المشروحة
                </label>
                <input
                  id="course-completed-lectures"
                  type="number"
                  min={0}
                  max={totalLectures}
                  value={completedLectures}
                  onChange={(e) => {
                    const nextCompleted = Math.max(
                      0,
                      Math.min(totalLectures, Number(e.target.value) || 0)
                    );
                    setCompletedLectures(nextCompleted);
                  }}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm font-bold text-[#14213D] tabular-nums focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>
          </div>

          {/* Instructors Multi-Select */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-[#14213D] flex items-center gap-1.5">
                <Users size={14} className="text-[#2563EB]" aria-hidden="true" />
                <span>تعيين المحاضرين من فريق اللجنة</span>
              </label>
              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                تم اختيار {selectedInstructorIds.length}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-3 rounded-xl border border-slate-200 bg-slate-50/60">
              {teachableMembers.map((member) => {
                const isSelected = selectedInstructorIds.includes(member.id);
                return (
                  <label
                    key={member.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-blue-50 border-[#2563EB] text-[#14213D]'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate">{member.fullName}</p>
                      <p className="text-[10px] text-slate-500 truncate">
                        {member.roleTitle}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleInstructor(member.id)}
                      className="sr-only"
                    />
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                        isSelected
                          ? 'bg-[#2563EB] border-[#2563EB] text-white'
                          : 'bg-white border-slate-300'
                      }`}
                      aria-hidden="true"
                    >
                      {isSelected && <Check size={11} strokeWidth={3} />}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label
              htmlFor="course-description"
              className="block text-xs font-bold text-[#14213D]"
            >
              الوصف التفصيلي للبرنامج
            </label>
            <textarea
              id="course-description"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="اشرح أهداف الكورس أو الورشة وما سيتعلمه الطالب عملياً..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 resize-y"
            />
          </div>

          {/* Highlights */}
          <div className="space-y-1.5">
            <label
              htmlFor="course-highlights"
              className="block text-xs font-bold text-[#14213D]"
            >
              محاور التدريب (اختياري — اكتب كل محور في سطر منفصل)
            </label>
            <textarea
              id="course-highlights"
              rows={3}
              value={highlightsText}
              onChange={(e) => setHighlightsText(e.target.value)}
              placeholder={'أساسيات المسار وبناء المهارة خطوة بخطوة\nمشروع عملي وتطبيق ميداني في نهاية الدفعة'}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15 resize-y"
            />
          </div>

          {/* Secret WhatsApp Group Link */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="course-whatsapp-link"
                className="text-xs font-extrabold text-[#14213D] flex items-center gap-1.5"
              >
                <Lock size={14} className="text-amber-700" aria-hidden="true" />
                <span>رابط جروب الواتساب السري الخاص بالدفعة</span>
              </label>
              <span className="text-[11px] font-semibold text-amber-800">
                محمي ولا يظهر للعامة
              </span>
            </div>

            <div className="relative">
              <Link2
                size={15}
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="course-whatsapp-link"
                type="url"
                dir="ltr"
                value={whatsappGroupLink}
                onChange={(e) => setWhatsappGroupLink(e.target.value)}
                placeholder="https://chat.whatsapp.com/..."
                className="w-full h-10 pr-9 pl-3 rounded-lg border border-amber-200 bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <p className="text-[11px] text-slate-600 leading-relaxed">
              يُحفظ هذا الرابط في السجل السري (`course_private`) ولا يظهر نهائياً
              في الصفحة الرئيسية أو صفحة الكورسات العامة، ويُكشف فقط للطالب بعد
              الموافقة على طلبه.
            </p>
          </div>
        </form>

        {/* Drawer Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="md"
            disabled={saving}
            onClick={onClose}
          >
            إلغاء
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={saving}
            onClick={(e) => {
              const form = (e.currentTarget.closest('[role="dialog"]') as HTMLElement | null)?.querySelector('form');
              form?.requestSubmit();
            }}
          >
            {saving ? (
              <>
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                <span>جاري الحفظ...</span>
              </>
            ) : (
              <>
                <Save size={16} aria-hidden="true" />
                <span>
                  {editingCourse ? 'حفظ التعديلات' : 'إضافة ونشر فوراً'}
                </span>
              </>
            )}
          </Button>
          </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
