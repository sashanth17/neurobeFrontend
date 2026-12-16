import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Maximize2,
  Minimize2,
  Users,
} from "lucide-react";
import Models from "@/imports/models.import";
import CiaDistributionCard from "./CiaDistributionCard";
import McqDistributionCard from "./McqDistributionCard";
import CiaKLevelCard from "./CiaKLevelCard";
import McqKLevelCard from "./McqKLevelCard";
import CoAttainmentCard from "./CoAttainmentCard";
import CopoMatrixCard from "./CopoMatrixCard";
import InsightsSuggestionsCard from "./InsightsSuggestionsCard";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface ClassroomDashboardProps {
  instanceId: string | number;
  courseId?: string | number;
  currentUser?: any;
  onOpenSyllabusModal?: () => void;
  isCreator?: boolean;
  creatorName?: string;
}

export default function ClassroomDashboard({
  instanceId,
}: ClassroomDashboardProps) {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<any>(null);

  // Filter selections (undefined = all tests by default until user toggles)
  const [selectedCiaIds, setSelectedCiaIds] = useState<(number | string)[] | undefined>(undefined);
  const [selectedMcqIds, setSelectedMcqIds] = useState<string[] | undefined>(undefined);

  // Extendable filter box states
  const [ciaExpanded, setCiaExpanded] = useState(false);
  const [mcqExpanded, setMcqExpanded] = useState(false);

  // K-level thresholds for CIA (#5) and MCQ (#6)
  const [ciaKThreshold, setCiaKThreshold] = useState<number>(50);
  const [mcqKThreshold, setMcqKThreshold] = useState<number>(50);

  useEffect(() => {
    if (!instanceId) return;
    let cancelled = false;
    setLoading(true);
    Models.course_instance
      .getAnalyticsOverview(instanceId)
      .then((res) => {
        if (cancelled) return;
        setOverview(res);
        const allCia = (res?.filters?.cia_tests || []).map((t: any) => t.test_id);
        const allMcq = (res?.filters?.mcq_tests || []).map((t: any) => String(t.test_id));
        setSelectedCiaIds(allCia);
        setSelectedMcqIds(allMcq);
      })
      .catch((err) => {
        console.error("Failed to fetch classroom analytics overview", err);
        if (!cancelled) setOverview(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [instanceId]);

  const ciaTests: any[] = overview?.filters?.cia_tests || [];
  const mcqTests: any[] = overview?.filters?.mcq_tests || [];
  const summary = overview?.summary || {};
  const mcqAttended = summary?.mcq_attended || {
    total_attended: 0,
    with_viva_count: 0,
    without_viva_count: 0,
  };

  const toggleCiaId = (id: number | string) => {
    setSelectedCiaIds((prev) => {
      const current = prev ?? ciaTests.map((t) => t.test_id);
      return current.includes(id)
        ? current.filter((x) => x !== id)
        : [...current, id];
    });
  };

  const toggleMcqId = (id: string) => {
    setSelectedMcqIds((prev) => {
      const current = prev ?? mcqTests.map((t) => String(t.test_id));
      return current.includes(id)
        ? current.filter((x) => x !== id)
        : [...current, id];
    });
  };

  const mcqPieSeries = useMemo(
    () => [mcqAttended.with_viva_count || 0, mcqAttended.without_viva_count || 0],
    [mcqAttended]
  );

  const mcqPieOptions: any = useMemo(
    () => ({
      chart: { type: "pie", toolbar: { show: false }, fontFamily: "inherit" },
      labels: ["With Viva", "Without Viva"],
      colors: ["#2E24F6", "#94a3b8"],
      legend: { show: false },
      dataLabels: { enabled: false },
      stroke: { width: 1 },
      tooltip: { y: { formatter: (v: number) => `${v} attended` } },
    }),
    []
  );

  if (loading) {
    return (
      <div className="h-full w-full flex items-center justify-center py-12">
        <Loader2 className="w-7 h-7 animate-spin text-[#2E24F6]" />
      </div>
    );
  }

  return (
    <div className="h-full w-full flex flex-col gap-2 overflow-hidden">
      {/* ── Always-Visible Parent Section (#2 Summary Cards + #1 Filtering) ── */}
      <div className="sticky top-0 z-20 flex-shrink-0 flex flex-col gap-1.5 bg-slate-50/90 dark:bg-slate-950/90 backdrop-blur-sm">
        {/* #2: One Row, Four Summary Columns */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          <div className="ui-card !p-2 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center flex-shrink-0">
              <BookOpen className="w-4 h-4 text-[#2E24F6]" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                Syllabus Completion
              </div>
              <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100 leading-tight">
                {summary.syllabus_completion_pct ?? 0}%
                <span className="ml-1.5 text-[10px] font-medium text-slate-400">
                  ({summary.completed_topics ?? 0}/{summary.total_topics ?? 0})
                </span>
              </div>
            </div>
          </div>

          <div className="ui-card !p-2 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center flex-shrink-0">
              <Users className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                Total Students
              </div>
              <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100 leading-tight">
                {summary.total_students ?? 0}
              </div>
            </div>
          </div>

          <div className="ui-card !p-2 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-950/60 flex items-center justify-center flex-shrink-0">
              <CheckCircle2 className="w-4 h-4 text-sky-600" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                CIA Assessments Completed
              </div>
              <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100 leading-tight">
                {summary.cia_completed_count ?? 0}
                <span className="ml-1 text-[10px] font-medium text-slate-400">
                  / {summary.cia_total_count ?? 0}
                </span>
              </div>
            </div>
          </div>

          <div className="ui-card !p-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-950/60 flex items-center justify-center flex-shrink-0">
                <ClipboardCheck className="w-4 h-4 text-purple-600" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  MCQ Attended
                </div>
                <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100 leading-tight">
                  {mcqAttended.total_attended}
                  <span className="ml-1 text-[9px] font-medium text-slate-400">
                    (V:{mcqAttended.with_viva_count} / NV:{mcqAttended.without_viva_count})
                  </span>
                </div>
              </div>
            </div>
            <div className="w-9 h-9 flex-shrink-0">
              {mcqPieSeries.some((v) => v > 0) ? (
                <ReactApexChart
                  options={mcqPieOptions}
                  series={mcqPieSeries}
                  type="pie"
                  height={36}
                  width={36}
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-700" />
              )}
            </div>
          </div>
        </div>

        {/* #1: Extendable Scrollable Filtering Boxes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {/* CIA Assessments Filter Box */}
          <div className="ui-card !p-2 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
                CIA Assessments ({selectedCiaIds?.length ?? 0}/{ciaTests.length})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCiaIds(ciaTests.map((t) => t.test_id))}
                  className="text-[10px] font-bold text-[#2E24F6] hover:underline cursor-pointer"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCiaIds([])}
                  className="text-[10px] font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setCiaExpanded((v) => !v)}
                  className="inline-flex items-center gap-0.5 rounded border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {ciaExpanded ? (
                    <>
                      <Minimize2 className="w-2.5 h-2.5" />
                      Normalize
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-2.5 h-2.5" />
                      Extend
                    </>
                  )}
                </button>
              </div>
            </div>
            <div
              className={`overflow-y-auto flex flex-wrap gap-1.5 pr-1 transition-all ${
                ciaExpanded ? "max-h-32" : "max-h-10"
              }`}
            >
              {ciaTests.length > 0 ? (
                ciaTests.map((t) => {
                  const checked = (selectedCiaIds ?? []).includes(t.test_id);
                  return (
                    <label
                      key={t.test_id}
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-semibold cursor-pointer transition ${
                        checked
                          ? "bg-indigo-50 border-indigo-300 text-[#2E24F6] dark:bg-indigo-950/60 dark:border-indigo-700 dark:text-indigo-300"
                          : "bg-white border-slate-200 text-slate-600 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-400"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCiaId(t.test_id)}
                        className="accent-[#2E24F6] w-3 h-3"
                      />
                      <span className="truncate max-w-[160px]">{t.test_name}</span>
                    </label>
                  );
                })
              ) : (
                <span className="text-[10px] text-slate-400">No CIA assessments in this classroom</span>
              )}
            </div>
          </div>

          {/* MCQ Tests Filter Box */}
          <div className="ui-card !p-2 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
                MCQ Tests ({selectedMcqIds?.length ?? 0}/{mcqTests.length})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedMcqIds(mcqTests.map((t) => String(t.test_id)))}
                  className="text-[10px] font-bold text-[#6E33F9] hover:underline cursor-pointer"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMcqIds([])}
                  className="text-[10px] font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setMcqExpanded((v) => !v)}
                  className="inline-flex items-center gap-0.5 rounded border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {mcqExpanded ? (
                    <>
                      <Minimize2 className="w-2.5 h-2.5" />
                      Normalize
                    </>
                  ) : (
                    <>
                      <Maximize2 className="w-2.5 h-2.5" />
                      Extend
                    </>
                  )}
                </button>
              </div>
            </div>
            <div
              className={`overflow-y-auto flex flex-wrap gap-1.5 pr-1 transition-all ${
                mcqExpanded ? "max-h-32" : "max-h-10"
              }`}
            >
              {mcqTests.length > 0 ? (
                mcqTests.map((t) => {
                  const id = String(t.test_id);
                  const checked = (selectedMcqIds ?? []).includes(id);
                  return (
                    <label
                      key={id}
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-semibold cursor-pointer transition ${
                        checked
                          ? "bg-purple-50 border-purple-300 text-[#6E33F9] dark:bg-purple-950/60 dark:border-purple-700 dark:text-purple-300"
                          : "bg-white border-slate-200 text-slate-600 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-400"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMcqId(id)}
                        className="accent-[#6E33F9] w-3 h-3"
                      />
                      <span className="truncate max-w-[160px]">{t.title}</span>
                    </label>
                  );
                })
              ) : (
                <span className="text-[10px] text-slate-400">No MCQ tests in this classroom</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Single-View Dashboard Grid (Zero Outer Scroll) ── */}
      <div className="flex-1 min-h-0 grid grid-rows-[1.15fr_1fr_0.75fr] gap-2">
        {/* Row 1: Components #3, #4, #5, #6 */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2 min-h-0">
          <CiaDistributionCard instanceId={instanceId} selectedCiaIds={selectedCiaIds} />
          <McqDistributionCard instanceId={instanceId} selectedMcqIds={selectedMcqIds} />
          <CiaKLevelCard
            instanceId={instanceId}
            selectedCiaIds={selectedCiaIds}
            threshold={ciaKThreshold}
            onThresholdChange={setCiaKThreshold}
          />
          <McqKLevelCard
            instanceId={instanceId}
            selectedMcqIds={selectedMcqIds}
            threshold={mcqKThreshold}
            onThresholdChange={setMcqKThreshold}
          />
        </div>

        {/* Row 2: Components #7 (CO Attainment) & #8 (CO-PO Matrix) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 min-h-0">
          <div className="lg:col-span-4 min-h-0 h-full">
            <CoAttainmentCard instanceId={instanceId} selectedCiaIds={selectedCiaIds} />
          </div>
          <div className="lg:col-span-8 min-h-0 h-full">
            <CopoMatrixCard instanceId={instanceId} selectedCiaIds={selectedCiaIds} />
          </div>
        </div>

        {/* Row 3: Component #9 (Key Insights & Suggestions) */}
        <div className="min-h-0 h-full">
          <InsightsSuggestionsCard
            instanceId={instanceId}
            selectedCiaIds={selectedCiaIds}
            selectedMcqIds={selectedMcqIds}
            ciaKThreshold={ciaKThreshold}
            mcqKThreshold={mcqKThreshold}
          />
        </div>
      </div>
    </div>
  );
}
