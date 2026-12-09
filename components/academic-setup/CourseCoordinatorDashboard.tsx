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
  const [attainmentTab, setAttainmentTab] = useState<"co" | "po">("co");

  // Dual-tab analytics (Section 5.1): "insights" vs "suggestions"
  const [analyticsTab, setAnalyticsTab] = useState<"insights" | "suggestions">("insights");

  // Assessment Drill-Down Modal State (Section 2.3)
  const [showDrilldownModal, setShowDrilldownModal] = useState(false);
  const [drilldownType, setDrilldownType] = useState<"CIA" | "MCQ">("CIA");
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string | number>("ALL");
  const [selectedKLevel, setSelectedKLevel] = useState<string>("ALL");
  const [drilldownChartType, setDrilldownChartType] = useState<"bar" | "line">("bar");

  // Attainment Detail Modal State (Section 2.4)
  const [showAttainmentModal, setShowAttainmentModal] = useState(false);

  // Course Generated Question Bank Modal State
  const [showQuestionBankModal, setShowQuestionBankModal] = useState(false);

  // Fetch coordinator dashboard analytics
  const fetchDashboard = useCallback(async (silent = false) => {
    if (!courseId) return;
    if (!silent) setLoading(true);
    try {
      const data: any = await Models.course.coordinator_dashboard(courseId);
      const ap = data?.assessment_performance;
      if (ap && (!(ap.available_mcq_tests?.length) || ap.latest_mcq?.pass_percentage === null)) {
        try {
          const testsRaw: any = await Models.mcq.list_tests({ course_id: Number(courseId) });
          const testsList: any[] = Array.isArray(testsRaw)
            ? testsRaw
            : testsRaw?.data ?? testsRaw?.results ?? testsRaw?.tests ?? [];
          if (testsList.length > 0) {
            const sortedMcq = [...testsList].sort((a, b) =>
              String(b.created_at || "").localeCompare(String(a.created_at || ""))
            );
            const mcqReports = await Promise.allSettled(
              sortedMcq.map((t) => Models.mcq.get_test_report(t.test_id || t.id))
            );
            const buildEmptyRanges = () => ({
              "0-39% (Fail)": 0,
              "40-49% (Pass Boundary)": 0,
              "50-59% (Average)": 0,
              "60-74% (First Class)": 0,
              "75-100% (Distinction)": 0,
            });
            const addToRange = (ranges: Record<string, number>, pct: number) => {
              if (pct < 40) ranges["0-39% (Fail)"]++;
              else if (pct < 50) ranges["40-49% (Pass Boundary)"]++;
              else if (pct < 60) ranges["50-59% (Average)"]++;
              else if (pct < 75) ranges["60-74% (First Class)"]++;
              else ranges["75-100% (Distinction)"]++;
            };
            const mcqRangesAll = buildEmptyRanges();
            const mcqRangesByTest: Record<string, Record<string, number>> = {};
            sortedMcq.forEach((t, idx) => {
              const tid = String(t.test_id || t.id);
              const repRes = mcqReports[idx];
              const rep = repRes?.status === "fulfilled" ? repRes.value : null;
              const testRanges = buildEmptyRanges();
              (rep?.students || []).forEach((st: any) => {
                const pct = Number(st.score_pct) || 0;
                addToRange(mcqRangesAll, pct);
                addToRange(testRanges, pct);
              });
              mcqRangesByTest[tid] = testRanges;
            });

            const latest = sortedMcq[0];
            const firstRepRes = mcqReports[0];
            const rep: any = firstRepRes?.status === "fulfilled" ? firstRepRes.value : null;
            const submitted = rep?.submitted_count || rep?.students?.length || 0;
            const passPct = submitted > 0 ? Math.round(((rep?.pass_count || 0) / submitted) * 1000) / 10 : null;
            data.assessment_performance = {
              ...ap,
              latest_mcq: {
                name: latest.title || latest.test_name || latest.test_code,
                pass_percentage: passPct,
              },
              available_mcq_tests: sortedMcq.map((t) => ({
                id: t.test_id || t.id,
                name: t.title || t.test_name || t.test_code,
              })),
              mcq_mark_ranges: mcqRangesAll,
              mcq_ranges_by_test: mcqRangesByTest,
            };
          }
        } catch {
          // Non-fatal fallback
        }
      }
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
  const coAttainment = dashboardData?.co_attainment || { has_data: false, attainments: [] };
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

  // Single Bar Chart for CO Attainment (Section 2.4)
  const coBarSeries = useMemo(() => {
    const vals = (coAttainment.attainments || []).map((c: any) => c.percentage || 0);
    return [{ name: "Current Attainment (%)", data: vals }];
  }, [coAttainment]);

  const coBarOptions: any = useMemo(() => ({
    chart: { type: "bar", height: 245, toolbar: { show: false }, fontFamily: "inherit" },
    plotOptions: {
      bar: {
        horizontal: true,
        barHeight: "55%",
        borderRadius: 6,
        distributed: true,
        dataLabels: { position: "right" },
      },
    },
    colors: ["#714AFF", "#76F6A6", "#72E8FE", "#FEBFAE", "#FFBDFA"],
    fill: {
      type: "solid",
      opacity: 1,
    },
    dataLabels: {
      enabled: true,
      offsetX: 28,
      formatter: (val: number, opts: any) => {
        const item = coAttainment.attainments?.[opts.dataPointIndex];
        return item && item.is_calculated ? `${Number(val).toFixed(1)}%` : "Pending";
      },
      style: { fontSize: "11px", fontWeight: "bold", colors: ["#111044"] },
    },
    xaxis: {
      categories: (coAttainment.attainments || []).map((c: any) => c.co_code),
      max: 100,
      labels: {
        formatter: (val: number) => `${val}%`,
        style: { colors: "#64748b", fontSize: "11px", fontWeight: 600 },
      },
    },
    yaxis: {
      labels: { style: { colors: "#111044", fontSize: "11px", fontWeight: 700 } },
    },
    legend: { show: false },
    annotations: {
      xaxis: [
        {
          x: 60,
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
  }), [coAttainment]);

  // PO Attainment computed or extracted from dashboardData
  const poAttainments = useMemo(() => {
    if (dashboardData?.co_attainment?.po_attainments && dashboardData.co_attainment.po_attainments.length > 0) {
      return dashboardData.co_attainment.po_attainments;
    }
    // Fallback: Compute dynamically from active matrix cells and CO attainments
    const coMap: Record<string, any> = {};
    (coAttainment.attainments || []).forEach((c: any) => {
      coMap[c.co_code] = c;
    });

    const poTotals: Record<string, { po_name: string; weighted_sum: number; total_weight: number; contributing_cos: string[] }> = {};
    (heatmap.cells || []).forEach((cell: any) => {
      const pCode = cell.po_code;
      const cCode = cell.co_code;
      const lvl = cell.correlation_level || 0;
      if (!poTotals[pCode]) {
        poTotals[pCode] = { po_name: cell.po_name || pCode, weighted_sum: 0, total_weight: 0, contributing_cos: [] };
      }
      if (lvl > 0) {
        poTotals[pCode].contributing_cos.push(cCode);
        const cData = coMap[cCode];
        if (cData && cData.is_calculated && cData.percentage !== null) {
          poTotals[pCode].weighted_sum += Number(cData.percentage) * lvl;
          poTotals[pCode].total_weight += lvl;
        }
      }
    });

    return Object.entries(poTotals)
      .sort((a, b) => {
        const numA = parseInt(a[0].replace(/\D/g, "") || "0", 10);
        const numB = parseInt(b[0].replace(/\D/g, "") || "0", 10);
        return numA - numB;
      })
      .map(([pCode, pData]) => {
        const isCalc = pData.total_weight > 0;
        const avg = isCalc ? Math.round((pData.weighted_sum / pData.total_weight) * 10) / 10 : null;
        const lvl = avg !== null ? Math.round((avg / 100) * 3 * 100) / 100 : null;
        return {
          po_code: pCode,
          po_name: pData.po_name,
          percentage: avg,
          attainment_level: lvl,
          contributing_cos: pData.contributing_cos,
          is_calculated: isCalc,
          status_text: avg !== null ? `${avg}%` : "Yet to be calculated",
        };
      });
  }, [dashboardData, coAttainment, heatmap]);

  // Bar Chart for PO Attainment
  const poBarSeries = useMemo(() => {
    const vals = (poAttainments || []).map((p: any) => p.percentage || 0);
    return [{ name: "Current Attainment (%)", data: vals }];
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
    fill: {
      type: "solid",
      opacity: 1,
    },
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
        return item && item.is_calculated ? `${Number(val).toFixed(1)}%` : "Pending";
      },
      style: { fontSize: "10px", fontWeight: "bold", colors: ["#111044"] },
    },
  }), [poAttainments]);

  // Mark Range Distribution Bar/Line Chart (Section 2.3 drilldown)
  const activeMarkRanges = useMemo(() => {
    if (drilldownType === "MCQ") {
      if (selectedAssessmentId !== "ALL" && assessment.mcq_ranges_by_test?.[String(selectedAssessmentId)]) {
        return assessment.mcq_ranges_by_test[String(selectedAssessmentId)];
      }
      return assessment.mcq_mark_ranges || assessment.mark_ranges || {};
    }
    return assessment.mark_ranges || {};
  }, [assessment, drilldownType, selectedAssessmentId]);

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

      {/* ── Top-Level Abstract Row (Section 1.4 & 2.3): Donut Pass %, CO Attainment, Question Bank Card ── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Card 1: Assessment Performance (Academic-Admin CIA Donut Style) */}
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
                onClick={() => setShowDrilldownModal(true)}
                className="ui-btn-secondary-sm"
              >
                <span>Detail</span>
              </button>
            </div>
            <p className="section-mini-cap mt-2">
              Evaluated student pass distribution evaluated at ≥50% threshold.
            </p>

            {/* Donut Chart */}
            <div className="ui-subcard mt-3 flex min-h-[260px] items-center justify-center">
              {assessment.has_data && donutSeries.length > 0 ? (
                <div className="w-full">
                  <ReactApexChart
                    options={donutOptions}
                    series={donutSeries}
                    type="donut"
                    height={245}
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

          {/* 2-Column Summary Footer Matching Academic-Admin CIA Donut Card */}
          <div className="mt-3 grid grid-cols-2 border-t border-slate-100 pt-2.5 text-center text-xs dark:border-slate-800">
            <div className="border-r border-slate-100 pr-2 dark:border-slate-800">
              <span className="ui-muted-text block">Latest CIA Pass</span>
              <strong className="text-emerald-600 dark:text-emerald-400">
                {assessment.latest_cia?.pass_percentage !== null && assessment.latest_cia?.pass_percentage !== undefined
                  ? `${assessment.latest_cia.pass_percentage}%`
                  : "N/A"}
              </strong>
            </div>
            <div className="pl-2">
              <span className="ui-muted-text block">Latest MCQ Pass</span>
              <strong className="text-tabicon dark:text-indigo-400">
                {assessment.latest_mcq?.pass_percentage !== null && assessment.latest_mcq?.pass_percentage !== undefined
                  ? `${assessment.latest_mcq.pass_percentage}%`
                  : "N/A"}
              </strong>
            </div>
          </div>
        </div>

        {/* Card 2: CO Attainment Bar Chart (Academic-Admin CIA Horizontal K-Level Bar Style) */}
        <div className="ui-card flex flex-col justify-between lg:col-span-4">
          <div>
            <div className="ui-card-header">
              <div className="flex items-center gap-2.5">
                <div className="ui-icon-badge">
                  <BarChart3  />
                </div>
                <h3 className="section-ti">CO Attainment</h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="ui-badge-code">Target: ≥ 60%</span>
                <button
                  type="button"
                  onClick={() => setShowAttainmentModal(true)}
                  className="ui-btn-secondary-sm"
                >
                  <span>Detail</span>
                </button>
              </div>
            </div>
            <p className="section-mini-cap mt-2">
              Course Outcomes mastery across CO1–CO5 against the 60% benchmark.
            </p>

            {/* Horizontal Bar Chart */}
            <div className="ui-subcard mt-3 flex min-h-[260px] items-center justify-center">
              {coAttainment.has_data ? (
                <div className="w-full">
                  <ReactApexChart
                    options={coBarOptions}
                    series={coBarSeries}
                    type="bar"
                    height={245}
                    width="100%"
                  />
                </div>
              ) : (
                <div className="ui-empty-state w-full border-0 bg-transparent">
                  <p className="no-content-text">Yet to be calculated</p>
                  <p className="section-mini-cap mt-1">Awaiting direct assessment results</p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] dark:border-slate-800">
            <span className="ui-muted-text font-medium">Target line = 60%</span>
            <span className="ui-badge-code">
              CO1 – CO{(coAttainment.attainments || []).length || 5}
            </span>
          </div>
        </div>

        {/* Card 3: Question Bank Summary Card (Section 2.5) */}
        <div className="ui-card flex flex-col justify-between lg:col-span-4">
          <div>
            <div className="ui-card-header">
              <div className="flex items-center gap-2.5">
                <div className="ui-icon-badge">
                  <Layers  />
                </div>
                <h3 className="section-ti">
                  Question Bank
                </h3>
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

            {/* Sliding Window Segmented Switch: CIA Questions vs MCQ Questions */}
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
                <span>MCQ Questions</span>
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
                  {qbTab === "mcq" ? "MCQ Quizzes & Practice" : "CIA Blueprints & Papers"}
                </p>
              </div>

              <div className="stat-card stat-card-cyan stat-card-stack">
                <p className="stat-value">
                  {activeQb.total_marks || 0}
                </p>
                <p className="stat-label">Total Marks</p>
                <p className="section-mini-cap">
                  {qbTab === "mcq" ? "From MCQ Assessments" : "From Approved Papers"}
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
                {qbTab === "mcq" ? "Open MCQ Generator & Quizzes" : "Open CIA Assessment"}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* ── CO-PO Attainment Section (Section 2.4 & Continuous Evaluation) ── */}
      <div className="ui-card">
        <div className="ui-card-header mb-4">
          <div className="flex items-center gap-2.5">
            <div className="ui-icon-badge">
              <Target  />
            </div>
            <div>
              <h3 className="section-ti">
                CO-PO Attainment Status (&quot;As of Now&quot;)
              </h3>
              <p className="section-mini-cap">
                Course Outcomes (CO1–CO5) and NBA Program Outcomes (PO1–PO12) evaluated against the 60% benchmark
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* View Sub-Tabs: CO Attainment vs PO Attainment */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setAttainmentTab("co")}
                className={`ui-tab-pill-2 ${
                  attainmentTab === "co" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                }`}
              >
                <Award className="h-3.5 w-3.5" />
                <span>Course Outcomes (CO)</span>
              </button>
              <button
                type="button"
                onClick={() => setAttainmentTab("po")}
                className={`ui-tab-pill-2 ${
                  attainmentTab === "po" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                <span>Program Outcomes (PO)</span>
              </button>
            </div>

            {onNavigateToTab && (
              <button
                type="button"
                onClick={() => onNavigateToTab("copo")}
                className="ui-btn-secondary-sm"
                title="View full CO-PO articulation matrix in Tab 2"
              >
                <span>Full Articulation Matrix</span>
                <ChevronRight className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* ── Sub-View 1: Course Outcomes (CO) Attainment ── */}
        {attainmentTab === "co" && (
          <div className="space-y-4">
            {/* CO Summary Cards Grid (CO1 – CO5) */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3 xl:grid-cols-5">
              {(coAttainment.attainments || []).map((co: any, idx: number) => {
                const isAttained = co.is_calculated && co.percentage !== null && co.percentage >= 60;
                const isCalculated = co.is_calculated && co.percentage !== null;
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

                      <div className="mt-3">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="stat-value">
                            {isCalculated ? `${co.percentage}%` : "—"}
                          </span>
                          <span className="ui-muted-text">
                            Target: 60%
                          </span>
                        </div>

                        {/* Progress Bar */}
                        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/80 dark:bg-slate-700">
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

                    <div className="flex items-center justify-between border-t border-white/70 pt-2.5 dark:border-slate-700/60">
                      <span className="ui-muted-text">3-Point Scale:</span>
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {isCalculated && co.attainment_level !== null ? `${co.attainment_level} / 3.0` : "Pending"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* CO Attainment Bar Chart */}
            <div className="ui-subcard">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h4 className="section-ti-sec">
                  Course Outcomes Attainment Comparison (CO1 – CO5)
                </h4>
                <span className="ui-badge-code">
                  NBA Attainment Target: ≥ 60%
                </span>
              </div>
              {coAttainment.has_data ? (
                <div className="min-h-[250px]">
                  <ReactApexChart
                    options={coBarOptions}
                    series={coBarSeries}
                    type="bar"
                    height={250}
                    width="100%"
                  />
                </div>
              ) : (
                <div className="ui-empty-state">
                  <p className="no-content-text">No student assessment scores recorded yet</p>
                  <p className="section-mini-cap mt-0.5">Enter or extract student marks to compute CO attainment.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Sub-View 2: Program Outcomes (PO) Attainment ── */}
        {attainmentTab === "po" && (
          <div className="space-y-4">
            {/* PO Bar Chart */}
            <div className="ui-subcard">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h4 className="section-ti-sec">
                  Program Outcomes (PO1 – PO12) Attainment Profile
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

            {/* PO Attainment Detailed Table */}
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
                  {poAttainments.length > 0 ? (
                    poAttainments.map((po: any) => {
                      const isAttained = po.is_calculated && po.percentage !== null && po.percentage >= 60;
                      const isCalc = po.is_calculated && po.percentage !== null;

                      return (
                        <tr key={po.po_code}>
                          <td className="ui-table-code">
                            {po.po_code}
                          </td>
                          <td className="ui-body-text">
                            {po.po_name}
                          </td>
                          <td className="text-center">
                            {po.contributing_cos && po.contributing_cos.length > 0 ? (
                              <div className="flex flex-wrap items-center justify-center gap-1">
                                {po.contributing_cos.map((co: string) => (
                                  <span key={co} className="ui-badge-code">
                                    {co}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="no-content-text">None</span>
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
                              {!isCalc ? "Pending" : isAttained ? "Attained" : "Deficit"}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={6} className="no-content-text text-center">
                        No Program Outcomes mapped to this course yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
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
                  <th className="text-center">Enrolled Students</th>
                  <th className="text-center">Pass % (≥50%)</th>
                  <th className="text-center">Avg Score</th>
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
                          {c.pass_percentage}%
                        </span>
                      ) : (
                        <span className="no-content-text">No marks</span>
                      )}
                    </td>
                    <td className="ui-body-text text-center font-bold">
                      {c.average_score !== null ? `${c.average_score}%` : "—"}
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

            {/* Filter Bar (Section 2.3: CIA Selector, MCQ Selector, Knowledge Level K1-K3) */}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="ui-label block">Assessment Mode</label>
                <StyledSelect
                  value={drilldownType}
                  onChange={(e) => setDrilldownType(e.target.value as any)}
                  className="ui-select mt-1 w-full"
                >
                  <option value="CIA">CIA Question Papers</option>
                  <option value="MCQ">MCQ Quizzes</option>
                </StyledSelect>
              </div>

              <div>
                <label className="ui-label block">Specific Test</label>
                <StyledSelect
                  value={selectedAssessmentId}
                  onChange={(e) => setSelectedAssessmentId(e.target.value)}
                  className="ui-select mt-1 w-full"
                >
                  <option value="ALL">All {drilldownType} Tests (Aggregated)</option>
                  {(drilldownType === "CIA" ? assessment.available_cia_tests : assessment.available_mcq_tests)?.map((t: any) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </StyledSelect>
              </div>

              <div>
                <label className="ui-label block">Knowledge Level Filter</label>
                <StyledSelect
                  value={selectedKLevel}
                  onChange={(e) => setSelectedKLevel(e.target.value)}
                  className="ui-select mt-1 w-full"
                >
                  <option value="ALL">All K-Levels</option>
                  <option value="K1">K1 - Remembering</option>
                  <option value="K2">K2 - Understanding</option>
                  <option value="K3">K3 - Applying</option>
                </StyledSelect>
              </div>
            </div>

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

      {/* ── CO Attainment Drill-Down Modal (Section 2.4) ── */}
      {showAttainmentModal && (
        <div className="ui-modal-backdrop" onClick={() => setShowAttainmentModal(false)}>
          <div
            className="ui-modal-lg max-h-[90vh] overflow-y-auto overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <div className="ui-icon-badge mt-0.5 shrink-0">
                  <Target  />
                </div>
                <div className="min-w-0">
                  <h3 className="section-ti">
                    Detailed Course Outcome Attainment Calculations
                  </h3>
                  <p className="section-mini-cap mt-0.5">
                    Course Outcome attainment levels and progress evaluated against the 60% NBA target benchmark.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAttainmentModal(false)}
                className="ui-btn-icon shrink-0"
                title="Close"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-[#f9faff] px-4 py-2.5 dark:border-slate-800 dark:bg-slate-800/50">
              <span className="ui-muted-text">
                Total Outcomes Evaluated:{" "}
                <strong className="text-slate-800 dark:text-white">
                  {(coAttainment.attainments || []).length}
                </strong>
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <span className="ui-badge-code">Benchmark Target: 60%</span>
                <span className="ui-badge-success">
                  Attained:{" "}
                  {
                    (coAttainment.attainments || []).filter(
                      (c: any) => c.is_calculated && c.percentage !== null && c.percentage >= 60
                    ).length
                  }
                </span>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {(coAttainment.attainments || []).length > 0 ? (
                (coAttainment.attainments || []).map((co: any) => {
                  const isCalc = co.is_calculated && co.percentage !== null;
                  const isAttained = isCalc && co.percentage >= 60;
                  const progressWidth = isCalc
                    ? Math.min(100, Math.max(0, Number(co.percentage) || 0))
                    : 0;

                  return (
                    <div key={co.co_code} className="ui-subcard space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span className="ui-badge-code">{co.co_code}</span>
                          <span
                            className={
                              !isCalc
                                ? "ui-badge-warning"
                                : isAttained
                                ? "ui-badge-success"
                                : "inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                            }
                          >
                            {!isCalc ? "Pending" : isAttained ? "Attained" : "Deficit"}
                          </span>
                        </div>

                        <div className="text-right">
                          <span className="text-sm font-extrabold text-tabicon dark:text-indigo-400">
                            {isCalc ? `${co.percentage}%` : co.status_text}
                          </span>
                          {isCalc && co.attainment_level !== null && (
                            <span className="ui-muted-text ml-2">
                              ({co.attainment_level} / 3.0 scale)
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            !isCalc
                              ? "bg-slate-300 dark:bg-slate-600"
                              : isAttained
                              ? "bg-emerald-500"
                              : "bg-rose-500"
                          }`}
                          style={{ width: `${progressWidth}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px]">
                        <span className="ui-muted-text">Benchmark Target: 60%</span>
                        <span className="ui-muted-text">
                          {isCalc ? `Evaluated Status: ${co.status_text}` : "Awaiting student marks"}
                        </span>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="ui-empty-state">
                  <p className="no-content-text">No Course Outcome attainment records found.</p>
                </div>
              )}
            </div>

            <div className="ui-modal-footer">
              <button
                type="button"
                onClick={() => setShowAttainmentModal(false)}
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

