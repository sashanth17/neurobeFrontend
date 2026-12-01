import React, { useEffect, useState, useMemo, useCallback } from "react";
import {
  RotateCw,
  Search,
  Users,
  GraduationCap,
  CheckSquare,
  Square,
  FileText,
  Download,
  X,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Award,
  Sparkles,
  BarChart2,
  Table as TableIcon,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import CourseAnalyticsService, {
  AnalyticsFilterTest,
  AnalyticsScoresResponse,
  McqStudentSummary,
  StudentDashboardResponse,
} from "@/services/courseAnalyticsService";
import ScoreChart, { ChartType } from "./analytics/ScoreChart";
import AxisControls from "./analytics/AxisControls";
import ExcludedStudentsModal from "./analytics/ExcludedStudentsModal";
import { binStudentScores, BandConfig } from "./analytics/binning";
import { generateStudentDashboardPdf } from "@/services/studentDashboardPdf";
import StyledSelect from "@/components/academic-admin/StyledSelect";
import { BACKEND_URL } from "@/utils/constant.utils";

interface McqVivaTabProps {
  courseId: number;
  lockedInstanceId?: number;
}

const McqVivaTab: React.FC<McqVivaTabProps> = ({
  courseId,
  lockedInstanceId,
}) => {
  const [subView, setSubView] = useState<"graph" | "roster">("graph");

  // Filters & Options
  const [loadingFilters, setLoadingFilters] = useState(true);
  const [loadingScores, setLoadingScores] = useState(false);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [userRole, setUserRole] = useState<string>("");
  const [instances, setInstances] = useState<{ id: number; name: string; student_count: number }[]>([]);
  const [tests, setTests] = useState<AnalyticsFilterTest[]>([]);

  // Selection states for graph
  const [selectedInstanceIds, setSelectedInstanceIds] = useState<number[]>([]);
  const [selectedTestIds, setSelectedTestIds] = useState<string[]>([]);

  // Data & Chart controls
  const [scoresData, setScoresData] = useState<AnalyticsScoresResponse | null>(null);
  const [chartType, setChartType] = useState<ChartType>("bar");
  const [scaleMode, setScaleMode] = useState<"percent" | "raw">("percent");
  const [yAxisMode, setYAxisMode] = useState<"count" | "percent">("count");
  const [bandStep, setBandStep] = useState<number>(10);

  // Roster state
  const [roster, setRoster] = useState<McqStudentSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [rosterInstanceFilter, setRosterInstanceFilter] = useState<string>("ALL");

  // Student Dossier Modal
  const [activeStudentReg, setActiveStudentReg] = useState<string | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [dashboardData, setDashboardData] = useState<StudentDashboardResponse | null>(null);
  const [isVivaReportExpanded, setIsVivaReportExpanded] = useState(false);

  // Lazy Paper View Modal
  const [paperModalUrl, setPaperModalUrl] = useState<string | null>(null);

  // 1. Load Filters
  const loadFilters = useCallback(async () => {
    try {
      setLoadingFilters(true);
      const res = await CourseAnalyticsService.getFilters(courseId, "MCQ");
      setUserRole(res.role);
      setInstances(res.instances || []);
      setTests(res.tests || []);

      if (lockedInstanceId) {
        setSelectedInstanceIds([lockedInstanceId]);
      } else if (res.instances && res.instances.length > 0) {
        setSelectedInstanceIds(res.instances.map((i) => i.id));
      }

      if (res.tests && res.tests.length > 0) {
        setSelectedTestIds(res.tests.slice(0, 2).map((t) => t.id));
      }
    } catch (err: any) {
      console.error("Failed to load MCQ filters:", err);
    } finally {
      setLoadingFilters(false);
    }
  }, [courseId, lockedInstanceId]);

  useEffect(() => {
    if (courseId) {
      loadFilters();
    }
  }, [courseId, loadFilters]);

  // 2. Fetch Scores for Graph
  const fetchScores = useCallback(async () => {
    if (selectedInstanceIds.length === 0 || selectedTestIds.length === 0) {
      setScoresData(null);
      return;
    }
    try {
      setLoadingScores(true);
      const data = await CourseAnalyticsService.getScores(
        courseId,
        "MCQ",
        selectedInstanceIds,
        selectedTestIds
      );
      setScoresData(data);
    } catch (err) {
      console.error("Failed to fetch MCQ scores:", err);
      setScoresData(null);
    } finally {
      setLoadingScores(false);
    }
  }, [courseId, selectedInstanceIds, selectedTestIds]);

  useEffect(() => {
    if (subView === "graph") {
      fetchScores();
    }
  }, [fetchScores, subView]);

  // 3. Fetch Roster for Student Dossiers
  const fetchRoster = useCallback(async () => {
    try {
      setLoadingRoster(true);
      const targetIds = lockedInstanceId ? [lockedInstanceId] : undefined;
      const data = await CourseAnalyticsService.getMcqStudents(courseId, targetIds);
      setRoster(data || []);
    } catch (err) {
      console.error("Failed to fetch MCQ roster:", err);
      setRoster([]);
    } finally {
      setLoadingRoster(false);
    }
  }, [courseId, lockedInstanceId]);

  useEffect(() => {
    if (subView === "roster") {
      fetchRoster();
    }
  }, [fetchRoster, subView]);

  // 4. Open Student Dashboard
  const openDashboard = async (regNo: string) => {
    try {
      setActiveStudentReg(regNo);
      setLoadingDashboard(true);
      setIsVivaReportExpanded(false);
      const data = await CourseAnalyticsService.getStudentDashboard(courseId, regNo);
      setDashboardData(data);
    } catch (err) {
      console.error("Failed to load student dashboard:", err);
    } finally {
      setLoadingDashboard(false);
    }
  };

  // Toggle instance selection
  const toggleInstance = (id: number) => {
    if (lockedInstanceId) return;
    setSelectedInstanceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Toggle test selection
  const toggleTest = (id: string) => {
    setSelectedTestIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // Compute binned data
  const binnedResult = useMemo(() => {
    if (!scoresData || !scoresData.series || scoresData.series.length === 0) {
      return { categories: [], series: [], collisionMap: new Map() };
    }
    const bandConfig: BandConfig = {
      min: 0,
      max: 100,
      step: bandStep,
    };
    return binStudentScores(
      scoresData.series,
      false, // MCQ is percentage based
      yAxisMode,
      bandConfig
    );
  }, [scoresData, yAxisMode, bandStep]);

  // Filtered Roster
  const filteredRoster = useMemo(() => {
    return roster.filter((st) => {
      const matchesSearch =
        searchQuery === "" ||
        st.student_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        st.register_no.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesInst =
        rosterInstanceFilter === "ALL" || String(st.instance_id) === rosterInstanceFilter;

      return matchesSearch && matchesInst;
    });
  }, [roster, searchQuery, rosterInstanceFilter]);

  if (loadingFilters) {
    return (
      <div className="ui-card flex h-64 items-center justify-center gap-2">
        <RotateCw className="h-4 w-4 animate-spin text-color2" />
        <span className="section-mini-cap">Loading MCQ &amp; Viva Workspace...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Bar with Sub-View Switcher */}
      <div className="ui-card-compact flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="ui-icon-badge">
            <BarChart2 />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="section-ti">
                MCQ Assessment &amp; Viva System
              </h2>
              <span className="ui-badge-success">
                {userRole}
              </span>
            </div>
            <p className="section-mini-cap">
              Compare MCQ score distributions and review comprehensive student dossiers with AI viva reports
            </p>
          </div>
        </div>

        {/* View Switcher: Graph vs Student Roster */}
        <div className="ui-tab-bar-in">
          <button
            type="button"
            onClick={() => setSubView("graph")}
            className={`ui-tab-pill !py-1.5 ${
              subView === "graph" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
            }`}
          >
            <BarChart2 className="h-3.5 w-3.5" />
            <span>Distribution Graph</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView("roster")}
            className={`ui-tab-pill !py-1.5 ${
              subView === "roster" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
            }`}
          >
            <TableIcon className="h-3.5 w-3.5" />
            <span>Student Roster &amp; Reports</span>
          </button>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────── */}
      {/* SUBVIEW 1: DISTRIBUTION GRAPH                               */}
      {/* ─────────────────────────────────────────────────────────── */}
      {subView === "graph" && (
        <div className="space-y-4">
          {/* Selectors */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {!lockedInstanceId && (
              <div className="ui-card">
                <div className="ui-card-header mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="ui-icon-badge">
                      <Users />
                    </div>
                    <span className="section-ti">
                      Select Instances ({selectedInstanceIds.length}/{instances.length})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedInstanceIds(instances.map((i) => i.id))}
                      className="ui-btn-ghost"
                    >
                      Select All
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedInstanceIds([])}
                      className="ui-btn-secondary-sm"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {instances.length === 0 ? (
                    <span className="no-content-text">No instances available.</span>
                  ) : (
                    instances.map((inst) => {
                      const selected = selectedInstanceIds.includes(inst.id);
                      return (
                        <button
                          type="button"
                          key={inst.id}
                          onClick={() => toggleInstance(inst.id)}
                          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                            selected
                              ? "border-[#4338CA] bg-[#EEF2FF] text-[#2E24F6] shadow-sm dark:border-indigo-500 dark:bg-indigo-950/40 dark:text-indigo-200"
                              : "border-slate-200/80 bg-[#F8FAFC] text-slate-700 hover:border-indigo-200 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {selected ? (
                            <CheckSquare className="h-3.5 w-3.5 text-color2" />
                          ) : (
                            <Square className="h-3.5 w-3.5 text-slate-400" />
                          )}
                          <span>{inst.name}</span>
                          <span className="ui-badge-code !px-1.5 !py-0 text-[10px]">
                            {inst.student_count}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            <div className={`ui-card ${lockedInstanceId ? "md:col-span-2" : ""}`}>
              <div className="ui-card-header mb-3">
                <div className="flex items-center gap-2.5">
                  <div className="ui-icon-badge">
                    <GraduationCap />
                  </div>
                  <span className="section-ti">
                    Select MCQ Tests ({selectedTestIds.length}/{tests.length})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedTestIds(tests.map((t) => t.id))}
                    className="ui-btn-ghost"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedTestIds([])}
                    className="ui-btn-secondary-sm"
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {tests.length === 0 ? (
                  <span className="no-content-text">No MCQ tests available.</span>
                ) : (
                  tests.map((t) => {
                    const selected = selectedTestIds.includes(t.id);
                    return (
                      <button
                        type="button"
                        key={t.id}
                        onClick={() => toggleTest(t.id)}
                        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                          selected
                            ? "border-[#4338CA] bg-[#EEF2FF] text-[#2E24F6] shadow-sm dark:border-indigo-500 dark:bg-indigo-950/40 dark:text-indigo-200"
                            : "border-slate-200/80 bg-[#F8FAFC] text-slate-700 hover:border-indigo-200 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {selected ? (
                          <CheckSquare className="h-3.5 w-3.5 text-color2" />
                        ) : (
                          <Square className="h-3.5 w-3.5 text-slate-400" />
                        )}
                        <span>{t.name}</span>
                        {t.have_viva && (
                          <span className="ui-badge-warning !px-1.5 !py-0 text-[10px]">
                            +Viva
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Excluded Students Notice */}
          <ExcludedStudentsModal excludedSummary={scoresData?.excluded_summary} />

          {/* Axis Controls */}
          <AxisControls
            chartType={chartType}
            onChartTypeChange={setChartType}
            scaleMode={scaleMode}
            onScaleModeChange={setScaleMode}
            canUseRawMarks={false}
            yAxisMode={yAxisMode}
            onYAxisModeChange={setYAxisMode}
            bandStep={bandStep}
            onBandStepChange={setBandStep}
          />

          {/* Chart Display */}
          <div className="relative">
            {loadingScores && (
              <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-white/60 backdrop-blur-sm dark:bg-slate-900/60">
                <div className="ui-card-compact flex items-center gap-2 shadow-lg">
                  <RotateCw className="h-4 w-4 animate-spin text-color2" />
                  <span className="section-ti-sec">
                    Updating distribution...
                  </span>
                </div>
              </div>
            )}
            <ScoreChart
              key={`${chartType}-${scaleMode}-${yAxisMode}-${bandStep}-${selectedTestIds.join('_')}-${selectedInstanceIds.join('_')}`}
              binnedData={binnedResult}
              chartType={chartType}
              yAxisMode={yAxisMode}
              xAxisTitle="MCQ Percentage Score Bands (%)"
              height={420}
            />
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────── */}
      {/* SUBVIEW 2: STUDENT ROSTER & INDIVIDUAL DOSSIERS             */}
      {/* ─────────────────────────────────────────────────────────── */}
      {subView === "roster" && (
        <div className="space-y-4">
          <div className="ui-card-bg overflow-x-auto">
            {/* Streamlined Header & Filters (matching CO-PO Table Card) */}
            <div className="space-y-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="ui-icon-badge">
                    <TableIcon />
                  </div>
                  <h3 className="section-ti">
                    Student Roster &amp; Reports
                  </h3>
                  <span className="section-mini-cap">
                    ({filteredRoster.length} {filteredRoster.length === 1 ? "Student" : "Students"})
                  </span>
                </div>

                <button
                  type="button"
                  onClick={fetchRoster}
                  disabled={loadingRoster}
                  className="ui-btn-secondary-sm"
                >
                  <RotateCw className={`h-3.5 w-3.5 ${loadingRoster ? "animate-spin" : ""}`} />
                  <span>Refresh Roster</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="ui-search-wrap w-64 sm:w-72">
                    <Search className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-[#2563EB] dark:text-indigo-400" />
                    <input
                      type="text"
                      placeholder="Search by student name or register no..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="ui-search-input"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        className="absolute right-3 text-slate-400 transition hover:text-slate-600 dark:hover:text-slate-200"
                        title="Clear search"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {!lockedInstanceId && instances.length > 1 && (
                    <div className="flex items-center gap-2">
                      <span className="ui-label">Instance:</span>
                      <StyledSelect
                        value={rosterInstanceFilter}
                        onChange={(e) => setRosterInstanceFilter(e.target.value)}
                        className="ui-select"
                      >
                        <option value="ALL">All Sections</option>
                        {instances.map((i) => (
                          <option key={i.id} value={String(i.id)}>
                            {i.name}
                          </option>
                        ))}
                      </StyledSelect>
                    </div>
                  )}
                </div>

                <span className="ui-badge-code">
                  Click View Dossier to review CIA, MCQ &amp; AI Viva reports
                </span>
              </div>
            </div>

            {/* Roster Table */}
            <div className="overflow-x-auto">
              <table className="ui-table">
                <thead>
                  <tr>
                    <th>Register No</th>
                    <th>Student Name</th>
                    <th>Section / Instance</th>
                    <th className="!text-center">MCQ Tests Attended</th>
                    <th className="!text-center">Avg MCQ Score</th>
                    <th className="!text-center">Viva Score</th>
                    <th className="!text-center">Flags</th>
                    <th className="!text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRoster.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="no-content-text !py-8 !text-center">
                        {loadingRoster ? "Loading enrolled students..." : "No students found matching your filters."}
                      </td>
                    </tr>
                  ) : (
                    filteredRoster.map((st) => (
                      <tr key={st.register_no}>
                        <td className="ui-table-code">
                          {st.register_no}
                        </td>
                        <td className="ui-body-text !font-semibold">
                          {st.student_name}
                        </td>
                        <td className="ui-body-text">
                          {st.instance_name}
                        </td>
                        <td className="!text-center">
                          <span className="ui-badge-code font-mono">
                            {st.mcq_tests_attended} / {st.total_mcq_tests}
                          </span>
                        </td>
                        <td className="!text-center">
                          {st.avg_score_pct !== null ? (
                            <span
                              className={
                                st.avg_score_pct >= 75
                                  ? "ui-badge-success"
                                  : st.avg_score_pct >= 40
                                  ? "ui-badge-info"
                                  : "ui-badge-warning"
                              }
                            >
                              {st.avg_score_pct}%
                            </span>
                          ) : (
                            <span className="no-content-text">Not taken</span>
                          )}
                        </td>
                        <td className="!text-center">
                          {st.viva_score !== null ? (
                            <span className="ui-badge-purple">
                              {st.viva_score}%
                            </span>
                          ) : (
                            <span className="no-content-text">—</span>
                          )}
                        </td>
                        <td className="!text-center">
                          {st.flags_count > 0 ? (
                            <span className="ui-badge-warning">
                              {st.flags_count} flags
                            </span>
                          ) : (
                            <span className="ui-muted-text">Clean</span>
                          )}
                        </td>
                        <td className="!text-right">
                          <button
                            type="button"
                            onClick={() => openDashboard(st.register_no)}
                            className="ui-btn-secondary-sm"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            <span>View Dossier</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────── */}
      {/* STUDENT PERFORMANCE DOSSIER MODAL                           */}
      {/* ─────────────────────────────────────────────────────────── */}
      {activeStudentReg && (
        <div className="ui-modal-backdrop overflow-y-auto">
          <div className="ui-card relative max-h-[90vh] w-full max-w-4xl overflow-y-auto shadow-2xl sm:p-6">
            {/* Header */}
            <div className="ui-card-header pb-4">
              <div className="flex items-center gap-3">
                <div className="ui-icon-badge">
                  <Award />
                </div>
                <div>
                  <h3 className="section-ti">
                    Student Performance Dossier
                  </h3>
                  <p className="section-mini-cap">
                    Comprehensive CIA marks, answer sheet copies, MCQ metrics, and viva evaluations
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {dashboardData && (
                  <button
                    type="button"
                    onClick={() => generateStudentDashboardPdf(dashboardData)}
                    className="ui-btn-primary-sm"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download PDF</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActiveStudentReg(null);
                    setDashboardData(null);
                  }}
                  className="ui-btn-icon"
                  title="Close Dossier"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {loadingDashboard ? (
              <div className="flex h-64 items-center justify-center gap-2">
                <RotateCw className="h-5 w-5 animate-spin text-color2" />
                <span className="section-mini-cap">Loading comprehensive dossier...</span>
              </div>
            ) : dashboardData ? (
              <div className="mt-5 space-y-5">
                {/* 1. Profile Cards */}
                <div className="ui-subcard grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <span className="ui-muted-text block uppercase">STUDENT NAME</span>
                    <span className="section-ti-sec">
                      {dashboardData.profile.student_name}
                    </span>
                  </div>
                  <div>
                    <span className="ui-muted-text block uppercase">REGISTER NUMBER</span>
                    <span className="ui-badge-code mt-0.5 font-mono">
                      {dashboardData.profile.register_number}
                    </span>
                  </div>
                  <div>
                    <span className="ui-muted-text block uppercase">SECTION / INSTANCE</span>
                    <span className="section-ti-sec">
                      {dashboardData.profile.instance_name}
                    </span>
                  </div>
                  <div>
                    <span className="ui-muted-text block uppercase">EMAIL</span>
                    <span className="ui-body-text block truncate">
                      {dashboardData.profile.email || "N/A"}
                    </span>
                  </div>
                </div>

                {/* 2. CIA Assessments & Paper Link */}
                <div className="space-y-2.5">
                  <h4 className="section-ti-sec flex items-center gap-2">
                    <FileText className="h-4 w-4 text-color2" />
                    <span>Continuous Internal Assessment (CIA) &amp; Answer Sheets</span>
                  </h4>
                  {dashboardData.cia_assessments.length === 0 ? (
                    <p className="no-content-text">No CIA test results found for this student.</p>
                  ) : (
                    <div className="ui-subcard overflow-x-auto !p-0">
                      <table className="ui-table !mt-0">
                        <thead>
                          <tr>
                            <th>Test</th>
                            <th>Type</th>
                            <th className="!text-center">Marks Obtained</th>
                            <th className="!text-center">Percentage</th>
                            <th className="!text-right">Digital Answer Sheet</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dashboardData.cia_assessments.map((cia, ci) => (
                            <tr key={ci}>
                              <td className="ui-table-code">
                                {cia.test_name}
                              </td>
                              <td className="ui-muted-text">{cia.test_type || "CIA"}</td>
                              <td className="!text-center font-mono font-semibold">
                                {cia.final_total_mark} / {cia.actual_max_mark}
                              </td>
                              <td className="!text-center font-bold text-color2 dark:text-indigo-400">
                                {cia.marks_obtained_percentage}%
                              </td>
                              <td className="!text-right">
                                {cia.paper_links && cia.paper_links.length > 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => setPaperModalUrl(cia.paper_links[0])}
                                    className="ui-btn-secondary-sm"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                    <span>View Paper ({cia.paper_links.length}p)</span>
                                  </button>
                                ) : (
                                  <span className="no-content-text">No paper linked</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* 3. MCQ Assessments Table */}
                <div className="space-y-2.5">
                  <h4 className="section-ti-sec flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-color2" />
                    <span>MCQ Performance Breakdown</span>
                  </h4>
                  {dashboardData.mcq_assessments.length === 0 ? (
                    <p className="no-content-text">No MCQ tests taken by this student.</p>
                  ) : (
                    <div className="ui-subcard overflow-x-auto !p-0">
                      <table className="ui-table !mt-0">
                        <thead>
                          <tr>
                            <th>Test Title</th>
                            <th className="!text-center">Correct / Questions</th>
                            <th className="!text-center">Score %</th>
                            <th className="!text-center">Result</th>
                            <th className="!text-center">Proctoring Flags</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dashboardData.mcq_assessments.map((mcq, mi) => (
                            <tr key={mi}>
                              <td className="ui-body-text !font-semibold">
                                {mcq.title || mcq.test_code || "MCQ Test"}
                              </td>
                              <td className="!text-center font-mono">
                                {mcq.correct_count} / {mcq.total_questions}
                              </td>
                              <td className="!text-center font-bold text-emerald-600 dark:text-emerald-400">
                                {mcq.score_pct}%
                              </td>
                              <td className="!text-center">
                                <span
                                  className={
                                    mcq.passed
                                      ? "ui-badge-success"
                                      : "ui-badge-warning"
                                  }
                                >
                                  {mcq.passed ? "PASSED" : "FAILED"}
                                </span>
                              </td>
                              <td className="!text-center">
                                {mcq.tab_switches > 0 ? (
                                  <span className="ui-badge-warning">
                                    {mcq.tab_switches} switches
                                  </span>
                                ) : (
                                  <span className="ui-muted-text">0 flags</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* 4. Viva Voce Section (Evaluation Summary + Collapsible Full Report) */}
                {dashboardData.viva && (
                  <div className="ui-subcard space-y-3 border-purple-200/80 bg-purple-50/40 dark:border-purple-900/40 dark:bg-purple-950/20">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 text-purple-600" />
                        <h4 className="section-ti-sec">
                          AI Viva Voce Evaluation
                        </h4>
                      </div>
                      {dashboardData.viva.viva_score !== null && (
                        <span className="ui-badge-purple">
                          Viva Score: {dashboardData.viva.viva_score}%
                        </span>
                      )}
                    </div>

                    {/* Evaluation Summary Always Visible */}
                    <div className="ui-card !p-3.5">
                      <p className="section-ti-sec mb-1">
                        Evaluation Summary:
                      </p>
                      <p className="ui-body-text">
                        {dashboardData.viva.evaluation_summary}
                      </p>
                    </div>

                    {/* Collapsible Full Viva Report */}
                    {dashboardData.viva.viva_report && (
                      <div>
                        <button
                          type="button"
                          onClick={() => setIsVivaReportExpanded((prev) => !prev)}
                          className="ui-btn-ghost"
                        >
                          {isVivaReportExpanded ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                          <span>
                            {isVivaReportExpanded
                              ? "Collapse Full Viva Report"
                              : "Expand Detailed Viva Report & Transcript"}
                          </span>
                        </button>

                        {isVivaReportExpanded && (
                          <div className="mt-2.5 max-h-72 overflow-y-auto rounded-xl bg-slate-900 p-4 font-mono text-xs text-purple-200">
                            <pre className="whitespace-pre-wrap font-sans text-xs">
                              {typeof dashboardData.viva.viva_report === "string"
                                ? dashboardData.viva.viva_report
                                : JSON.stringify(dashboardData.viva.viva_report, null, 2)}
                            </pre>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────── */}
      {/* LAZY ANSWER SHEET VIEWER MODAL                              */}
      {/* ─────────────────────────────────────────────────────────── */}
      {paperModalUrl && (
        <div className="ui-modal-backdrop z-[60]">
          <div className="ui-card relative w-full max-w-3xl !p-4 shadow-2xl">
            <div className="ui-card-header pb-3">
              <span className="section-ti">
                Answer Sheet Digital Copy
              </span>
              <button
                type="button"
                onClick={() => setPaperModalUrl(null)}
                className="ui-btn-icon"
                title="Close Preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="ui-subcard mt-3 flex max-h-[75vh] items-center justify-center overflow-auto">
              <img
                src={
                  paperModalUrl.startsWith("http")
                    ? paperModalUrl
                    : `${BACKEND_URL.replace(/\/+$/, "")}/${paperModalUrl.replace(/^\/+/, "")}`
                }
                alt="Answer Sheet Copy"
                className="max-h-[70vh] rounded object-contain shadow"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = "none";
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default McqVivaTab;
