import React, { useEffect, useMemo, useState } from "react";
import Models from "@/imports/models.import";
import MarqueeFilterText from "@/components/common/MarqueeFilterText";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  ArrowDownRight,
  ArrowUpRight,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronRight,
  Filter,
  GraduationCap,
  HelpCircle,
  Layers,
  Loader2,
  Target,
  Users,
  X,
} from "lucide-react";
import StatTabCard from "@/components/academic-setup/StatTabCard";
import ClassroomDashboard from "@/components/classroom-dashboard/ClassroomDashboard";
import ThresholdControlsBar from "@/components/academic-admin/ThresholdControlsBar";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

export type DeptDrillLevel = "overview" | "courses" | "classrooms" | "single_classroom";
export type DeptFocusSection = "ALL" | "K_LEVEL" | "PASS_RATE" | "CIA" | "MCQ" | "CO" | "PO" | "PSO" | "SYLLABUS";

interface DepartmentFullScreenDashboardProps {
  isOpen: boolean;
  onClose: () => void;
  department: any;
  loading: boolean;
  error: string | null;
  data: any;
  onRetry?: () => void;
}

export default function DepartmentFullScreenDashboard({
  isOpen,
  onClose,
  department,
  loading,
  error,
  data: rawData,
  onRetry,
}: DepartmentFullScreenDashboardProps) {
  const [liveData, setLiveData] = useState<any>(rawData);
  useEffect(() => {
    setLiveData(rawData);
  }, [rawData]);

  const [level, setLevel] = useState<DeptDrillLevel>("overview");
  const [focusSection, setFocusSection] = useState<DeptFocusSection>("ALL");
  const [passThreshold, setPassThreshold] = useState<number>(50);
  const [kLevelThreshold, setKLevelThreshold] = useState<number>(60);
  const [syllabusThreshold, setSyllabusThreshold] = useState<number>(50);

  const isFirstThresholdEffect = React.useRef(true);
  useEffect(() => {
    if (isFirstThresholdEffect.current) {
      isFirstThresholdEffect.current = false;
      return;
    }
    if (!isOpen || !department?.id) return;
    const timer = setTimeout(() => {
      Models.department
        .getDepartmentDashboard(department.id, undefined, {
          pass_threshold: passThreshold,
          k_level_threshold: kLevelThreshold,
          syllabus_threshold: syllabusThreshold,
        })
        .then((res: any) => {
          setLiveData(res);
        })
        .catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, [isOpen, department?.id, passThreshold, kLevelThreshold, syllabusThreshold]);

  const data = liveData || rawData;

  // Level 2: Tick-box filter & ordering for Courses
  const [selectedCourseIds, setSelectedCourseIds] = useState<number[] | null>(null);
  const [courseSortBy, setCourseSortBy] = useState<"contrib_desc" | "contrib_asc" | "score_desc" | "score_asc">("contrib_desc");
  const [activeCourse, setActiveCourse] = useState<any>(null);

  // Level 3: Tick-box filter & ordering for Classrooms
  const [selectedClassroomIds, setSelectedClassroomIds] = useState<number[] | null>(null);
  const [classroomSortBy, setClassroomSortBy] = useState<"score_desc" | "score_asc">("score_desc");
  const [activeClassroom, setActiveClassroom] = useState<any>(null);

  const courses: any[] = useMemo(() => data?.courses_breakdown || [], [data?.courses_breakdown]);
  const allClassrooms: any[] = useMemo(() => data?.classrooms_comparison || [], [data?.classrooms_comparison]);
  const kDist: any[] = useMemo(() => data?.knowledge_level_stats?.distribution || [], [data?.knowledge_level_stats?.distribution]);
  const coList: any[] = data?.co_attainment?.attainments || [];
  const poList: any[] = data?.copo_attainment?.po_attainments || [];
  const ciaPerf = data?.cia_performance || {};
  const mcqPerf = data?.mcq_performance || {};

  // Active course IDs for tick-box filter
  const effectiveCourseIds = useMemo(() => {
    if (selectedCourseIds !== null) return selectedCourseIds;
    return courses.map((c) => Number(c.course_id));
  }, [selectedCourseIds, courses]);

  const filteredCourses = useMemo(() => {
    const list = courses.filter((c) => effectiveCourseIds.includes(Number(c.course_id)));
    return [...list].sort((a, b) => {
      if (courseSortBy === "contrib_desc") return (b.cia_contribution_delta ?? -999) - (a.cia_contribution_delta ?? -999);
      if (courseSortBy === "contrib_asc") return (a.cia_contribution_delta ?? 999) - (b.cia_contribution_delta ?? 999);
      if (courseSortBy === "score_asc") return (a.cia_avg_pct ?? 999) - (b.cia_avg_pct ?? 999);
      return (b.cia_avg_pct ?? -1) - (a.cia_avg_pct ?? -1);
    });
  }, [courses, effectiveCourseIds, courseSortBy]);

  // Classrooms for activeCourse (or all if none)
  const courseClassrooms = useMemo(() => {
    if (!activeCourse) return allClassrooms;
    return allClassrooms.filter(
      (cl) =>
        Number(cl.course_id) === Number(activeCourse.course_id) ||
        String(cl.course_code || "").toLowerCase() === String(activeCourse.course_code || "").toLowerCase()
    );
  }, [allClassrooms, activeCourse]);

  const effectiveClassroomIds = useMemo(() => {
    if (selectedClassroomIds !== null) return selectedClassroomIds;
    return courseClassrooms.map((cl) => Number(cl.instance_id));
  }, [selectedClassroomIds, courseClassrooms]);

  const filteredClassrooms = useMemo(() => {
    const list = courseClassrooms.filter((cl) => effectiveClassroomIds.includes(Number(cl.instance_id)));
    return [...list].sort((a, b) => {
      if (classroomSortBy === "score_asc") return (a.cia_avg_pct ?? 999) - (b.cia_avg_pct ?? 999);
      return (b.cia_avg_pct ?? -1) - (a.cia_avg_pct ?? -1);
    });
  }, [courseClassrooms, effectiveClassroomIds, classroomSortBy]);

  // Aggregated K-Level Chart (CIA vs MCQ & Viva)
  const kChartItems = useMemo(
    () =>
      kDist.filter(
        (k) =>
          k.level === "K1" ||
          k.level === "K2" ||
          k.level === "K3" ||
          k.level === "K4" ||
          k.cia_pct !== null ||
          k.mcq_pct !== null ||
          k.score_pct !== null
      ),
    [kDist]
  );

  const kChartSeries = useMemo(
    () => [
      {
        name: "CIA (Confirmed Marks)",
        data: kChartItems.map((k) => Number(k.cia_pct ?? k.score_pct ?? 0)),
      },
      {
        name: "MCQ & Viva (Test Answers)",
        data: kChartItems.map((k) => Number(k.mcq_pct ?? k.score_pct ?? 0)),
      },
    ],
    [kChartItems]
  );

  const kChartOptions: any = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
      plotOptions: {
        bar: { horizontal: false, columnWidth: "56%", borderRadius: 5, dataLabels: { position: "top" } },
      },
      colors: ["#6366f1", "#10b981"],
      dataLabels: {
        enabled: true,
        offsetY: -16,
        formatter: (v: number) => (v > 0 ? `${Math.round(v)}%` : ""),
        style: { fontSize: "10px", fontWeight: "bold", colors: ["#1e293b"] },
      },
      xaxis: {
        categories: kChartItems.map((k) => k.level),
        labels: { style: { colors: "#475569", fontSize: "11px", fontWeight: 700 } },
      },
      yaxis: { min: 0, max: 100, labels: { formatter: (v: number) => `${Math.round(v)}%` } },
      annotations: {
        yaxis: [
          {
            y: kLevelThreshold,
            borderColor: "#ec4899",
            strokeDashArray: 3,
            label: { borderColor: "#ec4899", style: { color: "#fff", background: "#ec4899", fontSize: "10px" }, text: `Target: ${kLevelThreshold}%` },
          },
        ],
      },
      legend: { position: "bottom", fontSize: "11px" },
    }),
    [kChartItems, kLevelThreshold]
  );

  // Course Contribution Comparison Chart (Parent-scoped when narrowed down)
  const courseContribSeries = useMemo(() => {
    if (focusSection === "CO") {
      return [{ name: "CO Attainment Avg (%)", data: filteredCourses.map((c) => Number(c.co_avg_pct ?? c.cia_avg_pct ?? 0)) }];
    }
    if (focusSection === "PO") {
      return [{ name: "PO Contribution Avg (%)", data: filteredCourses.map((c) => Number(c.po_avg_pct ?? c.co_avg_pct ?? c.cia_avg_pct ?? 0)) }];
    }
    if (focusSection === "PSO") {
      return [{ name: "PSO Contribution Avg (%)", data: filteredCourses.map((c) => Number(c.pso_avg_pct ?? c.co_avg_pct ?? c.cia_avg_pct ?? 0)) }];
    }
    if (focusSection === "SYLLABUS") {
      return [{ name: "Syllabus Coverage (%)", data: filteredCourses.map((c) => Number(c.syllabus_coverage_pct ?? 0)) }];
    }
    if (focusSection === "K_LEVEL") {
      return [
        { name: "K1 (%)", data: filteredCourses.map((c) => Number(c.k_levels?.K1 ?? c.cia_avg_pct ?? 0)) },
        { name: "K2 (%)", data: filteredCourses.map((c) => Number(c.k_levels?.K2 ?? c.cia_avg_pct ?? 0)) },
        { name: "K3 (%)", data: filteredCourses.map((c) => Number(c.k_levels?.K3 ?? c.cia_avg_pct ?? 0)) },
        { name: "K4 (%)", data: filteredCourses.map((c) => Number(c.k_levels?.K4 ?? c.cia_avg_pct ?? 0)) },
      ];
    }
    if (focusSection === "CIA") {
      return [{ name: "CIA Avg (%)", data: filteredCourses.map((c) => Number(c.cia_avg_pct ?? 0)) }];
    }
    if (focusSection === "MCQ") {
      return [{ name: "MCQ & Viva Avg (%)", data: filteredCourses.map((c) => Number(c.mcq_avg_pct ?? 0)) }];
    }
    return [
      {
        name: "CIA Avg (%)",
        data: filteredCourses.map((c) => Number(c.cia_avg_pct ?? 0)),
      },
      {
        name: "MCQ & Viva Avg (%)",
        data: filteredCourses.map((c) => Number(c.mcq_avg_pct ?? 0)),
      },
    ];
  }, [filteredCourses, focusSection]);

  const courseContribOptions: any = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
      plotOptions: {
        bar: { horizontal: false, columnWidth: "52%", borderRadius: 5, dataLabels: { position: "top" } },
      },
      colors: ["#6366f1", "#10b981"],
      dataLabels: {
        enabled: true,
        offsetY: -16,
        formatter: (v: number) => (v > 0 ? `${Math.round(v)}%` : ""),
        style: { fontSize: "10px", fontWeight: "bold", colors: ["#1e293b"] },
      },
      xaxis: {
        categories: filteredCourses.map((c) => c.course_code || c.course_title),
        labels: { style: { colors: "#475569", fontSize: "11px", fontWeight: 700 } },
      },
      yaxis: { min: 0, max: 100, labels: { formatter: (v: number) => `${Math.round(v)}%` } },
      legend: { position: "bottom", fontSize: "11px" },
    }),
    [filteredCourses]
  );

  // Guard placed AFTER all hooks so hook execution order never changes across renders
  if (!isOpen || !department) return null;

  // Navigation helpers (Narrow & Wide)
  const goToCourseContributions = (section: DeptFocusSection = "ALL") => {
    setFocusSection(section);
    setSelectedCourseIds(courses.map((c) => Number(c.course_id)));
    setLevel("courses");
  };

  const goToCourseClassrooms = (course: any) => {
    setActiveCourse(course);
    const matching = allClassrooms.filter(
      (cl) =>
        Number(cl.course_id) === Number(course.course_id) ||
        String(cl.course_code || "").toLowerCase() === String(course.course_code || "").toLowerCase()
    );
    setSelectedClassroomIds(matching.map((cl) => Number(cl.instance_id)));
    setLevel("classrooms");
  };

  const goToSingleClassroom = (classroom: any) => {
    setActiveClassroom(classroom);
    setLevel("single_classroom");
  };

  const toggleCourseCheckbox = (courseId: number) => {
    const exists = effectiveCourseIds.includes(courseId);
    setSelectedCourseIds(
      exists
        ? effectiveCourseIds.filter((id) => id !== courseId)
        : [...effectiveCourseIds, courseId]
    );
  };

  const toggleClassroomCheckbox = (instanceId: number) => {
    const exists = effectiveClassroomIds.includes(instanceId);
    setSelectedClassroomIds(
      exists
        ? effectiveClassroomIds.filter((id) => id !== instanceId)
        : [...effectiveClassroomIds, instanceId]
    );
  };

  return (
    <div className="w-full space-y-5">
      {/* ── Inline Header + Narrow/Wide Breadcrumb Bar ── */}
      <div className="ui-card-compact">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {level !== "overview" && (
              <button
                type="button"
                onClick={() => {
                  if (level === "single_classroom") setLevel("classrooms");
                  else if (level === "classrooms") setLevel("courses");
                  else setLevel("overview");
                }}
                className="ui-btn-secondary-sm shrink-0 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
            )}
            <div className="ui-icon-badge !h-10 !w-10 shrink-0">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="section-ti truncate">{department.department_name}</h2>
                <span className="ui-badge-code">{department.department_short_name || "DEPT"}</span>
            </div>
              {/* Interactive Breadcrumb (Move Narrow & Wide) */}
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                <button
                  type="button"
                  onClick={() => setLevel("overview")}
                  className={`hover:underline cursor-pointer ${level === "overview" ? "font-bold text-indigo-600 dark:text-indigo-400" : ""}`}
                >
                  Department Overview
                </button>
                {(level === "courses" || level === "classrooms" || level === "single_classroom") && (
                  <>
                    <ChevronRight className="h-3 w-3" />
                    <button
                      type="button"
                      onClick={() => setLevel("courses")}
                      className={`hover:underline cursor-pointer ${level === "courses" ? "font-bold text-indigo-600 dark:text-indigo-400" : ""}`}
                    >
                      Course Contributions
                    </button>
                  </>
                )}
                {(level === "classrooms" || level === "single_classroom") && activeCourse && (
                  <>
                    <ChevronRight className="h-3 w-3" />
                    <button
                      type="button"
                      onClick={() => setLevel("classrooms")}
                      className={`hover:underline cursor-pointer ${level === "classrooms" ? "font-bold text-indigo-600 dark:text-indigo-400" : ""}`}
                    >
                      {activeCourse.course_code} Classrooms
                    </button>
                  </>
                )}
                {level === "single_classroom" && activeClassroom && (
                  <>
                    <ChevronRight className="h-3 w-3" />
                    <span className="font-bold text-indigo-600 dark:text-indigo-400">
                      {activeClassroom.instance_name}
                    </span>
                  </>
                )}
            </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="ui-btn-secondary-sm shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
            <span>Back to List</span>
          </button>
        </div>
      </div>

      {/* ── Inline Body ── */}
      <div className="space-y-5">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 text-slate-500">
              <Loader2 className="h-10 w-10 animate-spin text-indigo-600 mb-3" />
              <p className="text-sm font-medium">Loading department intelligence dashboard...</p>
            </div>
          ) : error ? (
            <div className="ui-card text-center py-12 space-y-3">
              <p className="text-sm font-semibold text-rose-600">{error}</p>
              {onRetry && (
                <button type="button" onClick={onRetry} className="ui-btn-primary">
                  Retry
                </button>
              )}
            </div>
          ) : level === "overview" ? (
            /* ═══════════════════════════════════════════════════════════════
               LEVEL 1: DEPARTMENT OVERVIEW (AGGREGATED ACROSS ALL COURSES)
               ═══════════════════════════════════════════════════════════════ */
            <div className="space-y-5">
              {/* Interactive Threshold Controls */}
              <ThresholdControlsBar
                passThreshold={passThreshold}
                onPassThresholdChange={setPassThreshold}
                kLevelThreshold={kLevelThreshold}
                onKLevelThresholdChange={setKLevelThreshold}
                syllabusThreshold={syllabusThreshold}
                onSyllabusThresholdChange={setSyllabusThreshold}
              />

              {/* Top KPI Row */}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
                <StatTabCard
                  icon={<BookOpen className="h-7 w-7 text-indigo-600" />}
                  label="Courses"
                  subLabel={`${data?.department?.classrooms_count || 0} classrooms`}
                  count={data?.department?.total_courses || courses.length}
                  colorTheme="indigo"
                />
                <StatTabCard
                  icon={<Users className="h-7 w-7 text-emerald-600" />}
                  label="Students"
                  subLabel={`${data?.department?.total_faculty || 0} faculty`}
                  count={data?.department?.total_students || 0}
                  colorTheme="emerald"
                />
                <StatTabCard
                  icon={<BarChart3 className="h-7 w-7 text-purple-600" />}
                  label="Dept CIA Pass %"
                  subLabel={`Avg: ${ciaPerf.average_score_pct ?? "—"}%`}
                  count={ciaPerf.pass_rate_pct !== null && ciaPerf.pass_rate_pct !== undefined ? `${ciaPerf.pass_rate_pct}%` : "—"}
                  colorTheme="purple"
                />
                <StatTabCard
                  icon={<HelpCircle className="h-7 w-7 text-amber-500" />}
                  label="Dept MCQ & Viva"
                  subLabel={`${mcqPerf.total_attempts || 0} attempts`}
                  count={mcqPerf.average_score_pct !== null && mcqPerf.average_score_pct !== undefined ? `${mcqPerf.average_score_pct}%` : "—"}
                  colorTheme="amber"
                />
                <StatTabCard
                  icon={<Target className="h-7 w-7 text-cyan-600" />}
                  label="Dept CO Avg"
                  subLabel="Target ≥ 70%"
                  count={data?.co_attainment?.average_co_percentage !== null && data?.co_attainment?.average_co_percentage !== undefined ? `${data.co_attainment.average_co_percentage}%` : "—"}
                  colorTheme="cyan"
                />
                <StatTabCard
                  icon={<Award className="h-7 w-7 text-rose-600" />}
                  label="Dept PO Avg (12 POs)"
                  subLabel={`${data?.copo_attainment?.average_po_level ?? "—"} / 3.0`}
                  count={data?.copo_attainment?.average_po_percentage !== null && data?.copo_attainment?.average_po_percentage !== undefined ? `${data.copo_attainment.average_po_percentage}%` : "—"}
                  colorTheme="rose"
                />
            </div>

              {/* Row 1: Aggregated K-Level Performance (CIA vs MCQ) + Aggregated Pass Percentage (CIA & MCQ) */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="ui-card flex flex-col justify-between space-y-4">
                  <div className="ui-card-header">
                    <div className="flex items-center gap-2.5">
                      <div className="ui-icon-badge"><Layers className="h-4 w-4" /></div>
                      <div>
                        <h3 className="section-ti">Aggregated K-Level Performance (CIA vs MCQ &amp; Viva)</h3>
                        <p className="section-mini-cap">Combined cognitive mastery across all department courses</p>
            </div>
            </div>
                    <button
                      type="button"
                      onClick={() => goToCourseContributions("K_LEVEL")}
                      className="ui-btn-secondary-sm cursor-pointer"
                    >
                      <span>Details</span>
                      <ChevronRight className="h-3 w-3" />
                    </button>
            </div>

                  <div className="ui-subcard h-64 w-full !p-3">
                    {kChartItems.length > 0 ? (
                      <ReactApexChart
                        key={`dept-k-${department?.id}-${kChartItems.length}`}
                        options={kChartOptions}
                        series={kChartSeries}
                        type="bar"
                        height={230}
                        width="100%"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <p className="no-content-text">No K-level telemetry recorded yet</p>
            </div>
                    )}
            </div>
            </div>

                <div className="ui-card flex flex-col justify-between space-y-4">
                  <div className="ui-card-header">
                    <div className="flex items-center gap-2.5">
                      <div className="ui-icon-badge"><BarChart3 className="h-4 w-4" /></div>
                      <div>
                        <h3 className="section-ti">Aggregated Pass Percentage &amp; Assessment Summary</h3>
                        <p className="section-mini-cap">Combined CIA &amp; MCQ/Viva pass rates across all courses</p>
            </div>
            </div>
                    <button
                      type="button"
                      onClick={() => goToCourseContributions("PASS_RATE")}
                      className="ui-btn-secondary-sm cursor-pointer"
                    >
                      <span>Details</span>
                      <ChevronRight className="h-3 w-3" />
                    </button>
            </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="ui-subcard !p-4 space-y-2 border-indigo-100 dark:border-indigo-900/40">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                        CIA (Confirmed Marks)
                      </span>
                      <div className="text-2xl font-extrabold text-indigo-700 dark:text-indigo-300">
                        {ciaPerf.pass_rate_pct !== null && ciaPerf.pass_rate_pct !== undefined ? `${ciaPerf.pass_rate_pct}% Pass` : "—"}
            </div>
                      <p className="section-mini-cap">
                        Avg Score: {ciaPerf.average_score_pct ?? "—"}% • {ciaPerf.appeared_students || 0} appeared
                      </p>
            </div>

                    <div className="ui-subcard !p-4 space-y-2 border-emerald-100 dark:border-emerald-900/40">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                        MCQ &amp; Viva (Test Answers)
                      </span>
                      <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-300">
                        {mcqPerf.average_score_pct !== null && mcqPerf.average_score_pct !== undefined ? `${mcqPerf.average_score_pct}% Avg` : "—"}
            </div>
                      <p className="section-mini-cap">
                        {mcqPerf.total_attempts || 0} submissions across {mcqPerf.total_tests || 0} tests
                      </p>
            </div>
            </div>

                  <div className="ui-subcard !p-3 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      Inspect course-by-course contribution to department pass &amp; score averages
                    </span>
                    <button
                      type="button"
                      onClick={() => goToCourseContributions("PASS_RATE")}
                      className="font-bold text-indigo-600 hover:underline dark:text-indigo-400 cursor-pointer"
                    >
                      View Course Breakdown →
                    </button>
            </div>
            </div>
            </div>

              {/* Row 2: Aggregated CO Attainment & Standard 12 PO Attainment */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="ui-card flex flex-col justify-between space-y-4">
                  <div className="ui-card-header">
                    <div className="flex items-center gap-2.5">
                      <div className="ui-icon-badge"><Target className="h-4 w-4" /></div>
                      <div>
                        <h3 className="section-ti">Aggregated CO Attainment (CO1–CO5)</h3>
                        <p className="section-mini-cap">Department-wide Course Outcome attainment across all courses</p>
            </div>
            </div>
                    <button
                      type="button"
                      onClick={() => goToCourseContributions("CO")}
                      className="ui-btn-secondary-sm cursor-pointer"
                    >
                      <span>Details</span>
                      <ChevronRight className="h-3 w-3" />
                    </button>
            </div>

                  <div className="ui-subcard space-y-3">
                    {coList.map((co: any) => (
                      <div key={co.co_code} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {co.co_code} <span className="font-normal text-slate-400">({co.bloom_level})</span>
                          </span>
                          <span className={co.is_attained ? "font-extrabold text-emerald-600" : "font-extrabold text-amber-600"}>
                            {co.percentage !== null && co.percentage !== undefined ? `${co.percentage}%` : "—"}
                          </span>
            </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${co.is_attained ? "bg-emerald-500" : "bg-amber-500"}`}
                            style={{ width: `${Math.min(100, co.percentage || 0)}%` }}
                          />
            </div>
            </div>
                    ))}
            </div>
            </div>

                <div className="ui-card flex flex-col justify-between space-y-4">
                  <div className="ui-card-header">
                    <div className="flex items-center gap-2.5">
                      <div className="ui-icon-badge"><Award className="h-4 w-4" /></div>
                      <div>
                        <h3 className="section-ti">Aggregated PO Attainment (All 12 Standard POs)</h3>
                        <p className="section-mini-cap">PO1–PO12 attainment across all department courses</p>
            </div>
            </div>
                    <button
                      type="button"
                      onClick={() => goToCourseContributions("PO")}
                      className="ui-btn-secondary-sm cursor-pointer"
                    >
                      <span>Details</span>
                      <ChevronRight className="h-3 w-3" />
                    </button>
            </div>

                  <div className="ui-subcard max-h-64 overflow-y-auto space-y-2.5 pr-1">
                    {poList.map((po: any) => (
                      <div key={po.po} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[65%]">
                            <span className="text-indigo-600 dark:text-indigo-400">{po.po}</span>{" "}
                            <span className="font-normal text-slate-400">({po.label})</span>
                          </span>
                          <span className={po.is_attained ? "ui-badge-success" : "ui-badge-warning"}>
                            {po.percentage !== null && po.percentage !== undefined ? `${po.percentage}%` : "—"}
                          </span>
            </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${po.is_attained ? "bg-indigo-600" : "bg-amber-500"}`}
                            style={{ width: `${Math.min(100, po.percentage || 0)}%` }}
                          />
            </div>
            </div>
                    ))}
            </div>
            </div>
            </div>

              {/* Row 3: Improving & Descending Classrooms + Department Insights */}
              {(() => {
                const evaluated = allClassrooms
                  .map((cl: any) => ({
                    ...cl,
                    _score: cl.performance_score ?? cl.cia_avg_pct ?? cl.mcq_avg_pct ?? null,
                  }))
                  .filter((cl: any) => cl._score !== null && cl._score !== undefined);
                const sortedDesc = [...evaluated].sort((a: any, b: any) => Number(b._score) - Number(a._score));
                const sortedAsc = [...evaluated].sort((a: any, b: any) => Number(a._score) - Number(b._score));

                const rawTop = data?.outlier_analysis?.top_performers || [];
                const rawDips = data?.outlier_analysis?.top_dips || [];

                const improvingList =
                  rawTop.length > 0
                    ? rawTop
                    : sortedDesc.filter((c: any) => Number(c._score) >= passThreshold).slice(0, 4).length > 0
                    ? sortedDesc.filter((c: any) => Number(c._score) >= passThreshold).slice(0, 4)
                    : sortedDesc.slice(0, 3);

                const improvingIds = new Set(improvingList.map((c: any) => c.instance_id));
                const descendingList =
                  rawDips.length > 0
                    ? rawDips
                    : sortedAsc
                        .filter((c: any) => Number(c._score) < passThreshold || !improvingIds.has(c.instance_id))
                        .slice(0, 4);

                return (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <div className="ui-card space-y-3">
                      <div className="ui-card-header">
                        <div className="flex items-center gap-2.5">
                          <div className="ui-icon-badge"><GraduationCap className="h-4 w-4" /></div>
                          <div>
                            <h3 className="section-ti">Improving &amp; Descending Classrooms</h3>
                            <p className="section-mini-cap">Top performing vs low performing classrooms in this department</p>
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="ui-subcard !p-3 border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/40 dark:bg-emerald-950/20 space-y-2">
                          <span className="text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
                            Top / Improving Classrooms
                          </span>
                          {improvingList.length > 0 ? (
                            improvingList.map((tp: any) => {
                              const sc = tp.score_pct ?? tp.score ?? tp._score;
                              return (
                                <button
                                  key={tp.instance_id}
                                  type="button"
                                  onClick={() => goToSingleClassroom(tp)}
                                  className="w-full flex items-center justify-between gap-2 rounded-lg bg-white p-2 text-left text-xs transition hover:bg-emerald-50/70 dark:bg-slate-800 dark:hover:bg-emerald-950/30 cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <div className="font-bold truncate text-slate-900 dark:text-white">{tp.instance_name}</div>
                                    <div className="text-[10px] text-slate-500 truncate">{tp.course_code} • {tp.faculty_name}</div>
                                  </div>
                                  <span className="font-extrabold text-emerald-600 shrink-0">{sc}%</span>
                                </button>
                              );
                            })
                          ) : (
                            <p className="text-xs text-slate-500">No evaluated classrooms yet.</p>
                          )}
                        </div>
                        <div className="ui-subcard !p-3 border-rose-200 bg-rose-50/40 dark:border-rose-900/40 dark:bg-rose-950/20 space-y-2">
                          <span className="text-[11px] font-bold uppercase text-rose-700 dark:text-rose-300">
                            Descending / Low Performing
                          </span>
                          {descendingList.length > 0 ? (
                            descendingList.map((td: any) => {
                              const sc = td.score_pct ?? td.score ?? td._score;
                              return (
                                <button
                                  key={td.instance_id}
                                  type="button"
                                  onClick={() => goToSingleClassroom(td)}
                                  className="w-full flex items-center justify-between gap-2 rounded-lg bg-white p-2 text-left text-xs transition hover:bg-rose-50/70 dark:bg-slate-800 dark:hover:bg-rose-950/30 cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <div className="font-bold truncate text-slate-900 dark:text-white">{td.instance_name}</div>
                                    <div className="text-[10px] text-slate-500 truncate">{td.course_code} • {td.faculty_name}</div>
                                  </div>
                                  <span className="font-extrabold text-rose-600 shrink-0">{sc}%</span>
                                </button>
                              );
                            })
                          ) : (
                            <p className="text-xs text-slate-500">No low-performing classrooms flagged.</p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="ui-card space-y-3">
                      <div className="ui-card-header">
                        <div className="flex items-center gap-2.5">
                          <div className="ui-icon-badge"><Target className="h-4 w-4" /></div>
                          <div>
                            <h3 className="section-ti">Department Performance Insights</h3>
                            <p className="section-mini-cap">Courses &amp; outcomes requiring attention</p>
                          </div>
                        </div>
                      </div>
                      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                        {(data?.key_insights || []).length > 0 ? (
                          data.key_insights.map((ins: any, idx: number) => (
                            <div key={idx} className="ui-subcard !p-3 space-y-1">
                              <div className="text-xs font-bold text-slate-900 dark:text-white">{ins.title}</div>
                              <p className="text-xs text-slate-600 dark:text-slate-300">{ins.description}</p>
                            </div>
                          ))
                        ) : (
                          <p className="text-xs text-slate-500">No department insights generated yet.</p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Row 4: PSO Attainment + Syllabus Coverage & Low-Coverage Classes (syllabus_completions) */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="ui-card flex flex-col justify-between space-y-4">
                  <div className="ui-card-header">
                    <div className="flex items-center gap-2.5">
                      <div className="ui-icon-badge"><Award className="h-4 w-4" /></div>
                      <div>
                        <h3 className="section-ti">Aggregated PSO Attainment (PSO1–PSO3)</h3>
                        <p className="section-mini-cap">Program Specific Outcome attainment across department courses</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => goToCourseContributions("PSO")}
                      className="ui-btn-secondary-sm cursor-pointer"
                    >
                      <span>Details</span>
                      <ChevronRight className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="ui-subcard space-y-2.5">
                    {(data?.copso_attainment?.pso_attainments || []).length > 0 ? (
                      data.copso_attainment.pso_attainments.map((pso: any) => (
                        <div key={pso.pso} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-800 dark:text-slate-200">{pso.pso} <span className="font-normal text-slate-400">({pso.label})</span></span>
                            <span className={pso.is_attained ? "ui-badge-success" : "ui-badge-warning"}>
                              {pso.percentage !== null && pso.percentage !== undefined ? `${pso.percentage}%` : "—"}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${pso.is_attained ? "bg-emerald-600" : "bg-amber-500"}`}
                              style={{ width: `${Math.min(100, pso.percentage || 0)}%` }}
                            />
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-500">No PSO attainment data available yet.</p>
                    )}
                  </div>
                </div>

                <div className="ui-card flex flex-col justify-between space-y-4">
                  <div className="ui-card-header">
                    <div className="flex items-center gap-2.5">
                      <div className="ui-icon-badge"><BookOpen className="h-4 w-4" /></div>
                      <div>
                        <h3 className="section-ti">Syllabus Coverage &amp; Low-Coverage Classes (&lt; {syllabusThreshold}%)</h3>
                        <p className="section-mini-cap">
                          From <code className="font-mono">syllabus_completions</code> • Dept Avg: <strong>{data?.syllabus_progress?.completion_percentage ?? 0}%</strong>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => goToCourseContributions("SYLLABUS")}
                      className="ui-btn-secondary-sm cursor-pointer"
                    >
                      <span>Narrow Down</span>
                      <ChevronRight className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="ui-subcard !p-3 space-y-2 max-h-56 overflow-y-auto">
                    {(() => {
                      const lowSyl = allClassrooms
                        .filter((c: any) => (c.syllabus_coverage_pct ?? 0) < syllabusThreshold)
                        .sort((a: any, b: any) => (a.syllabus_coverage_pct ?? 0) - (b.syllabus_coverage_pct ?? 0));
                      return lowSyl.length > 0 ? (
                        lowSyl.map((cl: any) => (
                          <button
                            key={cl.instance_id}
                            type="button"
                            onClick={() => goToSingleClassroom(cl)}
                            className="w-full flex items-center justify-between gap-2 rounded-lg border border-rose-200/70 bg-rose-50/40 p-2 text-left text-xs hover:bg-rose-50 dark:border-rose-900/40 dark:bg-rose-950/20 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="font-bold truncate text-slate-900 dark:text-white">{cl.instance_name}</div>
                              <div className="text-[10px] text-slate-500 truncate">{cl.course_code} • {cl.faculty_name} ({cl.completed_topics ?? 0}/{cl.total_topics ?? 0})</div>
                            </div>
                            <span className="font-extrabold text-rose-600 shrink-0">{cl.syllabus_coverage_pct ?? 0}%</span>
                          </button>
                        ))
                      ) : (
                        <p className="text-xs text-emerald-600 font-semibold py-4 text-center">All classrooms have ≥ {syllabusThreshold}% syllabus coverage.</p>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* Row 5: Batch-Wise PO Attainment */}
              {(data?.batch_performance || []).length > 0 && (
                <div className="ui-card space-y-3">
                  <div className="ui-card-header">
                    <div className="flex items-center gap-2.5">
                      <div className="ui-icon-badge"><Users className="h-4 w-4" /></div>
                      <div>
                        <h3 className="section-ti">Batch-Wise PO Attainment (PO1–PO12)</h3>
                        <p className="section-mini-cap">Program Outcome attainment segmented by student batch</p>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {data.batch_performance.map((b: any, idx: number) => (
                      <div key={b.batch_id || idx} className="ui-subcard !p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">{b.batch_name}</span>
                          <span className="ui-badge-indigo">{b.student_count} Students</span>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-500">CIA Avg: <strong>{b.cia_avg_pct ?? "—"}%</strong></span>
                          <span className="text-slate-500">Pass: <strong>{b.cia_pass_rate ?? "—"}%</strong></span>
                        </div>
                        <div className="flex flex-wrap gap-1 pt-1">
                          {(b.po_attainments || []).slice(0, 6).map((po: any) => (
                            <span key={po.po} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {po.po}: {po.percentage !== null ? `${po.percentage}%` : "—"}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : level === "courses" ? (
            /* ═══════════════════════════════════════════════════════════════
               LEVEL 2: COURSE CONTRIBUTIONS (NARROW DOWN 1 + COURSE TICK-BOXES)
               ═══════════════════════════════════════════════════════════════ */
            <div className="space-y-5">
              <div className="ui-card space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="ui-icon-badge !h-8 !w-8"><Filter className="h-4 w-4" /></div>
                    <div>
                      <h3 className="section-ti text-sm">
                        Course Contributions ({focusSection === "ALL" ? "All Metrics" : focusSection.replace("_", " ")})
                      </h3>
                      <p className="section-mini-cap">
                        Tick-box filter for courses. Click any course card to narrow down to its classrooms.
                      </p>
            </div>
            </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <select
                      value={courseSortBy}
                      onChange={(e) => setCourseSortBy(e.target.value as any)}
                      className="ui-select !h-8 !py-1 text-xs"
                    >
                      <option value="contrib_desc">Order: Contribution High → Low</option>
                      <option value="contrib_asc">Order: Contribution Low → High</option>
                      <option value="score_desc">Order: Score High → Low</option>
                      <option value="score_asc">Order: Score Low → High</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setSelectedCourseIds(courses.map((c) => Number(c.course_id)))}
                      className="text-indigo-600 hover:underline cursor-pointer"
                    >
                      Select All
                    </button>
                    <span>•</span>
                    <button
                      type="button"
                      onClick={() => setSelectedCourseIds([])}
                      className="text-slate-500 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
            </div>
            </div>

                <div className="flex flex-wrap gap-2">
                  {courses.map((c) => {
                    const cid = Number(c.course_id);
                    const checked = effectiveCourseIds.includes(cid);
                    return (
                      <label
                        key={cid}
                        className={`neurobe-filter-choice inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs select-none ${
                          checked
                            ? "border-indigo-400 bg-indigo-50 text-indigo-900 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-100"
                            : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCourseCheckbox(cid)}
                          className="h-3.5 w-3.5 flex-shrink-0 rounded border-slate-300 text-indigo-600"
                        />
                        <span className="font-bold flex-shrink-0">{c.course_code}</span>
                        <MarqueeFilterText
                          text={c.course_title}
                          tooltip={`${c.course_code} — ${c.course_title}`}
                          maxWidth={160}
                          className="opacity-75"
                        />
                      </label>
                    );
                  })}
            </div>
            </div>

              {filteredCourses.length > 0 && (
                <div className="ui-card space-y-3">
                  <h4 className="section-ti text-sm">
                    {focusSection === "CO"
                      ? "Course Contribution to CO Attainment (%)"
                      : focusSection === "PO"
                      ? "Course Contribution to PO Attainment (%)"
                      : focusSection === "PSO"
                      ? "Course Contribution to PSO Attainment (%)"
                      : focusSection === "K_LEVEL"
                      ? "Course Contribution to Bloom's K-Levels (%)"
                      : focusSection === "SYLLABUS"
                      ? "Course Syllabus Coverage (%)"
                      : focusSection === "CIA"
                      ? "Course Contribution to CIA (%)"
                      : focusSection === "MCQ"
                      ? "Course Contribution to MCQ & Viva (%)"
                      : "Course Performance Comparison (CIA vs MCQ & Viva)"}
                  </h4>
                  <div className="ui-subcard h-64">
                    <ReactApexChart options={courseContribOptions} series={courseContribSeries} type="bar" height={240} width="100%" />
            </div>
            </div>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredCourses.map((c) => (
                  <button
                    key={c.course_id}
                    type="button"
                    onClick={() => goToCourseClassrooms(c)}
                    className="ui-card text-left transition hover:border-indigo-400 hover:shadow-md cursor-pointer space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="ui-badge-code">{c.course_code}</span>
                        <h4 className="section-ti mt-1">{c.course_title}</h4>
                        <p className="section-mini-cap">
                          {c.classrooms_count} classroom{c.classrooms_count === 1 ? "" : "s"} • {c.enrolled_students} students
                        </p>
            </div>
                      <span className="ui-btn-secondary-sm shrink-0">
                        <span>Classrooms</span>
                        <ChevronRight className="h-3 w-3" />
                      </span>
            </div>

                    <div className="grid grid-cols-3 gap-2 text-center border-t border-slate-100 pt-2.5 dark:border-slate-800">
                      <div>
                        <div className="text-base font-extrabold text-indigo-600">{c.cia_avg_pct ?? "—"}%</div>
                        <div className="text-[10px] text-slate-500">CIA Avg</div>
            </div>
                      <div>
                        <div className="text-base font-extrabold text-emerald-600">{c.cia_pass_rate ?? "—"}%</div>
                        <div className="text-[10px] text-slate-500">CIA Pass %</div>
            </div>
                      <div>
                        <div className="text-base font-extrabold text-amber-600">{c.mcq_avg_pct ?? "—"}%</div>
                        <div className="text-[10px] text-slate-500">MCQ &amp; Viva Avg</div>
            </div>
            </div>

                    <div className="space-y-1.5 text-xs">
                      {c.cia_impact_text && (
                        <div className="flex items-start gap-1.5 rounded-lg bg-indigo-50/60 p-2 text-indigo-900 dark:bg-indigo-950/30 dark:text-indigo-200">
                          {(c.cia_contribution_delta ?? 0) >= 0 ? (
                            <ArrowUpRight className="h-4 w-4 shrink-0 text-emerald-600" />
                          ) : (
                            <ArrowDownRight className="h-4 w-4 shrink-0 text-rose-600" />
                          )}
                          <span>{c.cia_impact_text}</span>
            </div>
                      )}
                      {c.mcq_impact_text && (
                        <div className="flex items-start gap-1.5 rounded-lg bg-emerald-50/60 p-2 text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
                          {(c.mcq_contribution_delta ?? 0) >= 0 ? (
                            <ArrowUpRight className="h-4 w-4 shrink-0 text-emerald-600" />
                          ) : (
                            <ArrowDownRight className="h-4 w-4 shrink-0 text-rose-600" />
                          )}
                          <span>{c.mcq_impact_text}</span>
            </div>
                      )}
            </div>
                  </button>
                ))}
            </div>
            </div>
          ) : level === "classrooms" ? (
            /* ═══════════════════════════════════════════════════════════════
               LEVEL 3: CLASSROOMS OF COURSE (NARROW DOWN 2 + CLASSROOM TICK-BOXES)
               ═══════════════════════════════════════════════════════════════ */
            <div className="space-y-5">
              <div className="ui-card space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="ui-icon-badge !h-8 !w-8"><GraduationCap className="h-4 w-4" /></div>
                    <div>
                      <h3 className="section-ti text-sm">
                        {activeCourse?.course_code} — Classrooms ({filteredClassrooms.length}/{courseClassrooms.length})
                      </h3>
                      <p className="section-mini-cap">
                        Tick-box filter for classrooms. Click any classroom to open its full Single Classroom Dashboard.
                      </p>
            </div>
            </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <select
                      value={classroomSortBy}
                      onChange={(e) => setClassroomSortBy(e.target.value as any)}
                      className="ui-select !h-8 !py-1 text-xs"
                    >
                      <option value="score_desc">Order: Score High → Low</option>
                      <option value="score_asc">Order: Score Low → High</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setSelectedClassroomIds(courseClassrooms.map((cl) => Number(cl.instance_id)))}
                      className="text-indigo-600 hover:underline cursor-pointer"
                    >
                      Select All
                    </button>
                    <span>•</span>
                    <button
                      type="button"
                      onClick={() => setSelectedClassroomIds([])}
                      className="text-slate-500 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
            </div>
            </div>

                <div className="flex flex-wrap gap-2">
                  {courseClassrooms.map((cl) => {
                    const iid = Number(cl.instance_id);
                    const checked = effectiveClassroomIds.includes(iid);
                    return (
                      <label
                        key={iid}
                        className={`neurobe-filter-choice inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs select-none ${
                          checked
                            ? "border-emerald-400 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-100"
                            : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleClassroomCheckbox(iid)}
                          className="h-3.5 w-3.5 flex-shrink-0 rounded border-slate-300 text-emerald-600"
                        />
                        <MarqueeFilterText
                          text={cl.instance_name}
                          tooltip={cl.instance_name}
                          maxWidth={180}
                          className="font-bold"
                        />
                      </label>
                    );
                  })}
            </div>
            </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredClassrooms.map((cl) => (
                  <button
                    key={cl.instance_id}
                    type="button"
                    onClick={() => goToSingleClassroom(cl)}
                    className="ui-card text-left transition hover:border-emerald-400 hover:shadow-md cursor-pointer space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="ui-badge-code">{cl.course_code}</span>
                        <h4 className="section-ti mt-1">{cl.instance_name}</h4>
                        <p className="section-mini-cap">{cl.enrolled_students || 0} enrolled students</p>
            </div>
                      <span className="ui-btn-secondary-sm shrink-0">
                        <span>Open Classroom</span>
                        <ChevronRight className="h-3 w-3" />
                      </span>
            </div>

                    <div className="grid grid-cols-3 gap-2 text-center border-t border-slate-100 pt-2.5 dark:border-slate-800">
                      <div>
                        <div className="text-base font-extrabold text-indigo-600">{cl.cia_avg_pct ?? "—"}%</div>
                        <div className="text-[10px] text-slate-500">CIA Avg</div>
            </div>
                      <div>
                        <div className="text-base font-extrabold text-emerald-600">{cl.cia_pass_rate ?? "—"}%</div>
                        <div className="text-[10px] text-slate-500">CIA Pass %</div>
            </div>
                      <div>
                        <div className="text-base font-extrabold text-amber-600">{cl.mcq_avg_pct ?? "—"}%</div>
                        <div className="text-[10px] text-slate-500">MCQ &amp; Viva Avg</div>
            </div>
            </div>
                  </button>
                ))}
            </div>
            </div>
          ) : (
            /* ═══════════════════════════════════════════════════════════════
               LEVEL 4: SINGLE CLASSROOM DASHBOARD (REUSES ClassroomDashboard!)
               (NARROW DOWN 3: CIA & MCQ TICK-BOX FILTERS INSIDE)
               ═══════════════════════════════════════════════════════════════ */
            activeClassroom && (
              <ClassroomDashboard
                instanceId={activeClassroom.instance_id}
                courseId={activeClassroom.course_id || activeCourse?.course_id}
                onOpenSyllabusModal={() => {}}
                isCreator={false}
              />
            )
          )}
      </div>
    </div>
  );
}