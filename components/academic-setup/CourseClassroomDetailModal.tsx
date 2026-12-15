import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/router";
import {
  ArrowLeft,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  HelpCircle,
  Layers,
  LineChart,
  Sliders,
  Target,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import StyledSelect from "@/components/academic-admin/StyledSelect";
import StatTabCard from "@/components/academic-setup/StatTabCard";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

export type DetailSectionMode = "CIA" | "MCQ_VIVA" | "CO" | "PO" | "PSO" | "K_LEVEL" | "SYLLABUS";

interface CourseClassroomDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  courseId: number | string;
  initialMode?: DetailSectionMode;
  initialClassroomId?: string | number;
  initialKLevel?: string;
  classrooms: any[];
  assessment: any;
  coAttainment: any;
}

export default function CourseClassroomDetailModal({
  isOpen,
  onClose,
  courseId,
  initialMode = "CIA",
  initialClassroomId = "ALL",
  initialKLevel = "ALL",
  classrooms = [],
  assessment = {},
  coAttainment = {},
}: CourseClassroomDetailModalProps) {
  const router = useRouter();
  const [mode, setMode] = useState<DetailSectionMode>(initialMode);
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>(String(initialClassroomId || "ALL"));
  const [selectedTestId, setSelectedTestId] = useState<string>("ALL");
  const [selectedKLevel, setSelectedKLevel] = useState<string>(initialKLevel || "ALL");
  const [chartType, setChartType] = useState<"bar" | "line">("bar");

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setSelectedClassroomId(String(initialClassroomId || "ALL"));
      setSelectedKLevel(initialKLevel || "ALL");
      setSelectedTestId("ALL");
    }
  }, [isOpen, initialMode, initialClassroomId, initialKLevel]);

  const ciaStats = assessment?.cia || {};
  const mcqVivaStats = assessment?.mcq_viva || {};

  const selectedClassroom = useMemo(() => {
    if (selectedClassroomId === "ALL") return null;
    return classrooms.find((c) => String(c.instance_id) === String(selectedClassroomId)) || null;
  }, [classrooms, selectedClassroomId]);

  // Helper returning metric values for a classroom under active mode
  const getClassMetricsForMode = (c: any, activeMode: DetailSectionMode) => {
    if (activeMode === "SYLLABUS") {
      const pct = c.syllabus_coverage_pct !== null && c.syllabus_coverage_pct !== undefined ? Number(c.syllabus_coverage_pct) : null;
      return {
        avg: pct,
        passPct: null,
        count: c.completed_topics ?? 0,
        delta: pct !== null && overallModeBenchmark !== null ? Math.round((pct - overallModeBenchmark) * 10) / 10 : null,
        impactText:
          pct !== null
            ? `${c.completed_topics ?? 0}/${c.total_topics ?? 0} topics completed (${pct}%)${pct < 50 ? " — Low Syllabus Coverage" : ""}`
            : "No syllabus completion data.",
      };
    }
    if (activeMode === "PO") {
      const avg = c.po_average_score ?? c.co_average_score ?? null;
      return {
        avg,
        passPct: null,
        count: c.cia_evaluated_count ?? 0,
        delta: avg !== null && overallModeBenchmark !== null ? Math.round((avg - overallModeBenchmark) * 10) / 10 : null,
        impactText: avg !== null ? `Classroom PO Contribution: ${avg}%` : "No PO attainment marks recorded yet.",
      };
    }
    if (activeMode === "PSO") {
      const avg = c.pso_average_score ?? c.co_average_score ?? null;
      return {
        avg,
        passPct: null,
        count: c.cia_evaluated_count ?? 0,
        delta: avg !== null && overallModeBenchmark !== null ? Math.round((avg - overallModeBenchmark) * 10) / 10 : null,
        impactText: avg !== null ? `Classroom PSO Contribution: ${avg}%` : "No PSO attainment marks recorded yet.",
      };
    }
    if (activeMode === "K_LEVEL") {
      const kList = (c.k_levels || []).filter((k: any) =>
        selectedKLevel === "ALL" ? true : String(k.level).toUpperCase() === selectedKLevel.toUpperCase()
      );
      const vals = kList
        .map((k: any) => {
          if (k.combined_pct !== null && k.combined_pct !== undefined) return Number(k.combined_pct);
          if (k.cia_pct !== null && k.cia_pct !== undefined && k.mcq_pct !== null && k.mcq_pct !== undefined) {
            return (Number(k.cia_pct) + Number(k.mcq_pct)) / 2;
          }
          return k.cia_pct ?? k.mcq_pct ?? null;
        })
        .filter((v: any) => v !== null && v !== undefined) as number[];
      const avg = vals.length > 0 ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
      return {
        avg,
        passPct: null,
        count: c.cia_evaluated_count ?? c.enrolled_students ?? 0,
        delta: avg !== null && overallModeBenchmark !== null ? Math.round((avg - overallModeBenchmark) * 10) / 10 : null,
        impactText:
          avg !== null
            ? `${selectedKLevel === "ALL" ? "Overall K-Level" : selectedKLevel} Avg: ${avg}%`
            : `No ${selectedKLevel === "ALL" ? "K-level" : selectedKLevel} data recorded yet.`,
      };
    }
    if (activeMode === "CO") {
      return {
        avg: c.co_average_score ?? null,
        passPct: null,
        count: c.cia_evaluated_count ?? 0,
        delta: c.co_contribution_delta ?? null,
        impactText: c.co_impact_text || "No CO attainment marks recorded yet.",
      };
    }
    if (activeMode === "MCQ_VIVA") {
      return {
        avg: c.mcq_viva_average_score ?? null,
        passPct: c.mcq_viva_pass_percentage ?? null,
        count: c.mcq_viva_evaluated_count ?? 0,
        delta: c.mcq_viva_contribution_delta ?? null,
        impactText: c.mcq_viva_impact_text || "No MCQ & Viva submissions recorded yet.",
      };
    }
    return {
      avg: c.cia_average_score ?? null,
      passPct: c.cia_pass_percentage ?? null,
      count: c.cia_evaluated_count ?? 0,
      delta: c.cia_contribution_delta ?? null,
      impactText: c.cia_impact_text || "No confirmed CIA marks recorded yet.",
    };
  };

  // Course-level benchmark for active mode
  const overallModeBenchmark = useMemo(() => {
    if (mode === "SYLLABUS") {
      const vals = classrooms
        .map((c) => c.syllabus_coverage_pct)
        .filter((v: any) => v !== null && v !== undefined)
        .map(Number);
      return vals.length > 0 ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
    }
    if (mode === "PO" || mode === "PSO") {
      const vals = classrooms
        .map((c) => (mode === "PO" ? c.po_average_score : c.pso_average_score) ?? c.co_average_score)
        .filter((v: any) => v !== null && v !== undefined)
        .map(Number);
      return vals.length > 0 ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
    }
    if (mode === "K_LEVEL") {
      const allVals: number[] = [];
      classrooms.forEach((c) => {
        (c.k_levels || []).forEach((k: any) => {
          if (selectedKLevel !== "ALL" && String(k.level).toUpperCase() !== selectedKLevel.toUpperCase()) return;
          const v = k.combined_pct ?? k.cia_pct ?? k.mcq_pct;
          if (v !== null && v !== undefined) allVals.push(Number(v));
        });
      });
      return allVals.length > 0 ? Math.round((allVals.reduce((a, b) => a + b, 0) / allVals.length) * 10) / 10 : null;
    }
    if (mode === "CO") {
      const vals = (coAttainment?.attainments || [])
        .filter((c: any) => c.is_calculated && c.percentage !== null)
        .map((c: any) => Number(c.percentage));
      return vals.length > 0 ? Math.round((vals.reduce((a: number, b: number) => a + b, 0) / vals.length) * 10) / 10 : null;
    }
    if (mode === "MCQ_VIVA") {
      return mcqVivaStats?.average_score ?? null;
    }
    return ciaStats?.average_score ?? null;
  }, [mode, classrooms, selectedKLevel, coAttainment, mcqVivaStats, ciaStats]);

  // ── Chart 1 (All Classrooms View): Classroom Contribution Comparison ──────
  const contributionChartSeries = useMemo(() => {
    const vals = classrooms.map((c) => {
      const m = getClassMetricsForMode(c, mode);
      return m.avg !== null && m.avg !== undefined ? Number(m.avg) : 0;
    });
    const seriesName =
      mode === "SYLLABUS"
        ? "Classroom Syllabus Coverage (%)"
        : mode === "PO"
        ? "Classroom PO Avg (%)"
        : mode === "PSO"
        ? "Classroom PSO Avg (%)"
        : mode === "K_LEVEL"
        ? `Classroom ${selectedKLevel === "ALL" ? "K-Level" : selectedKLevel} Avg (%)`
        : mode === "CO"
        ? "Classroom CO Avg (%)"
        : mode === "MCQ_VIVA"
        ? "Classroom MCQ & Viva Avg (%)"
        : "Classroom CIA Avg (%)";
    return [{ name: seriesName, type: chartType, data: vals }];
  }, [classrooms, mode, selectedKLevel, chartType, overallModeBenchmark]);

  const contributionChartOptions: any = useMemo(
    () => ({
      chart: {
        type: chartType,
        height: 240,
        toolbar: { show: false },
        fontFamily: "inherit",
        events: {
          dataPointSelection: (_e: any, _ctx: any, config: any) => {
            const cls = classrooms[config.dataPointIndex];
            if (cls?.instance_id) {
              setSelectedClassroomId(String(cls.instance_id));
              setSelectedTestId("ALL");
            }
          },
        },
      },
      plotOptions:
        chartType === "bar"
          ? {
              bar: {
                borderRadius: 6,
                columnWidth: "46%",
                distributed: true,
                dataLabels: { position: "top" },
              },
            }
          : {},
      colors: ["#6366f1", "#10b981", "#0ea5e9", "#f59e0b", "#ec4899"],
      stroke: {
        curve: "smooth",
        width: chartType === "line" ? 3 : 0,
      },
      markers: {
        size: chartType === "line" ? 5 : 0,
        hover: { size: 7 },
      },
      xaxis: {
        categories: classrooms.map((c) => c.classroom_name || `Class ${c.instance_id}`),
        labels: { style: { colors: "#475569", fontSize: "11px", fontWeight: 600 } },
      },
      yaxis: {
        min: 0,
        max: 100,
        labels: { formatter: (v: number) => `${Math.round(v)}%`, style: { colors: "#64748b" } },
      },
      annotations:
        overallModeBenchmark !== null
          ? {
              yaxis: [
                {
                  y: overallModeBenchmark,
                  borderColor: "#ec4899",
                  strokeDashArray: 4,
                  label: {
                    borderColor: "#ec4899",
                    style: { color: "#fff", background: "#ec4899", fontSize: "10px" },
                    text: `Course Overall: ${overallModeBenchmark}%`,
                  },
                },
              ],
            }
          : undefined,
      dataLabels: {
        enabled: true,
        offsetY: chartType === "bar" ? -18 : -8,
        formatter: (v: number) => `${Number(v).toFixed(1)}%`,
        style: { fontSize: "10px", fontWeight: "bold", colors: ["#111044"] },
      },
      legend: { show: false },
      grid: { borderColor: "#f1f5f9" },
    }),
    [classrooms, chartType, overallModeBenchmark],
  );

  // ── Chart 2 (All Classrooms View): Aggregated Distribution / CO Chart ────
  const aggregatedRangeSeries = useMemo(() => {
    if (mode === "CO") {
      const cos = coAttainment?.attainments || [];
      return [
        {
          name: "CO Attainment (%)",
          type: chartType,
          data: cos.map((co: any) => (co.is_calculated && co.percentage !== null ? Number(co.percentage) : 0)),
        },
      ];
    }
    const ranges =
      mode === "MCQ_VIVA"
        ? selectedTestId !== "ALL" && mcqVivaStats?.ranges_by_test?.[selectedTestId]
          ? mcqVivaStats.ranges_by_test[selectedTestId]
          : mcqVivaStats?.mark_ranges || {}
        : selectedTestId !== "ALL" && ciaStats?.ranges_by_test?.[selectedTestId]
        ? ciaStats.ranges_by_test[selectedTestId]
        : ciaStats?.mark_ranges || assessment?.mark_ranges || {};
    return [{ name: "Students", type: chartType, data: Object.values(ranges) as number[] }];
  }, [mode, coAttainment, mcqVivaStats, ciaStats, assessment, selectedTestId, chartType]);

  const aggregatedRangeOptions: any = useMemo(() => {
    const categories =
      mode === "CO"
        ? (coAttainment?.attainments || []).map((c: any) => c.co_code)
        : Object.keys(
            (mode === "MCQ_VIVA" ? mcqVivaStats?.mark_ranges : ciaStats?.mark_ranges) || {
              "0-39% (Fail)": 0,
              "40-49% (Pass Boundary)": 0,
              "50-59% (Average)": 0,
              "60-74% (First Class)": 0,
              "75-100% (Distinction)": 0,
            },
          );
    return {
      chart: { type: chartType, height: 240, toolbar: { show: false }, fontFamily: "inherit" },
      plotOptions:
        chartType === "bar"
          ? { bar: { borderRadius: 6, columnWidth: "46%", distributed: true, dataLabels: { position: "top" } } }
          : {},
      colors: ["#714AFF", "#76F6A6", "#72E8FE", "#FEBFAE", "#FFBDFA"],
      stroke: { curve: "smooth", width: chartType === "line" ? 3 : 0 },
      markers: { size: chartType === "line" ? 5 : 0 },
      xaxis: { categories, labels: { style: { colors: "#64748b", fontSize: "10px", fontWeight: 600 } } },
      yaxis: {
        max: mode === "CO" ? 100 : undefined,
        labels: { formatter: (v: number) => (mode === "CO" ? `${Math.round(v)}%` : `${Math.round(v)}`), style: { colors: "#64748b" } },
      },
      dataLabels: {
        enabled: true,
        offsetY: chartType === "bar" ? -16 : -8,
        formatter: (v: number) => (mode === "CO" ? `${Number(v).toFixed(1)}%` : `${v}`),
        style: { fontSize: "10px", fontWeight: "bold", colors: ["#111044"] },
      },
      legend: { show: false },
      grid: { borderColor: "#f1f5f9" },
    };
  }, [mode, coAttainment, mcqVivaStats, ciaStats, chartType]);

  // ── Single-Classroom Charts (Sized Identically to ClassroomDashboard) ───
  const singleCiaRangeSeries = useMemo(() => {
    const r = selectedClassroom?.cia_mark_ranges || {};
    return [{ name: "Students", type: chartType, data: Object.values(r) as number[] }];
  }, [selectedClassroom, chartType]);

  const singleMvRangeSeries = useMemo(() => {
    const r = selectedClassroom?.mcq_viva_mark_ranges || {};
    return [{ name: "Students", type: chartType, data: Object.values(r) as number[] }];
  }, [selectedClassroom, chartType]);

  const singleRangeOptions = (color: string, categories: string[]): any => ({
    chart: { type: chartType, height: 240, toolbar: { show: false }, fontFamily: "inherit" },
    plotOptions:
      chartType === "bar"
        ? { bar: { borderRadius: 6, columnWidth: "46%", dataLabels: { position: "top" } } }
        : {},
    colors: [color],
    stroke: { curve: "smooth", width: chartType === "line" ? 3 : 0 },
    markers: { size: chartType === "line" ? 5 : 0 },
    xaxis: { categories, labels: { style: { colors: "#64748b", fontSize: "10px", fontWeight: 600 } } },
    yaxis: { labels: { formatter: (v: number) => `${Math.round(v)}`, style: { colors: "#64748b" } } },
    dataLabels: { enabled: true, offsetY: chartType === "bar" ? -16 : -8, style: { fontSize: "10px", fontWeight: "bold", colors: ["#111044"] } },
    legend: { show: false },
    grid: { borderColor: "#f1f5f9" },
  });

  const singleKSeries = useMemo(() => {
    const ks = selectedClassroom?.k_levels || [];
    return [
      {
        name: "CIA (Confirmed Marks)",
        data: ks.map((k: any) => (k.cia_pct !== null && k.cia_pct !== undefined ? Number(k.cia_pct) : 0)),
      },
      {
        name: "MCQ & Viva (Test Answers)",
        data: ks.map((k: any) => (k.mcq_pct !== null && k.mcq_pct !== undefined ? Number(k.mcq_pct) : 0)),
      },
    ];
  }, [selectedClassroom]);

  const singleKOptions: any = useMemo(
    () => ({
      chart: { type: "bar", height: 240, toolbar: { show: false }, fontFamily: "inherit" },
      plotOptions: { bar: { borderRadius: 5, columnWidth: "56%", dataLabels: { position: "top" } } },
      colors: ["#6366f1", "#10b981"],
      fill: { type: "solid", opacity: 1 },
      dataLabels: {
        enabled: true,
        offsetY: -16,
        formatter: (v: number) => (v > 0 ? `${Math.round(v)}%` : ""),
        style: { fontSize: "9px", fontWeight: "bold", colors: ["#111827"] },
      },
      xaxis: {
        categories: (selectedClassroom?.k_levels || []).map((k: any) => k.level),
        labels: { style: { colors: "#475569", fontSize: "11px", fontWeight: 700 } },
      },
      yaxis: { min: 0, max: 100, labels: { formatter: (v: number) => `${Math.round(v)}%`, style: { colors: "#64748b" } } },
      annotations: {
        yaxis: [
          {
            y: 60,
            borderColor: "#ec4899",
            strokeDashArray: 3,
            label: { borderColor: "#ec4899", style: { color: "#fff", background: "#ec4899", fontSize: "10px" }, text: "Target: 60%" },
          },
        ],
      },
      legend: { position: "bottom", fontSize: "11px" },
      grid: { borderColor: "#f1f5f9" },
    }),
    [selectedClassroom],
  );

  if (!isOpen) return null;

  const renderDeltaBadge = (delta: number | null | undefined) => {
    if (delta === null || delta === undefined) {
      return <span className="ui-badge-code">No Data</span>;
    }
    if (delta > 0) {
      return (
        <span className="ui-badge-success inline-flex items-center gap-1">
          <ArrowUpRight className="h-3 w-3" />+{delta}% Impact
        </span>
      );
    }
    if (delta < 0) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
          <ArrowDownRight className="h-3 w-3" />
          {delta}% Impact
        </span>
      );
    }
    return <span className="ui-badge-info">0.0% Baseline</span>;
  };

  return (
    <div className="w-full space-y-4">
      <div className="w-full space-y-4">
        {/* ── Inline Header ────────────────────────────────────────────────── */}
        <div className="ui-card-compact flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="ui-btn-secondary-sm shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Course</span>
            </button>
            <div className="ui-icon-badge shrink-0">
              <Sliders className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="section-ti truncate">
                {selectedClassroom
                  ? `${selectedClassroom.classroom_name} — Single Classroom Performance`
                  : "Classroom Contribution & Assessment Detail"}
              </h3>
              <p className="section-mini-cap mt-0.5">
                {selectedClassroom
                  ? "Exact single-classroom analytics from confirmed CIA marks and MCQ & Viva test submissions"
                  : "Filter classrooms or click any class to see its individual contribution (+/- impact) on the overall course score"}
              </p>
            </div>
          </div>
        </div>

        {/* ── Controls & Classroom Filter Bar ──────────────────────────────── */}
        <div className="ui-card-compact">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {selectedClassroom
                ? `Viewing ${selectedClassroom.classroom_name}`
                : "Filter by classroom or click any class below"}
            </div>

            {/* Classroom Dropdown + Chart Toggle */}
            <div className="flex flex-wrap items-center gap-2">
              <StyledSelect
                value={selectedClassroomId}
                onChange={(e) => {
                  setSelectedClassroomId(e.target.value);
                  setSelectedTestId("ALL");
                }}
                className="ui-select min-w-[210px]"
              >
                <option value="ALL">All Classrooms (Contributions)</option>
                {classrooms.map((c) => (
                  <option key={c.instance_id} value={String(c.instance_id)}>
                    {c.classroom_name}
                  </option>
                ))}
              </StyledSelect>

              {selectedClassroomId === "ALL" && mode === "K_LEVEL" && (
                <div className="flex items-center gap-1 rounded-full border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
                  {["ALL", "K1", "K2", "K3", "K4"].map((kl) => (
                    <button
                      key={kl}
                      type="button"
                      onClick={() => setSelectedKLevel(kl)}
                      className={`ui-tab-pill-2 !py-1 !px-2.5 text-xs ${
                        selectedKLevel === kl ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                      }`}
                    >
                      {kl === "ALL" ? "All K" : kl}
                    </button>
                  ))}
                </div>
              )}

              {selectedClassroomId === "ALL" && mode !== "CO" && mode !== "PO" && mode !== "PSO" && mode !== "SYLLABUS" && mode !== "K_LEVEL" && (
                <StyledSelect
                  value={selectedTestId}
                  onChange={(e) => setSelectedTestId(e.target.value)}
                  className="ui-select min-w-[180px]"
                >
                  <option value="ALL">All {mode === "MCQ_VIVA" ? "MCQ & Viva" : "CIA"} Tests</option>
                  {(mode === "MCQ_VIVA" ? mcqVivaStats?.available_tests : ciaStats?.available_tests)?.map((t: any) => (
                    <option key={t.id} value={String(t.id)}>
                      {t.name}
                    </option>
                  ))}
                </StyledSelect>
              )}

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setChartType("bar")}
                  className={`ui-tab-pill-2 ${chartType === "bar" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"}`}
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  <span>Bar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setChartType("line")}
                  className={`ui-tab-pill-2 ${chartType === "line" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"}`}
                >
                  <LineChart className="h-3.5 w-3.5" />
                  <span>Line</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ── Scrollable Body ──────────────────────────────────────────────── */}
        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {selectedClassroom === null ? (
            <>
              {/* Summary Strip */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <StatTabCard
                  icon={<Users className="h-7 w-7 shrink-0 text-indigo-600" />}
                  label="Classrooms Evaluated"
                  subLabel="Course-wide cohort"
                  count={classrooms.length}
                  colorTheme="indigo"
                />
                <StatTabCard
                  icon={<BarChart3 className="h-7 w-7 shrink-0 text-emerald-600" />}
                  label="Overall CIA Avg"
                  subLabel={ciaStats?.pass_percentage !== null && ciaStats?.pass_percentage !== undefined ? `${ciaStats.pass_percentage}% Pass Rate` : "No confirmed marks"}
                  count={ciaStats?.average_score !== null && ciaStats?.average_score !== undefined ? `${ciaStats.average_score}%` : "—"}
                  colorTheme="emerald"
                />
                <StatTabCard
                  icon={<HelpCircle className="h-7 w-7 shrink-0 text-amber-500" />}
                  label="Overall MCQ & Viva Avg"
                  subLabel={mcqVivaStats?.pass_percentage !== null && mcqVivaStats?.pass_percentage !== undefined ? `${mcqVivaStats.pass_percentage}% Pass Rate` : "No submissions"}
                  count={mcqVivaStats?.average_score !== null && mcqVivaStats?.average_score !== undefined ? `${mcqVivaStats.average_score}%` : "—"}
                  colorTheme="amber"
                />
              </div>

              {/* Per-Classroom Contribution Cards (Clickable / Touchable) */}
              <div className="ui-card space-y-3">
                <div className="ui-card-header">
                  <div>
                    <h4 className="section-ti">
                      Individual Classroom Contributions ({mode === "SYLLABUS" ? "Syllabus Coverage" : mode === "PO" ? "PO Attainment" : mode === "PSO" ? "PSO Attainment" : mode === "K_LEVEL" ? `Bloom's ${selectedKLevel === "ALL" ? "K1–K4" : selectedKLevel}` : mode === "CO" ? "CO Attainment" : mode === "MCQ_VIVA" ? "MCQ & Viva" : "CIA"})
                    </h4>
                    <p className="section-mini-cap">
                      Click any classroom card below to inspect that single classroom&apos;s complete performance view.
                    </p>
                  </div>
                </div>

                {classrooms.length > 0 ? (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {classrooms.map((c) => {
                      const m = getClassMetricsForMode(c, mode);
                      return (
                        <button
                          key={c.instance_id}
                          type="button"
                          onClick={() => {
                            setSelectedClassroomId(String(c.instance_id));
                            setSelectedTestId("ALL");
                          }}
                          className="ui-subcard flex flex-col justify-between gap-2.5 text-left transition hover:border-indigo-400 hover:shadow-md cursor-pointer"
                        >
                          <div className="flex w-full items-start justify-between gap-2">
                            <div>
                              <span className="section-ti-sec block text-slate-900 dark:text-white">
                                {c.classroom_name}
                              </span>
                              <span className="section-mini-cap">
                                {c.department_name} • {c.instructor_name} • {c.enrolled_students} students
                              </span>
                            </div>
                            {renderDeltaBadge(m.delta)}
                          </div>

                          {/* Explicit Impact Insight Text */}
                          <p className="rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                            {m.impactText}
                          </p>

                          <div className="grid w-full grid-cols-3 gap-2 border-t border-slate-100 pt-2 text-center text-xs dark:border-slate-800">
                            <div>
                              <span className="ui-muted-text block">CIA Avg</span>
                              <strong className="text-emerald-600 dark:text-emerald-400">
                                {c.cia_average_score !== null && c.cia_average_score !== undefined ? `${c.cia_average_score}%` : "—"}
                              </strong>
                            </div>
                            <div>
                              <span className="ui-muted-text block">MCQ &amp; Viva</span>
                              <strong className="text-tabicon dark:text-indigo-400">
                                {c.mcq_viva_average_score !== null && c.mcq_viva_average_score !== undefined ? `${c.mcq_viva_average_score}%` : "—"}
                              </strong>
                            </div>
                            <div>
                              <span className="ui-muted-text block">CO Avg</span>
                              <strong className="text-purple-600 dark:text-purple-400">
                                {c.co_average_score !== null && c.co_average_score !== undefined ? `${c.co_average_score}%` : "—"}
                              </strong>
                            </div>
                          </div>

                          <div className="flex w-full items-center justify-end gap-1 text-[11px] font-bold text-tabicon dark:text-indigo-400">
                            <span>View Single Classroom Performance</span>
                            <ChevronRight className="h-3.5 w-3.5" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="ui-empty-state">
                    <p className="no-content-text">No active classrooms found for this course.</p>
                  </div>
                )}
              </div>

              {/* Dual Chart Row matching ClassroomDashboard dimensions (h-64 / 240px) */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="ui-card space-y-3">
                  <div className="ui-card-header">
                    <div>
                      <h4 className="section-ti">Classroom Comparison vs Overall Benchmark</h4>
                      <p className="section-mini-cap">Click any bar/point to open that classroom</p>
                    </div>
                  </div>
                  <div className="ui-subcard flex h-64 items-center justify-center">
                    {classrooms.length > 0 ? (
                      <div className="w-full">
                        <ReactApexChart
                          key={`contrib-${mode}-${chartType}`}
                          options={contributionChartOptions}
                          series={contributionChartSeries}
                          type={chartType}
                          height={240}
                          width="100%"
                        />
                      </div>
                    ) : (
                      <p className="no-content-text">No classroom metrics yet</p>
                    )}
                  </div>
                </div>

                <div className="ui-card space-y-3">
                  <div className="ui-card-header">
                    <div>
                      <h4 className="section-ti">
                        {mode === "CO"
                          ? "Aggregated Course Outcome Attainment"
                          : mode === "MCQ_VIVA"
                          ? "Aggregated MCQ & Viva Distribution"
                          : "Aggregated CIA Mark Distribution"}
                      </h4>
                      <p className="section-mini-cap">Combined across all classrooms</p>
                    </div>
                  </div>
                  <div className="ui-subcard flex h-64 items-center justify-center">
                    <div className="w-full">
                      <ReactApexChart
                        key={`agg-${mode}-${chartType}-${selectedTestId}`}
                        options={aggregatedRangeOptions}
                        series={aggregatedRangeSeries}
                        type={chartType}
                        height={240}
                        width="100%"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            /* ── Single Classroom View (Exact same card & chart proportions as ClassroomDashboard) ── */
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedClassroomId("ALL")}
                  className="ui-btn-secondary-sm"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to All Classrooms &amp; Contributions</span>
                </button>

                <button
                  type="button"
                  onClick={() => router.push(`/neurobe/course-instance/${selectedClassroom.instance_id}?courseId=${courseId}`)}
                  className="ui-btn-primary-sm"
                >
                  <span>Open Full Classroom Dashboard</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Impact Summary Banner */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="ui-subcard flex flex-col justify-between gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase text-emerald-700 dark:text-emerald-300">CIA Contribution</span>
                    {renderDeltaBadge(selectedClassroom.cia_contribution_delta)}
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300">{selectedClassroom.cia_impact_text}</p>
                </div>
                <div className="ui-subcard flex flex-col justify-between gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase text-indigo-700 dark:text-indigo-300">MCQ &amp; Viva Contribution</span>
                    {renderDeltaBadge(selectedClassroom.mcq_viva_contribution_delta)}
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300">{selectedClassroom.mcq_viva_impact_text}</p>
                </div>
                <div className="ui-subcard flex flex-col justify-between gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase text-purple-700 dark:text-purple-300">CO Attainment Contribution</span>
                    {renderDeltaBadge(selectedClassroom.co_contribution_delta)}
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300">{selectedClassroom.co_impact_text}</p>
                </div>
              </div>

              {/* KPI Row matching ClassroomDashboard StatTabCard sizing */}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <StatTabCard
                  icon={<BarChart3 className="h-7 w-7 shrink-0 text-indigo-600" />}
                  label="CIA Avg (Confirmed)"
                  subLabel={selectedClassroom.cia_pass_percentage !== null ? `${selectedClassroom.cia_pass_percentage}% Pass Rate` : "No marks"}
                  count={selectedClassroom.cia_average_score !== null ? `${selectedClassroom.cia_average_score}%` : "—"}
                  colorTheme="indigo"
                />
                <StatTabCard
                  icon={<HelpCircle className="h-7 w-7 shrink-0 text-amber-500" />}
                  label="MCQ & Viva Avg"
                  subLabel={
                    selectedClassroom.mcq_viva_pass_percentage !== null
                      ? `${selectedClassroom.mcq_viva_pass_percentage}% Pass Rate`
                      : "No submissions"
                  }
                  count={selectedClassroom.mcq_viva_average_score !== null ? `${selectedClassroom.mcq_viva_average_score}%` : "—"}
                  colorTheme="amber"
                />
                <StatTabCard
                  icon={<Target className="h-7 w-7 shrink-0 text-purple-600" />}
                  label="CO Attainment Avg"
                  subLabel={
                    selectedClassroom.co_average_score !== null && selectedClassroom.co_average_score >= 60
                      ? "Above 60% Target"
                      : selectedClassroom.co_average_score !== null
                      ? "Below 60% Target"
                      : "Awaiting marks"
                  }
                  count={selectedClassroom.co_average_score !== null ? `${selectedClassroom.co_average_score}%` : "—"}
                  colorTheme="purple"
                />
                <StatTabCard
                  icon={<Users className="h-7 w-7 shrink-0 text-emerald-600" />}
                  label="Enrolled Class"
                  subLabel={selectedClassroom.instructor_name}
                  count={selectedClassroom.enrolled_students ?? 0}
                  colorTheme="emerald"
                />
              </div>

              {/* Row 1 (Same size as ClassroomDashboard CIA & MCQ cards: grid-cols-1 lg:grid-cols-2, h-64 charts) */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="ui-card flex flex-col justify-between space-y-4">
                  <div className="ui-card-header">
                    <div className="flex items-center gap-2.5">
                      <div className="ui-icon-badge">
                        <BarChart3 className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="section-ti">CIA Section (Confirmed Marks)</h4>
                        <p className="section-mini-cap">Score distribution ({selectedClassroom.cia_evaluated_count ?? 0} evaluated)</p>
                      </div>
                    </div>
                  </div>
                  <div className="ui-subcard flex h-64 items-center justify-center">
                    <div className="w-full">
                      <ReactApexChart
                        key={`s-cia-${selectedClassroom.instance_id}-${chartType}`}
                        options={singleRangeOptions("#6366f1", Object.keys(selectedClassroom.cia_mark_ranges || {}))}
                        series={singleCiaRangeSeries}
                        type={chartType}
                        height={240}
                        width="100%"
                      />
                    </div>
                  </div>
                </div>

                <div className="ui-card flex flex-col justify-between space-y-4">
                  <div className="ui-card-header">
                    <div className="flex items-center gap-2.5">
                      <div className="ui-icon-badge">
                        <HelpCircle className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="section-ti">MCQ &amp; Viva Section (Test Answers)</h4>
                        <p className="section-mini-cap">
                          Score distribution ({selectedClassroom.mcq_viva_evaluated_count ?? 0} submissions
                          {selectedClassroom.viva_average_score !== null && selectedClassroom.viva_average_score !== undefined
                            ? ` • Viva Avg: ${selectedClassroom.viva_average_score}%`
                            : ""}
                          )
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="ui-subcard flex h-64 items-center justify-center">
                    <div className="w-full">
                      <ReactApexChart
                        key={`s-mv-${selectedClassroom.instance_id}-${chartType}`}
                        options={singleRangeOptions("#10b981", Object.keys(selectedClassroom.mcq_viva_mark_ranges || {}))}
                        series={singleMvRangeSeries}
                        type={chartType}
                        height={240}
                        width="100%"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 2 (Same size as ClassroomDashboard Middle Row: K-Level Bar Chart + CO Attainment Progress) */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="ui-card flex flex-col justify-between space-y-4">
                  <div className="ui-card-header">
                    <div className="flex items-center gap-2.5">
                      <div className="ui-icon-badge">
                        <Layers className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="section-ti">Student K-Level Stats (CIA vs MCQ)</h4>
                        <p className="section-mini-cap">Cognitive performance for {selectedClassroom.classroom_name}</p>
                      </div>
                    </div>
                  </div>
                  <div className="ui-subcard flex h-64 items-center justify-center">
                    <div className="w-full">
                      <ReactApexChart
                        key={`s-kl-${selectedClassroom.instance_id}`}
                        options={singleKOptions}
                        series={singleKSeries}
                        type="bar"
                        height={240}
                        width="100%"
                      />
                    </div>
                  </div>
                </div>

                <div className="ui-card flex flex-col justify-between space-y-4">
                  <div className="ui-card-header">
                    <div className="flex items-center gap-2.5">
                      <div className="ui-icon-badge">
                        <Target className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="section-ti">Course Outcome (CO1–CO5) Attainment</h4>
                        <p className="section-mini-cap">Target threshold: ≥ 60%</p>
                      </div>
                    </div>
                  </div>
                  <div className="ui-subcard h-64 space-y-3.5 overflow-y-auto pr-1">
                    {(selectedClassroom.co_attainments || []).map((co: any) => {
                      const isCalc = co.is_calculated && co.percentage !== null;
                      const isAtt = isCalc && co.percentage >= 60;
                      return (
                        <div key={co.co_code} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-800 dark:text-slate-200">{co.co_code}</span>
                            <span className={`font-extrabold ${!isCalc ? "text-slate-400" : isAtt ? "text-emerald-600" : "text-amber-600"}`}>
                              {isCalc ? `${co.percentage}% (${co.attainment_level} / 3.0)` : "Pending"}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                !isCalc ? "bg-slate-300" : isAtt ? "bg-emerald-500" : "bg-amber-500"
                              }`}
                              style={{ width: `${Math.min(100, co.percentage || 0)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* ── Footer ───────────────────────────────────────────────────────── */}
        <div className="ui-card-compact flex items-center justify-between">
          <span className="section-mini-cap">
            Data sourced strictly from <code>confirmed_student_marks</code> (CIA &amp; CO) and <code>test_answers</code> (MCQ &amp; Viva).
          </span>
          <button type="button" onClick={onClose} className="ui-btn-secondary-sm cursor-pointer">
            Back to Course
          </button>
        </div>
      </div>
    </div>
  );
}
