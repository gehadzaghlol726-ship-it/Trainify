import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Info, X } from 'lucide-react';
import { EASE_OUT_SMOOTH, PageTransition } from './components/ui/MotionPrimitives';
import { COURSES_DATA } from './data/courses';
import { useAuth } from './auth/AuthContext';
import { getRoleArabicLabel } from './auth/googleAuth';
import {
  DashboardSectionId,
  isDashboardAllowedRole,
  ROLE_PREVIEW_PRESETS,
  StaffDashboardRole,
} from './auth/rolePermissions';
import {
  ensureSeedCatalogInFirestore,
  getCoursesAndWorkshops,
  getDashboardTotalRegistrationsCount,
  getStudentCertificates,
  getStudentEnrollments,
  subscribeToStudentEnrollments,
} from './db/queries';
import { Course } from './types/course';
import {
  CertificateRecord,
  EnrollmentRecord,
  EnrollmentStatus,
} from './types/database';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import {
  CategoryFilterValue,
  CoursesSection,
  StatusFilterValue,
} from './components/CoursesSection';
import { CategoriesSection } from './components/CategoriesSection';
import { HowToRegisterSection } from './components/HowToRegisterSection';
import { CoursesPage } from './pages/CoursesPage';
import { CourseDetailPage } from './pages/CourseDetailPage';
import { LoginPage } from './pages/LoginPage';
import { StudentPage } from './pages/StudentPage';
import { DashboardGuard } from './components/dashboard/DashboardGuard';
import { DashboardLayout } from './components/dashboard/DashboardLayout';
import { DashboardHomePage } from './pages/DashboardHomePage';
import { DashboardCoursesPage } from './pages/DashboardCoursesPage';
import { DashboardRegistrationsPage } from './pages/DashboardRegistrationsPage';
import { DashboardAttendancePage } from './pages/DashboardAttendancePage';
import { DashboardCertificatesPage } from './pages/DashboardCertificatesPage';
import { DashboardTasksPage } from './pages/DashboardTasksPage';
import { DashboardTeamPage } from './pages/DashboardTeamPage';
import { DashboardHsePage } from './pages/DashboardHsePage';
import { DashboardPlaceholderPage } from './pages/DashboardPlaceholderPage';

type RouteState =
  | { page: 'home' }
  | { page: 'courses' }
  | { page: 'course-detail'; courseId: string }
  | { page: 'login' }
  | { page: 'student' }
  | { page: 'dashboard'; section: DashboardSectionId };

const DASHBOARD_SUBROUTE_MAP: Record<string, DashboardSectionId> = {
  '/dashboard': 'overview',
  '/dashboard/courses': 'courses',
  '/dashboard/registrations': 'registrations',
  '/dashboard/attendance': 'attendance',
  '/dashboard/certificates': 'certificates',
  '/dashboard/tasks': 'tasks',
  '/dashboard/team': 'team',
  '/dashboard/hse': 'hse',
};

function parseRouteFromLocation(): RouteState {
  if (typeof window === 'undefined') return { page: 'home' };
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';

  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) {
    const matchedSection = DASHBOARD_SUBROUTE_MAP[pathname] ?? 'overview';
    return { page: 'dashboard', section: matchedSection };
  }

  if (pathname === '/login') {
    return { page: 'login' };
  }

  if (pathname === '/student') {
    return { page: 'student' };
  }

  if (pathname === '/courses') {
    return { page: 'courses' };
  }

  if (pathname.startsWith('/courses/')) {
    const courseId = decodeURIComponent(pathname.slice('/courses/'.length));
    if (courseId) {
      return { page: 'course-detail', courseId };
    }
    return { page: 'courses' };
  }

  return { page: 'home' };
}

function getCategoryFromUrl(): CategoryFilterValue {
  if (typeof window === 'undefined') return 'all';
  const params = new URLSearchParams(window.location.search);
  const category = params.get('category');
  if (
    category === 'course' ||
    category === 'workshop' ||
    category === 'tech-engineering'
  ) {
    return category;
  }
  return 'all';
}

function getQueryFromUrl(): string {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  return params.get('q') || '';
}

function getPendingCourseFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  return params.get('course');
}

export default function App() {
  const { session, authReady, firebaseUid, emailVerified, logout } = useAuth();
  const [courses, setCourses] = useState<Course[]>(COURSES_DATA);
  const [studentEnrollments, setStudentEnrollments] = useState<
    EnrollmentRecord[]
  >([]);
  const [studentCertificates, setStudentCertificates] = useState<
    CertificateRecord[]
  >([]);
  const [dashboardRegistrationsCount, setDashboardRegistrationsCount] =
    useState<number>(0);
  const [dashboardPreviewRole, setDashboardPreviewRole] =
    useState<StaffDashboardRole | null>(null);
  const [dashboardSearchQuery, setDashboardSearchQuery] = useState<string>('');
  const [pendingCourseId, setPendingCourseId] = useState<string | null>(
    getPendingCourseFromUrl
  );
  const [route, setRoute] = useState<RouteState>(parseRouteFromLocation);
  const [searchQuery, setSearchQuery] = useState<string>(getQueryFromUrl);
  const [categoryFilter, setCategoryFilter] =
    useState<CategoryFilterValue>(getCategoryFromUrl);
  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>('all');
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const refreshCourses = () => {
      void getCoursesAndWorkshops().then((data) => {
        if (active) {
          setCourses(data);
        }
      });
    };

    refreshCourses();

    const handleFocusOrVisible = () => {
      if (
        typeof document === 'undefined' ||
        document.visibilityState === 'visible'
      ) {
        refreshCourses();
      }
    };

    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);

    return () => {
      active = false;
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [route.page]);

  // Idempotently ensure core catalog docs exist in Firestore once verified Admin is active
  useEffect(() => {
    if (
      authReady &&
      firebaseUid &&
      emailVerified &&
      session?.user.role === 'admin'
    ) {
      void ensureSeedCatalogInFirestore();
    }
  }, [authReady, firebaseUid, emailVerified, session?.user.role]);

  // Reset preview role whenever user session changes
  useEffect(() => {
    setDashboardPreviewRole(null);
  }, [session?.user?.uid, session?.user?.role]);

  // Load & live-subscribe student enrollments & certificates once auth hydrates and on tab focus
  useEffect(() => {
    const studentUid = session?.user?.uid;
    if (!studentUid) {
      setStudentEnrollments([]);
      setStudentCertificates([]);
      setDashboardRegistrationsCount(0);
      return;
    }

    let active = true;

    const refreshStudentData = () => {
      void Promise.all([
        getStudentEnrollments(studentUid, session.user),
        getStudentCertificates(studentUid),
      ]).then(([enrollments, certs]) => {
        if (!active) return;
        setStudentEnrollments(enrollments);
        setStudentCertificates(certs);
      });
    };

    refreshStudentData();

    let unsubscribeEnrollments: (() => void) | null = null;
    if (authReady && firebaseUid === studentUid) {
      unsubscribeEnrollments = subscribeToStudentEnrollments(
        studentUid,
        (liveEnrollments) => {
          if (active) {
            setStudentEnrollments(liveEnrollments);
          }
        }
      );
    }

    const handleFocusOrVisible = () => {
      if (
        typeof document === 'undefined' ||
        document.visibilityState === 'visible'
      ) {
        refreshStudentData();
      }
    };

    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);

    return () => {
      active = false;
      unsubscribeEnrollments?.();
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [session?.user?.uid, route.page, authReady, firebaseUid]);

  const effectiveDashboardRole: StaffDashboardRole | null = useMemo(() => {
    if (!session || !isDashboardAllowedRole(session.user.role)) return null;
    if (session.user.role === 'admin' && dashboardPreviewRole) {
      return dashboardPreviewRole;
    }
    return session.user.role;
  }, [session, dashboardPreviewRole]);

  // Load aggregate registration count for Dashboard KPI card (Admin & Support only)
  useEffect(() => {
    if (!effectiveDashboardRole) {
      setDashboardRegistrationsCount(0);
      return;
    }
    let active = true;
    void getDashboardTotalRegistrationsCount(effectiveDashboardRole).then(
      (count) => {
        if (active) {
          setDashboardRegistrationsCount(count);
        }
      }
    );
    return () => {
      active = false;
    };
  }, [effectiveDashboardRole, studentEnrollments.length, authReady, firebaseUid]);

  // Route Guard: protect /student & /dashboard* strictly
  useEffect(() => {
    if (route.page === 'student' && !session) {
      window.history.replaceState({}, '', '/login');
      setRoute({ page: 'login' });
      setNoticeMessage('يرجى تسجيل الدخول بحساب جوجل للوصول إلى بوابة الطالب.');
      return;
    }

    if (route.page === 'dashboard') {
      if (!session) {
        window.history.replaceState({}, '', '/login');
        setRoute({ page: 'login' });
        setNoticeMessage(
          'يرجى تسجيل الدخول بحساب أحد أعضاء اللجنة للوصول إلى لوحة الإدارة.'
        );
        return;
      }

      if (session.user.role === 'student') {
        window.history.replaceState({}, '', '/student');
        setRoute({ page: 'student' });
        setNoticeMessage(
          'غير مسموح بدخول الطلاب إلى لوحة الإدارة. تم توجيهك إلى بوابة الطالب.'
        );
      }
    }
  }, [route.page, session]);

  useEffect(() => {
    if (!noticeMessage) return;
    const timer = window.setTimeout(() => setNoticeMessage(null), 4500);
    return () => window.clearTimeout(timer);
  }, [noticeMessage]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      setRoute(parseRouteFromLocation());
      setCategoryFilter(getCategoryFromUrl());
      setSearchQuery(getQueryFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const filteredCourses = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return courses.filter((course) => {
      const matchesCategory =
        categoryFilter === 'all' ||
        (categoryFilter === 'course' && course.category === 'course') ||
        (categoryFilter === 'workshop' && course.category === 'workshop') ||
        (categoryFilter === 'tech-engineering' &&
          (course.track === 'tech' || course.track === 'engineering'));

      const matchesStatus =
        statusFilter === 'all' || course.statusType === statusFilter;

      const matchesQuery =
        query === '' ||
        course.title.toLowerCase().includes(query) ||
        course.description.toLowerCase().includes(query) ||
        course.instructors.toLowerCase().includes(query) ||
        course.categoryLabel.toLowerCase().includes(query) ||
        course.lecturesStatus.toLowerCase().includes(query) ||
        course.schedule.toLowerCase().includes(query);

      return matchesCategory && matchesStatus && matchesQuery;
    });
  }, [courses, searchQuery, categoryFilter, statusFilter]);

  const enrollmentStatusMap = useMemo(() => {
    const map: Record<string, EnrollmentStatus> = {};
    for (const item of studentEnrollments) {
      map[item.courseId] = item.status;
    }
    return map;
  }, [studentEnrollments]);

  const navigateTo = (url: string, nextRoute: RouteState, scrollTop = true) => {
    window.history.pushState({}, '', url);
    setRoute(nextRoute);
    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleNavigateHome = (e: React.MouseEvent) => {
    e.preventDefault();
    setCategoryFilter('all');
    setStatusFilter('all');
    setSearchQuery('');
    navigateTo('/', { page: 'home' }, true);
  };

  const handleNavigateCourses = (
    e: React.MouseEvent,
    filter: CategoryFilterValue = 'all',
    href?: string
  ) => {
    e.preventDefault();
    setCategoryFilter(filter);
    const targetUrl =
      href || (filter === 'all' ? '/courses' : `/courses?category=${filter}`);
    navigateTo(targetUrl, { page: 'courses' }, true);
  };

  const handleNavigateCourseDetail = (courseId: string) => {
    navigateTo(
      `/courses/${encodeURIComponent(courseId)}`,
      { page: 'course-detail', courseId },
      true
    );
  };

  const handleHeroSearchSubmit = () => {
    const q = searchQuery.trim();
    const targetUrl = q
      ? `/courses?q=${encodeURIComponent(q)}`
      : '/courses';
    navigateTo(targetUrl, { page: 'courses' }, true);
  };

  const handleCategoryChange = (value: CategoryFilterValue) => {
    setCategoryFilter(value);
    if (route.page === 'courses') {
      const params = new URLSearchParams();
      if (value !== 'all') params.set('category', value);
      if (searchQuery.trim()) params.set('q', searchQuery.trim());
      const queryString = params.toString();
      window.history.pushState(
        {},
        '',
        queryString ? `/courses?${queryString}` : '/courses'
      );
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setStatusFilter('all');
    if (route.page === 'courses') {
      window.history.pushState({}, '', '/courses');
    } else {
      window.history.pushState({}, '', '/');
    }
  };

  const handleLoginClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setPendingCourseId(null);
    navigateTo('/login', { page: 'login' }, true);
  };

  const handleNavigateToLoginForCourse = (courseId: string) => {
    setPendingCourseId(courseId);
    navigateTo(
      `/login?course=${encodeURIComponent(courseId)}`,
      { page: 'login' },
      true
    );
  };

  const handleProtectedRouteClick = (
    e: React.MouseEvent,
    targetPath: '/student' | '/dashboard'
  ) => {
    e.preventDefault();
    if (!session) {
      navigateTo('/login', { page: 'login' }, true);
      setNoticeMessage(
        targetPath === '/dashboard'
          ? 'يرجى تسجيل الدخول بحساب أحد أعضاء اللجنة للوصول إلى لوحة الإدارة.'
          : 'يرجى تسجيل الدخول بحساب جوجل للوصول إلى بوابة الطالب.'
      );
      return;
    }

    if (targetPath === '/student') {
      navigateTo('/student', { page: 'student' }, true);
      return;
    }

    if (!isDashboardAllowedRole(session.user.role)) {
      navigateTo('/student', { page: 'student' }, true);
      setNoticeMessage(
        'غير مسموح بدخول الطلاب إلى لوحة الإدارة. تم توجيهك إلى بوابة الطالب.'
      );
      return;
    }

    navigateTo('/dashboard', { page: 'dashboard', section: 'overview' }, true);
  };

  const handleNavigateDashboardSection = (
    section: DashboardSectionId,
    path: string
  ) => {
    navigateTo(path, { page: 'dashboard', section }, true);
  };

  const handleEnrollmentCreated = (enrollment: EnrollmentRecord) => {
    setStudentEnrollments((prev) => [
      enrollment,
      ...prev.filter((item) => item.courseId !== enrollment.courseId),
    ]);
  };

  const handleLogout = () => {
    void logout().then(() => {
      setDashboardPreviewRole(null);
      setNoticeMessage('تم تسجيل الخروج بنجاح.');
      if (route.page === 'student' || route.page === 'dashboard') {
        navigateTo('/', { page: 'home' }, true);
      }
    });
  };

  const handleScrollToSection = (e: React.MouseEvent, sectionId: string) => {
    e.preventDefault();
    if (route.page !== 'home') {
      navigateTo('/', { page: 'home' }, false);
      window.setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
      return;
    }
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const activeCourse =
    route.page === 'course-detail'
      ? courses.find((c) => c.id === route.courseId)
      : undefined;

  const activeCourseEnrollment = activeCourse
    ? studentEnrollments.find((item) => item.courseId === activeCourse.id)
    : undefined;

  const pendingCourse = pendingCourseId
    ? courses.find((c) => c.id === pendingCourseId)
    : undefined;

  // Dedicated Dashboard Workspace (renders without public Header/Footer)
  if (route.page === 'dashboard') {
    const isAdminUser = session?.user.role === 'admin';
    const activePreset =
      isAdminUser && dashboardPreviewRole
        ? ROLE_PREVIEW_PRESETS[dashboardPreviewRole]
        : null;
    const displayUserName =
      activePreset?.fullName || session?.user.fullName || '';
    const displayUserTitle =
      activePreset?.title ||
      session?.user.title ||
      (effectiveDashboardRole
        ? getRoleArabicLabel(effectiveDashboardRole)
        : '');

    return (
      <>
        <DashboardGuard
          user={session?.user ?? null}
          effectiveRole={effectiveDashboardRole}
          section={route.section}
          onRedirectToLogin={() => {
            window.history.replaceState({}, '', '/login');
            setRoute({ page: 'login' });
          }}
          onRedirectToStudent={() => {
            window.history.replaceState({}, '', '/student');
            setRoute({ page: 'student' });
          }}
          onBackToOverview={() =>
            handleNavigateDashboardSection('overview', '/dashboard')
          }
        >
          {effectiveDashboardRole && (
            <DashboardLayout
              activeSection={route.section}
              displayUserName={displayUserName}
              displayUserTitle={displayUserTitle}
              effectiveRole={effectiveDashboardRole}
              isAdminUser={Boolean(isAdminUser)}
              previewRole={dashboardPreviewRole}
              searchQuery={dashboardSearchQuery}
              onSearchChange={setDashboardSearchQuery}
              onPreviewRoleChange={(nextPreview) => {
                setDashboardPreviewRole(nextPreview);
                handleNavigateDashboardSection('overview', '/dashboard');
              }}
              onNavigateSection={handleNavigateDashboardSection}
              onNavigatePublicSite={handleNavigateHome}
              onLogout={handleLogout}
            >
              {route.section === 'overview' ? (
                <DashboardHomePage
                  courses={courses}
                  effectiveRole={effectiveDashboardRole}
                  displayUserName={displayUserName}
                  totalRegistrationsCount={dashboardRegistrationsCount}
                  searchQuery={dashboardSearchQuery}
                  onNavigateSection={handleNavigateDashboardSection}
                />
              ) : route.section === 'courses' ? (
                <DashboardCoursesPage
                  courses={courses}
                  effectiveRole={effectiveDashboardRole}
                  displayUserName={displayUserName}
                  userUid={
                    dashboardPreviewRole ? undefined : session?.user.uid
                  }
                  searchQuery={dashboardSearchQuery}
                  onSearchChange={setDashboardSearchQuery}
                  onCoursesUpdated={setCourses}
                  onNotify={setNoticeMessage}
                />
              ) : route.section === 'registrations' ? (
                <DashboardRegistrationsPage
                  courses={courses}
                  effectiveRole={effectiveDashboardRole}
                  actorUid={session?.user.uid}
                  searchQuery={dashboardSearchQuery}
                  onSearchChange={setDashboardSearchQuery}
                  onEnrollmentsChanged={(allEnrollments) => {
                    setDashboardRegistrationsCount(allEnrollments.length);
                    if (session?.user?.uid) {
                      void getStudentEnrollments(
                        session.user.uid,
                        session.user
                      ).then(setStudentEnrollments);
                    }
                  }}
                  onNotify={setNoticeMessage}
                />
              ) : route.section === 'attendance' ? (
                <DashboardAttendancePage
                  courses={courses}
                  effectiveRole={effectiveDashboardRole}
                  displayUserName={displayUserName}
                  userUid={
                    dashboardPreviewRole ? undefined : session?.user.uid
                  }
                  actorUid={session?.user.uid}
                  searchQuery={dashboardSearchQuery}
                  onNavigateRegistrations={() =>
                    handleNavigateDashboardSection(
                      'registrations',
                      '/dashboard/registrations'
                    )
                  }
                  onNotify={setNoticeMessage}
                />
              ) : route.section === 'certificates' ? (
                <DashboardCertificatesPage
                  courses={courses}
                  issuerUid={session?.user.uid}
                  issuerName={displayUserName || 'إدارة لجنة التدريب والتطوير'}
                  searchQuery={dashboardSearchQuery}
                  onSearchChange={setDashboardSearchQuery}
                  onCertificatesChanged={() => {
                    if (session?.user?.uid) {
                      void getStudentCertificates(session.user.uid).then(
                        setStudentCertificates
                      );
                    }
                  }}
                  onNotify={setNoticeMessage}
                />
              ) : route.section === 'tasks' ? (
                <DashboardTasksPage
                  courses={courses}
                  effectiveRole={effectiveDashboardRole}
                  displayUserName={displayUserName}
                  userEmail={
                    dashboardPreviewRole ? undefined : session?.user.email
                  }
                  userUid={
                    dashboardPreviewRole ? undefined : session?.user.uid
                  }
                  actorUid={session?.user.uid}
                  searchQuery={dashboardSearchQuery}
                  onSearchChange={setDashboardSearchQuery}
                  onNotify={setNoticeMessage}
                />
              ) : route.section === 'team' ? (
                <DashboardTeamPage
                  searchQuery={dashboardSearchQuery}
                  onSearchChange={setDashboardSearchQuery}
                  onNotify={setNoticeMessage}
                />
              ) : route.section === 'hse' ? (
                <DashboardHsePage
                  onBackToOverview={() =>
                    handleNavigateDashboardSection('overview', '/dashboard')
                  }
                />
              ) : (
                <DashboardPlaceholderPage
                  section={route.section}
                  effectiveRole={effectiveDashboardRole}
                  onBackToOverview={() =>
                    handleNavigateDashboardSection('overview', '/dashboard')
                  }
                />
              )}
            </DashboardLayout>
          )}
        </DashboardGuard>

        <AnimatePresence>
          {noticeMessage && (
            <motion.div
              key="dashboard-toast"
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.26, ease: EASE_OUT_SMOOTH }}
              className="fixed bottom-5 left-5 z-50 max-w-sm bg-[#0B1E49] text-white px-4 py-3.5 rounded-xl shadow-lg border border-[#6C4CE0]/50 flex items-start gap-3"
            >
              <Info
                size={18}
                className="text-[#F5B841] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p className="text-xs sm:text-sm leading-relaxed flex-1">
                {noticeMessage}
              </p>
              <button
                type="button"
                onClick={() => setNoticeMessage(null)}
                aria-label="إغلاق التنبيه"
                className="p-1 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#DCE3F7] text-[#0B1E49]">
      <Header
        activePage={route.page}
        currentUser={session?.user ?? null}
        onNavigateHome={handleNavigateHome}
        onNavigateCourses={(e) => handleNavigateCourses(e, 'all', '/courses')}
        onLoginClick={handleLoginClick}
        onNavigateProtectedRoute={handleProtectedRouteClick}
        onLogout={handleLogout}
      />

      <main className="flex-1">
        <AnimatePresence mode="wait">
          {route.page === 'home' && (
            <PageTransition key="page-home">
              <HeroSection
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onSearchSubmit={handleHeroSearchSubmit}
                onExploreClick={(e) =>
                  handleNavigateCourses(e, 'all', '/courses')
                }
              />

              <CoursesSection
                courses={filteredCourses}
                enrollmentStatusMap={session ? enrollmentStatusMap : undefined}
                searchQuery={searchQuery}
                categoryFilter={categoryFilter}
                statusFilter={statusFilter}
                onCategoryChange={handleCategoryChange}
                onStatusChange={setStatusFilter}
                onResetFilters={handleResetFilters}
                onNavigateCourse={handleNavigateCourseDetail}
                onViewAllCourses={(e) =>
                  handleNavigateCourses(e, 'all', '/courses')
                }
              />

              <CategoriesSection
                onSelectCategory={(e, filterKey, href) =>
                  handleNavigateCourses(e, filterKey, href)
                }
              />

              <HowToRegisterSection />
            </PageTransition>
          )}

          {route.page === 'courses' && (
            <PageTransition key="page-courses">
              <CoursesPage
                courses={filteredCourses}
                enrollmentStatusMap={session ? enrollmentStatusMap : undefined}
                totalCount={courses.length}
                searchQuery={searchQuery}
                categoryFilter={categoryFilter}
                statusFilter={statusFilter}
                onSearchChange={setSearchQuery}
                onCategoryChange={handleCategoryChange}
                onStatusChange={setStatusFilter}
                onResetFilters={handleResetFilters}
                onNavigateHome={handleNavigateHome}
                onNavigateCourse={handleNavigateCourseDetail}
              />
            </PageTransition>
          )}

          {route.page === 'course-detail' && (
            <PageTransition key={`page-course-${route.courseId}`}>
              <CourseDetailPage
                course={activeCourse}
                existingEnrollment={activeCourseEnrollment}
                onNavigateHome={handleNavigateHome}
                onNavigateCourses={(e) =>
                  handleNavigateCourses(e, 'all', '/courses')
                }
                onNavigateToLogin={handleNavigateToLoginForCourse}
                onNavigateToStudent={(e) =>
                  handleProtectedRouteClick(e, '/student')
                }
                onEnrollmentCreated={handleEnrollmentCreated}
              />
            </PageTransition>
          )}

          {route.page === 'login' && (
            <PageTransition key="page-login">
              <LoginPage
                pendingCourse={pendingCourse}
                onNavigateHome={handleNavigateHome}
                onNavigateCourses={(e) =>
                  handleNavigateCourses(e, 'all', '/courses')
                }
                onNavigateCourseDetail={(courseId) => {
                  setPendingCourseId(null);
                  handleNavigateCourseDetail(courseId);
                }}
                onNavigateProtectedRoute={handleProtectedRouteClick}
              />
            </PageTransition>
          )}

          {route.page === 'student' && session && (
            <PageTransition key="page-student">
              <StudentPage
                courses={courses}
                enrollments={studentEnrollments}
                certificates={studentCertificates}
                onNavigateHome={handleNavigateHome}
                onNavigateCourses={(e) =>
                  handleNavigateCourses(e, 'all', '/courses')
                }
                onNavigateCourse={handleNavigateCourseDetail}
              />
            </PageTransition>
          )}
        </AnimatePresence>
      </main>

      <Footer
        onNavigateHome={handleNavigateHome}
        onNavigateCategory={(e, filter) =>
          handleNavigateCourses(
            e,
            filter,
            filter === 'all' ? '/courses' : `/courses?category=${filter}`
          )
        }
        onScrollToSection={handleScrollToSection}
      />

      {/* Non-intrusive Toast Notification */}
      <AnimatePresence>
        {noticeMessage && (
          <motion.div
            key="public-toast"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.26, ease: EASE_OUT_SMOOTH }}
            className="fixed bottom-5 left-5 z-50 max-w-sm bg-[#0B1E49] text-white px-4 py-3.5 rounded-xl shadow-lg border border-[#6C4CE0]/50 flex items-start gap-3"
          >
            <Info
              size={18}
              className="text-[#F5B841] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="text-xs sm:text-sm leading-relaxed flex-1">
              {noticeMessage}
            </p>
            <button
              type="button"
              onClick={() => setNoticeMessage(null)}
              aria-label="إغلاق التنبيه"
              className="p-1 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
