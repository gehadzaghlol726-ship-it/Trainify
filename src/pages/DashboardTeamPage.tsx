import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  Search,
  Shield,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { getRoleArabicLabel } from '../auth/googleAuth';
import { StaffDashboardRole } from '../auth/rolePermissions';
import {
  getCommitteeDirectory,
  getLocalCommitteeMembersSync,
  saveCommitteeMember,
} from '../db/queries';
import { CommitteeMemberRecord } from '../types/database';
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

interface DashboardTeamPageProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onNotify: (message: string) => void;
}

type RoleFilter = 'all' | StaffDashboardRole;

const ROLE_OPTIONS: Array<{
  value: StaffDashboardRole;
  label: string;
  defaultDepartment: string;
}> = [
  {
    value: 'admin',
    label: 'الإدارة العليا (Admin)',
    defaultDepartment: 'الإدارة العليا',
  },
  {
    value: 'instructor',
    label: 'محاضر وعضو تدريب',
    defaultDepartment: 'التدريب والتطوير',
  },
  {
    value: 'support',
    label: 'خدمة العملاء ومتابعة الجروبات',
    defaultDepartment: 'خدمة العملاء',
  },
  {
    value: 'hse',
    label: 'السلامة والصحة المهنية (HSE)',
    defaultDepartment: 'السلامة والصحة المهنية',
  },
];

function getRoleAccentClass(role: StaffDashboardRole): string {
  switch (role) {
    case 'admin':
      return 'text-[#7C3AED] font-extrabold';
    case 'instructor':
      return 'text-[#2563EB] font-bold';
    case 'support':
      return 'text-emerald-700 font-bold';
    case 'hse':
      return 'text-amber-700 font-bold';
  }
}

export function DashboardTeamPage({
  searchQuery,
  onSearchChange,
  onNotify,
}: DashboardTeamPageProps) {
  const [members, setMembers] = useState<CommitteeMemberRecord[]>(() =>
    getLocalCommitteeMembersSync(true)
  );
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});

  // Add/Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] =
    useState<CommitteeMemberRecord | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<StaffDashboardRole>('instructor');
  const [roleTitle, setRoleTitle] = useState('');
  const [department, setDepartment] = useState('التدريب والتطوير');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void getCommitteeDirectory(true).then((list) => {
      if (!active) return;
      setMembers(list);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const roleCounts = useMemo(() => {
    const active = members.filter((m) => m.isActive !== false);
    return {
      total: active.length,
      admin: active.filter((m) => m.role === 'admin').length,
      instructor: active.filter((m) => m.role === 'instructor').length,
      supportAndHse: active.filter(
        (m) => m.role === 'support' || m.role === 'hse'
      ).length,
    };
  }, [members]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((member) => {
      if (roleFilter !== 'all' && member.role !== roleFilter) return false;
      if (!q) return true;
      return (
        member.fullName.toLowerCase().includes(q) ||
        (member.email?.toLowerCase().includes(q) ?? false) ||
        member.roleTitle.toLowerCase().includes(q) ||
        member.department.toLowerCase().includes(q)
      );
    });
  }, [members, roleFilter, searchQuery]);

  const openAddModal = () => {
    setEditingMember(null);
    setFullName('');
    setEmail('');
    setRole('instructor');
    setRoleTitle('محاضر وعضو لجنة التدريب والتطوير');
    setDepartment('التدريب والتطوير');
    setIsActive(true);
    setErrorMessage(null);
    setModalOpen(true);
  };

  const openEditModal = (member: CommitteeMemberRecord) => {
    setEditingMember(member);
    setFullName(member.fullName);
    setEmail(member.email || '');
    setRole(member.role);
    setRoleTitle(member.roleTitle);
    setDepartment(member.department);
    setIsActive(member.isActive !== false);
    setErrorMessage(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSaving(true);
    try {
      const res = await saveCommitteeMember({
        id: editingMember?.id,
        fullName,
        email,
        role,
        roleTitle,
        department,
        isActive,
      });
      setMembers(res.members);
      setModalOpen(false);
      onNotify(
        editingMember
          ? `تم تحديث بيانات وصلاحيات ${res.member.fullName} بنجاح.`
          : `تمت إضافة ${res.member.fullName} إلى فريق اللجنة فوراً.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'تعذر حفظ بيانات عضو اللجنة.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (member: CommitteeMemberRecord) => {
    setBusyIds((prev) => ({ ...prev, [member.id]: true }));
    try {
      const nextActive = member.isActive === false;
      const res = await saveCommitteeMember({
        id: member.id,
        fullName: member.fullName,
        email: member.email,
        role: member.role,
        roleTitle: member.roleTitle,
        department: member.department,
        isActive: nextActive,
      });
      setMembers(res.members);
      onNotify(
        nextActive
          ? `تم تفعيل عضوية ${member.fullName}.`
          : `تم إيقاف عضوية ${member.fullName} مؤقتاً.`
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'تعذر تحديث حالة العضو.'
      );
    } finally {
      setBusyIds((prev) => ({ ...prev, [member.id]: false }));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <RevealSequence
        immediate
        staggerDelay={0.09}
        delayChildren={0.02}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <RevealItem>
          <h2 className="text-xl font-extrabold text-[#14213D]">
            فريق اللجنة والأدوار
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            إدارة أعضاء لجنة التدريب والتطوير، وتحديد أدوارهم وبريدهم لتسجيل
            الدخول وإسناد الكورسات دون تعديل الكود.
          </p>
        </RevealItem>

        <RevealItem>
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={openAddModal}
          >
            <Plus size={16} aria-hidden="true" />
            <span>إضافة عضو جديد</span>
          </Button>
        </RevealItem>
      </RevealSequence>

      {/* Role Summary Strip */}
      <StaggerGrid
        immediate
        staggerDelay={0.095}
        delayChildren={0.08}
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <StaggerItem>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
            className="bg-white rounded-2xl border border-slate-200 p-4 hover:shadow-md hover:border-slate-300/80 transition-shadow h-full"
          >
            <p className="text-xs font-semibold text-slate-500">الأعضاء النشطون</p>
            <p className="text-2xl font-extrabold text-[#14213D] tabular-nums mt-1">
              <AnimatedNumber value={roleCounts.total} />
            </p>
          </motion.div>
        </StaggerItem>
        <StaggerItem>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
            className="bg-white rounded-2xl border border-slate-200 p-4 hover:shadow-md hover:border-slate-300/80 transition-shadow h-full"
          >
            <p className="text-xs font-semibold text-slate-500">الإدارة العليا</p>
            <p className="text-2xl font-extrabold text-[#7C3AED] tabular-nums mt-1">
              <AnimatedNumber value={roleCounts.admin} />
            </p>
          </motion.div>
        </StaggerItem>
        <StaggerItem>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
            className="bg-white rounded-2xl border border-slate-200 p-4 hover:shadow-md hover:border-slate-300/80 transition-shadow h-full"
          >
            <p className="text-xs font-semibold text-slate-500">المحاضرون</p>
            <p className="text-2xl font-extrabold text-[#2563EB] tabular-nums mt-1">
              <AnimatedNumber value={roleCounts.instructor} />
            </p>
          </motion.div>
        </StaggerItem>
        <StaggerItem>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
            className="bg-white rounded-2xl border border-slate-200 p-4 hover:shadow-md hover:border-slate-300/80 transition-shadow h-full"
          >
            <p className="text-xs font-semibold text-slate-500">
              خدمة العملاء والسلامة
            </p>
            <p className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
              <AnimatedNumber value={roleCounts.supportAndHse} />
            </p>
          </motion.div>
        </StaggerItem>
      </StaggerGrid>

      {/* Filter Bar */}
      <ScrollReveal immediate delay={0.2} yOffset={12}>
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1">
          {(
            [
              { key: 'all', label: 'الكل' },
              { key: 'admin', label: 'الإدارة العليا' },
              { key: 'instructor', label: 'المحاضرون' },
              { key: 'support', label: 'خدمة العملاء' },
              { key: 'hse', label: 'السلامة HSE' },
            ] as const
          ).map((tab) => {
            const active = roleFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setRoleFilter(tab.key)}
                className={`relative px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'text-[#14213D]'
                    : 'text-slate-600 hover:text-[#14213D]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="team-role-tab"
                    transition={{ duration: 0.26, ease: EASE_OUT_SMOOTH }}
                    className="absolute inset-0 rounded-lg bg-white shadow-2xs"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            size={15}
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="بحث بالاسم أو البريد أو التخصص..."
            className="w-full h-9 pr-9 pl-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#2563EB]"
          />
        </div>
      </div>
      </ScrollReveal>

      {/* Team Table */}
      <ScrollReveal immediate delay={0.28} yOffset={12}>
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            جاري تحميل قائمة أعضاء اللجنة...
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Users
              size={28}
              className="mx-auto text-slate-300"
              aria-hidden="true"
            />
            <p className="text-sm font-bold text-[#14213D]">
              لا يوجد أعضاء مطابقون لنتيجة البحث
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-500">
                  <th className="py-3.5 px-4">الاسم والبريد</th>
                  <th className="py-3.5 px-4">الدور والمسؤولية</th>
                  <th className="py-3.5 px-4">القسم / التخصص</th>
                  <th className="py-3.5 px-4">الحالة</th>
                  <th className="py-3.5 px-4 text-left">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {filteredMembers.map((member) => {
                  const active = member.isActive !== false;
                  const isBusy = Boolean(busyIds[member.id]);

                  return (
                    <tr
                      key={member.id}
                      className={`hover:bg-slate-50/70 transition-colors ${
                        active ? '' : 'opacity-65'
                      }`}
                    >
                      <td className="py-3.5 px-4 align-middle">
                        <p className="font-bold text-[#14213D]">
                          {member.fullName}
                        </p>
                        <p dir="ltr" className="text-[11px] text-slate-500 mt-0.5 text-right">
                          {member.email || 'بدون بريد مسجل'}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 align-middle">
                        <p className={`text-xs ${getRoleAccentClass(member.role)}`}>
                          {getRoleArabicLabel(member.role)}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {member.roleTitle}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 align-middle text-xs font-semibold text-slate-700">
                        {member.department}
                      </td>

                      <td className="py-3.5 px-4 align-middle">
                        {active ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                            <CheckCircle2 size={14} aria-hidden="true" />
                            <span>نشط</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-400">
                            <XCircle size={14} aria-hidden="true" />
                            <span>موقوف</span>
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 align-middle">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openEditModal(member)}
                            className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-slate-200 bg-white hover:border-[#2563EB] text-xs font-bold text-[#14213D] cursor-pointer disabled:opacity-50"
                          >
                            <Edit3 size={13} aria-hidden="true" />
                            <span>تعديل</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleActive(member)}
                            className={`h-8 px-2.5 rounded-lg border text-xs font-bold cursor-pointer disabled:opacity-50 ${
                              active
                                ? 'border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-600 hover:text-rose-700'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {active ? 'إيقاف' : 'تفعيل'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </ScrollReveal>

      {/* Add / Edit Member Slide-over Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div
            dir="rtl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="team-modal-title"
            className="fixed inset-0 z-50 flex justify-end"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-slate-900/55 backdrop-blur-[1px]"
              onClick={() => {
                if (!saving) setModalOpen(false);
              }}
            />

            <motion.div
              initial={{ x: -460 }}
              animate={{ x: 0 }}
              exit={{ x: -460 }}
              transition={{ duration: 0.3, ease: EASE_OUT_SMOOTH }}
              className="relative z-10 w-full max-w-lg bg-white h-full shadow-2xl border-r border-slate-200 flex flex-col"
            >
            <div className="px-6 py-4 bg-[#14213D] text-white flex items-center justify-between gap-4 shrink-0">
              <div>
                <h3
                  id="team-modal-title"
                  className="text-base sm:text-lg font-extrabold"
                >
                  {editingMember
                    ? `تعديل بيانات: ${editingMember.fullName}`
                    : 'إضافة عضو جديد لفريق اللجنة'}
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  ينعكس التحديث فوراً على الصلاحيات وقائمة المحاضرين والمهام.
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                aria-label="إغلاق النافذة"
                className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
            >
              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800 flex items-start gap-2"
                >
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="member-name-input"
                  className="block text-xs font-bold text-[#14213D]"
                >
                  الاسم الكامل
                </label>
                <input
                  id="member-name-input"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="مثال: م/ أحمد طارق"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="member-email-input"
                  className="block text-xs font-bold text-[#14213D]"
                >
                  البريد الإلكتروني (لتسجيل الدخول بحساب جوجل)
                </label>
                <input
                  id="member-email-input"
                  type="email"
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="member@gmail.com"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
                />
                <p className="text-[11px] text-slate-500">
                  بإضافة البريد واختيار «الإدارة العليا» يحصل صاحبه على صلاحيات
                  الأدمن تلقائياً فور تسجيل الدخول بحساب جوجل.
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="member-role-select"
                  className="block text-xs font-bold text-[#14213D]"
                >
                  الدور والصلاحية في المنصة
                </label>
                <select
                  id="member-role-select"
                  value={role}
                  onChange={(e) => {
                    const nextRole = e.target.value as StaffDashboardRole;
                    setRole(nextRole);
                    const preset = ROLE_OPTIONS.find((r) => r.value === nextRole);
                    if (preset && !editingMember) {
                      setDepartment(preset.defaultDepartment);
                    }
                  }}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold text-[#14213D] focus:outline-none focus:bg-white focus:border-[#2563EB]"
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="member-title-input"
                    className="block text-xs font-bold text-[#14213D]"
                  >
                    المسمى الوظيفي داخل اللجنة
                  </label>
                  <input
                    id="member-title-input"
                    type="text"
                    required
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    placeholder="مثال: محاضر تطوير الويب"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="member-dept-input"
                    className="block text-xs font-bold text-[#14213D]"
                  >
                    القسم / المسار
                  </label>
                  <input
                    id="member-dept-input"
                    type="text"
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="التدريب والتطوير"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-[#14213D]">
                    حالة العضوية نشطة
                  </p>
                  <p className="text-[11px] text-slate-500">
                    يظهر العضو النشط في قوائم المحاضرين وتوزيع المهام.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 accent-[#2563EB]"
                />
              </label>
            </form>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={saving}
                onClick={() => setModalOpen(false)}
              >
                إلغاء
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                disabled={saving}
                onClick={(e) => {
                  const form = (
                    e.currentTarget.closest(
                      '[role="dialog"]'
                    ) as HTMLElement | null
                  )?.querySelector('form');
                  form?.requestSubmit();
                }}
              >
                {saving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>جاري الحفظ...</span>
                  </>
                ) : (
                  <>
                    <Shield size={16} />
                    <span>{editingMember ? 'حفظ التعديلات' : 'إضافة العضو'}</span>
                  </>
                )}
              </Button>
            </div>
          </motion.div>
        </div>
        )}
      </AnimatePresence>
    </div>
  );
}
