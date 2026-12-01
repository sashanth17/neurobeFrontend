import React, { useEffect, useState, useMemo, useCallback } from "react";
import {
  RotateCw,
  Layers,
  CheckSquare,
  Square,
  SlidersHorizontal,
  GraduationCap,
  Users,
  BarChart2,
  Table as TableIcon,
} from "lucide-react";
import CourseAnalyticsService, {
  AnalyticsFilterTest,
  AnalyticsScoresResponse,
} from "@/services/courseAnalyticsService";
import ScoreChart, { ChartType } from "./analytics/ScoreChart";
import AxisControls from "./analytics/AxisControls";
import ExcludedStudentsModal from "./analytics/ExcludedStudentsModal";
import { binStudentScores, BandConfig } from "./analytics/binning";

interface CiaAnalyticsTabProps {
  courseId: number;
  lockedInstanceId?: number;
}

const CiaAnalyticsTab: React.FC<CiaAnalyticsTabProps> = ({
  courseId,
  lockedInstanceId,
}) => {
  const [loadingFilters, setLoadingFilters] = useState(true);
  const [loadingScores, setLoadingScores] = useState(false);
  const [userRole, setUserRole] = useState<string>("");
  const [instances, setInstances] = useState<{ id: number; name: string; student_count: number }[]>([]);
  const [tests, setTests] = useState<AnalyticsFilterTest[]>([]);

  // Selection states
  const [selectedInstanceIds, setSelectedInstanceIds] = useState<number[]>([]);
  const [selectedTestIds, setSelectedTestIds] = useState<string[]>([]);

  // Data & Chart controls
  const [scoresData, setScoresData] = useState<AnalyticsScoresResponse | null>(null);
  const [chartType, setChartType] = useState<ChartType>("spline");
  const [scaleMode, setScaleMode] = useState<"percent" | "raw">("percent");
  const [yAxisMode, setYAxisMode] = useState<"count" | "percent">("count");
  const [bandStep, setBandStep] = useState<number>(10);

  // 1. Load Filters
  const loadFilters = useCallback(async () => {
    try {
      setLoadingFilters(true);
      const res = await CourseAnalyticsService.getFilters(courseId, "CIA");
      setUserRole(res.role);
      setInstances(res.instances || []);
      setTests(res.tests || []);

      // If lockedInstanceId is passed, use it, else pick all available instances
      if (lockedInstanceId) {
        setSelectedInstanceIds([lockedInstanceId]);
      } else if (res.instances && res.instances.length > 0) {
        setSelectedInstanceIds(res.instances.map((i) => i.id));
      }

      // Pre-select first 2 tests if available
      if (res.tests && res.tests.length > 0) {
        setSelectedTestIds(res.tests.slice(0, 2).map((t) => t.id));
      }
    } catch (err: any) {
      console.error("Failed to load CIA filters:", err);
    } finally {
      setLoadingFilters(false);
    }
  }, [courseId, lockedInstanceId]);

  useEffect(() => {
    if (courseId) {
      loadFilters();
    }
  }, [courseId, loadFilters]);

  // 2. Fetch Scores whenever instance or test selection changes
  const fetchScores = useCallback(async () => {
    if (selectedInstanceIds.length === 0 || selectedTestIds.length === 0) {
      setScoresData(null);
      return;
    }
    try {
      setLoadingScores(true);
      const data = await CourseAnalyticsService.getScores(
        courseId,
        "CIA",
        selectedInstanceIds,
        selectedTestIds
      );
      setScoresData(data);
      if (!data.can_use_raw_marks && scaleMode === "raw") {
        setScaleMode("percent");
      }
    } catch (err) {
      console.error("Failed to fetch CIA scores:", err);
      setScoresData(null);
    } finally {
      setLoadingScores(false);
    }
  }, [courseId, selectedInstanceIds, selectedTestIds, scaleMode]);

  useEffect(() => {
    fetchScores();
  }, [fetchScores]);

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
      max: scaleMode === "raw" ? 50 : 100, // or test max
      step: bandStep,
    };

    if (scaleMode === "raw") {
      const maxVals = Object.values(scoresData.test_max_marks || {});
      if (maxVals.length > 0) {
        bandConfig.max = Math.max(...maxVals);
      }
    }

    return binStudentScores(
      scoresData.series,
      scaleMode === "raw",
      yAxisMode,
      bandConfig
    );
  }, [scoresData, scaleMode, yAxisMode, bandStep]);

  if (loadingFilters) {
    return (
      <div className="ui-card flex h-64 flex-col items-center justify-center gap-3 text-center">
        <RotateCw className="h-6 w-6 animate-spin text-color2" />
        <p className="section-mini-cap">Loading CIA Analytics filters...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header & Role Info */}
      <div className="ui-card-compact flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="ui-icon-badge">
            <BarChart2 />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="section-ti">
                CIA Performance Distribution &amp; Analytics
              </h2>
              {userRole && (
                <span className="ui-badge-success">
                  {userRole}
                </span>
              )}
            </div>
            <p className="section-mini-cap">
              Compare student score frequencies across multiple sections on a single plane with adjustable scales
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchScores}
          disabled={loadingScores}
          className="ui-btn-secondary-sm"
        >
          <RotateCw className={`h-3.5 w-3.5 ${loadingScores ? "animate-spin" : ""}`} />
          <span>Refresh Analytics</span>
        </button>
      </div>

      {/* Filter Selection Panel */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Instance Selector */}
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
            <div className="flex flex-wrap gap-2 pt-1 max-h-48 overflow-y-auto pr-1 scrollbar-thin">
              {instances.length === 0 ? (
                <span className="no-content-text">No instances found for this course.</span>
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

        {/* Test Selector */}
        <div className={`ui-card ${lockedInstanceId ? "md:col-span-2" : ""}`}>
          <div className="ui-card-header mb-3">
            <div className="flex items-center gap-2.5">
              <div className="ui-icon-badge">
                <GraduationCap />
              </div>
              <span className="section-ti">
                Select CIA Tests ({selectedTestIds.length}/{tests.length})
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
          <div className="flex flex-wrap gap-2 pt-1 max-h-48 overflow-y-auto pr-1 scrollbar-thin">
            {tests.length === 0 ? (
              <span className="no-content-text">No CIA tests found for this course.</span>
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
                    <span className="ui-badge-code !px-1.5 !py-0 text-[10px] font-mono">
                      Max: {t.max_marks}m
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Attendance & Incomplete Test Exclusions Notice */}
      <ExcludedStudentsModal excludedSummary={scoresData?.excluded_summary} />

      {/* Axis & Scale Adjustment Controls */}
      <AxisControls
        chartType={chartType}
        onChartTypeChange={setChartType}
        scaleMode={scaleMode}
        onScaleModeChange={setScaleMode}
        canUseRawMarks={scoresData?.can_use_raw_marks ?? false}
        yAxisMode={yAxisMode}
        onYAxisModeChange={setYAxisMode}
        bandStep={bandStep}
        onBandStepChange={setBandStep}
      />

      {/* Graph Visualizer */}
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
          xAxisTitle={scaleMode === "raw" ? "Raw Marks Bands" : "Normalized Percentage Bands (%)"}
          height={420}
        />
      </div>

      {/* Distribution Data Breakdown Table (matching CO-PO Table Card) */}
      {binnedResult.categories.length > 0 && binnedResult.series.length > 0 && (
        <div className="ui-card overflow-x-auto">
          <div className="ui-card-header">
            <div className="flex items-center gap-2.5">
              <div className="ui-icon-badge">
                <TableIcon />
              </div>
              <h3 className="section-ti">
                Distribution Breakdown ({yAxisMode === "percent" ? "% of Students in Class" : "Student Count"})
              </h3>
            </div>
            <span className="section-mini-cap">
              Scroll horizontally for all sections &amp; score bands
            </span>
          </div>
          <div className="mt-3 overflow-x-auto max-h-72 overflow-y-auto scrollbar-thin">
            <table className="ui-table !mt-0">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th className="sticky left-0 bg-[#EEF2FF] dark:bg-slate-800">Score Band</th>
                  {binnedResult.series.map((s) => (
                    <th key={s.id} className="!text-center whitespace-nowrap">
                      {s.name}
                    </th>
                  ))}
                  <th className="!text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {binnedResult.categories.map((cat, idx) => {
                  const total = binnedResult.series.map((s) => s.data[idx] || 0).reduce((a, b) => a + b, 0);
                  return (
                    <tr key={cat}>
                      <td className="ui-table-code sticky left-0 bg-[#f9faff] dark:bg-slate-900">
                        {cat}
                      </td>
                      {binnedResult.series.map((s) => (
                        <td key={s.id} className="!text-center font-mono">
                          {s.data[idx] ?? 0}
                          {yAxisMode === "percent" ? "%" : ""}
                        </td>
                      ))}
                      <td className="!text-right font-mono font-bold text-color2 dark:text-indigo-400">
                        {yAxisMode === "percent" ? `${(total / (binnedResult.series.length || 1)).toFixed(1)}% avg` : total}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default CiaAnalyticsTab;
