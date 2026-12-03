import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  BookOpen,
  Calendar,
  CalendarOff,
  Check,
  CheckCheck,
  Clock,
  Play,
  RotateCcw,
  Save,
  Users,
  X,
} from 'lucide-react';
import {
  filterCoursesForDashboardRole,
  StaffDashboardRole,
} from '../auth/rolePermissions';
import {
  getAllCourseAttendanceRecords,
  getAllEnrollments,
  getCourseLectureSessions,
  getStudentAttendanceSummary,
  resolveEffectiveSessionStatus,
  saveAttendanceRecords,
  StudentAttendanceSummary,
  updateLectureSessionStatus,
} from '../db/queries';
import { Course } from '../types/course';
import {
  AttendanceRecord,
  AttendanceStatus,
  CourseRecord,
  EnrollmentRecord,
  LectureSessionRecord,
  LectureSessionStatus,
} from '../types/database';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '../components/ui/Button';
import {
  AnimatedNumber,
  EASE_OUT_SMOOTH,
  RevealItem,
  RevealSequence,
  ScrollReveal,
  StaggerGrid,
  StaggerItem,
} from '../components/ui/MotionPrimitives';

interface DashboardAttendancePageProps {
  courses: Course[];
  effectiveRole: StaffDashboardRole;
  displayUserName: string;
  userUid?: string;
  actorUid?: string;
  searchQuery: string;
  onNavigateRegistrations?: () => void;
  onNotify: (message: string) => void;
}

const QUICK_CANCEL_REASONS = [
  'اعتذار المحاضر',
  'ظرف طارئ',
  'تأجيل لموعد لاحق',
  'عطلة رسمية',
];

function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getCourseTotalLectures(course?: Course): number {
  if (!course) return 8;
  const asRecord = course as Partial<CourseRecord>;
  if (typeof asRecord.totalLectures === 'number' && asRecord.totalLectures > 0) {
    return asRecord.totalLectures;
  }
  return 8;
}

function getCourseCompletedLectures(course?: Course): number {
  if (!course) return 0;
  const asRecord = course as Partial<CourseRecord>;
  if (typeof asRecord.completedLectures === 'number') {
    return asRecord.completedLectures;
  }
  return 0;
}

function getRateBadgeClasses(rate: number): {
  text: string;
  bar: string;
} {
  if (rate >= 75) {
    return { text: 'text-emerald-700', bar: 'bg-emerald-600' };
  }
  if (rate >= 50) {
    return { text: 'text-amber-700', bar: 'bg-amber-500' };
  }
  return { text: 'text-rose-700', bar: 'bg-rose-600' };
}

function pickInitialCourseId(list: Course[]): string {
  if (list.length === 0) return '';
  const ongoing = list.find((c) => c.statusType === 'ongoing');
  return ongoing?.id || list[0].id;
}

export function DashboardAttendancePage({
  courses,
  effectiveRole,
  displayUserName,
  userUid,
  actorUid,
  searchQuery,
  onNavigateRegistrations,
  onNotify,
}: DashboardAttendancePageProps) {
  const isAdmin = effectiveRole === 'admin';

  const roleScopedCourses = useMemo(
    () =>
      filterCoursesForDashboardRole(
        courses,
        effectiveRole,
        displayUserName,
        userUid
      ),
    [courses, effectiveRole, displayUserName, userUid]
  );

  const [selectedCourseId, setSelectedCourseId] = useState<string>(() =>
    pickInitialCourseId(roleScopedCourses)
  );
  const [sessionNumber, setSessionNumber] = useState<number>(1);
  const [sessionDate, setSessionDate] = useState<string>(getTodayIsoDate);

  const [approvedStudents, setApprovedStudents] = useState<EnrollmentRecord[]>(
    []
  );
  const [courseAttendance, setCourseAttendance] = useState<AttendanceRecord[]>(
    []
  );
  const [explicitSessions, setExplicitSessions] = useState<
    LectureSessionRecord[]
  >([]);
  const [summaryMap, setSummaryMap] = useState<
    Record<string, StudentAttendanceSummary>
  >({});
  const [draftStatuses, setDraftStatuses] = useState<
    Record<string, AttendanceStatus>
  >({});
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [sessionUpdating, setSessionUpdating] = useState<boolean>(false);

  // Inline cancellation panel state
  const [cancelPanelOpen, setCancelPanelOpen] = useState<boolean>(false);
  const [cancelReasonInput, setCancelReasonInput] = useState<string>('');

  // Keep selectedCourseId valid whenever role/preview or catalog changes
  useEffect(() => {
    if (roleScopedCourses.length === 0) {
      setSelectedCourseId('');
      return;
    }
    const stillValid = roleScopedCourses.some((c) => c.id === selectedCourseId);
    if (!stillValid) {
      setSelectedCourseId(pickInitialCourseId(roleScopedCourses));
      setSessionNumber(1);
      setCancelPanelOpen(false);
    }
  }, [roleScopedCourses, selectedCourseId]);

  const selectedCourse = useMemo(
    () => roleScopedCourses.find((c) => c.id === selectedCourseId),
    [roleScopedCourses, selectedCourseId]
  );

  // Load approved enrollments, lecture session overrides, and attendance records on course change
  useEffect(() => {
    if (!selectedCourseId) {
      setApprovedStudents([]);
      setCourseAttendance([]);
      setExplicitSessions([]);
      setSummaryMap({});
      setDraftStatuses({});
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setCancelPanelOpen(false);
    setCancelReasonInput('');

    void Promise.all([
      getAllEnrollments(selectedCourseId),
      getAllCourseAttendanceRecords(selectedCourseId),
      getCourseLectureSessions(selectedCourseId),
      getStudentAttendanceSummary(selectedCourseId, selectedCourse),
    ]).then(([enrollments, attendanceRecords, sessionsList, summary]) => {
      if (!active) return;
      const approved = enrollments.filter((e) => e.status === 'approved');
      setApprovedStudents(approved);
      setCourseAttendance(attendanceRecords);
      setExplicitSessions(sessionsList);
      setSummaryMap(summary);

      // Pick a sensible initial session for the selected course
      const explicitMap = new Map(sessionsList.map((s) => [s.sessionNumber, s]));
      const activeRecordedSessions = attendanceRecords
        .filter(
          (r) =>
            resolveEffectiveSessionStatus(
              selectedCourse,
              r.sessionNumber,
              explicitMap.get(r.sessionNumber)
            ) === 'active'
        )
        .map((r) => r.sessionNumber);

      const completedCount = getCourseCompletedLectures(selectedCourse);
      if (activeRecordedSessions.length > 0) {
        setSessionNumber(Math.max(...activeRecordedSessions));
      } else if (
        (selectedCourse?.statusType === 'ongoing' ||
          selectedCourse?.statusType === 'completed') &&
        completedCount > 0
      ) {
        setSessionNumber(completedCount);
      } else {
        setSessionNumber(1);
      }

      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [selectedCourseId]);

  const explicitSessionsMap = useMemo(() => {
    const map = new Map<number, LectureSessionRecord>();
    for (const s of explicitSessions) {
      map.set(s.sessionNumber, s);
    }
    return map;
  }, [explicitSessions]);

  const currentExplicitSession = explicitSessionsMap.get(sessionNumber);

  const currentSessionStatus: LectureSessionStatus = useMemo(
    () =>
      resolveEffectiveSessionStatus(
        selectedCourse,
        sessionNumber,
        currentExplicitSession
      ),
    [selectedCourse, sessionNumber, currentExplicitSession]
  );

  // Map recorded attendance dates/existence per session
  const recordedAttendanceMeta = useMemo(() => {
    const map = new Map<number, string>();
    for (const rec of courseAttendance) {
      if (!map.has(rec.sessionNumber) && rec.sessionDate) {
        map.set(rec.sessionNumber, rec.sessionDate);
      }
    }
    return map;
  }, [courseAttendance]);

  // Sync draft statuses & session date whenever selected session or loaded attendance updates
  useEffect(() => {
    const sessionRecords = courseAttendance.filter(
      (r) => r.sessionNumber === sessionNumber
    );
    const nextDraft: Record<string, AttendanceStatus> = {};
    for (const rec of sessionRecords) {
      nextDraft[rec.studentUid] = rec.status;
    }
    setDraftStatuses(nextDraft);

    const savedDate =
      currentExplicitSession?.sessionDate ||
      recordedAttendanceMeta.get(sessionNumber);
    if (savedDate) {
      setSessionDate(savedDate);
    } else {
      setSessionDate(getTodayIsoDate());
    }
  }, [
    courseAttendance,
    sessionNumber,
    currentExplicitSession?.sessionDate,
    recordedAttendanceMeta,
  ]);

  const lectureNumbers = useMemo(() => {
    const total = getCourseTotalLectures(selectedCourse);
    const maxRecorded = courseAttendance.reduce(
      (max, rec) => Math.max(max, rec.sessionNumber),
      0
    );
    const maxExplicit = explicitSessions.reduce(
      (max, s) => Math.max(max, s.sessionNumber),
      0
    );
    const count = Math.max(total, maxRecorded, maxExplicit, 1);
    return Array.from({ length: count }, (_, idx) => idx + 1);
  }, [selectedCourse, courseAttendance, explicitSessions]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return approvedStudents;
    return approvedStudents.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) ||
        s.whatsappNumber.toLowerCase().includes(q) ||
        s.studentEmail.toLowerCase().includes(q)
    );
  }, [approvedStudents, searchQuery]);

  const sessionStats = useMemo(() => {
    let present = 0;
    let absent = 0;
    let excused = 0;
    let marked = 0;

    if (currentSessionStatus === 'active') {
      for (const student of approvedStudents) {
        const status = draftStatuses[student.studentUid];
        if (!status) continue;
        marked += 1;
        if (status === 'present') present += 1;
        else if (status === 'absent') absent += 1;
        else if (status === 'excused') excused += 1;
      }
    }

    let rateSum = 0;
    let studentsWithSessions = 0;
    for (const student of approvedStudents) {
      const summary = summaryMap[student.studentUid];
      if (summary && summary.totalSessions > 0) {
        rateSum += summary.attendanceRate;
        studentsWithSessions += 1;
      }
    }

    const averageRate =
      studentsWithSessions > 0
        ? Math.round(rateSum / studentsWithSessions)
        : 0;

    return {
      present,
      absent,
      excused,
      marked,
      averageRate,
      studentsWithSessions,
    };
  }, [approvedStudents, draftStatuses, summaryMap, currentSessionStatus]);

  const handleSetStudentStatus = (
    studentUid: string,
    status: AttendanceStatus
  ) => {
    if (currentSessionStatus !== 'active') return;
    setDraftStatuses((prev) => ({ ...prev, [studentUid]: status }));
  };

  const handleMarkAllPresent = () => {
    if (currentSessionStatus !== 'active' || approvedStudents.length === 0) {
      return;
    }
    const nextDraft: Record<string, AttendanceStatus> = { ...draftStatuses };
    for (const student of approvedStudents) {
      nextDraft[student.studentUid] = 'present';
    }
    setDraftStatuses(nextDraft);
  };

  const handleSaveSheet = async () => {
    if (!selectedCourseId || saving || currentSessionStatus !== 'active') return;

    const entries = approvedStudents
      .map((student) => {
        const status = draftStatuses[student.studentUid];
        return status ? { studentUid: student.studentUid, status } : null;
      })
      .filter(
        (item): item is { studentUid: string; status: AttendanceStatus } =>
          item !== null
      );

    if (entries.length === 0) {
      onNotify(
        'يرجى تحديد حالة الحضور لطالب واحد على الأقل أو الضغط على «تسجيل حضور الكل».'
      );
      return;
    }

    setSaving(true);
    try {
      await saveAttendanceRecords(
        selectedCourseId,
        sessionNumber,
        sessionDate,
        entries,
        actorUid
      );

      const [updatedRecords, updatedSummary] = await Promise.all([
        getAllCourseAttendanceRecords(selectedCourseId),
        getStudentAttendanceSummary(selectedCourseId, selectedCourse),
      ]);
      setCourseAttendance(updatedRecords);
      setSummaryMap(updatedSummary);

      onNotify(
        `تم حفظ كشف حضور المحاضرة ${sessionNumber} (${entries.length} طالب) في «${
          selectedCourse?.title || selectedCourseId
        }».`
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'تعذر حفظ كشف الحضور والغياب.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateSessionState = async (
    nextStatus: LectureSessionStatus,
    reason?: string
  ) => {
    if (!selectedCourseId || sessionUpdating) return;
    setSessionUpdating(true);
    try {
      const res = await updateLectureSessionStatus(
        selectedCourseId,
        sessionNumber,
        nextStatus,
        {
          sessionDate,
          cancelReason: reason,
          updatedByUid: actorUid,
          updatedByName: displayUserName,
        }
      );

      setExplicitSessions(res.sessions);
      const updatedSummary = await getStudentAttendanceSummary(
        selectedCourseId,
        selectedCourse
      );
      setSummaryMap(updatedSummary);
      setCancelPanelOpen(false);
      setCancelReasonInput('');

      if (nextStatus === 'cancelled') {
        onNotify(
          `تم إلغاء المحاضرة ${sessionNumber} في «${
            selectedCourse?.title || selectedCourseId
          }» — لن يُحتسب أي غياب على الطلاب.`
        );
      } else if (nextStatus === 'active') {
        onNotify(
          `تم تفعيل المحاضرة ${sessionNumber} في «${
            selectedCourse?.title || selectedCourseId
          }» ويمكن الآن تسجيل الحضور والغياب.`
        );
      }
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'تعذر تحديث حالة المحاضرة.'
      );
    } finally {
      setSessionUpdating(false);
    }
  };

  if (roleScopedCourses.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-3">
        <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
          <BookOpen size={22} aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h1 className="text-lg font-extrabold text-[#14213D]">
            لا توجد كورسات مسندة لحسابك حالياً
          </h1>
          <p className="text-xs text-slate-500">
            تظهر هنا الكورسات والورش المسندة إليك لتسجيل حضور الطلاب أو إلغاء
            المحاضرات.
          </p>
        </div>
      </div>
    );
  }

  const isCourseNotStarted =
    selectedCourse?.statusType === 'open' ||
    selectedCourse?.statusType === 'upcoming';

  return (
    <div className="space-y-5">
      {/* Clean Page Header */}
      <RevealSequence
        immediate
        staggerDelay={0.09}
        delayChildren={0.02}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2"
      >
        <RevealItem className="space-y-0.5">
          <h1 className="text-xl font-extrabold text-[#14213D]">
            الحضور والغياب
          </h1>
          <p className="text-xs text-slate-500 tabular-nums">
            {selectedCourse?.title} ({selectedCourse?.statusLabel}) · المحاضرة{' '}
            {sessionNumber} · {approvedStudents.length} طالب مقبول
          </p>
        </RevealItem>

        <RevealItem className="self-start sm:self-auto">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-bold ${
              currentSessionStatus === 'active'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : currentSessionStatus === 'cancelled'
                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                  : 'bg-slate-100 border-slate-200 text-slate-600'
            }`}
          >
            {currentSessionStatus === 'active'
              ? 'المحاضرة شغالة — الغياب متاح'
              : currentSessionStatus === 'cancelled'
                ? 'محاضرة ملغاة — لا يوجد غياب'
                : 'لم تبدأ بعد — لا يوجد غياب'}
          </span>
        </RevealItem>
      </RevealSequence>

      {/* Compact 4-Card Summary Strip */}
      <StaggerGrid
        immediate
        staggerDelay={0.095}
        delayChildren={0.08}
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <StaggerItem>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
            className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-sm transition-shadow h-full"
          >
            <p className="text-xs font-bold text-slate-500">الطلاب المقبولون</p>
            <p className="mt-1.5 text-2xl font-extrabold text-[#14213D] tabular-nums">
              <AnimatedNumber value={approvedStudents.length} />
            </p>
          </motion.div>
        </StaggerItem>

        <StaggerItem>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
            className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-sm transition-shadow h-full"
          >
            <p className="text-xs font-bold text-slate-500">
              الحاضرون (محاضرة {sessionNumber})
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-emerald-700 tabular-nums">
              {currentSessionStatus === 'active' ? (
                <AnimatedNumber value={sessionStats.present} />
              ) : (
                '—'
              )}
            </p>
          </motion.div>
        </StaggerItem>

        <StaggerItem>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
            className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-sm transition-shadow h-full"
          >
            <p className="text-xs font-bold text-slate-500">الغائبون</p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <p className="text-2xl font-extrabold text-rose-700 tabular-nums">
                {currentSessionStatus === 'active' ? (
                  <AnimatedNumber value={sessionStats.absent} />
                ) : (
                  '—'
                )}
              </p>
              {currentSessionStatus === 'active' && sessionStats.excused > 0 && (
                <span className="text-xs font-bold text-amber-700 tabular-nums">
                  ({sessionStats.excused} بعذر)
                </span>
              )}
            </div>
          </motion.div>
        </StaggerItem>

        <StaggerItem>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
            className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-sm transition-shadow h-full"
          >
            <p className="text-xs font-bold text-slate-500">متوسط نسبة الحضور</p>
            <p className="mt-1.5 text-2xl font-extrabold text-[#2563EB] tabular-nums">
              {sessionStats.studentsWithSessions > 0 ? (
                <AnimatedNumber value={sessionStats.averageRate} suffix="%" />
              ) : (
                '—'
              )}
            </p>
          </motion.div>
        </StaggerItem>
      </StaggerGrid>

      {/* Calm Control Toolbar */}
      <ScrollReveal
        immediate
        delay={0.2}
        yOffset={12}
        className="bg-white rounded-xl border border-slate-200 p-3.5"
      >
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
            <div>
              <label
                htmlFor="attendance-course-select"
                className="block text-[11px] font-bold text-slate-500 mb-1"
              >
                الكورس أو الورشة
              </label>
              <select
                id="attendance-course-select"
                value={selectedCourseId}
                onChange={(e) => {
                  setSelectedCourseId(e.target.value);
                  setSessionNumber(1);
                  setCancelPanelOpen(false);
                }}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-[#14213D] focus:outline-none focus:bg-white focus:border-[#2563EB] cursor-pointer"
              >
                {roleScopedCourses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.title} — {course.statusLabel}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="attendance-session-select"
                className="block text-[11px] font-bold text-slate-500 mb-1"
              >
                رقم المحاضرة
              </label>
              <select
                id="attendance-session-select"
                value={sessionNumber}
                onChange={(e) => {
                  setSessionNumber(Number(e.target.value));
                  setCancelPanelOpen(false);
                }}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-[#14213D] focus:outline-none focus:bg-white focus:border-[#2563EB] cursor-pointer tabular-nums"
              >
                {lectureNumbers.map((num) => {
                  const status = resolveEffectiveSessionStatus(
                    selectedCourse,
                    num,
                    explicitSessionsMap.get(num)
                  );
                  const suffix =
                    status === 'cancelled'
                      ? ' (ملغاة)'
                      : status === 'scheduled'
                        ? ' (لم تبدأ)'
                        : recordedAttendanceMeta.has(num)
                          ? ' (شغالة · مسجلة)'
                          : ' (شغالة)';
                  return (
                    <option key={num} value={num}>
                      المحاضرة {num}
                      {suffix}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label
                htmlFor="attendance-session-date"
                className="block text-[11px] font-bold text-slate-500 mb-1"
              >
                تاريخ المحاضرة
              </label>
              <div className="relative">
                <Calendar
                  size={14}
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="attendance-session-date"
                  type="date"
                  dir="ltr"
                  value={sessionDate}
                  disabled={currentSessionStatus === 'cancelled'}
                  onChange={(e) => setSessionDate(e.target.value)}
                  className="w-full h-9 pr-9 pl-3 rounded-lg border border-slate-200 bg-slate-50 text-xs font-bold text-[#14213D] tabular-nums focus:outline-none focus:bg-white focus:border-[#2563EB] disabled:opacity-60"
                />
              </div>
            </div>
          </div>

          {/* Contextual Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {currentSessionStatus === 'active' && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={approvedStudents.length === 0 || saving}
                  onClick={handleMarkAllPresent}
                  className="gap-1.5"
                >
                  <CheckCheck size={15} aria-hidden="true" />
                  <span>تسجيل حضور الكل</span>
                </Button>

                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={
                    approvedStudents.length === 0 ||
                    sessionStats.marked === 0 ||
                    saving
                  }
                  onClick={handleSaveSheet}
                  className="gap-1.5"
                >
                  <Save size={15} aria-hidden="true" />
                  <span>{saving ? 'جاري الحفظ...' : 'حفظ كشف الحضور'}</span>
                </Button>

                <button
                  type="button"
                  disabled={sessionUpdating}
                  onClick={() => setCancelPanelOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Ban size={14} aria-hidden="true" />
                  <span>إلغاء المحاضرة</span>
                </button>
              </>
            )}

            {currentSessionStatus === 'scheduled' && (
              <>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={sessionUpdating}
                  onClick={() => handleUpdateSessionState('active')}
                  className="gap-1.5"
                >
                  <Play size={14} aria-hidden="true" />
                  <span>بدء المحاضرة وفتح الحضور</span>
                </Button>

                <button
                  type="button"
                  disabled={sessionUpdating}
                  onClick={() => setCancelPanelOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Ban size={14} aria-hidden="true" />
                  <span>إلغاء المحاضرة</span>
                </button>
              </>
            )}

            {currentSessionStatus === 'cancelled' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={sessionUpdating}
                onClick={() => handleUpdateSessionState('active')}
                className="gap-1.5"
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>إعادة تفعيل المحاضرة</span>
              </Button>
            )}
          </div>
        </div>

        {/* Inline Cancellation Panel for Instructor / Admin */}
        <AnimatePresence>
          {cancelPanelOpen && currentSessionStatus !== 'cancelled' && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
              className="mt-3.5 pt-3.5 border-t border-slate-100 flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-[#14213D]">
                  إلغاء المحاضرة رقم {sessionNumber} — لن يُحتسب أي غياب على
                  الطلاب
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {QUICK_CANCEL_REASONS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCancelReasonInput(preset)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors cursor-pointer ${
                        cancelReasonInput === preset
                          ? 'bg-rose-50 border-rose-300 text-rose-700'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  type="text"
                  value={cancelReasonInput}
                  onChange={(e) => setCancelReasonInput(e.target.value)}
                  maxLength={200}
                  placeholder="سبب الإلغاء (اختياري — مثال: اعتذار المحاضر أو تأجيل الموعد)"
                  className="flex-1 h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-rose-400"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={sessionUpdating}
                    onClick={() =>
                      handleUpdateSessionState('cancelled', cancelReasonInput)
                    }
                    className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {sessionUpdating ? 'جاري الإلغاء...' : 'تأكيد إلغاء المحاضرة'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCancelPanelOpen(false);
                      setCancelReasonInput('');
                    }}
                    className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold transition-colors cursor-pointer"
                  >
                    تراجع
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </ScrollReveal>

      {/* Main Content Area: Strictly Gated by Lecture Status */}
      <ScrollReveal
        immediate
        delay={0.28}
        yOffset={12}
        className="bg-white rounded-xl border border-slate-200 overflow-hidden"
      >
        {loading ? (
          <div className="p-6 space-y-3" aria-busy="true">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-12 rounded-lg bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : currentSessionStatus === 'cancelled' ? (
          <div className="p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
              <CalendarOff size={22} aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <p className="text-sm sm:text-base font-extrabold text-[#14213D]">
                تم إلغاء المحاضرة رقم {sessionNumber} — لا يوجد غياب
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                {currentExplicitSession?.cancelReason
                  ? `السبب: ${currentExplicitSession.cancelReason} · `
                  : ''}
                {currentExplicitSession?.updatedByName
                  ? `بواسطة ${currentExplicitSession.updatedByName} · `
                  : ''}
                لن تُحسب هذه المحاضرة ضمن نسب الحضور والغياب للطلاب.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={sessionUpdating}
              onClick={() => handleUpdateSessionState('active')}
              className="gap-1.5"
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>إعادة تفعيل المحاضرة</span>
            </Button>
          </div>
        ) : currentSessionStatus === 'scheduled' ? (
          <div className="p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center mx-auto">
              <Clock size={22} aria-hidden="true" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <p className="text-sm sm:text-base font-extrabold text-[#14213D]">
                المحاضرة رقم {sessionNumber} لم تبدأ بعد — لا يوجد غياب
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                {isCourseNotStarted
                  ? `حالة البرنامج حالياً «${selectedCourse?.statusLabel}»، ولا يُعرض سجل الحضور والغياب قبل بدء المحاضرة.`
                  : 'هذه المحاضرة مجدولة قادمة ولم تبدأ بعد، ويمكنك تفعيلها عند بدئها أو إلغاؤها من هنا.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={sessionUpdating}
                onClick={() => handleUpdateSessionState('active')}
                className="gap-1.5"
              >
                <Play size={14} aria-hidden="true" />
                <span>بدء المحاضرة وفتح الحضور</span>
              </Button>
              <button
                type="button"
                disabled={sessionUpdating}
                onClick={() => setCancelPanelOpen(true)}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                <Ban size={14} aria-hidden="true" />
                <span>إلغاء المحاضرة</span>
              </button>
            </div>
          </div>
        ) : approvedStudents.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <Users size={22} aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm sm:text-base font-extrabold text-[#14213D]">
                لا يوجد طلاب مقبولون في هذا الكورس بعد
              </p>
              <p className="text-xs text-slate-500">
                يظهر في كشف الحضور الطلاب المقبولون فقط بعد اعتماد طلباتهم.
              </p>
            </div>
            {isAdmin && onNavigateRegistrations && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onNavigateRegistrations}
              >
                مراجعة طلبات التسجيل
              </Button>
            )}
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="p-10 text-center space-y-1">
            <p className="text-sm font-extrabold text-[#14213D]">
              لا يوجد طالب مطابق لنتيجة البحث
            </p>
            <p className="text-xs text-slate-500">
              جرّب مسح نص البحث من الشريط العلوي لعرض كل الطلاب المقبولين.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500">
                  <th className="py-3.5 px-4">الطالب</th>
                  <th className="py-3.5 px-4">رقم الواتساب</th>
                  <th className="py-3.5 px-4">
                    حالة الحضور (المحاضرة {sessionNumber})
                  </th>
                  <th className="py-3.5 px-4">نسبة الحضور الإجمالية</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {filteredStudents.map((student) => {
                  const activeStatus = draftStatuses[student.studentUid];
                  const stats = summaryMap[student.studentUid];
                  const hasSessions = Boolean(stats && stats.totalSessions > 0);
                  const rate = stats?.attendanceRate ?? 0;
                  const rateStyle = getRateBadgeClasses(rate);

                  return (
                    <tr
                      key={student.id}
                      className="hover:bg-slate-50/70 transition-colors align-middle"
                    >
                      {/* Student Name */}
                      <td className="py-3.5 px-4 min-w-[190px]">
                        <p className="font-bold text-[#14213D]">
                          {student.studentName}
                        </p>
                        <p
                          dir="ltr"
                          className="text-xs text-slate-500 text-right truncate max-w-[210px]"
                        >
                          {student.studentEmail}
                        </p>
                      </td>

                      {/* WhatsApp Number */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          dir="ltr"
                          className="font-mono text-xs sm:text-sm font-bold text-[#14213D] tabular-nums"
                        >
                          {student.whatsappNumber}
                        </span>
                      </td>

                      {/* Segmented Attendance Status Buttons */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div
                          className="inline-flex items-center rounded-lg bg-slate-100 p-1 gap-1"
                          role="group"
                          aria-label={`حالة حضور ${student.studentName}`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              handleSetStudentStatus(
                                student.studentUid,
                                'present'
                              )
                            }
                            aria-pressed={activeStatus === 'present'}
                            className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                              activeStatus === 'present'
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'text-slate-600 hover:bg-white hover:text-emerald-700'
                            }`}
                          >
                            <Check size={13} aria-hidden="true" />
                            <span>حاضر</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleSetStudentStatus(
                                student.studentUid,
                                'absent'
                              )
                            }
                            aria-pressed={activeStatus === 'absent'}
                            className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                              activeStatus === 'absent'
                                ? 'bg-rose-600 text-white shadow-xs'
                                : 'text-slate-600 hover:bg-white hover:text-rose-700'
                            }`}
                          >
                            <X size={13} aria-hidden="true" />
                            <span>غائب</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleSetStudentStatus(
                                student.studentUid,
                                'excused'
                              )
                            }
                            aria-pressed={activeStatus === 'excused'}
                            className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                              activeStatus === 'excused'
                                ? 'bg-amber-500 text-white shadow-xs'
                                : 'text-slate-600 hover:bg-white hover:text-amber-700'
                            }`}
                          >
                            <Clock size={13} aria-hidden="true" />
                            <span>بعذر</span>
                          </button>
                        </div>
                      </td>

                      {/* Cumulative Attendance Percentage */}
                      <td className="py-3.5 px-4 whitespace-nowrap min-w-[180px]">
                        {hasSessions && stats ? (
                          <div className="flex items-center gap-3">
                            <span
                              className={`text-xs sm:text-sm font-extrabold tabular-nums w-10 ${rateStyle.text}`}
                            >
                              {rate}%
                            </span>
                            <div className="w-24 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                              <motion.div
                                initial={{ scaleX: 0 }}
                                animate={{ scaleX: rate / 100 }}
                                transition={{ duration: 0.6, ease: EASE_OUT_SMOOTH }}
                                className={`h-full w-full origin-right rounded-full ${rateStyle.bar}`}
                              />
                            </div>
                            <span className="text-xs text-slate-500 font-medium tabular-nums">
                              {stats.presentCount}/{stats.totalSessions}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 font-medium">
                            لم تُسجل محاضرات
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </ScrollReveal>
    </div>
  );
}
