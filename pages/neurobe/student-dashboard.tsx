import React, { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/router';
import { useDispatch } from 'react-redux';
import { setPageTitle } from '@/store/themeConfigSlice';
import PrivateRouter from '@/hook/privateRouter';
import Models from '@/imports/models.import';
import PageHeader from '@/components/common-components/PageHeader';
import StatTabCard from '@/components/academic-setup/StatTabCard';
import StyledSelect from '@/components/academic-admin/StyledSelect';

// Icons
import {
  Calendar,
  Clock,
  BookOpen,
  CheckCircle2,
  Award,
  Zap,
  Eye,
  X,
  Search,
  RefreshCw,
  AlertCircle,
  FileText,
  Layers,
  ArrowRight,
  Filter,
  GraduationCap,
  Sparkles,
} from 'lucide-react';

interface StudentInfo {
  id: string;
  enrollment_number: string;
  register_number: string;
  user_id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  department_id?: number;
  department_name?: string;
  programme_id?: number;
  programme_name?: string;
  batch_id?: number;
  batch_name?: string;
  semester?: number;
}

interface EnrolledCourse {
  course_id: number;
  course_instance_id?: number;
  course_code: string;
  course_name: string;
  instance_name?: string;
  semester?: number;
  credits?: number;
  enrollment_status?: string;
  enrolled_on?: string;
}

interface ScheduledTest {
  id: string;
  raw_id: string;
  source: string;
  title: string;
  test_code: string;
  test_type: string;
  description: string;
  course_id: number;
  course_code: string;
  course_name: string;
  course_instance_id?: number;
  course_instance_name?: string;
  test_date?: string;
  start_time?: string;
  end_time?: string;
  test_window_start?: string;
  test_window_end?: string;
  duration_minutes: number;
  total_marks: number;
  status: 'Upcoming' | 'Live' | 'Completed' | 'Draft' | 'Cancelled';
  raw_status?: string;
  have_viva?: boolean;
  question_count?: number;
  topics?: string[];
  can_start?: boolean;
  secure_code?: string;
}

const parseUtcDate = (dateStr?: string | null): Date | null => {
  if (!dateStr) return null;
  let str = String(dateStr).trim();
  if (!str) return null;
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(str)) {
    str = str.replace(' ', 'T');
  }
  if (str.includes('T') && !str.endsWith('Z') && !/[+-]\d{2}:?\d{2}$/.test(str)) {
    str += 'Z';
  }
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
};

const StudentDashboard = () => {
  const dispatch = useDispatch();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState<StudentInfo | null>(null);
  const [enrolledCourses, setEnrolledCourses] = useState<EnrolledCourse[]>([]);
  const [scheduledTests, setScheduledTests] = useState<ScheduledTest[]>([]);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);

  const [currentTime, setCurrentTime] = useState<number>(Date.now());
  useEffect(() => {
    const ticker = setInterval(() => setCurrentTime(Date.now()), 10000);
    return () => clearInterval(ticker);
  }, []);

  const [activeTab, setActiveTab] = useState<'tests' | 'courses'>('tests');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'LIVE' | 'UPCOMING' | 'COMPLETED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string>('ALL');

  // Modal & Active Card State
  const [selectedTest, setSelectedTest] = useState<ScheduledTest | null>(null);
  const [activeCardId, setActiveCardId] = useState<string | number | null>(null);
  const [completionReport, setCompletionReport] = useState<{
    title: string;
    answered: string;
    total: string;
    correct: string;
    time: string;
    switches: string;
  } | null>(null);

  useEffect(() => {
    dispatch(setPageTitle('Student Academic Dashboard'));
  }, [dispatch]);

  // Handle redirect from completed assessment without viva
  useEffect(() => {
    if (router.query.submitted === 'true') {
      setCompletionReport({
        title: (router.query.title as string) || 'Assessment',
        answered: (router.query.answered as string) || '0',
        total: (router.query.total as string) || '0',
        correct: (router.query.correct as string) || '0',
        time: (router.query.time as string) || 'N/A',
        switches: (router.query.switches as string) || '0',
      });
      router.replace('/neurobe/student-dashboard', undefined, { shallow: true });
      fetchDashboardData(true);
    }
  }, [router.query.submitted]);

  // Sync tab with URL query parameter
  useEffect(() => {
    if (router.query.tab === 'courses') {
      setActiveTab('courses');
    } else if (router.query.tab === 'tests') {
      setActiveTab('tests');
    }
  }, [router.query.tab]);

  const fetchDashboardData = async (silent: boolean = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await Models.student.getDashboard();
      if (res && res.status === 'success') {
        setStudent(res.student);
        setEnrolledCourses(res.enrolled_courses || []);
        setScheduledTests(res.scheduled_tests || []);
        setLastRefreshed(new Date());
      }
    } catch (err) {
      console.error('Failed to load student dashboard:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    const pollTimer = setInterval(() => fetchDashboardData(true), 30000);
    return () => clearInterval(pollTimer);
  }, []);

  // Dynamically resolve test status: whenever current time is within test window, mark as Live!
  const resolvedTests = useMemo<ScheduledTest[]>(() => {
    return scheduledTests
      .filter((test) => {
        const rawSt = (test.raw_status || test.status || '').toLowerCase();
        return rawSt !== 'draft' && rawSt !== 'setup_required';
      })
      .map((test) => {
        let localStartTime = test.start_time;
        let localEndTime = test.end_time;
        let localTestDate = test.test_date;

        const startDate = parseUtcDate(test.test_window_start);
        const endDate = parseUtcDate(test.test_window_end);

        if (startDate) {
          localStartTime = startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
          const year = startDate.getFullYear();
          const month = String(startDate.getMonth() + 1).padStart(2, '0');
          const day = String(startDate.getDate()).padStart(2, '0');
          localTestDate = `${year}-${month}-${day}`;
        }

        if (endDate) {
          localEndTime = endDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
        }

        const rawSt = (test.raw_status || test.status || '').toLowerCase();
        if (rawSt === 'cancelled' || rawSt === 'canceled' || test.status === 'Cancelled') {
          return {
            ...test,
            start_time: localStartTime,
            end_time: localEndTime,
            test_date: localTestDate,
            status: 'Cancelled' as const,
            can_start: false,
          };
        }
        if (rawSt === 'completed' || rawSt === 'finished' || test.status === 'Completed') {
          return {
            ...test,
            start_time: localStartTime,
            end_time: localEndTime,
            test_date: localTestDate,
            status: 'Completed' as const,
            can_start: false,
          };
        }
        if (startDate && endDate) {
          const ws = startDate.getTime();
          const we = endDate.getTime();
          if (currentTime >= ws && currentTime <= we) {
            return {
              ...test,
              start_time: localStartTime,
              end_time: localEndTime,
              test_date: localTestDate,
              status: 'Live' as const,
              can_start: true,
            };
          }
          if (currentTime > we) {
            return {
              ...test,
              start_time: localStartTime,
              end_time: localEndTime,
              test_date: localTestDate,
              status: 'Completed' as const,
              can_start: false,
            };
          }
          if (currentTime < ws) {
            return {
              ...test,
              start_time: localStartTime,
              end_time: localEndTime,
              test_date: localTestDate,
              status: 'Upcoming' as const,
            };
          }
        }
        return {
          ...test,
          start_time: localStartTime,
          end_time: localEndTime,
          test_date: localTestDate,
        };
      });
  }, [scheduledTests, currentTime]);

  const dynamicStats = useMemo(() => {
    const total = resolvedTests.length;
    const live = resolvedTests.filter((t) => t.status === 'Live').length;
    const completed = resolvedTests.filter((t) => t.status === 'Completed').length;
    const upcoming = resolvedTests.filter((t) => t.status === 'Upcoming').length;
    return {
      total_tests: total,
      live_tests: live,
      upcoming_tests: upcoming,
      completed_tests: completed,
      enrolled_courses_count: enrolledCourses.length,
    };
  }, [resolvedTests, enrolledCourses.length]);

  // Filtered Tests based on resolved statuses
  const filteredTests = useMemo(() => {
    return resolvedTests.filter((test) => {
      // 1. Status Filter
      if (statusFilter !== 'ALL') {
        if (test.status.toUpperCase() !== statusFilter) return false;
      }

      // 2. Course Filter
      if (selectedCourseFilter !== 'ALL') {
        if (String(test.course_id) !== selectedCourseFilter) return false;
      }

      // 3. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = (test.title || '').toLowerCase().includes(q);
        const matchesCode = (test.test_code || '').toLowerCase().includes(q);
        const matchesCourse =
          (test.course_name || '').toLowerCase().includes(q) ||
          (test.course_code || '').toLowerCase().includes(q);
        const matchesType = (test.test_type || '').toLowerCase().includes(q);
        const matchesTopic = (test.topics || []).some((t) => t.toLowerCase().includes(q));
        if (!matchesTitle && !matchesCode && !matchesCourse && !matchesType && !matchesTopic) {
          return false;
        }
      }

      return true;
    });
  }, [resolvedTests, statusFilter, selectedCourseFilter, searchQuery]);

  // Filtered Courses for Courses Tab
  const filteredCourses = useMemo(() => {
    if (!searchQuery.trim()) return enrolledCourses;
    const q = searchQuery.toLowerCase().trim();
    return enrolledCourses.filter((c) => {
      return (
        (c.course_name || '').toLowerCase().includes(q) ||
        (c.course_code || '').toLowerCase().includes(q) ||
        (c.instance_name || '').toLowerCase().includes(q)
      );
    });
  }, [enrolledCourses, searchQuery]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || statusFilter !== 'ALL' || selectedCourseFilter !== 'ALL';

  const clearAllFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setSelectedCourseFilter('ALL');
  };

  const handleStartTest = (test: ScheduledTest) => {
    if (test.source === 'online_mcq') {
      const codeQuery = test.secure_code ? `&code=${encodeURIComponent(test.secure_code)}` : '';
      const emailQuery = student?.email ? `&email=${encodeURIComponent(student.email)}` : '';
      router.push(
        `/neurobe/student-mcq-test?test_id=${test.raw_id}${codeQuery}&student_id=${student?.id || ''}${emailQuery}`
      );
    } else {
      alert(`Test "${test.title}" is currently live. Please follow the instructions from your course instructor.`);
    }
  };

  const handleViewReport = (test: ScheduledTest) => {
    router.push(
      `/neurobe/student-report?test_id=${test.raw_id}&student_id=${student?.id || ''}&source=${test.source || 'online_mcq'}`
    );
  };

  return (
    <div className="min-h-screen space-y-5 pb-8">
      {/* ── Header: Standard PageHeader ────────────────────────────────────── */}
      <PageHeader
        className="ui-hero-card-curve-bottom !mb-0"
        title={student?.full_name || student?.first_name || 'Student Dashboard'}
        subtitle={
          student?.email
            ? `Student Portal &bull; <span class="font-semibold text-slate-700 dark:text-slate-200">${student.email}</span>`
            : 'Academic Performance & Online Assessments'
        }
        icon={<GraduationCap className="h-6 w-6 text-[#2E24F6]" />}
        records={student?.register_number ? `Reg: ${student.register_number}` : undefined}
        record2={student?.department_name || undefined}
        record3={student?.semester ? `Sem ${student.semester}` : undefined}
        record4={student?.batch_name || undefined}
        draft={
          dynamicStats.live_tests > 0
            ? `${dynamicStats.live_tests} Live Assessment${dynamicStats.live_tests > 1 ? 's' : ''}`
            : undefined
        }
        actionBtn1={{
          label: loading ? 'Refreshing...' : 'Refresh',
          icon: <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />,
          onClick: () => fetchDashboardData(),
          outline: true,
        }}
      />

      {/* ── Metric Strip: 4 Interactive KPI Cards ────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {/* Live Assessments */}
        <StatTabCard
          icon={<Zap className="h-8 w-8 shrink-0 text-emerald-600 dark:text-emerald-400" />}
          label="Live Assessments"
          subLabel="Active Now"
          count={dynamicStats.live_tests}
          colorTheme="emerald"
          active={activeTab === 'tests' && statusFilter === 'LIVE'}
          onClick={() => {
            setActiveTab('tests');
            setStatusFilter('LIVE');
          }}
        />

        {/* Upcoming Exams */}
        <StatTabCard
          icon={<Calendar className="h-8 w-8 shrink-0 text-color2 dark:text-indigo-400" />}
          label="Upcoming Exams"
          subLabel="Scheduled"
          count={dynamicStats.upcoming_tests}
          colorTheme="indigo"
          active={activeTab === 'tests' && statusFilter === 'UPCOMING'}
          onClick={() => {
            setActiveTab('tests');
            setStatusFilter('UPCOMING');
          }}
        />

        {/* Completed Tests */}
        <StatTabCard
          icon={<CheckCircle2 className="h-8 w-8 shrink-0 text-purple-600 dark:text-purple-400" />}
          label="Completed Tests"
          subLabel="Finished"
          count={dynamicStats.completed_tests}
          colorTheme="purple"
          active={activeTab === 'tests' && statusFilter === 'COMPLETED'}
          onClick={() => {
            setActiveTab('tests');
            setStatusFilter('COMPLETED');
          }}
        />

        {/* Enrolled Courses */}
        <StatTabCard
          icon={<BookOpen className="h-8 w-8 shrink-0 text-teal-600 dark:text-teal-400" />}
          label="My Courses"
          subLabel="Enrolled"
          count={dynamicStats.enrolled_courses_count}
          colorTheme="cyan"
          active={activeTab === 'courses'}
          onClick={() => {
            setActiveTab('courses');
            setStatusFilter('ALL');
          }}
        />
      </div>

      {/* ── Main Content Shell ─────────────────────────────────────────────── */}
      <div className="ui-card-bg space-y-4">
        {/* ── Unified Compact Control Bar ──────────────────────────────────── */}
        <div className="ui-card-compact flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          {/* Left: Tabs (.ui-tab-bar-in + .ui-tab-pill) */}
          <div className="ui-tab-bar-in !flex-nowrap max-w-full shrink-0 overflow-x-auto scrollbar-thin">
            {[
              {
                key: 'ALL',
                label: 'All Tests',
                count: dynamicStats.total_tests,
                icon: FileText,
                isActive: activeTab === 'tests' && statusFilter === 'ALL',
                onClick: () => {
                  setActiveTab('tests');
                  setStatusFilter('ALL');
                },
              },
              {
                key: 'LIVE',
                label: 'Live Now',
                count: dynamicStats.live_tests,
                icon: Zap,
                isActive: activeTab === 'tests' && statusFilter === 'LIVE',
                onClick: () => {
                  setActiveTab('tests');
                  setStatusFilter('LIVE');
                },
              },
              {
                key: 'UPCOMING',
                label: 'Upcoming',
                count: dynamicStats.upcoming_tests,
                icon: Calendar,
                isActive: activeTab === 'tests' && statusFilter === 'UPCOMING',
                onClick: () => {
                  setActiveTab('tests');
                  setStatusFilter('UPCOMING');
                },
              },
              {
                key: 'COMPLETED',
                label: 'Completed',
                count: dynamicStats.completed_tests,
                icon: CheckCircle2,
                isActive: activeTab === 'tests' && statusFilter === 'COMPLETED',
                onClick: () => {
                  setActiveTab('tests');
                  setStatusFilter('COMPLETED');
                },
              },
              {
                key: 'COURSES',
                label: 'Courses',
                count: dynamicStats.enrolled_courses_count,
                icon: BookOpen,
                isActive: activeTab === 'courses',
                onClick: () => {
                  setActiveTab('courses');
                },
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={item.onClick}
                  className={`ui-tab-pill !px-2.5 !py-1.5 ${item.isActive ? 'ui-tab-pill-active' : 'ui-tab-pill-idle'
                    }`}
                >
                  <Icon
                    className={`${item.isActive ? 'text-white' : 'text-tabicon'} h-3.5 w-3.5 shrink-0`}
                  />
                  <span>{item.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${item.isActive
                      ? 'bg-white/20 !text-white'
                      : 'bg-[#E8EBFE] !text-[#281EFC] dark:bg-indigo-950/60 dark:!text-indigo-300'
                      }`}
                  >
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right: Course Filter & Search */}
          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap shrink-0">
            {activeTab === 'tests' && (
              <div className="flex items-center gap-1.5 shrink-0">
                <Filter className="h-3.5 w-3.5 shrink-0 text-tabicon" />
                <StyledSelect
                  value={selectedCourseFilter}
                  onChange={(e) => setSelectedCourseFilter(e.target.value)}
                  className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5 min-w-[140px] max-w-[175px]"
                >
                  <option value="ALL">All Courses ({enrolledCourses.length})</option>
                  {enrolledCourses.map((c) => (
                    <option key={c.course_id} value={String(c.course_id)}>
                      {c.course_code} - {c.course_name}
                    </option>
                  ))}
                </StyledSelect>
              </div>
            )}

            {/* Search Box */}
            <div className="ui-search-wrap min-w-[180px] flex-1 sm:w-52 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={activeTab === 'tests' ? 'Search tests, topics...' : 'Search courses...'}
                className="ui-search-input !h-9"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  ✕
                </button>
              )}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="ui-btn-secondary-sm !h-9 !px-3"
              >
                <X className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* ── Content View: Tests Grid ──────────────────────────────────────── */}
        {activeTab === 'tests' && (
          <>
            {loading && scheduledTests.length === 0 ? (
              <div className="ui-card flex h-48 flex-col items-center justify-center text-center">
                <RefreshCw className="h-6 w-6 animate-spin text-color2" />
                <p className="section-ti-sec mt-2.5">Loading your assessments...</p>
                <p className="ui-muted-text mt-1">Fetching latest scheduled exams and quizzes</p>
              </div>
            ) : filteredTests.length === 0 ? (
              <div className="ui-empty-state">
                <AlertCircle className="h-8 w-8 text-slate-400" />
                <h3 className="section-ti mt-2.5">No assessments found</h3>
                <p className="section-mini-cap mt-1 max-w-sm">
                  {hasActiveFilters
                    ? 'No tests match your current filter and search criteria. Try resetting filters.'
                    : 'You do not have any scheduled continuous assessments or MCQ exams right now.'}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="ui-btn-primary-sm mt-3 !px-3.5 !py-1.5"
                  >
                    <span>Clear Filters</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredTests.map((test) => {
                  const isLive = test.status === 'Live';
                  const isUpcoming = test.status === 'Upcoming';
                  const isCompleted = test.status === 'Completed';
                  const isCancelled = test.status === 'Cancelled';

                  return (
                    <div
                      key={test.id}
                      className={`ui-card group flex flex-col justify-between transition-all hover:shadow-md ${isLive
                        ? '!border-emerald-400 !ring-2 !ring-emerald-400/30'
                        : ''
                        }`}
                    >
                      <div>
                        {/* Top Row: Course Code + Status Pill */}
                        <div className="flex items-center justify-between gap-2">
                          <span className="ui-badge-code">
                            {test.course_code || 'COURSE'}
                          </span>

                          {isLive && (
                            <span className="ui-badge-success">
                              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500"></span>
                              Live Now
                            </span>
                          )}
                          {isUpcoming && (
                            <span className="ui-badge-info">
                              <Calendar className="h-3 w-3" />
                              Upcoming
                            </span>
                          )}
                          {isCompleted && (
                            <span className="ui-badge-purple">
                              <CheckCircle2 className="h-3 w-3" />
                              Completed
                            </span>
                          )}
                          {isCancelled && (
                            <span className="ui-badge-danger">
                              Cancelled
                            </span>
                          )}
                        </div>

                        {/* Title & Course Name */}
                        <div className="mt-3">
                          <h3 className="section-ti line-clamp-1 group-hover:text-[#2E24F6] dark:group-hover:text-indigo-400">
                            {test.title}
                          </h3>
                          <p className="ui-muted-text mt-0.5 line-clamp-1">
                            {test.course_name}
                          </p>
                        </div>

                        {/* Type and Meta tags */}
                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          <span className="ui-badge-pill !px-2.5 !py-0.5 !text-[11px]">
                            {test.test_type}
                          </span>
                          <span className="ui-badge-pill !px-2.5 !py-0.5 !text-[11px]">
                            <Clock className="h-3 w-3 text-tabicon" />
                            {test.duration_minutes}m
                          </span>
                          <span className="ui-badge-pill !px-2.5 !py-0.5 !text-[11px]">
                            <Award className="h-3 w-3 text-tabicon" />
                            {test.total_marks} Marks
                          </span>
                        </div>

                        {/* Timing schedule strip */}
                        <div className="ui-subcard mt-3 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="ui-muted-text">Date:</span>
                            <span className="ui-body-text !text-xs !font-semibold">
                              {test.test_date || 'TBA'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="ui-muted-text">Window:</span>
                            <span className="ui-body-text !text-xs !font-semibold">
                              {test.start_time || 'TBA'} - {test.end_time || 'TBA'}
                            </span>
                          </div>
                        </div>

                        {/* Topics pills if present */}
                        {test.topics && test.topics.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            {test.topics.slice(0, 2).map((topic, idx) => (
                              <span
                                key={idx}
                                className="ui-badge-code max-w-[140px] truncate !px-2 !py-0.5 !text-[10px]"
                              >
                                #{topic}
                              </span>
                            ))}
                            {test.topics.length > 2 && (
                              <span className="ui-muted-text !text-[10px]">
                                +{test.topics.length - 2} more
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Bottom Action Footer */}
                      <div className="mt-4 flex items-center gap-2 border-t border-slate-200/70 pt-3 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => setSelectedTest(test)}
                          className="ui-btn-secondary-sm flex-1 !py-1.5"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Details</span>
                        </button>

                        {isLive && (
                          <button
                            type="button"
                            onClick={() => handleStartTest(test)}
                            className="ui-btn-success-sm flex-1 !py-1.5 font-bold"
                          >
                            <Zap className="h-3.5 w-3.5" />
                            <span>Start Test</span>
                          </button>
                        )}

                        {isUpcoming && test.source === 'online_mcq' && (
                          <button
                            type="button"
                            onClick={() => handleStartTest(test)}
                            className="ui-btn-primary-sm flex-1 !py-1.5"
                          >
                            <span>Join Screen</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        )}

                        {isCompleted && (
                          <button
                            type="button"
                            onClick={() => handleViewReport(test)}
                            className="ui-btn-primary-sm flex-1 !py-1.5"
                          >
                            <span>View Result</span>
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* ── Content View: Courses Grid ────────────────────────────────────── */}
        {activeTab === 'courses' && (
          <>
            {filteredCourses.length === 0 ? (
              <div className="ui-empty-state">
                <BookOpen className="h-8 w-8 text-slate-400" />
                <h3 className="section-ti mt-2.5">No courses found</h3>
                <p className="section-mini-cap mt-1">
                  {searchQuery
                    ? 'No enrolled courses match your search query.'
                    : 'You are not enrolled in any active courses.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredCourses.map((c) => (
                  <div
                    key={c.course_id}
                    className="ui-card flex flex-col justify-between transition-all hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="ui-badge-code">
                          {c.course_code}
                        </span>
                        {c.credits !== undefined && (
                          <span className="ui-badge-info">
                            {c.credits} Credits
                          </span>
                        )}
                      </div>

                      <h3 className="section-ti mt-3 line-clamp-2">
                        {c.course_name}
                      </h3>

                      <div className="ui-subcard mt-3 space-y-1.5 text-xs">
                        {c.instance_name && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="ui-muted-text">Instance:</span>
                            <span className="ui-body-text truncate !text-xs !font-semibold">
                              {c.instance_name}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <span className="ui-muted-text">Semester:</span>
                          <span className="ui-body-text !text-xs !font-semibold">
                            {c.semester ? `Semester ${c.semester}` : 'Current'}
                          </span>
                        </div>
                        {c.enrollment_status && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="ui-muted-text">Status:</span>
                            <span className="ui-badge-success">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                              {c.enrollment_status}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 border-t border-slate-200/70 pt-3 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCourseFilter(String(c.course_id));
                          setActiveTab('tests');
                          setStatusFilter('ALL');
                        }}
                        className="ui-btn-secondary-sm w-full !py-1.5"
                      >
                        <Layers className="h-3.5 w-3.5" />
                        <span>View Course Tests</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Test Details Modal ──────────────────────────────────────────────── */}
      {selectedTest && (
        <div className="ui-modal-backdrop">
          <div className="ui-modal-lg overflow-hidden !p-0 border border-[#DDE3FA] dark:border-slate-800">
            <div className="ui-modal-header">
              <div className="min-w-0 pr-3">
                <span className="ui-badge-code">
                  {selectedTest.course_code}
                </span>
                <h3 className="section-ti mt-1.5 !text-base">
                  {selectedTest.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTest(null)}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#DDE3FA] bg-white text-slate-500 shadow-2xs transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3.5 px-6 py-5 text-xs">
              <div className="ui-subcard grid grid-cols-2 gap-3 p-3.5">
                <div>
                  <span className="ui-muted-text">Course</span>
                  <p className="ui-body-text mt-0.5 !text-xs !font-semibold">
                    {selectedTest.course_name}
                  </p>
                </div>
                <div>
                  <span className="ui-muted-text">Test Type</span>
                  <p className="ui-body-text mt-0.5 !text-xs !font-semibold">
                    {selectedTest.test_type}
                  </p>
                </div>
                <div>
                  <span className="ui-muted-text">Date &amp; Window</span>
                  <p className="ui-body-text mt-0.5 !text-xs !font-semibold">
                    {selectedTest.test_date || 'TBA'} ({selectedTest.start_time || 'TBA'} - {selectedTest.end_time || 'TBA'})
                  </p>
                </div>
                <div>
                  <span className="ui-muted-text">Duration &amp; Marks</span>
                  <p className="ui-body-text mt-0.5 !text-xs !font-semibold">
                    {selectedTest.duration_minutes} Mins • {selectedTest.total_marks} Marks
                  </p>
                </div>
              </div>

              {selectedTest.description && (
                <div>
                  <span className="ui-label">Instructions:</span>
                  <p className="ui-subcard ui-body-text mt-1.5 !text-xs">
                    {selectedTest.description}
                  </p>
                </div>
              )}

              {selectedTest.topics && selectedTest.topics.length > 0 && (
                <div>
                  <span className="ui-label">Syllabus / Topics:</span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {selectedTest.topics.map((t, idx) => (
                      <span key={idx} className="ui-badge-code">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="ui-modal-footer">
                <button
                  type="button"
                  onClick={() => setSelectedTest(null)}
                  className="ui-btn-secondary-sm !px-4 !py-1.5"
                >
                  <span>Close</span>
                </button>
                {selectedTest.status === 'Live' && (
                  <button
                    type="button"
                    onClick={() => {
                      const testToStart = selectedTest;
                      setSelectedTest(null);
                      handleStartTest(testToStart);
                    }}
                    className="ui-btn-success-sm !px-4 !py-1.5 font-bold"
                  >
                    <span>Start Assessment Now</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Completion Report Modal ─────────────────────────────────────────── */}
      {completionReport && (
        <div className="ui-modal-backdrop">
          <div className="ui-modal border border-emerald-200 dark:border-emerald-950/60">
            <div className="flex flex-col items-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/80 dark:text-emerald-400">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <span className="ui-badge-success mt-2.5">
                Assessment Submitted
              </span>
              <h3 className="section-ti mt-2 !text-base">
                {completionReport.title}
              </h3>
              <p className="ui-muted-text mt-0.5">
                Your test submission has been recorded successfully.
              </p>
            </div>

            {/* Score Grid */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 text-center text-xs">
              <div className="stat-card stat-card-emerald !min-h-0 !flex-col !gap-1 !p-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Correct
                </span>
                <p className="text-lg font-black text-emerald-700 dark:text-emerald-300">
                  {completionReport.correct}{' '}
                  <span className="text-xs font-medium text-emerald-600/70">/ {completionReport.total}</span>
                </p>
              </div>

              <div className="ui-subcard">
                <span className="ui-muted-text text-[10px] font-bold uppercase tracking-wider">
                  Score %
                </span>
                <p
                  className={`mt-0.5 text-lg font-black ${Number(completionReport.total) > 0
                    ? Math.round((Number(completionReport.correct) / Number(completionReport.total)) * 100) >= 40
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-500'
                    }`}
                >
                  {Number(completionReport.total) > 0
                    ? `${Math.round((Number(completionReport.correct) / Number(completionReport.total)) * 100)}%`
                    : '—'}
                </p>
              </div>

              <div className="ui-subcard">
                <span className="ui-muted-text text-[10px] font-bold uppercase tracking-wider">
                  Time Taken
                </span>
                <p className="ui-body-text mt-0.5 !text-sm !font-bold">
                  {completionReport.time}
                </p>
              </div>

              <div className="ui-subcard">
                <span className="ui-muted-text text-[10px] font-bold uppercase tracking-wider">
                  Tab Switches
                </span>
                <p
                  className={`mt-0.5 text-lg font-black ${Number(completionReport.switches) === 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                    }`}
                >
                  {completionReport.switches}
                </p>
              </div>
            </div>

            <div className="ui-subcard mt-3 flex items-start gap-2 !border-indigo-200/80 !bg-[#EEF2FF]/60 p-2.5 text-[11px] text-[#111044] dark:!border-indigo-900/50 dark:!bg-indigo-950/30 dark:text-indigo-200">
              <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2E24F6] dark:text-indigo-400" />
              <span>
                Detailed question-level results will be available once the test window closes.
              </span>
            </div>

            <button
              type="button"
              onClick={() => setCompletionReport(null)}
              className="ui-btn-success mt-4 w-full justify-center"
            >
              <span>Back to Dashboard</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PrivateRouter(StudentDashboard);
