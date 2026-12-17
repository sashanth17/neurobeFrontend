import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/router';
import { useDispatch } from 'react-redux';
import { setPageTitle } from '@/store/themeConfigSlice';
import PrivateRouter from '@/hook/privateRouter';
import { ROLES } from '@/utils/constant.utils';
import Models from '@/imports/models.import';
import { StudentEnrolledCourse, StudentOverviewResponse, StudentProfile } from '@/models/student.model';
import StatTabCard from '@/components/academic-setup/StatTabCard';
import StudentCiaMarksChart from '@/components/student-dashboard/StudentCiaMarksChart';
import StudentMcqMarksChart from '@/components/student-dashboard/StudentMcqMarksChart';
import StudentCiaKLevelChart from '@/components/student-dashboard/StudentCiaKLevelChart';
import StudentMcqKLevelChart from '@/components/student-dashboard/StudentMcqKLevelChart';
import StudentPoAttainmentMatrix from '@/components/student-dashboard/StudentPoAttainmentMatrix';
import StudentMyCoursesSection from '@/components/student-dashboard/StudentMyCoursesSection';
import StudentLiveTestsView from '@/components/student-dashboard/StudentLiveTestsView';

import {
  BookOpen,
  Calendar,
  GraduationCap,
  Layers,
  LayoutDashboard,
  RefreshCw,
  Zap,
} from 'lucide-react';

type MainTab = 'dashboard' | 'live-tests' | 'courses';

const MAIN_TABS: Array<{ id: MainTab; label: string; icon: any }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'live-tests', label: 'Live Tests', icon: Zap },
  { id: 'courses', label: 'My Courses', icon: BookOpen },
];

const StudentDashboard = () => {
  const dispatch = useDispatch();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [enrolledCourses, setEnrolledCourses] = useState<StudentEnrolledCourse[]>([]);
  const [stats, setStats] = useState<StudentOverviewResponse['stats']>({
    live_assessments_count: 0,
    live_courses_count: 0,
    total_courses_count: 0,
    upcoming_assessments_count: 0,
  });

  const [activeTab, setActiveTab] = useState<MainTab>('dashboard');

  useEffect(() => {
    dispatch(setPageTitle('Student Dashboard'));
  }, [dispatch]);

  useEffect(() => {
    const qTab = router.query.tab as string | undefined;
    if (qTab === 'courses') {
      setActiveTab('courses');
    } else if (qTab === 'live-tests') {
      setActiveTab('live-tests');
    } else if (qTab === 'dashboard') {
      setActiveTab('dashboard');
    }
  }, [router.query.tab]);

  const handleTabChange = (tab: MainTab) => {
    setActiveTab(tab);
    const nextQuery = tab === 'dashboard' ? '/neurobe/student-dashboard' : `/neurobe/student-dashboard?tab=${tab}`;
    router.replace(nextQuery, undefined, { shallow: true });
  };

  const fetchOverview = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await Models.student.getOverview();
      if (res && res.status === 'success') {
        setStudent(res.student);
        setEnrolledCourses(res.enrolled_courses || []);
        if (res.stats) setStats(res.stats);
      }
    } catch (err) {
      console.error('Failed to load student overview:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
    const timer = setInterval(() => fetchOverview(true), 30000);
    return () => clearInterval(timer);
  }, [fetchOverview]);

  return (
    <div className="min-h-screen space-y-4 pb-8">
      {/* ── Compact Single-Row Header (modeled after Classroom Dashboard) ── */}
      <div className="ui-card !py-1.5 !px-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <GraduationCap className="h-5 w-5 text-[#2E24F6] flex-shrink-0" />
          <div className="min-w-0 flex items-center gap-2 flex-wrap">
            <h1 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 truncate">
              {student?.full_name || student?.first_name || 'Student Dashboard'}
            </h1>
            {student?.register_number && (
              <span className="ui-badge-code !text-[10px] !py-0.5 !px-1.5">
                {student.register_number}
              </span>
            )}
            {student?.department_name && (
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate hidden md:inline">
                • {student.department_name}
              </span>
            )}
            {student?.semester && (
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 hidden sm:inline">
                • Sem {student.semester}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {MAIN_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                  isActive
                    ? 'bg-[#2E24F6] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => fetchOverview(false)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ml-1"
            title="Refresh Dashboard"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* ── KPI Summary Cards ── */}
      {activeTab === 'dashboard' && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTabCard
              icon={<Zap className="h-7 w-7 shrink-0 text-emerald-600 dark:text-emerald-400" />}
              label="Live Assessments"
              subLabel="Active Now"
              count={stats.live_assessments_count}
              colorTheme="emerald"
              active={false}
              onClick={() => handleTabChange('live-tests')}
            />
            <StatTabCard
              icon={<BookOpen className="h-7 w-7 shrink-0 text-teal-600 dark:text-teal-400" />}
              label="Live Courses"
              subLabel="Unarchived"
              count={stats.live_courses_count}
              colorTheme="cyan"
              active={false}
              onClick={() => handleTabChange('courses')}
            />
            <StatTabCard
              icon={<Layers className="h-7 w-7 shrink-0 text-purple-600 dark:text-purple-400" />}
              label="Total Courses"
              subLabel="Incl. Archived"
              count={stats.total_courses_count}
              colorTheme="purple"
              active={false}
              onClick={() => handleTabChange('courses')}
            />
            <StatTabCard
              icon={<Calendar className="h-7 w-7 shrink-0 text-color2 dark:text-indigo-400" />}
              label="Upcoming Assessments"
              subLabel="Scheduled"
              count={stats.upcoming_assessments_count}
              colorTheme="indigo"
              active={false}
              onClick={() => handleTabChange('courses')}
            />
          </div>

          {/* ── Row 1: CIA & MCQ Marks Across Courses ── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <StudentCiaMarksChart />
            <StudentMcqMarksChart />
          </div>

          {/* ── Row 2: CIA & MCQ Knowledge Levels (with course tick-box filter) ── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <StudentCiaKLevelChart />
            <StudentMcqKLevelChart />
          </div>

          {/* ── Row 3: PO1-PO12 Attainment Matrix (spanning 2 columns) ── */}
          <StudentPoAttainmentMatrix />
        </>
      )}

      {activeTab === 'live-tests' && (
        <StudentLiveTestsView onBack={() => handleTabChange('dashboard')} />
      )}

      {activeTab === 'courses' && (
        <StudentMyCoursesSection courses={enrolledCourses} student={student} />
      )}
    </div>
  );
};

export default PrivateRouter(StudentDashboard, [
  ROLES.STUDENT,
  ROLES.SUPER_ADMIN,
  ROLES.ERP_ADMIN,
  ROLES.ACADEMIC_ADMIN,
  ROLES.FACULTY,
  ROLES.PRINCIPAL,
  ROLES.HOD,
  ROLES.COURSE_COORDINATOR,
  ROLES.COURSE_INSTRUCTOR,
]);
