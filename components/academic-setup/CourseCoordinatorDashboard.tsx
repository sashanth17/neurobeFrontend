import React, { useState, useEffect, useMemo, useCallback } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/router";
import {
  GraduationCap,
  Users,
  Layers,
  Sparkles,
  RefreshCw,
  ChevronRight,
  Filter,
  AlertTriangle,
  Lightbulb,
  ArrowUpRight,
  ArrowDownRight,
  Info,
  CheckCircle2,
  Calendar,
  Grid3X3,
  BookOpen,
  PieChart,
  BarChart3,
  ExternalLink,
  X,
  Target,
  Award,
  Sliders,
} from "lucide-react";
import Models from "@/imports/models.import";
import { Success, Failure, getErrorMessage } from "@/utils/function.utils";
import StyledSelect from "@/components/academic-admin/StyledSelect";
import CourseQuestionBankModal from "./CourseQuestionBankModal";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface CourseCoordinatorDashboardProps {
  courseId: number | string;
  courseMetadata?: any;
  onNavigateToTab?: (tab: string) => void;
}

export default function CourseCoordinatorDashboard({
  courseId,
  courseMetadata,
  onNavigateToTab,
}: CourseCoordinatorDashboardProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [activeSubTab, setActiveSubTab] = useState<"overview" | "classrooms" | "drilldown">("overview");
  const [attainmentTab, setAttainmentTab] = useState<"copo" | "copso">("copo");

  // Dual-tab analytics (Section 5.1): "insights" vs "suggestions"
  const [analyticsTab, setAnalyticsTab] = useState<"insights" | "suggestions">("insights");

  // Assessment Drill-Down Modal State (Section 2.3)
  const [showDrilldownModal, setShowDrilldownModal] = useState(false);
  const [drilldownType, setDrilldownType] = useState<"CIA" | "MCQ_VIVA">("CIA");
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string | number>("ALL");
  const [selectedKLevel, setSelectedKLevel] = useState<string>("ALL");
  const [drilldownChartType, setDrilldownChartType] = useState<"bar" | "line">("bar");

  // Course Generated Question Bank Modal State
  const [showQuestionBankModal, setShowQuestionBankModal] = useState(false);

  // Fetch coordinator dashboard analytics
  const fetchDashboard = useCallback(async (silent = false) => {
    if (!courseId) return;
    if (!silent) setLoading(true);
    try {
      const data: any = await Models.course.coordinator_dashboard(courseId);
      setDashboardData(data);
    } catch (err: any) {
      console.error("Failed to load coordinator dashboard:", err);
      Failure(getErrorMessage(err, "Failed to load course coordinator dashboard"));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    fetchDashboard(false);
  }, [fetchDashboard]);

  // Data helpers
  const counters = dashboardData?.metadata_counters || { total_classrooms: 0, total_instructors: 0 };
  const heatmap = dashboardData?.copo_heatmap || { has_data: false, cos: [], pos: [], cells: [] };
  const assessment = dashboardData?.assessment_performance || { has_data: false, mark_ranges: {} };
  const ciaStats = assessment?.cia || {
    has_data: assessment?.latest_cia?.pass_percentage !== null && assessment?.latest_cia?.pass_percentage !== undefined,
    pass_percentage: assessment?.latest_cia?.pass_percentage ?? null,
    average_score: null,
    evaluated_count: 0,
    latest_test_name: assessment?.latest_cia?.name ?? null,
    available_tests: assessment?.available_cia_tests || [],
    mark_ranges: assessment?.mark_ranges || {},
    ranges_by_test: {},
  };
  const mcqVivaStats = assessment?.mcq_viva || {
    has_data: assessment?.latest_mcq?.pass_percentage !== null && assessment?.latest_mcq?.pass_percentage !== undefined,
    pass_percentage: assessment?.latest_mcq?.pass_percentage ?? null,
    average_score: null,
    mcq_average_score: null,
    viva_average_score: null,
    viva_pass_percentage: null,
    viva_evaluated_count: 0,
    evaluated_count: 0,
    latest_test_name: assessment?.latest_mcq?.name ?? null,
    available_tests: assessment?.available_mcq_tests || [],
    mark_ranges: assessment?.mcq_mark_ranges || {},
    ranges_by_test: assessment?.mcq_ranges_by_test || {},
    viva_mark_ranges: {},
  };
  const kLevelPerf = dashboardData?.k_level_performance || { has_data: false, dominant_k_level: null, levels: [] };
  const coAttainment = dashboardData?.co_attainment || { has_data: false, attainments: [] };
  const copsoAttainment = dashboardData?.copso_attainment || { has_data: false, has_mappings: false, pso_attainments: [] };
  const qbSummary = dashboardData?.question_bank_summary || { total_questions: 0, total_marks: 0, by_knowledge_level: {} };
  const classrooms = dashboardData?.classrooms || [];
  const keyInsights = dashboardData?.dual_tab_analytics?.key_insights || [];
  const suggestions = dashboardData?.dual_tab_analytics?.suggestions_remedies || [];

  // Sliding window tab state for Question Bank Summary (CIA vs MCQ)
  const [qbTab, setQbTab] = useState<"cia" | "mcq">("cia");
  const ciaQb = qbSummary.cia || qbSummary;
  const mcqQb = qbSummary.mcq || {
    total_questions: 0,
    total_marks: 0,
    by_knowledge_level: {},
  };
  const activeQb = qbTab === "mcq" ? mcqQb : ciaQb;

  const handleOpenQb = () => {
    const targetTab = qbTab === "mcq" ? "mcq_generation" : "cia";
    if (onNavigateToTab) {
      onNavigateToTab(targetTab);
      return;
    }
    router.push(`/neurobe/course-artifacts?course_id=${courseId}&tab=${targetTab}`);
  };

  // Abstract Donut Chart for Assessment Performance (Section 2.3)
  const donutSeries = useMemo(() => {
    if (!assessment.has_data || assessment.overall_pass_percentage === null) return [];
    const pass = assessment.overall_pass_percentage;
    const fail = Math.max(0, 100 - pass);
    return [pass, fail];
  }, [assessment]);

  const donutOptions: any = useMemo(() => ({
    chart: { type: "donut", height: 245, fontFamily: "inherit" },
    labels: ["Passed (≥50%)", "Failed (<50%)"],
    colors: ["#76F6A6", "#FFBDFA"],
    fill: {
      type: "solid",
      opacity: 1,
    },
    legend: { position: "bottom", fontSize: "12px", labels: { colors: "#475569" } },
    dataLabels: {
      enabled: true,
      style: { colors: ["#111044"], fontWeight: "bold", fontSize: "11px" },
      dropShadow: { enabled: false },
      formatter: (val: number) => `${val.toFixed(1)}%`,
    },
    plotOptions: {
      pie: {
        donut: {
          size: "65%",
          labels: {
            show: true,
            total: {
              show: true,
              label: "Overall Pass",
              fontSize: "12px",
              color: "#64748b",
              formatter: () =>
                assessment.overall_pass_percentage !== null
                  ? `${assessment.overall_pass_percentage}%`
                  : "No Data",
            },
            value: {
              fontSize: "20px",
              fontWeight: 700,
              color: "#111044",
              formatter: () =>
                assessment.overall_pass_percentage !== null
                  ? `${assessment.overall_pass_percentage}%`
                  : "N/A",
            },
          },
        },
      },
    },
    tooltip: {
      y: { formatter: (val: number) => `${val.toFixed(1)}%` },
    },
    stroke: { width: 0 },
  }), [assessment]);

  // Student K-Level Grouped Bar Chart (CIA vs MCQ)
  const kLevelSeries = useMemo(() => {
    const levels = kLevelPerf.levels || [];
    return [
      {
        name: "CIA (Confirmed Marks)",
        data: levels.map((l: any) => (l.cia_pct !== null && l.cia_pct !== undefined ? Number(l.cia_pct) : 0)),
      },
      {
        name: "MCQ & Viva (Test Answers)",
        data: levels.map((l: any) => (l.mcq_pct !== null && l.mcq_pct !== undefined ? Number(l.mcq_pct) : 0)),
      },
    ];
  }, [kLevelPerf]);

  const kLevelChartOptions: any = useMemo(() => ({
    chart: { type: "bar", height: 245, toolbar: { show: false }, fontFamily: "inherit" },
    plotOptions: {
      bar: {
        borderRadius: 5,
        columnWidth: "56%",
        dataLabels: { position: "top" },
      },
    },
    colors: ["#714AFF", "#10B981"],
    fill: { type: "solid", opacity: 1 },
    dataLabels: {
      enabled: true,
      offsetY: -16,
      formatter: (val: number) => (val > 0 ? `${Math.round(val)}%` : ""),
      style: { fontSize: "9px", fontWeight: "bold", colors: ["#111044"] },
    },
    xaxis: {
      categories: (kLevelPerf.levels || []).map((l: any) => l.level),
      labels: { style: { colors: "#475569", fontSize: "11px", fontWeight: 700 } },
    },
    yaxis: {
      max: 100,
      labels: { formatter: (val: number) => `${val}%`, style: { colors: "#64748b", fontSize: "11px" } },
    },
    annotations: {
      yaxis: [
        {
          y: 60,
          borderColor: "#ec4899",
          strokeDashArray: 3,
          label: {
            borderColor: "#ec4899",
            style: { color: "#fff", background: "#ec4899", fontSize: "10px" },
            text: "Mastery: 60%",
          },
        },
      ],
    },
    legend: { position: "bottom", fontSize: "11px", labels: { colors: "#475569" } },
    grid: { borderColor: "#f1f5f9" },
    tooltip: {
      y: { formatter: (val: number) => `${Number(val).toFixed(1)}%` },
    },
  }), [kLevelPerf]);

  // All 12 Program Outcomes (PO1–PO12) Attainment
  const poAttainments = useMemo(() => {
    const standard12 = Array.from({ length: 12 }, (_, idx) => `PO${idx + 1}`);
    const byCode: Record<string, any> = {};

    (dashboardData?.co_attainment?.po_attainments || []).forEach((p: any) => {
      if (p?.po_code) byCode[String(p.po_code).toUpperCase()] = p;
    });

    const coMap: Record<string, any> = {};
    (coAttainment.attainments || []).forEach((c: any) => {
      coMap[String(c.co_code).toUpperCase()] = c;
    });

    const poTotals: Record<string, { po_name: string; weighted_sum: number; total_weight: number; contributing_cos: string[] }> = {};
    (heatmap.cells || []).forEach((cell: any) => {
      const pCode = String(cell.po_code || "").toUpperCase();
      const cCode = String(cell.co_code || "").toUpperCase();
      const lvl = cell.correlation_level || 0;
      if (!pCode) return;
      if (!poTotals[pCode]) {
        poTotals[pCode] = { po_name: cell.po_name || pCode, weighted_sum: 0, total_weight: 0, contributing_cos: [] };
      }
      if (lvl > 0) {
        if (!poTotals[pCode].contributing_cos.includes(cCode)) {
          poTotals[pCode].contributing_cos.push(cCode);
        }
        const cData = coMap[cCode];
        if (cData && cData.is_calculated && cData.percentage !== null) {
          poTotals[pCode].weighted_sum += Number(cData.percentage) * lvl;
          poTotals[pCode].total_weight += lvl;
        }
      }
    });

    return standard12.map((pCode) => {
      if (byCode[pCode]) return byCode[pCode];
      const pData = poTotals[pCode];
      const isCalc = Boolean(pData && pData.total_weight > 0);
      const avg = isCalc ? Math.round((pData.weighted_sum / pData.total_weight) * 10) / 10 : null;
      const lvl = avg !== null ? Math.round((avg / 100) * 3 * 100) / 100 : null;
      return {
        po_code: pCode,
        po_name: pData?.po_name || pCode,
        percentage: avg,
        attainment_level: lvl,
        contributing_cos: pData?.contributing_cos || [],
        is_calculated: isCalc,
        status_text: avg !== null ? `${avg}%` : pData?.contributing_cos?.length ? "Yet to be calculated" : "Not mapped",
      };
    });
  }, [dashboardData, coAttainment, heatmap]);

  // Bar Chart for all 12 POs Attainment
  const poBarSeries = useMemo(() => {
    const vals = (poAttainments || []).map((p: any) => p.percentage || 0);
    return [{ name: "Attainment (%)", data: vals }];
  }, [poAttainments]);

  const poBarOptions: any = useMemo(() => ({
    chart: { type: "bar", height: 250, toolbar: { show: false }, fontFamily: "inherit" },
    plotOptions: {
      bar: {
        borderRadius: 6,
        columnWidth: "48%",
        distributed: true,
        dataLabels: { position: "top" },
      },
    },
    colors: [
      "#714AFF", "#76F6A6", "#72E8FE", "#FEBFAE", "#FFBDFA", "#714AFF",
      "#76F6A6", "#72E8FE", "#FEBFAE", "#FFBDFA", "#714AFF", "#76F6A6",
    ],
    fill: { type: "solid", opacity: 1 },
    xaxis: {
      categories: (poAttainments || []).map((p: any) => p.po_code),
      labels: { style: { colors: "#64748b", fontSize: "11px", fontWeight: 600 } },
    },
    yaxis: {
      max: 100,
      labels: { formatter: (val: number) => `${val}%`, style: { colors: "#64748b" } },
    },
    annotations: {
      yaxis: [
        {
          y: 60,
          borderColor: "#ec4899",
          strokeDashArray: 3,
          label: {
            borderColor: "#ec4899",
            style: { color: "#fff", background: "#ec4899", fontSize: "10px" },
            text: "Target: 60%",
          },
        },
      ],
    },
    grid: { borderColor: "#f1f5f9" },
    legend: { show: false },
    dataLabels: {
      enabled: true,
      offsetY: -18,
      formatter: (val: number, opts: any) => {
        const item = poAttainments?.[opts.dataPointIndex];
        return item && item.is_calculated ? `${Number(val).toFixed(1)}%` : "—";
      },
      style: { fontSize: "10px", fontWeight: "bold", colors: ["#111044"] },
    },
  }), [poAttainments]);

  // CO-PSO Attainment Bar Chart
  const psoAttainments = useMemo(() => copsoAttainment?.pso_attainments || [], [copsoAttainment]);

  const psoBarSeries = useMemo(() => {
    const vals = (psoAttainments || []).map((p: any) => p.percentage || 0);
    return [{ name: "CO-PSO Attainment (%)", data: vals }];
  }, [psoAttainments]);

  const psoBarOptions: any = useMemo(() => ({
    chart: { type: "bar", height: 230, toolbar: { show: false }, fontFamily: "inherit" },
    plotOptions: {
      bar: {
        borderRadius: 6,
        columnWidth: "42%",
        distributed: true,
        dataLabels: { position: "top" },
      },
    },
    colors: ["#714AFF", "#10B981", "#0EA5E9", "#F59E0B"],
    fill: { type: "solid", opacity: 1 },
    xaxis: {
      categories: (psoAttainments || []).map((p: any) => p.pso_code),
      labels: { style: { colors: "#64748b", fontSize: "11px", fontWeight: 700 } },
    },
    yaxis: {
      max: 100,
      labels: { formatter: (val: number) => `${val}%`, style: { colors: "#64748b" } },
    },
    annotations: {
      yaxis: [
        {
          y: 60,
          borderColor: "#ec4899",
          strokeDashArray: 3,
          label: {
            borderColor: "#ec4899",
            style: { color: "#fff", background: "#ec4899", fontSize: "10px" },
            text: "Target: 60%",
          },
        },
      ],
    },
    grid: { borderColor: "#f1f5f9" },
    legend: { show: false },
    dataLabels: {
      enabled: true,
      offsetY: -18,
      formatter: (val: number, opts: any) => {
        const item = psoAttainments?.[opts.dataPointIndex];
        return item && item.is_calculated ? `${Number(val).toFixed(1)}%` : "—";
      },
      style: { fontSize: "10px", fontWeight: "bold", colors: ["#111044"] },
    },
  }), [psoAttainments]);

  // Mark Range Distribution Bar/Line Chart (Section 2.3 drilldown)
  const activeMarkRanges = useMemo(() => {
    if (drilldownType === "MCQ_VIVA") {
      if (selectedAssessmentId !== "ALL" && mcqVivaStats.ranges_by_test?.[String(selectedAssessmentId)]) {
        return mcqVivaStats.ranges_by_test[String(selectedAssessmentId)];
      }
      return mcqVivaStats.mark_ranges || {};
    }
    if (selectedAssessmentId !== "ALL" && ciaStats.ranges_by_test?.[String(selectedAssessmentId)]) {
      return ciaStats.ranges_by_test[String(selectedAssessmentId)];
    }
    return ciaStats.mark_ranges || assessment.mark_ranges || {};
  }, [assessment, ciaStats, mcqVivaStats, drilldownType, selectedAssessmentId]);

  const markRangeSeries = useMemo(() => {
    return [{
      name: "Students",
      type: drilldownChartType,
      data: Object.values(activeMarkRanges) as number[],
    }];
  }, [activeMarkRanges, drilldownChartType]);

  const markRangeOptions: any = useMemo(() => ({
    chart: { type: drilldownChartType, height: 245, toolbar: { show: false }, fontFamily: "inherit" },
    plotOptions: {
      bar: {
        borderRadius: 6,
        columnWidth: "48%",
        distributed: drilldownChartType === "bar",
        dataLabels: { position: "top" },
      },
    },
    colors:
      drilldownChartType === "bar"
        ? ["#714AFF", "#76F6A6", "#72E8FE", "#FEBFAE", "#FFBDFA"]
        : ["#714AFF"],
    fill: {
      type: "solid",
      opacity: 1,
    },
    stroke: {
      curve: "smooth",
      width: drilldownChartType === "line" ? 3 : 0,
    },
    markers: {
      size: drilldownChartType === "line" ? 5 : 0,
      hover: { size: 7 },
    },
    xaxis: {
      categories: Object.keys(activeMarkRanges),
      labels: { style: { colors: "#64748b", fontSize: "11px", fontWeight: 600 } },
    },
    yaxis: {
      labels: { style: { colors: "#64748b" } },
    },
    grid: { borderColor: "#f1f5f9" },
    legend: { show: false },
    dataLabels: {
      enabled: true,
      offsetY: drilldownChartType === "bar" ? -18 : -8,
      style: { fontSize: "11px", fontWeight: "bold", colors: ["#111044"] },
    },
  }), [activeMarkRanges, drilldownChartType]);

  // Build matrix lookup for 4-tier heatmap
  const matrixCellMap = useMemo(() => {
    const map: Record<string, any> = {};
    (heatmap.cells || []).forEach((c: any) => {
      map[`${c.co_code}-${c.po_code}`] = c;
    });
    return map;
  }, [heatmap]);

  if (loading) {
    return (
      <div className="ui-card flex h-64 flex-col items-center justify-center gap-3 p-8">
        <RefreshCw className="h-6 w-6 animate-spin text-tabicon" />
        <p className="ui-muted-text">Loading course coordinator intelligence...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ── Top Summary & Metadata Counters Bar (Section 2.2) ── */}
      <div className="flex flex-col gap-4 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:max-w-2xl">
          {/* <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-bold text-indigo-300 ring-1 ring-indigo-500/30">
                Course Coordinator Workspace
              </span>
              <span className="text-xs text-slate-300">•</span>
              <span className="text-xs text-slate-300">{dashboardData?.course_code}</span>
            </div>
            <h1 className="mt-1.5 text-xl font-extrabold tracking-tight sm:text-2xl">
              {dashboardData?.course_title || "Course Dashboard"}
            </h1>
            <p className="mt-1 text-xs text-slate-300">
              Department of {dashboardData?.department_name} • {dashboardData?.programme_name}
            </p>
          </div> */}
          <div className="stat-card stat-card-indigo !py-6">
            <div className="ui-icon-badge shrink-0">
              <Grid3X3 />
            </div>
            <div>
              <p className="stat-value">{counters.total_classrooms ?? 0}</p>
              <p className="stat-label">Total Classrooms</p>
            </div>
          </div>

          <div className="stat-card stat-card-emerald">
            <div className="ui-icon-badge shrink-0">
              <Users />
            </div>
            <div>
              <p className="stat-value">
                {counters.total_instructors ?? 0}
              </p>
              <p className="stat-label">Assigned Instructors</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 lg:justify-end">
          {/* {dashboardData?.course_code && (
            <span className="ui-badge-code">{dashboardData.course_code}</span>
          )}
          {dashboardData?.department_name && (
            <span className="ui-badge-purple">{dashboardData.department_name}</span>
          )} */}
          <button
            type="button"
            onClick={() => fetchDashboard(false)}
            className="ui-btn-secondary"
            title="Refresh Dashboard"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* ── Top-Level Abstract Row: Assessment Performance (CIA + MCQ & Viva), Student K-Level Stats, Question Bank ── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Card 1: Assessment Performance (CIA Section + MCQ & Viva Section) */}
        <div className="ui-card flex flex-col justify-between lg:col-span-4">
          <div>
            <div className="ui-card-header">
              <div className="flex items-center gap-2.5">
                <div className="ui-icon-badge">
                  <PieChart />
                </div>
                <h3 className="section-ti">Assessment Performance</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedAssessmentId("ALL");
                  setShowDrilldownModal(true);
                }}
                className="ui-btn-secondary-sm"
              >
                <span>Detail</span>
              </button>
            </div>
            <p className="section-mini-cap mt-2">
              Combined pass distribution (≥50%) from confirmed CIA marks and MCQ &amp; Viva scores.
            </p>

            {/* Donut Chart */}
            <div className="ui-subcard mt-3 flex min-h-[220px] items-center justify-center">
              {assessment.has_data && donutSeries.length > 0 ? (
                <div className="w-full">
                  <ReactApexChart
                    options={donutOptions}
                    series={donutSeries}
                    type="donut"
                    height={215}
                    width="100%"
                  />
                </div>
              ) : (
                <div className="ui-empty-state w-full border-0 bg-transparent">
                  <p className="no-content-text">No assessment scores recorded</p>
                  <p className="section-mini-cap mt-1">Threshold: 50% pass mark</p>
                </div>
              )}
            </div>
          </div>

          {/* Explicit 2-Section Breakdown: CIA Section & MCQ & Viva Section */}
          <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-2.5 dark:border-emerald-900/40 dark:bg-emerald-950/20">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                CIA Section
              </span>
              <strong className="mt-0.5 block text-sm text-emerald-700 dark:text-emerald-400">
                {ciaStats.pass_percentage !== null && ciaStats.pass_percentage !== undefined
                  ? `${ciaStats.pass_percentage}% Pass`
                  : "N/A"}
              </strong>
              <span className="section-mini-cap block">
                {ciaStats.average_score !== null && ciaStats.average_score !== undefined
                  ? `Avg: ${ciaStats.average_score}% (${ciaStats.evaluated_count || 0})`
                  : "No confirmed marks"}
              </span>
            </div>

            <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-2.5 dark:border-indigo-900/40 dark:bg-indigo-950/20">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                MCQ &amp; Viva Section
              </span>
              <strong className="mt-0.5 block text-sm text-tabicon dark:text-indigo-400">
                {mcqVivaStats.pass_percentage !== null && mcqVivaStats.pass_percentage !== undefined
                  ? `${mcqVivaStats.pass_percentage}% Pass`
                  : "N/A"}
              </strong>
              <span className="section-mini-cap block">
                {mcqVivaStats.mcq_average_score !== null && mcqVivaStats.mcq_average_score !== undefined
                  ? `MCQ: ${mcqVivaStats.mcq_average_score}%${
                      mcqVivaStats.viva_average_score !== null && mcqVivaStats.viva_average_score !== undefined
                        ? ` • Viva: ${mcqVivaStats.viva_average_score}%`
                        : ""
                    }`
                  : "No submissions"}
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: Student K-Level Performance (CIA vs MCQ & Viva) */}
        <div className="ui-card flex flex-col justify-between lg:col-span-4">
          <div>
            <div className="ui-card-header">
              <div className="flex items-center gap-2.5">
                <div className="ui-icon-badge">
                  <BarChart3 />
                </div>
                <h3 className="section-ti">Student K-Level Stats</h3>
              </div>
              {kLevelPerf.dominant_k_level ? (
                <span className="ui-badge-success">
                  At {kLevelPerf.dominant_k_level.level}
                </span>
              ) : (
                <span className="ui-badge-code">Bloom&apos;s K1–K4</span>
              )}
            </div>
            <p className="section-mini-cap mt-2">
              Student performance by Bloom&apos;s K-level across CIA confirmed marks &amp; MCQ test answers.
            </p>

            {/* Grouped Bar Chart: CIA vs MCQ by K-Level */}
            <div className="ui-subcard mt-3 flex min-h-[220px] items-center justify-center">
              {kLevelPerf.has_data && (kLevelPerf.levels || []).length > 0 ? (
                <div className="w-full">
                  <ReactApexChart
                    options={kLevelChartOptions}
                    series={kLevelSeries}
                    type="bar"
                    height={235}
                    width="100%"
                  />
                </div>
              ) : (
                <div className="ui-empty-state w-full border-0 bg-transparent">
                  <p className="no-content-text">No K-level student data yet</p>
                  <p className="section-mini-cap mt-1">Evaluate CIA &amp; MCQ assessments to map student K-levels</p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] dark:border-slate-800">
            <span className="ui-muted-text font-medium">
              {kLevelPerf.dominant_k_level
                ? `Students currently at ${kLevelPerf.dominant_k_level.label} (${kLevelPerf.dominant_k_level.combined_pct}% avg)`
                : "Target mastery = 60%"}
            </span>
            <div className="flex items-center gap-1">
              {(kLevelPerf.levels || [])
                .filter((l: any) => l.combined_pct !== null)
                .map((l: any) => (
                  <span
                    key={l.level}
                    className={l.is_mastered ? "ui-badge-success" : "ui-badge-warning"}
                    title={`${l.label}: CIA ${l.cia_pct ?? "—"}%, MCQ ${l.mcq_pct ?? "—"}%`}
                  >
                    {l.level}: {l.combined_pct}%
                  </span>
                ))}
            </div>
          </div>
        </div>

        {/* Card 3: Question Bank Summary Card (CIA vs MCQ & Viva) */}
        <div className="ui-card flex flex-col justify-between lg:col-span-4">
          <div>
            <div className="ui-card-header">
              <div className="flex items-center gap-2.5">
                <div className="ui-icon-badge">
                  <Layers />
                </div>
                <h3 className="section-ti">Question Bank</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowQuestionBankModal(true)}
                className="ui-btn-secondary-sm"
              >
                <span>View Bank</span>
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>

            {/* Sliding Window Segmented Switch: CIA Questions vs MCQ & Viva Questions */}
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQbTab("cia")}
                className={`ui-tab-pill-2 flex-1 justify-center ${
                  qbTab === "cia" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                }`}
              >
                <span>CIA Questions</span>
              </button>
              <button
                type="button"
                onClick={() => setQbTab("mcq")}
                className={`ui-tab-pill-2 flex-1 justify-center ${
                  qbTab === "mcq" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                }`}
              >
                <span>MCQ &amp; Viva Questions</span>
              </button>
            </div>

            {/* Total Questions & Total Marks */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="stat-card stat-card-indigo stat-card-stack">
                <p className="stat-value">
                  {activeQb.total_questions || 0}
                </p>
                <p className="stat-label">Total Questions</p>
                <p className="section-mini-cap">
                  {qbTab === "mcq" ? "MCQ & Viva Question Pool" : "CIA Blueprints & Papers"}
                </p>
              </div>

              <div className="stat-card stat-card-cyan stat-card-stack">
                <p className="stat-value">
                  {activeQb.total_marks || 0}
                </p>
                <p className="stat-label">Total Marks</p>
                <p className="section-mini-cap">
                  {qbTab === "mcq" ? "From MCQ & Viva Tests" : "From Approved Papers"}
                </p>
              </div>
            </div>

            {/* Knowledge Level Breakdown (K1, K2, K3, K4) */}
            <div className="mt-4 space-y-1.5">
              {["K1", "K2", "K3", "K4"].map((k) => {
                const stat = activeQb.by_knowledge_level?.[k] || { questions: 0, marks: 0 };
                return (
                  <div
                    key={k}
                    className="flex items-center justify-between border-b border-slate-100 py-1.5 text-xs last:border-none dark:border-slate-800/60"
                  >
                    <span className="font-bold text-slate-700 dark:text-slate-300">{k} Level</span>
                    <div className="flex items-center gap-2">
                      <span className="ui-muted-text font-semibold">{stat.questions} Qs</span>
                      <span className="text-slate-300 dark:text-slate-600">•</span>
                      <span className="ui-badge-purple">{stat.marks} Marks</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Trigger */}
          <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={handleOpenQb}
              className="ui-btn-secondary w-full"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>
                {qbTab === "mcq" ? "Open MCQ & Viva Workspace" : "Open CIA Assessment"}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Single Unified Outcomes Attainment Section: CO-PO (CO1–CO5 & All 12 POs) + CO-PSO Attainment ── */}
      <div className="ui-card">
        <div className="ui-card-header mb-4">
          <div className="flex items-center gap-2.5">
            <div className="ui-icon-badge">
              <Target />
            </div>
            <div>
              <h3 className="section-ti">
                CO-PO &amp; CO-PSO Attainment
              </h3>
              <p className="section-mini-cap">
                Course Outcomes (CO1–CO5), all 12 NBA Program Outcomes (PO1–PO12), and Program Specific Outcomes (PSO) from confirmed marks
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAttainmentTab("copo")}
                className={`ui-tab-pill-2 ${
                  attainmentTab === "copo" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                }`}
              >
                <Award className="h-3.5 w-3.5" />
                <span>CO-PO Attainment (PO1–PO12)</span>
              </button>
              <button
                type="button"
                onClick={() => setAttainmentTab("copso")}
                className={`ui-tab-pill-2 ${
                  attainmentTab === "copso" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                <span>CO-PSO Attainment</span>
              </button>
            </div>

            {onNavigateToTab && (
              <button
                type="button"
                onClick={() => onNavigateToTab(attainmentTab === "copso" ? "copso" : "copo")}
                className="ui-btn-secondary-sm"
              >
                <span>Edit Articulation Matrix</span>
                <ChevronRight className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* ── Single CO-PO Attainment View (CO1-CO5 Summary + All 12 POs Bar Chart & Table) ── */}
        {attainmentTab === "copo" && (
          <div className="space-y-4">
            {/* Compact CO1–CO5 Summary Strip */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-5">
              {(coAttainment.attainments || []).map((co: any, idx: number) => {
                const isCalculated = co.is_calculated && co.percentage !== null;
                const isAttained = isCalculated && co.percentage >= 60;
                const statCardVariants = [
                  "stat-card-indigo",
                  "stat-card-cyan",
                  "stat-card-purple",
                  "stat-card-emerald",
                  "stat-card-amber",
                ];
                const cardVariant = statCardVariants[idx % statCardVariants.length];

                return (
                  <div
                    key={co.co_code}
                    className={`stat-card ${cardVariant} stat-card-col`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="ui-badge-code">{co.co_code}</span>
                        <span
                          className={
                            !isCalculated
                              ? "ui-badge-warning"
                              : isAttained
                              ? "ui-badge-success"
                              : "inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                          }
                        >
                          {!isCalculated ? "Pending" : isAttained ? "Attained" : "Deficit"}
                        </span>
                      </div>

                      <div className="mt-2.5 flex items-baseline justify-between gap-2">
                        <span className="stat-value">
                          {isCalculated ? `${co.percentage}%` : "—"}
                        </span>
                        <span className="ui-muted-text text-[11px]">
                          {isCalculated && co.attainment_level !== null ? `${co.attainment_level} / 3.0` : "Target: 60%"}
                        </span>
                      </div>

                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/80 dark:bg-slate-700">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            !isCalculated
                              ? "bg-slate-300 dark:bg-slate-600"
                              : isAttained
                              ? "bg-emerald-500"
                              : "bg-rose-500"
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, co.percentage || 0))}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* All 12 POs Bar Chart */}
            <div className="ui-subcard">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h4 className="section-ti-sec">
                  Program Outcomes Attainment Profile (PO1 – PO12)
                </h4>
                <span className="ui-badge-code">
                  NBA Benchmark: ≥ 60%
                </span>
              </div>
              <div className="min-h-[250px]">
                <ReactApexChart
                  options={poBarOptions}
                  series={poBarSeries}
                  type="bar"
                  height={250}
                  width="100%"
                />
              </div>
            </div>

            {/* All 12 POs Detailed Table */}
            <div className="overflow-x-auto">
              <table className="ui-table min-w-[720px]">
                <thead>
                  <tr>
                    <th>PO Code</th>
                    <th>Program Outcome Name</th>
                    <th className="text-center">Contributing COs</th>
                    <th className="text-center">3-Point Level</th>
                    <th className="text-center">Attainment %</th>
                    <th className="text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {poAttainments.map((po: any) => {
                    const isCalc = po.is_calculated && po.percentage !== null;
                    const isAttained = isCalc && po.percentage >= 60;

                    return (
                      <tr key={po.po_code}>
                        <td className="ui-table-code">{po.po_code}</td>
                        <td className="ui-body-text">{po.po_name}</td>
                        <td className="text-center">
                          {po.contributing_cos && po.contributing_cos.length > 0 ? (
                            <div className="flex flex-wrap items-center justify-center gap-1">
                              {po.contributing_cos.map((co: string) => (
                                <span key={co} className="ui-badge-code">{co}</span>
                              ))}
                            </div>
                          ) : (
                            <span className="no-content-text">Not mapped</span>
                          )}
                        </td>
                        <td className="ui-body-text text-center font-bold">
                          {isCalc && po.attainment_level !== null ? `${po.attainment_level} / 3.0` : "—"}
                        </td>
                        <td className="ui-body-text text-center font-bold">
                          {isCalc ? `${po.percentage}%` : "—"}
                        </td>
                        <td className="text-right">
                          <span
                            className={
                              !isCalc
                                ? "ui-badge-warning"
                                : isAttained
                                ? "ui-badge-success"
                                : "inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                            }
                          >
                            {!isCalc ? (po.status_text || "Pending") : isAttained ? "Attained" : "Deficit"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── CO-PSO Attainment View ── */}
        {attainmentTab === "copso" && (
          <div className="space-y-4">
            {psoAttainments.length > 0 ? (
              <>
                <div className="ui-subcard">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h4 className="section-ti-sec">
                      Program Specific Outcomes Attainment (CO-PSO)
                    </h4>
                    <span className="ui-badge-code">NBA Benchmark: ≥ 60%</span>
                  </div>
                  <div className="min-h-[230px]">
                    <ReactApexChart
                      options={psoBarOptions}
                      series={psoBarSeries}
                      type="bar"
                      height={230}
                      width="100%"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="ui-table min-w-[720px]">
                    <thead>
                      <tr>
                        <th>PSO Code</th>
                        <th>Program Specific Outcome Description</th>
                        <th className="text-center">Contributing COs</th>
                        <th className="text-center">3-Point Level</th>
                        <th className="text-center">Attainment %</th>
                        <th className="text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {psoAttainments.map((pso: any) => {
                        const isCalc = pso.is_calculated && pso.percentage !== null;
                        const isAttained = isCalc && pso.percentage >= 60;
                        return (
                          <tr key={pso.pso_code}>
                            <td className="ui-table-code">{pso.pso_code}</td>
                            <td className="ui-body-text max-w-md">{pso.pso_name}</td>
                            <td className="text-center">
                              {pso.contributing_cos && pso.contributing_cos.length > 0 ? (
                                <div className="flex flex-wrap items-center justify-center gap-1">
                                  {pso.contributing_cos.map((co: string) => (
                                    <span key={co} className="ui-badge-code">{co}</span>
                                  ))}
                                </div>
                              ) : (
                                <span className="no-content-text">Not mapped</span>
                              )}
                            </td>
                            <td className="ui-body-text text-center font-bold">
                              {isCalc && pso.attainment_level !== null ? `${pso.attainment_level} / 3.0` : "—"}
                            </td>
                            <td className="ui-body-text text-center font-bold">
                              {isCalc ? `${pso.percentage}%` : "—"}
                            </td>
                            <td className="text-right">
                              <span
                                className={
                                  !isCalc
                                    ? "ui-badge-warning"
                                    : isAttained
                                    ? "ui-badge-success"
                                    : "inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                                }
                              >
                                {!isCalc ? (pso.status_text || "Pending") : isAttained ? "Attained" : "Deficit"}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="ui-empty-state">
                <p className="no-content-text">No Program Specific Outcomes mapped for this course yet.</p>
                {onNavigateToTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateToTab("copso")}
                    className="ui-btn-secondary-sm mt-2"
                  >
                    Configure CO-PSO Mapping
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── CO-PO Articulation Heatmap (CO1–CO5 × PO1–PO12) ── */}
      <div className="ui-card">
        <div className="ui-card-header mb-4">
          <div className="flex items-center gap-2.5">
            <div className="ui-icon-badge">
              <Grid3X3 />
            </div>
            <div>
              <h3 className="section-ti">CO-PO Articulation Heatmap</h3>
              <p className="section-mini-cap">
                4-tier correlation intensity across Course Outcomes and all 12 Program Outcomes (PO1–PO12)
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-500 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400">
              0 = None
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-100 px-2 py-0.5 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
              1 = Slight
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-2 py-0.5 text-white">
              2 = Moderate
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2 py-0.5 text-white">
              3 = Strong
            </span>
          </div>
        </div>

        {(heatmap.cos || []).length > 0 && (heatmap.pos || []).length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-center text-xs">
              <thead>
                <tr>
                  <th className="border border-slate-200 bg-slate-50 px-3 py-2 text-left font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    CO / PO
                  </th>
                  {(heatmap.pos || []).map((poCode: string) => (
                    <th
                      key={poCode}
                      className="border border-slate-200 bg-slate-50 px-2 py-2 font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {poCode}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(heatmap.cos || []).map((coCode: string) => (
                  <tr key={coCode}>
                    <td className="border border-slate-200 bg-slate-50/70 px-3 py-2 text-left font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                      {coCode}
                    </td>
                    {(heatmap.pos || []).map((poCode: string) => {
                      const cell = matrixCellMap[`${coCode}-${poCode}`];
                      const lvl = Number(cell?.correlation_level || 0);
                      let cellClass = "bg-white text-slate-400 dark:bg-slate-900/40 dark:text-slate-500";
                      if (lvl === 3) {
                        cellClass = "bg-emerald-700 text-white font-extrabold";
                      } else if (lvl === 2) {
                        cellClass = "bg-emerald-500 text-white font-bold";
                      } else if (lvl === 1) {
                        cellClass = "bg-emerald-100 text-emerald-900 font-bold dark:bg-emerald-900/50 dark:text-emerald-200";
                      }
                      return (
                        <td
                          key={`${coCode}-${poCode}`}
                          title={cell?.justification || `${coCode} → ${poCode}: Level ${lvl}`}
                          className={`border border-slate-200 px-2 py-2.5 transition-colors dark:border-slate-700 ${cellClass}`}
                        >
                          {lvl > 0 ? lvl : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="ui-empty-state">
            <p className="no-content-text">CO-PO articulation matrix not generated yet.</p>
          </div>
        )}
      </div>

      {/* ── Classroom-Wise Performance Table (Section 2.6) ── */}
      <div className="ui-card">
        <div className="ui-card-header mb-4">
          <div className="flex items-center gap-2.5">
            <div className="ui-icon-badge">
              <Users  />
            </div>
            <div>
              <h3 className="section-ti">
                Classroom-Wise Performance
              </h3>
              <p className="section-mini-cap">
                Active classrooms mapped to this course across all participating sections & batches
              </p>
            </div>
          </div>
        </div>

        {classrooms.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="ui-table min-w-[780px]">
              <thead>
                <tr>
                  <th>Classroom / Section</th>
                  <th>Department</th>
                  <th>Assigned Instructor</th>
                  <th className="text-center">Enrolled</th>
                  <th className="text-center">CIA (Confirmed)</th>
                  <th className="text-center">MCQ &amp; Viva</th>
                  <th className="text-center">Combined Pass % (≥50%)</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {classrooms.map((c: any) => (
                  <tr key={c.instance_id}>
                    <td className="ui-table-code">
                      {c.classroom_name}
                    </td>
                    <td className="ui-body-text">{c.department_name}</td>
                    <td className="ui-body-text">{c.instructor_name}</td>
                    <td className="ui-body-text text-center font-semibold">
                      {c.enrolled_students}
                    </td>
                    <td className="ui-body-text text-center font-semibold">
                      {c.cia_average_score !== null && c.cia_average_score !== undefined
                        ? `${c.cia_average_score}% (${c.cia_pass_percentage ?? "—"}%)`
                        : "—"}
                    </td>
                    <td className="ui-body-text text-center font-semibold">
                      {c.mcq_viva_average_score !== null && c.mcq_viva_average_score !== undefined
                        ? `${c.mcq_viva_average_score}% (${c.mcq_viva_pass_percentage ?? "—"}%)`
                        : "—"}
                    </td>
                    <td className="text-center">
                      {c.has_data ? (
                        <span
                          className={
                            c.pass_percentage >= 70
                              ? "ui-badge-success"
                              : c.pass_percentage >= 50
                              ? "ui-badge-warning"
                              : "inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                          }
                        >
                          {c.pass_percentage}% (Avg {c.average_score}%)
                        </span>
                      ) : (
                        <span className="no-content-text">No marks</span>
                      )}
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => router.push(`/neurobe/course-instance/${c.instance_id}?courseId=${courseId}`)}
                        className="ui-btn-secondary-sm"
                      >
                        <span>Open Dashboard</span>
                        <ChevronRight className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="ui-empty-state">
            <p className="no-content-text">No classrooms created for this course</p>
          </div>
        )}
      </div>

      {/* ── Dual-Tab Analytics Component: Key Insights & Actionable Suggestions (Sections 5.1 – 5.3) ── */}
      <div className="ui-card">
        <div className="ui-card-header mb-4">
          <div className="flex items-center gap-2.5">
            <div className="ui-icon-badge">
              <Sparkles  />
            </div>
            <div>
              <h3 className="section-ti">Insights &amp; Actionable Remedies</h3>
              <p className="section-mini-cap">
                Deterministic course diagnostics and AI-assisted pedagogical recommendations
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAnalyticsTab("insights")}
              className={`ui-tab-pill-2 ${
                analyticsTab === "insights" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
              }`}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>Key Insights ({keyInsights.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setAnalyticsTab("suggestions")}
              className={`ui-tab-pill-2 ${
                analyticsTab === "suggestions" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Suggestions &amp; Remedies ({suggestions.length})</span>
            </button>
          </div>
        </div>

        <div>
          {analyticsTab === "insights" && (
            <div className="space-y-3">
              {keyInsights.length > 0 ? (
                keyInsights.map((ins: any, idx: number) => {
                  let badgeClass = "ui-badge-info";
                  let borderTint = "border-blue-200/80 bg-blue-50/40 dark:border-blue-900/50 dark:bg-blue-950/20";
                  if (ins.type === "danger") {
                    badgeClass =
                      "inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300";
                    borderTint = "border-rose-200/80 bg-rose-50/40 dark:border-rose-900/50 dark:bg-rose-950/20";
                  } else if (ins.type === "warning") {
                    badgeClass = "ui-badge-warning";
                    borderTint = "border-amber-200/80 bg-amber-50/40 dark:border-amber-900/50 dark:bg-amber-950/20";
                  } else if (ins.type === "success") {
                    badgeClass = "ui-badge-success";
                    borderTint = "border-emerald-200/80 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/20";
                  }

                  return (
                    <div key={idx} className={`rounded-xl border p-4 transition-all ${borderTint}`}>
                      <div className="flex items-center justify-between">
                        <span className={`${badgeClass} uppercase tracking-wider`}>{ins.category}</span>
                      </div>
                      <h4 className="section-ti-sec mt-2">{ins.title}</h4>
                      <p className="ui-body-text mt-1">{ins.detail}</p>
                    </div>
                  );
                })
              ) : (
                <div className="ui-empty-state">
                  <p className="no-content-text">No deterministic insights generated yet.</p>
                </div>
              )}
            </div>
          )}

          {analyticsTab === "suggestions" && (
            <div className="space-y-3">
              {suggestions.length > 0 ? (
                suggestions.map((sug: any, idx: number) => (
                  <div key={idx} className="ui-subcard border-purple-200/70 bg-purple-50/30 dark:border-purple-900/40 dark:bg-purple-950/20">
                    <div className="flex items-center justify-between">
                      <span className="ui-badge-purple">Priority: {sug.priority}</span>
                    </div>
                    <h4 className="section-ti-sec mt-2">{sug.title}</h4>
                    <p className="ui-body-text mt-1">
                      <strong>Rationale:</strong> {sug.rationale}
                    </p>
                    <div className="mt-3 rounded-xl border border-purple-100 bg-white p-3 dark:border-purple-900/50 dark:bg-slate-900">
                      <p className="text-xs font-medium text-purple-900 dark:text-purple-300">
                        <strong>Action Plan:</strong> {sug.recommended_action}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="ui-empty-state">
                  <p className="no-content-text">No remediation suggestions available yet.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Assessment Performance Drill-Down Modal (Section 1.4 & 2.3) ── */}
      {showDrilldownModal && (
        <div className="ui-modal-backdrop" onClick={() => setShowDrilldownModal(false)}>
          <div
            className="ui-modal-lg max-h-[90vh] overflow-y-auto overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <div className="ui-icon-badge mt-0.5 shrink-0">
                  <Sliders  />
                </div>
                <div className="min-w-0">
                  <h3 className="section-ti">
                    Assessment Performance Granular Breakdown
                  </h3>
                  <p className="section-mini-cap mt-0.5">
                    Filter by assessment mode, specific test, and Bloom&apos;s knowledge level.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDrilldownModal(false)}
                className="ui-btn-icon shrink-0"
                title="Close"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Filter Bar (CIA Section vs MCQ & Viva Section, Specific Test, Knowledge Level) */}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="ui-label block">Assessment Section</label>
                <StyledSelect
                  value={drilldownType}
                  onChange={(e) => {
                    setDrilldownType(e.target.value as any);
                    setSelectedAssessmentId("ALL");
                  }}
                  className="ui-select mt-1 w-full"
                >
                  <option value="CIA">CIA Section (Confirmed Marks)</option>
                  <option value="MCQ_VIVA">MCQ &amp; Viva Section (Test Answers)</option>
                </StyledSelect>
              </div>

              <div>
                <label className="ui-label block">Specific Test</label>
                <StyledSelect
                  value={selectedAssessmentId}
                  onChange={(e) => setSelectedAssessmentId(e.target.value)}
                  className="ui-select mt-1 w-full"
                >
                  <option value="ALL">
                    All {drilldownType === "MCQ_VIVA" ? "MCQ & Viva" : "CIA"} Tests
                  </option>
                  {(drilldownType === "CIA" ? ciaStats.available_tests : mcqVivaStats.available_tests)?.map((t: any) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </StyledSelect>
              </div>

              <div>
                <label className="ui-label block">Knowledge Level</label>
                <StyledSelect
                  value={selectedKLevel}
                  onChange={(e) => setSelectedKLevel(e.target.value)}
                  className="ui-select mt-1 w-full"
                >
                  <option value="ALL">All K-Levels</option>
                  <option value="K1">K1 - Remembering</option>
                  <option value="K2">K2 - Understanding</option>
                  <option value="K3">K3 - Applying</option>
                  <option value="K4">K4 - Analyzing</option>
                </StyledSelect>
              </div>
            </div>

            {drilldownType === "MCQ_VIVA" && (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="stat-card stat-card-indigo stat-card-stack">
                  <p className="stat-value">
                    {mcqVivaStats.mcq_average_score !== null && mcqVivaStats.mcq_average_score !== undefined
                      ? `${mcqVivaStats.mcq_average_score}%`
                      : "N/A"}
                  </p>
                  <p className="stat-label">MCQ Avg Score</p>
                </div>
                <div className="stat-card stat-card-emerald stat-card-stack">
                  <p className="stat-value">
                    {mcqVivaStats.viva_average_score !== null && mcqVivaStats.viva_average_score !== undefined
                      ? `${mcqVivaStats.viva_average_score}%`
                      : "N/A"}
                  </p>
                  <p className="stat-label">Viva Avg Score ({mcqVivaStats.viva_evaluated_count || 0})</p>
                </div>
                <div className="stat-card stat-card-purple stat-card-stack">
                  <p className="stat-value">
                    {mcqVivaStats.pass_percentage !== null && mcqVivaStats.pass_percentage !== undefined
                      ? `${mcqVivaStats.pass_percentage}%`
                      : "N/A"}
                  </p>
                  <p className="stat-label">Combined MCQ &amp; Viva Pass %</p>
                </div>
              </div>
            )}

            {/* Chart Type Toggle & Mark-Range Distribution */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
              <h4 className="section-ti-sec">
                Student Mark Range Distribution
              </h4>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDrilldownChartType("bar")}
                  className={`ui-tab-pill-2 ${
                    drilldownChartType === "bar" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                  }`}
                >
                  <span>Bar Chart</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDrilldownChartType("line")}
                  className={`ui-tab-pill-2 ${
                    drilldownChartType === "line" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                  }`}
                >
                  <span>Line Graph</span>
                </button>
              </div>
            </div>

            <div className="ui-subcard mt-3 min-h-[260px]">
              <ReactApexChart
                key={`mark-range-${drilldownChartType}-${drilldownType}-${selectedAssessmentId}`}
                options={markRangeOptions}
                series={markRangeSeries}
                type={drilldownChartType}
                height={245}
                width="100%"
              />
            </div>

            <div className="ui-modal-footer">
              <button
                type="button"
                onClick={() => setShowDrilldownModal(false)}
                className="ui-btn-secondary"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Course Generated Question Bank Modal ── */}
      <CourseQuestionBankModal
        isOpen={showQuestionBankModal}
        courseId={courseId}
        initialTab={qbTab}
        onClose={() => setShowQuestionBankModal(false)}
        onNavigateToTab={onNavigateToTab}
      />
    </div>
  );
}

