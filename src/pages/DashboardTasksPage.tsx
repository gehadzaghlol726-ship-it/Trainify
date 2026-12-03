import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Loader2,
  PlayCircle,
  Plus,
  Search,
  Star,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { getRoleArabicLabel } from '../auth/googleAuth';
import { StaffDashboardRole } from '../auth/rolePermissions';
import {
  createCommitteeTask,
  createMemberEvaluation,
  getCommitteeDirectory,
  getCommitteeTasks,
  getInternalEvaluations,
  getLocalCommitteeMembersSync,
  updateCommitteeTaskStatus,
  deleteCommitteeTask,
} from '../db/queries';
import { Course } from '../types/course';
import {
  CommitteeMemberRecord,
  CommitteeTaskRecord,
  MemberEvaluationRecord,
  TaskPriority,
  TaskStatus,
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

interface DashboardTasksPageProps {
  courses: Course[];
  effectiveRole: StaffDashboardRole;
  displayUserName: string;
  userEmail?: string;
  userUid?: string;
  actorUid?: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onNotify: (message: string) => void;
}

type TasksTab = 'tasks' | 'evaluations';
type StatusFilter = 'all' | TaskStatus;

function getTaskStatusMeta(status: TaskStatus): {
  label: string;
  textClass: string;
  icon: React.ReactNode;
} {
  switch (status) {
    case 'done':
      return {
        label: 'تم الإنجاز',
        textClass: 'text-emerald-700',
        icon: <CheckCircle2 size={14} aria-hidden="true" />,
      };
    case 'in_progress':
      return {
        label: 'قيد التنفيذ',
        textClass: 'text-[#2563EB]',
        icon: <PlayCircle size={14} aria-hidden="true" />,
      };
    case 'todo':
    default:
      return {
        label: 'قائمة الانتظار',
        textClass: 'text-amber-700',
        icon: <Clock size={14} aria-hidden="true" />,
      };
  }
}

function getPriorityLabel(priority: TaskPriority): {
  label: string;
  className: string;
} {
  switch (priority) {
    case 'high':
      return { label: 'أولوية عالية', className: 'text-rose-700 font-bold' };
    case 'medium':
      return { label: 'أولوية متوسطة', className: 'text-amber-700 font-bold' };
    case 'low':
    default:
      return { label: 'أولوية عادية', className: 'text-slate-500 font-semibold' };
  }
}

function formatArabicDate(value: unknown): string {
  if (!value) return 'غير محدد';
  let date: Date | null = null;
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  } else if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    date = (value as { toDate: () => Date }).toDate();
  }
  if (!date) return 'حديثاً';
  return date.toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getScoreColorClass(score: number): string {
  if (score >= 85) return 'text-emerald-700 bg-emerald-50 border-emerald-200';
  if (score >= 70) return 'text-[#2563EB] bg-blue-50 border-blue-200';
  return 'text-amber-700 bg-amber-50 border-amber-200';
}

export function DashboardTasksPage({
  courses,
  effectiveRole,
  displayUserName,
  userEmail,
  userUid,
  actorUid,
  searchQuery,
  onSearchChange,
  onNotify,
}: DashboardTasksPageProps) {
  const isAdmin = effectiveRole === 'admin';

  const [activeTab, setActiveTab] = useState<TasksTab>('tasks');
  const [members, setMembers] = useState<CommitteeMemberRecord[]>(() =>
    getLocalCommitteeMembersSync(true)
  );
  const [tasks, setTasks] = useState<CommitteeTaskRecord[]>([]);
  const [evaluations, setEvaluations] = useState<MemberEvaluationRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [busyTaskIds, setBusyTaskIds] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Create Task Drawer state (Admin only)
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [taskAssignee, setTaskAssignee] = useState('');
  const [taskCourseId, setTaskCourseId] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskSaving, setTaskSaving] = useState(false);
  const [taskError, setTaskError] = useState<string | null>(null);

  // Create Evaluation Modal state (Admin only)
  const [evalModalOpen, setEvalModalOpen] = useState(false);
  const [evalMemberUid, setEvalMemberUid] = useState('');
  const [evalCourseId, setEvalCourseId] = useState('');
  const [evalScore, setEvalScore] = useState<number>(90);
  const [evalNotes, setEvalNotes] = useState('');
  const [evalSaving, setEvalSaving] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);

  // Enforce Admin-only isolation on evaluations tab when role switches
  useEffect(() => {
    if (!isAdmin && activeTab === 'evaluations') {
      setActiveTab('tasks');
    }
  }, [isAdmin, activeTab]);

  // Resolve aliases for current staff member so seeded tasks & role previews match cleanly
  const currentStaffAliases = useMemo(() => {
    const aliases = new Set<string>();
    if (userUid) aliases.add(userUid);

    const normalizedEmail = userEmail?.trim().toLowerCase();
    const normalizedName = displayUserName.trim();

    for (const m of members) {
      if (
        (normalizedEmail && m.email?.toLowerCase() === normalizedEmail) ||
        (normalizedName && m.fullName.trim() === normalizedName)
      ) {
        aliases.add(m.id);
      }
    }
    return Array.from(aliases);
  }, [members, userUid, userEmail, displayUserName]);

  useEffect(() => {
    let active = true;
    setLoading(true);

    void getCommitteeDirectory(true).then(async (roster) => {
      if (!active) return;
      setMembers(roster);

      const aliases = new Set<string>();
      if (userUid) aliases.add(userUid);
      const normalizedEmail = userEmail?.trim().toLowerCase();
      const normalizedName = displayUserName.trim();
      for (const m of roster) {
        if (
          (normalizedEmail && m.email?.toLowerCase() === normalizedEmail) ||
          (normalizedName && m.fullName.trim() === normalizedName)
        ) {
          aliases.add(m.id);
        }
      }

      const [loadedTasks, loadedEvals] = await Promise.all([
        getCommitteeTasks(
          userUid || actorUid || 'staff-member',
          isAdmin,
          Array.from(aliases)
        ),
        isAdmin ? getInternalEvaluations() : Promise.resolve([]),
      ]);

      if (!active) return;
      setTasks(loadedTasks);
      setEvaluations(loadedEvals);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [isAdmin, userUid, actorUid, userEmail, displayUserName]);

  const activeMembers = useMemo(
    () => members.filter((m) => m.isActive !== false),
    [members]
  );

  const memberById = useMemo(() => {
    const map: Record<string, CommitteeMemberRecord> = {};
    for (const m of members) {
      map[m.id] = m;
    }
    return map;
  }, [members]);

  const courseTitleMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of courses) {
      map[c.id] = c.title;
    }
    return map;
  }, [courses]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      if (statusFilter !== 'all' && task.status !== statusFilter) return false;
      if (
        isAdmin &&
        assigneeFilter !== 'all' &&
        task.assignedToUid !== assigneeFilter
      ) {
        return false;
      }
      if (!q) return true;
      const assigneeName =
        memberById[task.assignedToUid]?.fullName.toLowerCase() || '';
      const courseName =
        (task.courseId && courseTitleMap[task.courseId]?.toLowerCase()) || '';
      return (
        task.title.toLowerCase().includes(q) ||
        (task.description?.toLowerCase().includes(q) ?? false) ||
        assigneeName.includes(q) ||
        courseName.includes(q)
      );
    });
  }, [
    tasks,
    statusFilter,
    isAdmin,
    assigneeFilter,
    searchQuery,
    memberById,
    courseTitleMap,
  ]);

  const filteredEvaluations = useMemo(() => {
    if (!isAdmin) return [];
    const q = searchQuery.trim().toLowerCase();
    return evaluations.filter((item) => {
      if (!q) return true;
      const memberName =
        memberById[item.memberUid]?.fullName.toLowerCase() || '';
      const courseName =
        (item.courseId && courseTitleMap[item.courseId]?.toLowerCase()) || '';
      return (
        memberName.includes(q) ||
        courseName.includes(q) ||
        (item.notes?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [isAdmin, evaluations, searchQuery, memberById, courseTitleMap]);

  const taskCounts = useMemo(() => {
    const total = tasks.length;
    const activeCount = tasks.filter(
      (t) => t.status === 'todo' || t.status === 'in_progress'
    ).length;
    const doneCount = tasks.filter((t) => t.status === 'done').length;
    return { total, activeCount, doneCount };
  }, [tasks]);

  const handleOpenTaskModal = () => {
    setTaskTitle('');
    setTaskDescription('');
    setTaskAssignee(
      activeMembers.find((m) => m.role !== 'admin')?.id ||
        activeMembers[0]?.id ||
        ''
    );
    setTaskCourseId('');
    setTaskPriority('medium');
    setTaskDueDate('');
    setTaskError(null);
    setTaskModalOpen(true);
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setTaskError(null);
    setTaskSaving(true);
    try {
      const res = await createCommitteeTask({
        title: taskTitle,
        description: taskDescription,
        assignedToUid: taskAssignee,
        courseId: taskCourseId || undefined,
        priority: taskPriority,
        status: 'todo',
        dueDate: taskDueDate || undefined,
        createdByUid: actorUid || userUid,
      });
      setTasks(res.tasks);
      setTaskModalOpen(false);
      const assigneeName =
        memberById[taskAssignee]?.fullName || 'عضو اللجنة';
      onNotify(`تم إسناد المهمة إلى ${assigneeName} بنجاح.`);
    } catch (err) {
      setTaskError(
        err instanceof Error ? err.message : 'تعذر إضافة المهمة، حاول مجدداً.'
      );
    } finally {
      setTaskSaving(false);
    }
  };

  const handleStatusChange = async (
    task: CommitteeTaskRecord,
    nextStatus: TaskStatus
  ) => {
    setBusyTaskIds((prev) => ({ ...prev, [task.id]: true }));
    try {
      const res = await updateCommitteeTaskStatus(
        task.id,
        nextStatus,
        userUid || actorUid || 'staff-member',
        isAdmin,
        currentStaffAliases
      );
      setTasks(res.tasks);
      const statusLabel = getTaskStatusMeta(nextStatus).label;
      onNotify(`تم تحديث حالة المهمة «${task.title}» إلى: ${statusLabel}.`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'تعذر تحديث حالة المهمة.'
      );
    } finally {
      setBusyTaskIds((prev) => ({ ...prev, [task.id]: false }));
    }
  };

  const handleDeleteTask = async (task: CommitteeTaskRecord) => {
    if (!isAdmin) return;
    setBusyTaskIds((prev) => ({ ...prev, [task.id]: true }));
    try {
      const res = await deleteCommitteeTask(
        task.id,
        userUid || actorUid || 'admin-committee'
      );
      setTasks(res.tasks);
      setConfirmDeleteId(null);
      onNotify(`تم حذف المهمة «${task.title}».`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'تعذر حذف المهمة.');
    } finally {
      setBusyTaskIds((prev) => ({ ...prev, [task.id]: false }));
    }
  };

  const handleOpenEvalModal = () => {
    setEvalMemberUid(
      activeMembers.find((m) => m.role !== 'admin')?.id ||
        activeMembers[0]?.id ||
        ''
    );
    setEvalCourseId('');
    setEvalScore(90);
    setEvalNotes('');
    setEvalError(null);
    setEvalModalOpen(true);
  };

  const handleCreateEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setEvalError(null);
    setEvalSaving(true);
    try {
      const res = await createMemberEvaluation({
        memberUid: evalMemberUid,
        courseId: evalCourseId || undefined,
        score: evalScore,
        notes: evalNotes,
        evaluatorUid: actorUid || userUid,
      });
      setEvaluations(res.evaluations);
      setEvalModalOpen(false);
      const targetName =
        memberById[evalMemberUid]?.fullName || 'عضو اللجنة';
      onNotify(`تم حفظ تقييم الأداء الداخلي لـ ${targetName}.`);
    } catch (err) {
      setEvalError(
        err instanceof Error ? err.message : 'تعذر حفظ التقييم، حاول مجدداً.'
      );
    } finally {
      setEvalSaving(false);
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
            {isAdmin ? 'المهام وتقييم الأداء' : 'مهامي المسندة'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {isAdmin
              ? 'توزيع المهام على أعضاء اللجنة ومتابعة الإنجاز وتقييم الأداء الداخلي.'
              : 'متابعة المهام المسندة إليك من إدارة اللجنة وتحديث حالة إنجازها.'}
          </p>
        </RevealItem>

        {isAdmin && (
          <RevealItem className="flex flex-wrap items-center gap-2">
            {activeTab === 'evaluations' ? (
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={handleOpenEvalModal}
              >
                <Star size={16} aria-hidden="true" />
                <span>تسجيل تقييم أداء</span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={handleOpenTaskModal}
              >
                <Plus size={16} aria-hidden="true" />
                <span>إضافة وتوزيع مهمة</span>
              </Button>
            )}
          </RevealItem>
        )}
      </RevealSequence>

      {/* Summary Strip */}
      <StaggerGrid
        immediate
        staggerDelay={0.095}
        delayChildren={0.08}
        className="grid grid-cols-1 sm:grid-cols-3 gap-4"
      >
        <StaggerItem>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
            className="group bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between hover:shadow-md hover:border-slate-300/80 transition-shadow h-full"
          >
            <div>
              <p className="text-xs font-semibold text-slate-500">
                {isAdmin ? 'إجمالي المهام' : 'مهامي المسندة'}
              </p>
              <p className="text-2xl font-extrabold text-[#14213D] tabular-nums mt-1">
                <AnimatedNumber value={taskCounts.total} />
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
              <ClipboardCheck size={20} aria-hidden="true" />
            </div>
          </motion.div>
        </StaggerItem>

        <StaggerItem>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
            className="group bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between hover:shadow-md hover:border-slate-300/80 transition-shadow h-full"
          >
            <div>
              <p className="text-xs font-semibold text-slate-500">
                قيد التنفيذ والانتظار
              </p>
              <p className="text-2xl font-extrabold text-amber-700 tabular-nums mt-1">
                <AnimatedNumber value={taskCounts.activeCount} />
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock size={20} aria-hidden="true" />
            </div>
          </motion.div>
        </StaggerItem>

        <StaggerItem>
          <motion.div
            whileHover={{ y: -3 }}
            transition={{ duration: 0.24, ease: EASE_OUT_SMOOTH }}
            className="group bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between hover:shadow-md hover:border-slate-300/80 transition-shadow h-full"
          >
            <div>
              <p className="text-xs font-semibold text-slate-500">تم الإنجاز</p>
              <p className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">
                <AnimatedNumber value={taskCounts.doneCount} />
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 size={20} aria-hidden="true" />
            </div>
          </motion.div>
        </StaggerItem>
      </StaggerGrid>

      {/* Admin View Switcher + Filters */}
      <ScrollReveal immediate delay={0.2} yOffset={12}>
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && (
            <div className="inline-flex rounded-xl bg-[#14213D]/5 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('tasks')}
                className={`relative px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === 'tasks'
                    ? 'text-white'
                    : 'text-slate-600 hover:text-[#14213D]'
                }`}
              >
                {activeTab === 'tasks' && (
                  <motion.span
                    layoutId="tasks-admin-tab"
                    transition={{ duration: 0.26, ease: EASE_OUT_SMOOTH }}
                    className="absolute inset-0 rounded-lg bg-[#14213D] shadow-2xs"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">مهام اللجنة</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('evaluations')}
                className={`relative px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === 'evaluations'
                    ? 'text-white'
                    : 'text-slate-600 hover:text-[#14213D]'
                }`}
              >
                {activeTab === 'evaluations' && (
                  <motion.span
                    layoutId="tasks-admin-tab"
                    transition={{ duration: 0.26, ease: EASE_OUT_SMOOTH }}
                    className="absolute inset-0 rounded-lg bg-[#14213D] shadow-2xs"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">
                  تقييم الأداء والالتزام ({evaluations.length})
                </span>
              </button>
            </div>
          )}

          {activeTab === 'tasks' && (
            <>
              <div className="inline-flex rounded-xl bg-slate-100 p-1">
                {(
                  [
                    { key: 'all', label: 'الكل' },
                    { key: 'in_progress', label: 'قيد التنفيذ' },
                    { key: 'todo', label: 'الانتظار' },
                    { key: 'done', label: 'تم الإنجاز' },
                  ] as const
                ).map((item) => {
                  const active = statusFilter === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setStatusFilter(item.key)}
                      className={`relative px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? 'text-[#14213D]'
                          : 'text-slate-600 hover:text-[#14213D]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="tasks-status-tab"
                          transition={{ duration: 0.26, ease: EASE_OUT_SMOOTH }}
                          className="absolute inset-0 rounded-lg bg-white shadow-2xs"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {isAdmin && (
                <select
                  aria-label="تصفية حسب عضو اللجنة"
                  value={assigneeFilter}
                  onChange={(e) => setAssigneeFilter(e.target.value)}
                  className="h-9 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-[#14213D] focus:outline-none focus:bg-white focus:border-[#2563EB]"
                >
                  <option value="all">كل أعضاء اللجنة</option>
                  {activeMembers.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.fullName}
                    </option>
                  ))}
                </select>
              )}
            </>
          )}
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
            placeholder={
              activeTab === 'evaluations'
                ? 'بحث باسم العضو أو الملاحظات...'
                : 'بحث في عنوان المهمة أو العضو...'
            }
            className="w-full h-9 pr-9 pl-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#2563EB]"
          />
        </div>
      </div>
      </ScrollReveal>

      {/* Tasks List */}
      {activeTab === 'tasks' && (
        <ScrollReveal immediate delay={0.28} yOffset={12}>
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">
              جاري تحميل المهام...
            </div>
          ) : filteredTasks.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <ClipboardCheck
                size={28}
                className="mx-auto text-slate-300"
                aria-hidden="true"
              />
              <p className="text-sm font-bold text-[#14213D]">
                لا توجد مهام مطابقة للعرض حالياً
              </p>
              <p className="text-xs text-slate-500">
                {isAdmin
                  ? 'يمكنك إضافة مهمة جديدة وتوزيعها على أي عضو من فريق اللجنة.'
                  : 'ستظهر هنا أي مهام جديدة تسندها لك إدارة اللجنة.'}
              </p>
            </div>
          ) : (
            <StaggerGrid
              immediate
              staggerDelay={0.085}
              delayChildren={0.06}
              className="divide-y divide-slate-100"
            >
              {filteredTasks.map((task) => {
                const statusMeta = getTaskStatusMeta(task.status);
                const priorityMeta = getPriorityLabel(task.priority);
                const assignee = memberById[task.assignedToUid];
                const courseTitle = task.courseId
                  ? courseTitleMap[task.courseId]
                  : undefined;
                const isBusy = Boolean(busyTaskIds[task.id]);
                const isConfirmingDelete = confirmDeleteId === task.id;

                return (
                  <StaggerItem key={task.id}>
                  <div
                    className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-extrabold ${statusMeta.textClass}`}
                        >
                          {statusMeta.icon}
                          <span>{statusMeta.label}</span>
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className={`text-xs ${priorityMeta.className}`}>
                          {priorityMeta.label}
                        </span>
                        {task.dueDate && (
                          <>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                              <Calendar size={12} aria-hidden="true" />
                              <span>الموعد: {formatArabicDate(task.dueDate)}</span>
                            </span>
                          </>
                        )}
                      </div>

                      <h3 className="text-sm sm:text-base font-extrabold text-[#14213D]">
                        {task.title}
                      </h3>

                      {task.description && (
                        <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
                          {task.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 pt-0.5">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#14213D]">
                          <UserCheck
                            size={13}
                            className="text-[#2563EB]"
                            aria-hidden="true"
                          />
                          <span>
                            المسؤول:{' '}
                            {assignee?.fullName || task.assignedToUid}
                          </span>
                          {assignee && (
                            <span className="text-slate-400 font-normal">
                              ({getRoleArabicLabel(assignee.role)})
                            </span>
                          )}
                        </span>

                        {courseTitle && (
                          <>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-semibold text-[#7C3AED]">
                              {courseTitle}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {isAdmin ? (
                        <>
                          <select
                            aria-label={`تغيير حالة مهمة ${task.title}`}
                            disabled={isBusy}
                            value={task.status}
                            onChange={(e) =>
                              handleStatusChange(
                                task,
                                e.target.value as TaskStatus
                              )
                            }
                            className="h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#14213D] focus:outline-none focus:border-[#2563EB] disabled:opacity-50 cursor-pointer"
                          >
                            <option value="todo">قائمة الانتظار</option>
                            <option value="in_progress">قيد التنفيذ</option>
                            <option value="done">تم الإنجاز</option>
                          </select>

                          {isConfirmingDelete ? (
                            <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 rounded-xl px-2.5 py-1">
                              <span className="text-[11px] font-bold text-rose-800">
                                حذف؟
                              </span>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteTask(task)}
                                className="px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 cursor-pointer"
                              >
                                نعم
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 text-[11px] font-bold cursor-pointer"
                              >
                                لا
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(task.id)}
                              aria-label={`حذف مهمة ${task.title}`}
                              className="h-9 w-9 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-rose-600 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </>
                      ) : (
                        <>
                          {task.status === 'todo' && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isBusy}
                              onClick={() =>
                                handleStatusChange(task, 'in_progress')
                              }
                            >
                              بدء التنفيذ
                            </Button>
                          )}
                          {task.status !== 'done' ? (
                            <Button
                              type="button"
                              variant="primary"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(task, 'done')}
                            >
                              <CheckCircle2 size={14} aria-hidden="true" />
                              <span>تم الإنجاز</span>
                            </Button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleStatusChange(task, 'in_progress')
                              }
                              className="h-8 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-600 cursor-pointer disabled:opacity-50"
                            >
                              إعادة فتح للمراجعة
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                  </StaggerItem>
                );
              })}
            </StaggerGrid>
          )}
        </div>
        </ScrollReveal>
      )}

      {/* Admin-Only Internal Evaluations View */}
      {isAdmin && activeTab === 'evaluations' && (
        <ScrollReveal immediate delay={0.14} yOffset={12}>
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">
              جاري تحميل سجل التقييمات...
            </div>
          ) : filteredEvaluations.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Star
                size={28}
                className="mx-auto text-slate-300"
                aria-hidden="true"
              />
              <p className="text-sm font-bold text-[#14213D]">
                لا توجد تقييمات مسجلة بعد
              </p>
              <p className="text-xs text-slate-500">
                هذه المساحة سرية للإدارة العليا لمتابعة أداء والتزام أعضاء
                اللجنة.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold text-slate-500">
                    <th className="py-3.5 px-4">عضو اللجنة</th>
                    <th className="py-3.5 px-4">النطاق / البرنامج</th>
                    <th className="py-3.5 px-4">درجة الالتزام والأداء</th>
                    <th className="py-3.5 px-4">ملاحظات الإدارة</th>
                    <th className="py-3.5 px-4">تاريخ التقييم</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {filteredEvaluations.map((ev) => {
                    const member = memberById[ev.memberUid];
                    const courseTitle = ev.courseId
                      ? courseTitleMap[ev.courseId] || ev.courseId
                      : 'الالتزام العام باللجنة';
                    const evaluator = memberById[ev.evaluatorUid];

                    return (
                      <tr
                        key={ev.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3.5 px-4 align-middle">
                          <p className="font-bold text-[#14213D]">
                            {member?.fullName || ev.memberUid}
                          </p>
                          {member && (
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {getRoleArabicLabel(member.role)} ·{' '}
                              {member.roleTitle}
                            </p>
                          )}
                        </td>

                        <td className="py-3.5 px-4 align-middle font-semibold text-slate-700">
                          {courseTitle}
                        </td>

                        <td className="py-3.5 px-4 align-middle">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-extrabold tabular-nums ${getScoreColorClass(
                              ev.score
                            )}`}
                          >
                            {ev.score} / 100
                          </span>
                        </td>

                        <td className="py-3.5 px-4 align-middle text-xs text-slate-600 max-w-sm leading-relaxed">
                          {ev.notes || '—'}
                        </td>

                        <td className="py-3.5 px-4 align-middle text-xs text-slate-500">
                          <p>{formatArabicDate(ev.createdAt)}</p>
                          {evaluator && (
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              بواسطة: {evaluator.fullName}
                            </p>
                          )}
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
      )}

      {/* Admin-Only Create Task Modal */}
      <AnimatePresence>
        {isAdmin && taskModalOpen && (
          <div
            dir="rtl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-task-title"
            className="fixed inset-0 z-50 flex justify-end"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-slate-900/55 backdrop-blur-[1px]"
              onClick={() => {
                if (!taskSaving) setTaskModalOpen(false);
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
                  id="create-task-title"
                  className="text-base sm:text-lg font-extrabold"
                >
                  إضافة وتوزيع مهمة جديدة
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  تصل المهمة فوراً إلى حساب العضو المختار دون ظهورها للطلاب.
                </p>
              </div>
              <button
                type="button"
                disabled={taskSaving}
                onClick={() => setTaskModalOpen(false)}
                aria-label="إغلاق النافذة"
                className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleCreateTask}
              className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
            >
              {taskError && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800 flex items-start gap-2"
                >
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{taskError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="task-title-input"
                  className="block text-xs font-bold text-[#14213D]"
                >
                  عنوان المهمة
                </label>
                <input
                  id="task-title-input"
                  type="text"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="مثال: متابعة إضافة طلاب الدفعة الجديدة لجروب الواتساب"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="task-assignee-select"
                  className="block text-xs font-bold text-[#14213D]"
                >
                  إسناد المهمة إلى
                </label>
                <select
                  id="task-assignee-select"
                  value={taskAssignee}
                  onChange={(e) => setTaskAssignee(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold text-[#14213D] focus:outline-none focus:bg-white focus:border-[#2563EB]"
                >
                  {activeMembers.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.fullName} — {getRoleArabicLabel(member.role)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="task-priority-select"
                    className="block text-xs font-bold text-[#14213D]"
                  >
                    الأولوية
                  </label>
                  <select
                    id="task-priority-select"
                    value={taskPriority}
                    onChange={(e) =>
                      setTaskPriority(e.target.value as TaskPriority)
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold text-[#14213D] focus:outline-none focus:bg-white focus:border-[#2563EB]"
                  >
                    <option value="high">أولوية عالية</option>
                    <option value="medium">أولوية متوسطة</option>
                    <option value="low">أولوية عادية</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="task-due-input"
                    className="block text-xs font-bold text-[#14213D]"
                  >
                    تاريخ الاستحقاق (اختياري)
                  </label>
                  <input
                    id="task-due-input"
                    type="date"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="task-course-select"
                  className="block text-xs font-bold text-[#14213D]"
                >
                  ربط بكورس أو ورشة (اختياري)
                </label>
                <select
                  id="task-course-select"
                  value={taskCourseId}
                  onChange={(e) => setTaskCourseId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold text-[#14213D] focus:outline-none focus:bg-white focus:border-[#2563EB]"
                >
                  <option value="">مهمة عامة للجنة</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="task-desc-input"
                  className="block text-xs font-bold text-[#14213D]"
                >
                  تفاصيل المهمة (اختياري)
                </label>
                <textarea
                  id="task-desc-input"
                  rows={3}
                  value={taskDescription}
                  onChange={(e) => setTaskDescription(e.target.value)}
                  placeholder="أضف تعليمات مختصرة أو خطوات مطلوبة لتنفيذ المهمة..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </form>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={taskSaving}
                onClick={() => setTaskModalOpen(false)}
              >
                إلغاء
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                disabled={taskSaving}
                onClick={(e) => {
                  const form = (
                    e.currentTarget.closest(
                      '[role="dialog"]'
                    ) as HTMLElement | null
                  )?.querySelector('form');
                  form?.requestSubmit();
                }}
              >
                {taskSaving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>جاري الحفظ...</span>
                  </>
                ) : (
                  <>
                    <Plus size={16} />
                    <span>إسناد المهمة</span>
                  </>
                )}
              </Button>
            </div>
          </motion.div>
        </div>
        )}
      </AnimatePresence>

      {/* Admin-Only Record Evaluation Modal */}
      <AnimatePresence>
        {isAdmin && evalModalOpen && (
          <div
            dir="rtl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-eval-title"
            className="fixed inset-0 z-50 flex justify-end"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-slate-900/55 backdrop-blur-[1px]"
              onClick={() => {
                if (!evalSaving) setEvalModalOpen(false);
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
                  id="create-eval-title"
                  className="text-base sm:text-lg font-extrabold"
                >
                  تسجيل تقييم أداء والتزام
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  سجل داخلي خاص بالإدارة العليا ولا يظهر للطلاب أو الأعضاء.
                </p>
              </div>
              <button
                type="button"
                disabled={evalSaving}
                onClick={() => setEvalModalOpen(false)}
                aria-label="إغلاق النافذة"
                className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={handleCreateEvaluation}
              className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
            >
              {evalError && (
                <div
                  role="alert"
                  className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800 flex items-start gap-2"
                >
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{evalError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="eval-member-select"
                  className="block text-xs font-bold text-[#14213D]"
                >
                  عضو اللجنة
                </label>
                <select
                  id="eval-member-select"
                  value={evalMemberUid}
                  onChange={(e) => setEvalMemberUid(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold text-[#14213D] focus:outline-none focus:bg-white focus:border-[#2563EB]"
                >
                  {activeMembers.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.fullName} — {getRoleArabicLabel(member.role)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="eval-score-input"
                    className="block text-xs font-bold text-[#14213D]"
                  >
                    الدرجة (من 100)
                  </label>
                  <input
                    id="eval-score-input"
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={evalScore}
                    onChange={(e) =>
                      setEvalScore(
                        Math.max(0, Math.min(100, Number(e.target.value) || 0))
                      )
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm font-extrabold tabular-nums focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="eval-course-select"
                    className="block text-xs font-bold text-[#14213D]"
                  >
                    البرنامج المرتبط (اختياري)
                  </label>
                  <select
                    id="eval-course-select"
                    value={evalCourseId}
                    onChange={(e) => setEvalCourseId(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold text-[#14213D] focus:outline-none focus:bg-white focus:border-[#2563EB]"
                  >
                    <option value="">الالتزام العام</option>
                    {courses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="eval-notes-input"
                  className="block text-xs font-bold text-[#14213D]"
                >
                  ملاحظات التقييم والالتزام
                </label>
                <textarea
                  id="eval-notes-input"
                  rows={4}
                  value={evalNotes}
                  onChange={(e) => setEvalNotes(e.target.value)}
                  placeholder="اكتب تقييم الإدارة حول الالتزام بالمواعيد وجودة الأداء..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </form>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={evalSaving}
                onClick={() => setEvalModalOpen(false)}
              >
                إلغاء
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                disabled={evalSaving}
                onClick={(e) => {
                  const form = (
                    e.currentTarget.closest(
                      '[role="dialog"]'
                    ) as HTMLElement | null
                  )?.querySelector('form');
                  form?.requestSubmit();
                }}
              >
                {evalSaving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>جاري الحفظ...</span>
                  </>
                ) : (
                  <>
                    <Star size={16} />
                    <span>حفظ التقييم</span>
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
