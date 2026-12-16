import React, { useEffect, useState, useMemo } from "react";
import { useDispatch } from "react-redux";
import { setPageTitle } from "@/store/themeConfigSlice";
import IconSearch from "@/components/Icon/IconSearch";
import PrivateRouter from "@/hook/privateRouter";
import AssignedCourseCard, { AssignedCourseItem } from "@/components/academic-setup/AssignedCourseCard";
import DepartmentFullScreenDashboard from "@/components/academic-setup/DepartmentFullScreenDashboard";
import DepartmentAnalyticsDashboard from "@/components/department-dashboard/DepartmentAnalyticsDashboard";
import StyledSelect from "@/components/academic-admin/StyledSelect";
import Models from "@/imports/models.import";
import { useRouter } from "next/router";
import {
  BookOpen,
  Building2,
  ShieldCheck,
  UserCheck,
  RefreshCw,
  AlertCircle,
  LayoutGrid,
  List,
  X,
  Calendar,
  Sparkles,
  Filter,
  CheckCircle2,
  Target,
  GraduationCap,
  Users,
  BarChart3,
  Layers,
  ChevronRight,
  Info,
  ExternalLink,
  Loader2,
  TrendingUp,
  TrendingDown,
  Award,
  Lightbulb,
} from "lucide-react";

type SortOption =
  | "code_asc"
  | "code_desc"
  | "title_asc"
  | "readiness_desc"
  | "readiness_asc"
  | "semester_asc";

const MyAssignedCourses = () => {
  const dispatch = useDispatch();
  const router = useRouter();

  // Primary tab: 'courses' or 'departments'
  const [mainTab, setMainTab] = useState<"courses" | "departments">("courses");

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const [data, setData] = useState<{
    summary?: {
      total_courses: number;
      coordinator_courses: number;
      instructor_courses: number;
    };
    courses: AssignedCourseItem[];
  } | null>(null);

  // Departments State (for HOD assigned departments)
  const [deptLoading, setDeptLoading] = useState<boolean>(false);
  const [deptError, setDeptError] = useState<string | null>(null);
  const [departmentsData, setDepartmentsData] = useState<{
    summary?: {
      total_departments: number;
      active_departments: number;
      total_classrooms?: number;
      total_enrolled_students?: number;
      avg_syllabus_pct?: number;
      role?: string;
    };
    departments: any[];
  } | null>(null);
  const [deptSearch, setDeptSearch] = useState<string>("");
  const [deptStatusFilter, setDeptStatusFilter] = useState<string>("all");
  const [deptBatchFilter, setDeptBatchFilter] = useState<string>("ALL");
  const [deptBatches, setDeptBatches] = useState<Array<{ id: number; name: string }>>([]);

  // State for Department Intelligence Dashboard Modal
  const [selectedDeptForDashboard, setSelectedDeptForDashboard] = useState<any | null>(null);
  const [deptDashboardLoading, setDeptDashboardLoading] = useState<boolean>(false);
  const [deptDashboardData, setDeptDashboardData] = useState<any | null>(null);
  const [deptDashboardError, setDeptDashboardError] = useState<string | null>(null);
  const [deptActiveSection, setDeptActiveSection] = useState<"courses" | "classrooms" | "outliers" | "blooms" | "copo" | "insights">("courses");
  const [deptInsightsTab, setDeptInsightsTab] = useState<"insights" | "suggestions">("insights");

  const handleOpenDeptDashboard = async (dept: any) => {
    setSelectedDeptForDashboard(dept);
    setDeptDashboardLoading(true);
    setDeptDashboardError(null);
    setDeptActiveSection("courses");
    try {
      const batchIdParam = deptBatchFilter !== "ALL" ? Number(deptBatchFilter) : undefined;
      const res: any = await Models.department.getDepartmentDashboard(dept.id, batchIdParam);
      setDeptDashboardData(res);
    } catch (err: any) {
      console.error("Failed to load department dashboard:", err);
      setDeptDashboardError(typeof err === "string" ? err : err?.message || "Failed to load department dashboard intelligence.");
    } finally {
      setDeptDashboardLoading(false);
    }
  };

  const [search, setSearch] = useState<string>("");
  const [roleFilter, setRoleFilter] = useState<"all" | "coordinator" | "instructor">("all");
  const [semesterFilter, setSemesterFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortOption>("code_asc");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  useEffect(() => {
    dispatch(setPageTitle("Faculty Dashboard"));
  }, [dispatch]);

  // Handle URL tab param
  useEffect(() => {
    if (router.query.tab === "departments" || router.query.tab === "my-assigned-departments") {
      setMainTab("departments");
    } else if (router.query.tab === "courses") {
      setMainTab("courses");
    }
  }, [router.query.tab]);

  // Load once on mount / manual refresh only (ZERO background polling)
  const fetchCourses = async () => {
    try {
      setLoading(true);
      setError(null);
      const res: any = await Models.course.my_assigned_courses();
      setData(res || { summary: { total_courses: 0, coordinator_courses: 0, instructor_courses: 0 }, courses: [] });
      setLastRefreshed(new Date());
    } catch (err: any) {
      console.error("Failed fetching assigned courses:", err);
      setError(typeof err === "string" ? err : err?.message || "Failed to fetch assigned courses.");
    } finally {
      setLoading(false);
    }
  };

  const fetchAssignedDepartments = async () => {
    try {
      setDeptLoading(true);
      setDeptError(null);
      const batchIdParam = deptBatchFilter !== "ALL" ? Number(deptBatchFilter) : undefined;
      let res: any;
      try {
        res = await Models.department.my_assigned_departments(batchIdParam ? { batch_id: batchIdParam } : undefined);
      } catch (e) {
        res = await Models.course.my_assigned_departments();
      }
      setDepartmentsData(res || { summary: { total_departments: 0, active_departments: 0 }, departments: [] });
      if (Array.isArray(res?.batches)) {
        setDeptBatches(res.batches);
      }
    } catch (err: any) {
      console.error("Failed fetching assigned departments:", err);
      setDeptError(typeof err === "string" ? err : err?.message || "Failed to fetch assigned departments.");
    } finally {
      setDeptLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  useEffect(() => {
    fetchAssignedDepartments();
  }, [deptBatchFilter]);

  const coursesList = data?.courses || [];

  // Extract unique available semesters for dropdown
  const availableSemesters = useMemo(() => {
    const sems = new Set<string>();
    coursesList.forEach((c) => {
      if (c.semester !== null && c.semester !== undefined) {
        sems.add(String(c.semester));
      }
    });
    return Array.from(sems).sort((a, b) => Number(a) - Number(b));
  }, [coursesList]);

  // Client-side filtering and sorting for courses
  const filteredAndSortedCourses = useMemo(() => {
    const filtered = coursesList.filter((c) => {
      // 1. Search filter
      const q = search.trim().toLowerCase();
      if (q) {
        const matchCode = (c.course_code || "").toLowerCase().includes(q);
        const matchTitle = (c.course_title || "").toLowerCase().includes(q);
        const matchDept = (c.department_name || "").toLowerCase().includes(q);
        const matchProg = (c.programme_name || "").toLowerCase().includes(q);
        if (!matchCode && !matchTitle && !matchDept && !matchProg) {
          return false;
        }
      }

      // 2. Role filter
      if (roleFilter === "coordinator" && !c.is_coordinator) {
        return false;
      }
      if (roleFilter === "instructor" && c.is_coordinator) {
        return false;
      }

      // 3. Semester filter
      if (semesterFilter !== "all" && String(c.semester) !== semesterFilter) {
        return false;
      }

      return true;
    });

    // 4. Sorting
    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "code_asc":
          return (a.course_code || "").localeCompare(b.course_code || "");
        case "code_desc":
          return (b.course_code || "").localeCompare(a.course_code || "");
        case "title_asc":
          return (a.course_title || "").localeCompare(b.course_title || "");
        case "readiness_desc":
          return (b.readiness_percentage ?? 0) - (a.readiness_percentage ?? 0);
        case "readiness_asc":
          return (a.readiness_percentage ?? 0) - (b.readiness_percentage ?? 0);
        case "semester_asc":
          return Number(a.semester || 0) - Number(b.semester || 0);
        default:
          return 0;
      }
    });
  }, [coursesList, search, roleFilter, semesterFilter, sortBy]);

  const summary = useMemo(() => {
    if (data?.summary) return data.summary;
    return {
      total_courses: coursesList.length,
      coordinator_courses: coursesList.filter((c) => c.is_coordinator).length,
      instructor_courses: coursesList.filter((c) => !c.is_coordinator).length,
    };
  }, [data, coursesList]);

  // Filtered assigned departments
  const deptList = departmentsData?.departments || [];
  const filteredDepts = useMemo(() => {
    return deptList.filter((d: any) => {
      const q = deptSearch.trim().toLowerCase();
      if (q) {
        const matchName = (d.department_name || "").toLowerCase().includes(q);
        const matchCode = (d.department_short_name || "").toLowerCase().includes(q);
        const matchProg = (d.programme_name || "").toLowerCase().includes(q);
        if (!matchName && !matchCode && !matchProg) return false;
      }
      if (deptStatusFilter !== "all") {
        if ((d.status || "active").toLowerCase() !== deptStatusFilter.toLowerCase()) return false;
      }
      return true;
    });
  }, [deptList, deptSearch, deptStatusFilter]);

  const hasActiveFilters = search.trim() !== "" || roleFilter !== "all" || semesterFilter !== "all";

  const clearAllFilters = () => {
    setSearch("");
    setRoleFilter("all");
    setSemesterFilter("all");
  };

  return (
    <div className="min-h-screen space-y-4 pb-10">
      {/* ── Hero Header Card (Matched to course-artifacts) ── */}
      <div className="ui-hero-card">
        <img
          src="/assets/images/neurobe/pageHeader/header-book.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -top-2 left-[57%] h-44 w-auto -translate-x-1/2 select-none object-contain opacity-90 dark:opacity-40 sm:h-52"
        />
        <div className="relative z-10 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex min-w-0 items-center gap-3.5">
            <img
              src="/assets/images/neurobe-new/header/my-assign-head.png"
              alt={mainTab === "courses" ? "My Assigned Courses" : "My Assigned Departments"}
              className="h-14 w-24 shrink-0 rounded-xl object-cover shadow-sm sm:h-24 sm:w-32"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="page-ti">
                  {mainTab === "courses" ? "My Assigned Courses" : "My Assigned Departments"}
                </h1>
                <span className={mainTab === "courses" ? "ui-badge-code" : "ui-badge-purple"}>
                  {mainTab === "courses"
                    ? `${summary.total_courses} Enrolled`
                    : `${deptList.length} Assigned as HOD`}
                </span>
                {mainTab === "courses" && lastRefreshed && (
                  <span className="ui-muted-text hidden sm:inline">
                    • Updated{" "}
                    {lastRefreshed.toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                )}
              </div>
              <p className="section-mini-cap mt-0.5">
                {mainTab === "courses"
                  ? "Access course workspaces, syllabus artifacts, CO-PO articulation, pedagogy, and assessments."
                  : "Monitor department-level courses, classroom performance telemetry, faculty, and accreditation readiness."}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={mainTab === "courses" ? fetchCourses : fetchAssignedDepartments}
              disabled={mainTab === "courses" ? loading : deptLoading}
              className="ui-btn-secondary"
            >
              <RefreshCw
                className={`h-4 w-4 ${
                  (mainTab === "courses" ? loading : deptLoading) ? "animate-spin text-color2" : ""
                }`}
              />
              <span>
                {(mainTab === "courses" ? loading : deptLoading) ? "Refreshing..." : "Refresh"}
              </span>
            </button>
          </div>
        </div>

        {/* Pill Navigation Bar */}
        <nav className="ui-tab-bar relative z-10">
          <button
            type="button"
            onClick={() => {
              setMainTab("courses");
              router.push("/neurobe/my-assigned-courses?tab=courses", undefined, { shallow: true });
            }}
            className={`ui-tab-pill ${
              mainTab === "courses" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
            }`}
          >
            <BookOpen
              className={`${mainTab === "courses" ? "text-white" : "text-tabicon"} h-4 w-4`}
            />
            <span>My Assigned Courses</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                mainTab === "courses"
                  ? "bg-white/20 !text-white"
                  : "bg-indigo-50 text-indigo-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {summary.total_courses}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMainTab("departments");
              router.push("/neurobe/my-assigned-courses?tab=departments", undefined, {
                shallow: true,
              });
            }}
            className={`ui-tab-pill ${
              mainTab === "departments" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
            }`}
          >
            <Building2
              className={`${mainTab === "departments" ? "text-white" : "text-tabicon"} h-4 w-4`}
            />
            <span>My Assigned Departments</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                mainTab === "departments"
                  ? "bg-white/20 !text-white"
                  : "bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300"
              }`}
            >
              {deptList.length}
            </span>
          </button>
        </nav>
      </div>

      {/* ─── TAB 1: MY COURSES ─── */}
      {mainTab === "courses" && (
        <div className="ui-card-bg space-y-4">
          {/* Unified Filter & Control Bar */}
          <div className=" flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            {/* Left: Role Filter Sub-Tabs */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setRoleFilter("all")}
                className={`ui-tab-pill-2 ${
                  roleFilter === "all" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>All Courses</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    roleFilter === "all"
                      ? "bg-white/20 text-white"
                      : "bg-white text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                  }`}
                >
                  {summary.total_courses}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setRoleFilter("coordinator")}
                className={`ui-tab-pill-2 ${
                  roleFilter === "coordinator" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Coordinated</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    roleFilter === "coordinator"
                      ? "bg-white/20 text-white"
                      : "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300"
                  }`}
                >
                  {summary.coordinator_courses}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setRoleFilter("instructor")}
                className={`ui-tab-pill-2 ${
                  roleFilter === "instructor" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span>Instructor</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    roleFilter === "instructor"
                      ? "bg-white/20 text-white"
                      : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  }`}
                >
                  {summary.instructor_courses}
                </span>
              </button>
            </div>

            {/* Right: Search + Semester + Sort + View Mode */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="ui-search-wrap flex-1 sm:w-56 md:w-60">
                <IconSearch className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search code, title, dept..."
                  className="ui-search-input"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="absolute right-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    title="Clear search"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {availableSemesters.length > 0 && (
                <StyledSelect
                  value={semesterFilter}
                  onChange={(e) => setSemesterFilter(e.target.value)}
                  className="ui-select"
                >
                  <option value="all">All Sem</option>
                  {availableSemesters.map((s) => (
                    <option key={s} value={s}>
                      Sem {s}
                    </option>
                  ))}
                </StyledSelect>
              )}

              <StyledSelect
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="ui-select"
              >
                <option value="code_asc">Code (A-Z)</option>
                <option value="code_desc">Code (Z-A)</option>
                <option value="title_asc">Title (A-Z)</option>
                <option value="readiness_desc">Readiness (High to Low)</option>
                <option value="readiness_asc">Readiness (Low to High)</option>
                <option value="semester_asc">Semester (Ascending)</option>
              </StyledSelect>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  title="Grid View"
                  className={`ui-tab-pill-2 ${
                    viewMode === "grid" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  title="List View"
                  className={`ui-tab-pill-2 ${
                    viewMode === "list" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Active Filter Badges */}
          {hasActiveFilters && (
            <div className="px-2 flex flex-wrap items-center gap-2 text-xs">
              <span className="ui-muted-text">Active Filters:</span>
              {search && (
                <span className="ui-badge-code gap-1.5">
                  Search: &quot;{search}&quot;
                  <button type="button" onClick={() => setSearch("")} className="hover:opacity-75">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}
              {roleFilter !== "all" && (
                <span className="ui-badge-purple gap-1.5">
                  Role: {roleFilter === "coordinator" ? "Coordinated" : "Instructor"}
                  <button
                    type="button"
                    onClick={() => setRoleFilter("all")}
                    className="hover:opacity-75"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}
              {semesterFilter !== "all" && (
                <span className="ui-badge-info gap-1.5">
                  Sem: {semesterFilter}
                  <button
                    type="button"
                    onClick={() => setSemesterFilter("all")}
                    className="hover:opacity-75"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}
              <button type="button" onClick={clearAllFilters} className="ui-btn-ghost">
                Clear all
              </button>
            </div>
          )}

          {/* Loading Skeleton */}
          {loading && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="ui-card h-44 animate-pulse space-y-3">
                  <div className="h-4 w-24 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-5 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="mt-4 h-12 w-full rounded-xl bg-white/80 dark:bg-slate-800" />
                  <div className="h-8 w-full rounded-xl bg-slate-200 dark:bg-slate-800" />
                </div>
              ))}
            </div>
          )}

          {/* Error State */}
          {error && !loading && (
            <div className="ui-card flex flex-wrap items-center justify-between gap-3 border-rose-200 bg-rose-50/70 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
                <span className="font-semibold">{error}</span>
              </div>
              <button type="button" onClick={fetchCourses} className="ui-btn-secondary-sm">
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Try Again</span>
              </button>
            </div>
          )}

          {/* Course Cards Grid */}
          {!loading && filteredAndSortedCourses.length > 0 && (
            <div
              className={
                viewMode === "grid"
                  ? "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
                  : "flex flex-col gap-3"
              }
            >
              {filteredAndSortedCourses.map((c) => (
                <AssignedCourseCard key={c.course_id} course={c} viewMode={viewMode} />
              ))}
            </div>
          )}

          {/* Empty State */}
          {!loading && filteredAndSortedCourses.length === 0 && (
            <div className="ui-empty-state">
              <div className="ui-icon-badge mb-3 rounded-full bg-indigo-50 dark:bg-indigo-950/50">
                <BookOpen className="h-5 w-5" />
              </div>
              <h3 className="section-ti">No Assigned Courses Found</h3>
              <p className="section-mini-cap mt-1 max-w-sm">
                {hasActiveFilters
                  ? "No courses matched your current filter criteria."
                  : "You have not been assigned to any courses yet. Please contact your administrator."}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="ui-btn-primary mt-4"
                >
                  <Filter className="h-3.5 w-3.5" />
                  <span>Reset Filters</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ─── TAB 2: MY ASSIGNED DEPARTMENTS (REDESIGNED ANALYTICS DASHBOARD) ─── */}
      {mainTab === "departments" && !selectedDeptForDashboard && (
        <DepartmentAnalyticsDashboard />
      )}
      {false && mainTab === "departments" && !selectedDeptForDashboard && (
        <div className="space-y-4">
          {/* Department KPI Summary Banner */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <div className="stat-card stat-card-purple">
              <Building2 aria-hidden="true" className="h-7 w-7 shrink-0 text-tabicon" />
              <div>
                <p className="stat-value">
                  {departmentsData?.summary?.total_departments ?? deptList.length}
                </p>
                <p className="stat-label">Assigned Depts</p>
              </div>
            </div>

            <div className="stat-card stat-card-indigo">
              <BookOpen aria-hidden="true" className="h-7 w-7 shrink-0 text-color2" />
              <div>
                <p className="stat-value">
                  {deptList.reduce((acc, d) => acc + (d.courses_count || 0), 0)}
                </p>
                <p className="stat-label">Total Courses</p>
              </div>
            </div>

            <div className="stat-card stat-card-emerald">
              <GraduationCap aria-hidden="true" className="h-7 w-7 shrink-0 text-emerald-600" />
              <div>
                <p className="stat-value">
                  {departmentsData?.summary?.total_classrooms ??
                    deptList.reduce((acc, d) => acc + (d.classrooms_count || 0), 0)}
                </p>
                <p className="stat-label">Total Classrooms</p>
              </div>
            </div>

            <div className="stat-card stat-card-amber">
              <ShieldCheck aria-hidden="true" className="h-7 w-7 shrink-0 text-amber-600" />
              <div>
                <p className="stat-value">
                  {deptList.reduce((acc, d) => acc + (d.faculties_count || 0), 0)}
                </p>
                <p className="stat-label">Total Faculty</p>
              </div>
            </div>

            <div className="stat-card stat-card-cyan">
              <Users aria-hidden="true" className="h-7 w-7 shrink-0 text-teal-600" />
              <div>
                <p className="stat-value">
                  {departmentsData?.summary?.total_enrolled_students ??
                    deptList.reduce((acc, d) => acc + (d.enrolled_students || 0), 0)}
                </p>
                <p className="stat-label">Enrolled Students</p>
              </div>
            </div>
          </div>

          {/* Unified Compact Control Bar */}
          <div className="ui-card flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="ui-search-wrap flex-1 sm:max-w-xs">
              <IconSearch className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={deptSearch}
                onChange={(e) => setDeptSearch(e.target.value)}
                placeholder="Search department name or code..."
                className="ui-search-input"
              />
              {deptSearch && (
                <button
                  type="button"
                  onClick={() => setDeptSearch("")}
                  className="absolute right-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  title="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <StyledSelect
                value={deptBatchFilter}
                onChange={(e) => setDeptBatchFilter(e.target.value)}
                className="ui-select min-w-[155px]"
              >
                <option value="ALL">All Batches</option>
                {deptBatches.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.name}
                  </option>
                ))}
              </StyledSelect>

              <StyledSelect
                value={deptStatusFilter}
                onChange={(e) => setDeptStatusFilter(e.target.value)}
                className="ui-select"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </StyledSelect>
            </div>
          </div>

          {/* Loading */}
          {deptLoading && (
            <div className="ui-card flex flex-col items-center justify-center py-16">
              <RefreshCw className="h-6 w-6 animate-spin text-tabicon" />
              <p className="ui-muted-text mt-2">Loading assigned departments...</p>
            </div>
          )}

          {/* Error */}
          {deptError && !deptLoading && (
            <div className="ui-card flex flex-wrap items-center justify-between gap-3 border-rose-200 bg-rose-50/70 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-500" />
                <span className="font-semibold">{deptError}</span>
              </div>
              <button
                type="button"
                onClick={fetchAssignedDepartments}
                className="ui-btn-secondary-sm"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Try Again</span>
              </button>
            </div>
          )}

          {/* Department Cards Grid */}
          {!deptLoading && filteredDepts.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredDepts.map((d: any) => (
                <div
                  key={d.id}
                  className="ui-card group relative flex flex-col justify-between transition-all hover:border-indigo-300 hover:shadow-md dark:hover:border-indigo-700"
                >
                  <div>
                    {/* Top row: Code badge + Status */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="ui-badge-code font-mono">
                        {d.department_short_name || "DEPT"}
                      </span>
                      <span
                        className={
                          (d.status || "").toLowerCase() === "active"
                            ? "ui-badge-success"
                            : "ui-badge-warning"
                        }
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            (d.status || "").toLowerCase() === "active"
                              ? "bg-emerald-500"
                              : "bg-amber-400"
                          }`}
                        />
                        {d.status ? d.status.charAt(0).toUpperCase() + d.status.slice(1) : "Active"}
                      </span>
                    </div>

                    {/* Department Title */}
                    <h3 className="section-ti mt-3 transition-colors group-hover:text-tabicon dark:group-hover:text-indigo-400">
                      {d.department_name}
                    </h3>

                    {/* Programme info if available */}
                    {d.programme_name && (
                      <p className="section-mini-cap mt-0.5">{d.programme_name}</p>
                    )}

                    {/* Role Pill */}
                    <div className="mt-3 flex items-center gap-2">
                      <span className="ui-badge-purple">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Head of Department (HOD)</span>
                      </span>
                    </div>
                  </div>

                  {/* Metrics Footer */}
                  <div className="mt-4 border-t border-indigo-100/70 pt-3 dark:border-slate-800">
                    <div className="grid grid-cols-2 gap-2 text-center text-xs">
                      <div className="ui-subcard">
                        <div className="stat-value mt-3 !text-[20px]">
                          {d.courses_count ?? 0}
                        </div>
                        <div className="stat-label">Courses</div>
                      </div>
                      <div className="ui-subcard">
                        <div className="stat-value mt-3 !text-[20px]">
                          {d.classrooms_count ?? 0}
                        </div>
                        <div className="stat-label">Classrooms</div>
                      </div>
                      <div className="ui-subcard">
                        <div className="stat-value mt-3 !text-[20px]">
                          {d.faculties_count ?? 0}
                        </div>
                        <div className="stat-label">Faculty</div>
                      </div>
                      <div className="ui-subcard">
                        <div className="stat-value mt-3 !text-[20px]">
                          {d.enrolled_students ?? 0}
                        </div>
                        <div className="stat-label">Students</div>
                      </div>
                    </div>

                    {/* View Intelligence Action Button */}
                    <button
                      type="button"
                      onClick={() => handleOpenDeptDashboard(d)}
                      className="ui-btn-primary mt-3.5 w-full"
                    >
                      <BarChart3 className="h-3.5 w-3.5" />
                      <span>View Department Intelligence</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Empty State */}
          {!deptLoading && filteredDepts.length === 0 && (
            <div className="ui-empty-state">
              <div className="ui-icon-badge mb-3 rounded-full bg-purple-50 dark:bg-purple-950/50">
                <Building2 className="h-5 w-5" />
              </div>
              <h3 className="section-ti">
                {deptSearch ? "No Matching Departments Found" : "No Assigned Departments"}
              </h3>
              <p className="section-mini-cap mt-1 max-w-sm">
                {deptSearch
                  ? "Try clearing your search query to see all your assigned departments."
                  : "You have not been assigned as Head of Department (HOD) to any department yet. Institutional administrators can assign you in Academic Setup."}
              </p>
              {deptSearch && (
                <button
                  type="button"
                  onClick={() => setDeptSearch("")}
                  className="ui-btn-primary mt-4"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Clear Search</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ─── FULL-SCREEN DEPARTMENT INTELLIGENCE DASHBOARD (NARROW & WIDE) ─── */}
      <DepartmentFullScreenDashboard
        isOpen={Boolean(selectedDeptForDashboard)}
        onClose={() => {
          setSelectedDeptForDashboard(null);
          setDeptDashboardData(null);
        }}
        department={selectedDeptForDashboard}
        loading={deptDashboardLoading}
        error={deptDashboardError}
        data={deptDashboardData}
      />

      {/* ─── MODAL: DEPARTMENT INTELLIGENCE DASHBOARD (REPLACED BY FULL SCREEN) ─── */}
      {false && selectedDeptForDashboard && (
        <div
          className="ui-modal-backdrop"
          onClick={() => {
            setSelectedDeptForDashboard(null);
            setDeptDashboardData(null);
          }}
        >
          <div
            className="ui-modal-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-[#f9faff] px-6 py-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <div className="ui-icon-badge mt-0.5 shrink-0 rounded-xl bg-purple-100/80 dark:bg-purple-950/60">
                  <Building2 className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="section-ti">
                      {selectedDeptForDashboard.department_name}
                    </h2>
                    <span className="ui-badge-purple font-mono">
                      {selectedDeptForDashboard.department_short_name || "DEPT"}
                    </span>
                  </div>
                  <p className="section-mini-cap mt-0.5">
                    Department Intelligence &amp; Aggregated Classroom Analytics (HOD View)
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedDeptForDashboard(null);
                  setDeptDashboardData(null);
                }}
                className="ui-btn-icon shrink-0"
                title="Close"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain p-6">
              {deptDashboardLoading && (
                <div className="ui-empty-state">
                  <Loader2 className="mb-2 h-8 w-8 animate-spin text-tabicon" />
                  <p className="ui-muted-text">Aggregating department classroom telemetry...</p>
                </div>
              )}

              {deptDashboardError && !deptDashboardLoading && (
                <div className="ui-card border-rose-200 bg-rose-50/70 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                  <div className="mb-1 flex items-center gap-2 font-bold">
                    <AlertCircle className="h-4 w-4 shrink-0" /> Error Loading Department Intelligence
                  </div>
                  <p>{deptDashboardError}</p>
                </div>
              )}

              {!deptDashboardLoading && deptDashboardData && (
                <>
                  {/* Top-Level Department Counters (Section 4.2) */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="stat-card stat-card-purple">
                      <div className="ui-icon-badge shrink-0">
                        <BookOpen className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="stat-value">
                          {deptDashboardData.department?.total_courses || 0}
                        </div>
                        <div className="stat-label">Department Courses</div>
                        <div className="section-mini-cap">
                          {deptDashboardData.department?.classrooms_count || 0} active classrooms
                        </div>
                      </div>
                    </div>

                    <div className="stat-card stat-card-indigo">
                      <div className="ui-icon-badge shrink-0">
                        <Users className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="stat-value">
                          {deptDashboardData.department?.total_students || 0}
                        </div>
                        <div className="stat-label">Total Students</div>
                        <div className="section-mini-cap">
                          Enrolled across sections
                        </div>
                      </div>
                    </div>

                    <div className="stat-card stat-card-amber">
                      <div className="ui-icon-badge shrink-0 text-amber-600 dark:text-amber-400">
                        <ShieldCheck className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="stat-value">
                          {deptDashboardData.department?.total_faculty || 0}
                        </div>
                        <div className="stat-label">Total Faculty</div>
                        <div className="section-mini-cap">
                          Teaching &amp; coordinators
                        </div>
                      </div>
                    </div>

                    <div className="stat-card stat-card-emerald">
                      <div className="ui-icon-badge shrink-0 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="stat-value">
                          {deptDashboardData.syllabus_progress?.completion_percentage || 0}%
                        </div>
                        <div className="stat-label">Syllabus Completion</div>
                        <div className="section-mini-cap">
                          {deptDashboardData.syllabus_progress?.completed_topics || 0} /{" "}
                          {deptDashboardData.syllabus_progress?.total_topics || 0} topics
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Secondary Assessment Metrics Banner */}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <div className="ui-subcard flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="ui-label">CIA Class Average</div>
                        {deptDashboardData.cia_performance?.average_score_pct != null ? (
                          <div className="stat-value mt-1">
                            {deptDashboardData.cia_performance.average_score_pct}%
                          </div>
                        ) : (
                          <div className="no-content-text mt-1">No assessments</div>
                        )}
                      </div>
                      <div className="shrink-0">
                        <span className="ui-badge-code">
                          {deptDashboardData.cia_performance?.pass_rate_pct != null
                            ? `Pass: ${deptDashboardData.cia_performance.pass_rate_pct}%`
                            : "Pending evaluation"}
                        </span>
                      </div>
                    </div>

                    <div className="ui-subcard flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="ui-label">MCQ Assessment</div>
                        {deptDashboardData.mcq_performance?.average_score_pct != null ? (
                          <div className="stat-value mt-1">
                            {deptDashboardData.mcq_performance.average_score_pct}%
                          </div>
                        ) : (
                          <div className="no-content-text mt-1">No attempts</div>
                        )}
                      </div>
                      <div className="shrink-0">
                        <span className="ui-badge-warning">
                          {deptDashboardData.mcq_performance?.total_attempts || 0} attempts
                        </span>
                      </div>
                    </div>

                    <div className="ui-subcard flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="ui-label">Program Outcomes (PO)</div>
                        {deptDashboardData.copo_attainment?.average_po_percentage != null ? (
                          <div className="stat-value mt-1">
                            {deptDashboardData.copo_attainment.average_po_percentage}%
                          </div>
                        ) : (
                          <div className="no-content-text mt-1">Yet to be calculated</div>
                        )}
                      </div>
                      <div className="shrink-0">
                        <span className="ui-badge-purple">
                          {deptDashboardData.copo_attainment?.average_po_level != null
                            ? `Level: ${deptDashboardData.copo_attainment.average_po_level} / 3.0`
                            : "Scale 0-3"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Section Tabs */}
                  <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setDeptActiveSection("courses")}
                      className={`ui-tab-pill-2 ${
                        deptActiveSection === "courses" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                      }`}
                    >
                      <span>Courses &amp; Batches ({deptDashboardData.courses_breakdown?.length || 0})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeptActiveSection("classrooms")}
                      className={`ui-tab-pill-2 ${
                        deptActiveSection === "classrooms" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                      }`}
                    >
                      <span>Classrooms ({deptDashboardData.classrooms_comparison?.length || 0})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeptActiveSection("outliers")}
                      className={`ui-tab-pill-2 ${
                        deptActiveSection === "outliers" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                      }`}
                    >
                      <span>Statistical Outliers (σ)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeptActiveSection("blooms")}
                      className={`ui-tab-pill-2 ${
                        deptActiveSection === "blooms" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                      }`}
                    >
                      <span>Bloom&apos;s Taxonomy (K1-K6)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeptActiveSection("copo")}
                      className={`ui-tab-pill-2 ${
                        deptActiveSection === "copo" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                      }`}
                    >
                      <span>PO Attainment (NBA)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeptActiveSection("insights")}
                      className={`ui-tab-pill-2 ${
                        deptActiveSection === "insights" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                      }`}
                    >
                      <span>Key Insights &amp; Suggestions</span>
                    </button>
                  </div>

                  {/* ── Tab 1: Courses & Batch Performance ── */}
                  {deptActiveSection === "courses" && (
                    <div className="space-y-5">
                      {/* Batch Performance Segmentation (Section 4.2) */}
                      <div className="ui-card">
                        <h3 className="section-ti-sec mb-2 flex items-center gap-1.5">
                          <GraduationCap className="h-4 w-4 text-tabicon" /> Batch Assessment Segmentation
                        </h3>
                        {deptDashboardData.batch_performance?.length > 0 ? (
                          <div className="overflow-x-auto">
                            <table className="ui-table">
                              <thead>
                                <tr>
                                  <th>Batch Name</th>
                                  <th className="text-center">Enrolled Students</th>
                                  <th className="text-center">Evaluated Count</th>
                                  <th className="text-center">CIA Pass Rate</th>
                                  <th className="text-center">CIA Class Average</th>
                                </tr>
                              </thead>
                              <tbody>
                                {deptDashboardData.batch_performance.map((b: any, idx: number) => (
                                  <tr key={idx}>
                                    <td className="ui-body-text font-bold">{b.batch_name}</td>
                                    <td className="ui-body-text text-center font-bold">{b.student_count}</td>
                                    <td className="ui-body-text text-center">{b.appeared_students}</td>
                                    <td className="text-center">
                                      {b.cia_pass_rate != null ? (
                                        <span
                                          className={
                                            b.cia_pass_rate >= 70 ? "ui-badge-success" : "ui-badge-warning"
                                          }
                                        >
                                          {b.cia_pass_rate}%
                                        </span>
                                      ) : (
                                        <span className="no-content-text">Yet to be calculated</span>
                                      )}
                                    </td>
                                    <td className="ui-body-text text-center font-semibold">
                                      {b.cia_avg_pct != null ? (
                                        `${b.cia_avg_pct}%`
                                      ) : (
                                        <span className="no-content-text">No marks</span>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="ui-empty-state">
                            <p className="no-content-text">No batch-level student assessment data recorded yet.</p>
                          </div>
                        )}
                      </div>

                      {/* Course-Wise Performance Breakdown (Section 4.2) */}
                      <div className="ui-card">
                        <h3 className="section-ti-sec mb-2 flex items-center gap-1.5">
                          <BookOpen className="h-4 w-4 text-color2" /> Course-Wise Performance Breakdown
                        </h3>
                        {deptDashboardData.courses_breakdown?.length > 0 ? (
                          <div className="overflow-x-auto">
                            <table className="ui-table">
                              <thead>
                                <tr>
                                  <th>Course Code</th>
                                  <th>Course Title</th>
                                  <th className="text-center">Sections</th>
                                  <th className="text-center">Students</th>
                                  <th className="text-center">Syllabus %</th>
                                  <th className="text-center">CIA Pass %</th>
                                  <th className="text-center">CIA Avg %</th>
                                  <th className="text-center">MCQ Avg %</th>
                                </tr>
                              </thead>
                              <tbody>
                                {deptDashboardData.courses_breakdown.map((c: any) => (
                                  <tr key={c.course_id}>
                                    <td className="ui-table-code">{c.course_code}</td>
                                    <td className="ui-body-text">{c.course_title}</td>
                                    <td className="ui-body-text text-center font-bold">{c.classrooms_count}</td>
                                    <td className="ui-body-text text-center">{c.enrolled_students}</td>
                                    <td className="text-center">
                                      <span className="ui-badge-success">{c.syllabus_coverage_pct}%</span>
                                    </td>
                                    <td className="text-center">
                                      {c.cia_pass_rate != null ? (
                                        <span className="ui-badge-code">{c.cia_pass_rate}%</span>
                                      ) : (
                                        <span className="no-content-text">—</span>
                                      )}
                                    </td>
                                    <td className="ui-body-text text-center">
                                      {c.cia_avg_pct != null ? `${c.cia_avg_pct}%` : <span className="no-content-text">—</span>}
                                    </td>
                                    <td className="ui-body-text text-center">
                                      {c.mcq_avg_pct != null ? `${c.mcq_avg_pct}%` : <span className="no-content-text">—</span>}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="ui-empty-state">
                            <p className="no-content-text">No courses mapped to this department yet.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* ── Tab 2: Classroom Comparison ── */}
                  {deptActiveSection === "classrooms" && (
                    <div className="ui-card">
                      {(deptDashboardData.classrooms_comparison || []).length > 0 ? (
                        <div className="overflow-x-auto">
                          <table className="ui-table">
                            <thead>
                              <tr>
                                <th>Classroom / Section</th>
                                <th>Course</th>
                                <th>Faculty</th>
                                <th className="text-center">Students</th>
                                <th className="text-center">Syllabus %</th>
                                <th className="text-center">CIA Avg %</th>
                                <th className="text-center">CIA Pass %</th>
                                <th className="text-center">MCQ Avg %</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(deptDashboardData.classrooms_comparison || []).map((c: any) => (
                                <tr key={c.instance_id}>
                                  <td className="ui-body-text font-bold">{c.instance_name}</td>
                                  <td>
                                    <span className="ui-table-code">{c.course_code}</span>
                                    <div className="section-mini-cap max-w-xs truncate">{c.course_title}</div>
                                  </td>
                                  <td className="ui-body-text">{c.faculty_name}</td>
                                  <td className="ui-body-text text-center font-bold">{c.enrolled_students}</td>
                                  <td className="text-center">
                                    <span className="ui-badge-success">{c.syllabus_coverage_pct}%</span>
                                  </td>
                                  <td className="ui-body-text text-center">
                                    {c.cia_avg_pct != null ? `${c.cia_avg_pct}%` : <span className="no-content-text">—</span>}
                                  </td>
                                  <td className="text-center">
                                    {c.cia_pass_rate != null ? (
                                      <span className="ui-badge-code">{c.cia_pass_rate}%</span>
                                    ) : (
                                      <span className="no-content-text">—</span>
                                    )}
                                  </td>
                                  <td className="ui-body-text text-center">
                                    {c.mcq_avg_pct != null ? `${c.mcq_avg_pct}%` : <span className="no-content-text">—</span>}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="ui-empty-state">
                          <p className="no-content-text">No classroom comparison data available.</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ── Tab 3: Statistical Outliers (Section 4.2) ── */}
                  {deptActiveSection === "outliers" && (
                    <div className="space-y-4">
                      {/* Outlier Thresholds Banner */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="stat-card stat-card-purple">
                          <div className="ui-icon-badge shrink-0">
                            <BarChart3 className="h-5 w-5" />
                          </div>
                          <div>
                            <div className="stat-value">
                              {deptDashboardData.outlier_analysis?.mean != null
                                ? `${deptDashboardData.outlier_analysis.mean}%`
                                : "N/A"}
                            </div>
                            <div className="stat-label">Department Mean (μ)</div>
                          </div>
                        </div>
                        <div className="stat-card stat-card-indigo">
                          <div className="ui-icon-badge shrink-0">
                            <Target className="h-5 w-5" />
                          </div>
                          <div>
                            <div className="stat-value">
                              {deptDashboardData.outlier_analysis?.std_dev != null
                                ? `${deptDashboardData.outlier_analysis.std_dev}%`
                                : "N/A"}
                            </div>
                            <div className="stat-label">Std Deviation (σ)</div>
                          </div>
                        </div>
                        <div className="stat-card stat-card-emerald">
                          <div className="ui-icon-badge shrink-0 text-emerald-600 dark:text-emerald-400">
                            <TrendingUp className="h-5 w-5" />
                          </div>
                          <div>
                            <div className="stat-value">
                              {deptDashboardData.outlier_analysis?.upper_threshold != null
                                ? `${deptDashboardData.outlier_analysis.upper_threshold}%`
                                : "N/A"}
                            </div>
                            <div className="stat-label">Upper Threshold (μ + σ)</div>
                          </div>
                        </div>
                        <div className="stat-card stat-card-rose">
                          <div className="ui-icon-badge shrink-0 text-rose-600 dark:text-rose-400">
                            <TrendingDown className="h-5 w-5" />
                          </div>
                          <div>
                            <div className="stat-value">
                              {deptDashboardData.outlier_analysis?.lower_threshold != null
                                ? `${deptDashboardData.outlier_analysis.lower_threshold}%`
                                : "N/A"}
                            </div>
                            <div className="stat-label">Lower Threshold (μ - σ)</div>
                          </div>
                        </div>
                      </div>

                      {/* Top Performers (Classrooms above mu + sigma) */}
                      <div className="ui-card">
                        <h4 className="section-ti-sec mb-2 flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                          <TrendingUp className="h-4 w-4" /> Top Performers (Above Upper Threshold)
                        </h4>
                        {(deptDashboardData.outlier_analysis?.top_performers || []).length > 0 ? (
                          <div className="overflow-x-auto">
                            <table className="ui-table">
                              <thead>
                                <tr>
                                  <th>Classroom</th>
                                  <th>Course</th>
                                  <th>Faculty</th>
                                  <th className="text-center">Score</th>
                                  <th className="text-center">Delta from Mean</th>
                                </tr>
                              </thead>
                              <tbody>
                                {deptDashboardData.outlier_analysis.top_performers.map((p: any) => (
                                  <tr key={p.instance_id}>
                                    <td className="ui-body-text font-bold">{p.instance_name}</td>
                                    <td>
                                      <span className="ui-table-code">{p.course_code}</span>{" "}
                                      <span className="ui-body-text">- {p.course_title}</span>
                                    </td>
                                    <td className="ui-body-text">{p.faculty_name}</td>
                                    <td className="text-center">
                                      <span className="ui-badge-success">{p.score_pct}%</span>
                                    </td>
                                    <td className="ui-body-text text-center font-bold text-emerald-700 dark:text-emerald-300">
                                      +{p.delta_from_mean}%
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="ui-empty-state">
                            <p className="no-content-text">No classrooms performing above upper threshold standard deviation.</p>
                          </div>
                        )}
                      </div>

                      {/* Top Dips (Classrooms below mu - sigma) */}
                      <div className="ui-card">
                        <h4 className="section-ti-sec mb-2 flex items-center gap-1.5 text-rose-700 dark:text-rose-400">
                          <TrendingDown className="h-4 w-4" /> Top Dips / Low Performers (Below Lower Threshold)
                        </h4>
                        {(deptDashboardData.outlier_analysis?.top_dips || []).length > 0 ? (
                          <div className="overflow-x-auto">
                            <table className="ui-table">
                              <thead>
                                <tr>
                                  <th>Classroom</th>
                                  <th>Course</th>
                                  <th>Faculty</th>
                                  <th className="text-center">Score</th>
                                  <th className="text-center">Delta from Mean</th>
                                </tr>
                              </thead>
                              <tbody>
                                {deptDashboardData.outlier_analysis.top_dips.map((d: any) => (
                                  <tr key={d.instance_id}>
                                    <td className="ui-body-text font-bold">{d.instance_name}</td>
                                    <td>
                                      <span className="ui-table-code">{d.course_code}</span>{" "}
                                      <span className="ui-body-text">- {d.course_title}</span>
                                    </td>
                                    <td className="ui-body-text">{d.faculty_name}</td>
                                    <td className="text-center">
                                      <span className="ui-badge-warning">{d.score_pct}%</span>
                                    </td>
                                    <td className="ui-body-text text-center font-bold text-rose-700 dark:text-rose-300">
                                      {d.delta_from_mean}%
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="ui-empty-state">
                            <p className="no-content-text">No classrooms flagged below lower threshold standard deviation.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* ── Tab 4: Bloom's Taxonomy Distribution ── */}
                  {deptActiveSection === "blooms" && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                        {(deptDashboardData.knowledge_level_stats?.distribution || []).map((k: any, idx: number) => {
                          const hasScore = k.score_pct != null;
                          const isStrong = hasScore && k.score_pct >= 60;
                          const statCardVariants = [
                            "stat-card-indigo",
                            "stat-card-cyan",
                            "stat-card-purple",
                            "stat-card-emerald",
                            "stat-card-amber",
                            "stat-card-rose",
                          ];
                          return (
                            <div
                              key={k.level}
                              className={`stat-card ${statCardVariants[idx % statCardVariants.length]} stat-card-col`}
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="ui-badge-code">{k.level}</span>
                                  <span
                                    className={
                                      !hasScore
                                        ? "ui-badge-warning"
                                        : isStrong
                                        ? "ui-badge-success"
                                        : "inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                                    }
                                  >
                                    {!hasScore ? "Pending" : isStrong ? "Attained" : "Deficit"}
                                  </span>
                                </div>

                                <div className="mt-3">
                                  <div className="section-ti-sec">{k.name}</div>
                                  <div className="mt-1 flex items-baseline justify-between gap-2">
                                    <span className="stat-value">
                                      {hasScore ? `${k.score_pct}%` : "—"}
                                    </span>
                                    <span className="ui-muted-text">Target: 60%</span>
                                  </div>

                                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/80 dark:bg-slate-700">
                                    <div
                                      className={`h-full rounded-full transition-all duration-500 ${
                                        !hasScore
                                          ? "bg-slate-300 dark:bg-slate-600"
                                          : isStrong
                                          ? "bg-emerald-500"
                                          : "bg-rose-500"
                                      }`}
                                      style={{ width: `${Math.min(100, Math.max(0, k.score_pct || 0))}%` }}
                                    />
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-between border-t border-white/70 pt-2.5 dark:border-slate-700/60">
                                <span className="ui-muted-text">Taxonomy:</span>
                                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                  {k.level} Level
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <p className="section-mini-cap">
                        Cognitive performance is computed mathematically by aggregating question marks across internal CIA examinations and MCQ assessment questions for all classrooms in this department.
                      </p>
                    </div>
                  )}

                  {/* ── Tab 5: PO Attainment Summary (Exclusion Rule: Strictly NO Heatmap Articulation Matrix) ── */}
                  {deptActiveSection === "copo" && (
                    <div className="space-y-4">
                      <div className="ui-card flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="section-ti-sec">Department PO Attainment Overview</div>
                          <div className="section-mini-cap mt-0.5">
                            Accreditation Target: ≥ 70% threshold (2.10 on scale 0-3.0)
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="stat-value">
                            {deptDashboardData.copo_attainment?.average_po_percentage != null
                              ? `${deptDashboardData.copo_attainment.average_po_percentage}%`
                              : "Pending Calculation"}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
                        {(deptDashboardData.copo_attainment?.po_attainments || []).map((p: any, idx: number) => {
                          const hasData = p.has_data && p.percentage != null;
                          const statCardVariants = [
                            "stat-card-indigo",
                            "stat-card-cyan",
                            "stat-card-purple",
                            "stat-card-emerald",
                            "stat-card-amber",
                          ];
                          return (
                            <div
                              key={p.po}
                              className={`stat-card ${statCardVariants[idx % statCardVariants.length]} stat-card-col`}
                            >
                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="ui-badge-code">{p.po}</span>
                                  <span
                                    className={
                                      !hasData
                                        ? "ui-badge-warning"
                                        : p.is_attained
                                        ? "ui-badge-success"
                                        : "inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                                    }
                                  >
                                    {!hasData ? "Pending" : p.is_attained ? "Target Met" : "Deficit"}
                                  </span>
                                </div>

                                <div className="mt-3">
                                  <p className="section-mini-cap line-clamp-2 min-h-[2.25rem]" title={p.label}>
                                    {p.label}
                                  </p>
                                  <div className="mt-2 flex items-baseline justify-between gap-2">
                                    <span className="stat-value">
                                      {hasData ? `${p.percentage}%` : "—"}
                                    </span>
                                    <span className="ui-muted-text">Target: 70%</span>
                                  </div>

                                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/80 dark:bg-slate-700">
                                    <div
                                      className={`h-full rounded-full transition-all duration-500 ${
                                        !hasData
                                          ? "bg-slate-300 dark:bg-slate-600"
                                          : p.is_attained
                                          ? "bg-emerald-500"
                                          : "bg-rose-500"
                                      }`}
                                      style={{ width: `${Math.min(100, Math.max(0, p.percentage || 0))}%` }}
                                    />
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-between border-t border-white/70 pt-2.5 dark:border-slate-700/60">
                                <span className="ui-muted-text">3-Point Scale:</span>
                                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                  {p.level != null ? `${p.level} / 3.0` : "Pending"}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="ui-subcard text-[11px] text-slate-600 dark:text-slate-300">
                        <span className="font-bold text-tabicon dark:text-indigo-300">
                          NBA Accreditation Governance Note:
                        </span>{" "}
                        As specified in accreditation guidelines (Section 4.3), CO-PO articulation matrices apply only at the individual course level and are strictly omitted from departmental aggregation.
                      </div>
                    </div>
                  )}

                  {/* ── Tab 6: Dual-Tab Key Insights & Suggestions (Section 5.1 & 5.3) ── */}
                  {deptActiveSection === "insights" && (
                    <div className="space-y-4">
                      {/* Sub-tab toggle */}
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDeptInsightsTab("insights")}
                          className={`ui-tab-pill-2 ${
                            deptInsightsTab === "insights" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                          }`}
                        >
                          <Lightbulb className="h-3.5 w-3.5" />
                          <span>
                            Deterministic Key Insights ({deptDashboardData.key_insights?.length || 0})
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeptInsightsTab("suggestions")}
                          className={`ui-tab-pill-2 ${
                            deptInsightsTab === "suggestions" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                          }`}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Suggestions / Remedies</span>
                        </button>
                      </div>

                      {/* Sub-tab 1: Key Insights */}
                      {deptInsightsTab === "insights" && (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          {(deptDashboardData.key_insights || []).length > 0 ? (
                            (deptDashboardData.key_insights || []).map((ins: any, idx: number) => (
                              <div key={idx} className="ui-card space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="section-ti-sec">{ins.title}</span>
                                  {ins.std_dev != null && (
                                    <span className="ui-badge-purple">σ = {ins.std_dev}%</span>
                                  )}
                                </div>
                                <p className="ui-body-text">{ins.description}</p>
                                <p className="section-mini-cap">{ins.detail}</p>
                              </div>
                            ))
                          ) : (
                            <div className="ui-empty-state sm:col-span-2">
                              <p className="no-content-text">No deterministic insights generated yet.</p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Sub-tab 2: Suggestions / Remedies (Scoped out per Section 5.3) */}
                      {deptInsightsTab === "suggestions" && (
                        <div className="ui-empty-state space-y-3 border-purple-200 bg-purple-50/40 dark:border-purple-900/50 dark:bg-purple-950/20">
                          <div className="ui-icon-badge rounded-2xl bg-purple-100 dark:bg-purple-900">
                            <Sparkles className="h-5 w-5" />
                          </div>
                          <h4 className="section-ti">Course &amp; Classroom-Level Remedial Scope</h4>
                          <p className="section-mini-cap max-w-xl leading-relaxed">
                            {deptDashboardData.ai_suggestions?.notice ||
                              "AI pedagogical remedies and suggestions are scoped strictly to individual Course and Classroom dashboards to prevent generic advice. Department-level governance relies on deterministic statistical insights."}
                          </p>
                          <div className="ui-badge-purple">
                            Open individual Course or Classroom dashboards to generate granular, grounded AI remediation plans.
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PrivateRouter(MyAssignedCourses);
