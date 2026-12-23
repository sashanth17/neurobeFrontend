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
import MarqueeFilterText from "@/components/common/MarqueeFilterText";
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
      colors: ["#345df0", "#94a3b8"],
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
        <Loader2 className="w-7 h-7 animate-spin text-[#003d8e]" />
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-4">
      {/* ── Always-Visible Parent Section (#2 Summary Cards + #1 Filtering) ── */}
      <div className="sticky top-0 z-10 flex flex-col gap-3 py-1 bg-[#faf9fe]/95 dark:bg-slate-950/95 backdrop-blur-sm">
        {/* #2: 2-Row, 4-Column Layout — Syllabus Completion spans 2 rows in col 1 */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 auto-rows-fr gap-3 items-stretch">
          {(() => {
            const pct = Math.min(100, Math.max(0, Number(summary.syllabus_completion_pct ?? 0)));
            const actualMins = Number(summary.syllabus_actual_minutes ?? 0);
            const allottedMins = Number(summary.syllabus_allotted_minutes ?? 0);
            const overtimePct = Number(summary.syllabus_overtime_pct ?? 0);
            const onTimePct = Number(summary.syllabus_on_time_pct ?? pct);
            const amberPct = Number(summary.syllabus_amber_pct ?? 0);
            const redPct = Number(summary.syllabus_red_pct ?? 0);
            const segTotal = onTimePct + amberPct + redPct;
            const onTimeShare = segTotal > 0 ? (onTimePct / segTotal) * 100 : 100;
            const amberShare = segTotal > 0 ? (amberPct / segTotal) * 100 : 0;
            const redShare = segTotal > 0 ? (redPct / segTotal) * 100 : 0;
            const hasRed = redPct > 0;
            const hasAmber = amberPct > 0;

            return (
              <div
                className="stat-card stat-card-indigo !flex-col !items-stretch !justify-between gap-2.5 lg:row-span-2"
                title={`Syllabus: ${pct}% (${summary.completed_topics ?? 0}/${summary.total_topics ?? 0} topics) | Time: ${actualMins}m / ${allottedMins}m allotted | On-Time: ${onTimePct}%, Amber (≤10%): ${amberPct}%, Red (>10%): ${redPct}%`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BookOpen aria-hidden="true" className="h-8 w-8 shrink-0 text-color2 dark:text-indigo-400" />
                    <div className="min-w-0">
                      <p className="stat-label !mt-0 truncate">
                        Syllabus Completion
                      </p>
                      <p className="ui-muted-text !text-[11px]">
                        {summary.completed_topics ?? 0} / {summary.total_topics ?? 0} topics
                      </p>
                    </div>
                  </div>
                  <span className="stat-value">
                    {pct}%
                  </span>
                </div>

                {/* Single Strand (100% scale) with per-topic overtime color highlights */}
                <div className="flex flex-col gap-1.5">
                  <div className="w-full h-3 rounded-full bg-white/80 dark:bg-slate-800 overflow-hidden flex ring-1 ring-inset ring-indigo-200/70 dark:ring-slate-700">
                    {pct > 0 && (
                      <div
                        className="h-full flex overflow-hidden rounded-full transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      >
                        {onTimeShare > 0 && (
                          <div
                            className="h-full"
                            style={{ width: `${onTimeShare}%`, backgroundColor: "#345df0" }}
                          />
                        )}
                        {amberShare > 0 && (
                          <div
                            className="h-full"
                            style={{
                              width: `${amberShare}%`,
                              minWidth: "4px",
                              backgroundColor: "#f59e0b",
                            }}
                          />
                        )}
                        {redShare > 0 && (
                          <div
                            className="h-full"
                            style={{
                              width: `${redShare}%`,
                              minWidth: "4px",
                              backgroundColor: "#ef4444",
                            }}
                          />
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      {actualMins}m / {allottedMins}m
                    </span>
                    {hasRed ? (
                      <span className="ui-badge-danger !text-[10px] !py-0.5 !px-2">
                        {overtimePct > 0 ? `+${overtimePct}% overtime` : "Topic overtime (>10%)"}
                      </span>
                    ) : hasAmber ? (
                      <span className="ui-badge-warning !text-[10px] !py-0.5 !px-2">
                        {overtimePct > 0 ? `+${overtimePct}% overtime` : "Topic overtime (≤10%)"}
                      </span>
                    ) : (
                      <span className="ui-badge-success !text-[10px] !py-0.5 !px-2">
                        On Track
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="stat-card stat-card-emerald">
            <Users aria-hidden="true" className="h-8 w-8 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div className="min-w-0">
              <p className="stat-value">
                {summary.total_students ?? 0}
              </p>
              <p className="stat-label truncate">Total Students</p>
            </div>
          </div>

          <div className="stat-card stat-card-cyan">
            <CheckCircle2 aria-hidden="true" className="h-8 w-8 shrink-0 text-teal-600 dark:text-teal-400" />
            <div className="min-w-0">
              <p className="stat-value">
                {summary.cia_completed_count ?? 0}
                <span className="ml-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  / {summary.cia_total_count ?? 0}
                </span>
              </p>
              <p className="stat-label truncate">CIA Assessments Completed</p>
            </div>
          </div>

          <div className="stat-card stat-card-purple justify-between">
            <div className="flex items-center gap-2.5 min-w-0">
              <ClipboardCheck aria-hidden="true" className="h-8 w-8 shrink-0 text-purple-600 dark:text-purple-400" />
              <div className="min-w-0">
                <p className="stat-value">
                  {mcqAttended.total_attended}
                  <span className="ml-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    (Viva: {mcqAttended.with_viva_count} / No Viva: {mcqAttended.without_viva_count})
                  </span>
                </p>
                <p className="stat-label truncate">MCQ Attended</p>
                {/* <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  (Viva: {mcqAttended.with_viva_count} / No Viva: {mcqAttended.without_viva_count})
                </p> */}
              </div>
            </div>
            <div className="relative w-10 h-10 flex-shrink-0">
              {mcqPieSeries.some((v) => v > 0) ? (
                <ReactApexChart
                  options={mcqPieOptions}
                  series={mcqPieSeries}
                  type="pie"
                  height={40}
                  width={40}
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700" />
              )}
            </div>
          </div>

          {/* #1: Extendable Scrollable Filtering Boxes (row 2, cols 2-4) */}
          <div className="md:col-span-2 lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* CIA Assessments Filter Box */}
          <div className="ui-card !py-2.5 !px-3.5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="section-ti-sec !text-xs whitespace-nowrap">
                  CIA Assessments
                </span>
                <span className="ui-badge-code !py-0.5 !px-1.5 !text-[10px] tabular-nums">
                  {selectedCiaIds?.length ?? 0}/{ciaTests.length}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedCiaIds(ciaTests.map((t) => t.test_id))}
                  className="ui-btn-ghost cursor-pointer !px-2 !py-0.5 !text-[11px]"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCiaIds([])}
                  className="ui-btn-ghost cursor-pointer !px-2 !py-0.5 !text-[11px] !text-slate-500 dark:!text-slate-400"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setCiaExpanded((v) => !v)}
                  className="ui-btn-secondary-sm cursor-pointer !px-2 !py-0.5 !text-[11px]"
                >
                  {ciaExpanded ? (
                    <>
                      <Minimize2 className="h-3 w-3" />
                      <span>Normalize</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-3 w-3" />
                      <span>Extend</span>
                    </>
                  )}
                </button>
              </div>
            </div>
            <div
              className={`flex items-center gap-1.5 min-w-0 ${
                ciaExpanded
                  ? "flex-wrap overflow-y-auto max-h-32 pt-1.5 border-t border-slate-100 dark:border-slate-800"
                  : "overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              }`}
            >
              {ciaTests.length > 0 ? (
                ciaTests.map((t) => {
                  const checked = (selectedCiaIds ?? []).includes(t.test_id);
                  return (
                    <label
                      key={t.test_id}
                      className={`neurobe-filter-choice shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition whitespace-nowrap ${
                        checked
                          ? "bg-sky-50 border-[#b8d4f4] text-[#003d8e] dark:bg-indigo-950/60 dark:border-indigo-700 dark:text-indigo-300"
                          : "bg-white border-slate-200 text-slate-600 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-400"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCiaId(t.test_id)}
                        className="accent-[#003d8e] w-3 h-3 flex-shrink-0"
                      />
                      <MarqueeFilterText
                        text={t.test_name}
                        tooltip={t.test_name}
                        maxWidth={180}
                      />
                    </label>
                  );
                })
              ) : (
                <span className="no-content-text !text-[11px]">No CIA assessments in this classroom</span>
              )}
            </div>
          </div>

          {/* MCQ Tests Filter Box */}
          <div className="ui-card !py-2.5 !px-3.5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="section-ti-sec !text-xs whitespace-nowrap">
                  MCQ Tests
                </span>
                <span className="ui-badge-purple !py-0.5 !px-1.5 !text-[10px] tabular-nums">
                  {selectedMcqIds?.length ?? 0}/{mcqTests.length}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedMcqIds(mcqTests.map((t) => String(t.test_id)))}
                  className="ui-btn-ghost cursor-pointer !px-2 !py-0.5 !text-[11px] !text-[#6E33F9]"
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMcqIds([])}
                  className="ui-btn-ghost cursor-pointer !px-2 !py-0.5 !text-[11px] !text-slate-500 dark:!text-slate-400"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setMcqExpanded((v) => !v)}
                  className="ui-btn-secondary-sm cursor-pointer !px-2 !py-0.5 !text-[11px]"
                >
                  {mcqExpanded ? (
                    <>
                      <Minimize2 className="h-3 w-3" />
                      <span>Normalize</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-3 w-3" />
                      <span>Extend</span>
                    </>
                  )}
                </button>
              </div>
            </div>
            <div
              className={`flex items-center gap-1.5 min-w-0 ${
                mcqExpanded
                  ? "flex-wrap overflow-y-auto max-h-32 pt-1.5 border-t border-slate-100 dark:border-slate-800"
                  : "overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              }`}
            >
              {mcqTests.length > 0 ? (
                mcqTests.map((t) => {
                  const id = String(t.test_id);
                  const checked = (selectedMcqIds ?? []).includes(id);
                  return (
                    <label
                      key={id}
                      className={`neurobe-filter-choice shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition whitespace-nowrap ${
                        checked
                          ? "bg-purple-50 border-purple-300 text-[#6E33F9] dark:bg-purple-950/60 dark:border-purple-700 dark:text-purple-300"
                          : "bg-white border-slate-200 text-slate-600 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-400"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMcqId(id)}
                        className="accent-[#6E33F9] w-3 h-3 flex-shrink-0"
                      />
                      <MarqueeFilterText
                        text={t.title}
                        tooltip={t.title}
                        maxWidth={180}
                      />
                    </label>
                  );
                })
              ) : (
                <span className="no-content-text !text-[11px]">No MCQ tests in this classroom</span>
              )}
            </div>
          </div>
        </div>
        </div>
      </div>

      {/* ── Dashboard Grid (Spacious, Gently Scrollable) ── */}
      <div className="flex flex-col gap-4">
        {/* Row 1: Components #3, #4, #5, #6 */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-2 gap-4 items-stretch">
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-4">
            <CoAttainmentCard instanceId={instanceId} selectedCiaIds={selectedCiaIds} />
          </div>
          <div className="lg:col-span-8">
            <CopoMatrixCard instanceId={instanceId} selectedCiaIds={selectedCiaIds} />
          </div>
        </div>

        {/* Row 3: Component #9 (Key Insights & Suggestions) */}
        <div>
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
