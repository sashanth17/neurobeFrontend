import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  BookOpen,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Loader2,
  Maximize2,
  Minimize2,
  UserCheck,
  Users,
} from "lucide-react";
import Models from "@/imports/models.import";
import DeptSyllabusCompletionCard from "./DeptSyllabusCompletionCard";
import DeptCiaDistributionCard from "./DeptCiaDistributionCard";
import DeptMcqDistributionCard from "./DeptMcqDistributionCard";
import DeptCiaKLevelCard from "./DeptCiaKLevelCard";
import DeptMcqKLevelCard from "./DeptMcqKLevelCard";
import DeptCoAttainmentCard from "./DeptCoAttainmentCard";
import DeptOutcomesMatrixCard from "./DeptOutcomesMatrixCard";
import DeptCoursesBreakdownCard from "./DeptCoursesBreakdownCard";
import DeptBatchCiaCard from "./DeptBatchCiaCard";
import DeptBatchMcqCard from "./DeptBatchMcqCard";
import DeptBatchKLevelCard from "./DeptBatchKLevelCard";
import DeptClassesPerformanceCard from "./DeptClassesPerformanceCard";
import DeptAttentionRequiredCard from "./DeptAttentionRequiredCard";
import DeptInsightsCard from "./DeptInsightsCard";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface DepartmentAnalyticsDashboardProps {
  showAttentionRequired?: boolean;
  hideRedirectActions?: boolean;
}

export default function DepartmentAnalyticsDashboard({
  showAttentionRequired = false,
  hideRedirectActions = false,
}: DepartmentAnalyticsDashboardProps) {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<any>(null);
  const [allDepts, setAllDepts] = useState<any[]>([]);
  const [selectedDeptIds, setSelectedDeptIds] = useState<(number | string)[] | undefined>(
    undefined
  );
  const [filterExpanded, setFilterExpanded] = useState(false);
  const [ciaKThreshold, setCiaKThreshold] = useState<number>(50);
  const [mcqKThreshold, setMcqKThreshold] = useState<number>(50);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.department
      .analytics_overview()
      .then((res) => {
        if (cancelled) return;
        setOverview(res);
        const depts = res?.departments || [];
        setAllDepts(depts);
        setSelectedDeptIds(depts.map((d: any) => d.department_id));
      })
      .catch((err) => {
        console.error("Failed to load department analytics overview", err);
        if (!cancelled) setOverview(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (selectedDeptIds === undefined) return;
    let cancelled = false;
    Models.department
      .analytics_overview(selectedDeptIds)
      .then((res) => {
        if (!cancelled) setOverview(res);
      })
      .catch((err) => {
        console.error("Failed to refresh department overview", err);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDeptIds]);

  const toggleDept = (id: number | string) => {
    setSelectedDeptIds((prev) => {
      const current = prev ?? allDepts.map((d) => d.department_id);
      return current.includes(id)
        ? current.filter((x) => x !== id)
        : [...current, id];
    });
  };

  const summary = overview?.summary || {};
  const mcqAttended = summary?.mcq_attended || {
    total_attended: 0,
    with_viva_count: 0,
    without_viva_count: 0,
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
      <div className="w-full flex items-center justify-center py-16">
        <Loader2 className="w-7 h-7 animate-spin text-[#2E24F6]" />
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-4">
      {/* ── Always-Visible Sticky Parent Section ── */}
      <div className="sticky top-0 z-20 flex flex-col gap-2.5 py-1 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-sm">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2">
          <div className="ui-card !p-2 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#2E24F6] flex-shrink-0" />
            <div className="min-w-0">
              <div className="text-[9px] font-semibold text-slate-500 truncate">Departments</div>
              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                {summary.selected_departments ?? 0}/{summary.all_departments_count ?? allDepts.length}
              </div>
            </div>
          </div>

          <div className="ui-card !p-2 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-600 flex-shrink-0" />
            <div className="min-w-0">
              <div className="text-[9px] font-semibold text-slate-500 truncate">Courses</div>
              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                {summary.total_courses ?? 0}
              </div>
            </div>
          </div>

          <div className="ui-card !p-2 flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-sky-600 flex-shrink-0" />
            <div className="min-w-0">
              <div className="text-[9px] font-semibold text-slate-500 truncate">Classrooms</div>
              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                {summary.total_classrooms ?? 0}
              </div>
            </div>
          </div>

          <div className="ui-card !p-2 flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <div className="min-w-0">
              <div className="text-[9px] font-semibold text-slate-500 truncate">Faculties</div>
              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                {summary.total_faculties_assigned ?? 0}
              </div>
            </div>
          </div>

          <div className="ui-card !p-2 flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <div className="min-w-0">
              <div className="text-[9px] font-semibold text-slate-500 truncate">Students</div>
              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                {summary.total_students_assigned ?? 0}
              </div>
            </div>
          </div>

          <div className="ui-card !p-2 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-600 flex-shrink-0" />
            <div className="min-w-0">
              <div className="text-[9px] font-semibold text-slate-500 truncate">CIA Completed</div>
              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                {summary.cia_completed_count ?? 0}/{summary.cia_total_count ?? 0}
              </div>
            </div>
          </div>

          <div className="ui-card !p-2 flex items-center justify-between gap-1.5 col-span-2 sm:col-span-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <ClipboardCheck className="w-4 h-4 text-purple-600 flex-shrink-0" />
              <div className="min-w-0">
                <div className="text-[9px] font-semibold text-slate-500 truncate">MCQ Attended</div>
                <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100 leading-tight">
                  {mcqAttended.total_attended}
                  <span className="ml-1 text-[8px] font-medium text-slate-500 block">
                    Viva: {mcqAttended.with_viva_count} / No Viva: {mcqAttended.without_viva_count}
                  </span>
                </div>
              </div>
            </div>
            <div className="w-8 h-8 flex-shrink-0">
              {mcqPieSeries.some((v) => v > 0) ? (
                <ReactApexChart options={mcqPieOptions} series={mcqPieSeries} type="pie" height={32} width={32} />
              ) : (
                <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700" />
              )}
            </div>
          </div>
        </div>

        {/* Extendable Department Filter Box */}
        <div className="ui-card !p-2.5 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
              Departments Filter ({selectedDeptIds?.length ?? 0}/{allDepts.length})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedDeptIds(allDepts.map((d) => d.department_id))}
                className="text-[10px] font-bold text-[#2E24F6] hover:underline cursor-pointer"
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setSelectedDeptIds([])}
                className="text-[10px] font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setFilterExpanded((v) => !v)}
                className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {filterExpanded ? (
                  <>
                    <Minimize2 className="w-2.5 h-2.5" /> Normalize
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-2.5 h-2.5" /> Extend
                  </>
                )}
              </button>
            </div>
          </div>

          <div
            className={`overflow-y-auto flex flex-wrap gap-1.5 pr-1 transition-all ${
              filterExpanded ? "max-h-32" : "max-h-10"
            }`}
          >
            {allDepts.length > 0 ? (
              allDepts.map((d) => {
                const checked = (selectedDeptIds ?? []).includes(d.department_id);
                return (
                  <label
                    key={d.department_id}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer transition ${
                      checked
                        ? "bg-indigo-50 border-indigo-300 text-[#2E24F6] dark:bg-indigo-950/60 dark:border-indigo-700 dark:text-indigo-300"
                        : "bg-white border-slate-200 text-slate-600 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-400"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDept(d.department_id)}
                      className="accent-[#2E24F6] w-3 h-3"
                    />
                    <span>{d.department_name}</span>
                  </label>
                );
              })
            ) : (
              <span className="text-[11px] text-slate-400">No departments available</span>
            )}
          </div>
        </div>
      </div>

      {/* ── Syllabus Completion on Top ── */}
      <DeptSyllabusCompletionCard selectedDeptIds={selectedDeptIds} />

      {/* ── Distributions & Per-Department K-Level Stats ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <DeptCiaDistributionCard selectedDeptIds={selectedDeptIds} />
        <DeptMcqDistributionCard selectedDeptIds={selectedDeptIds} />
        <DeptCiaKLevelCard
          selectedDeptIds={selectedDeptIds}
          threshold={ciaKThreshold}
          onThresholdChange={setCiaKThreshold}
        />
        <DeptMcqKLevelCard
          selectedDeptIds={selectedDeptIds}
          threshold={mcqKThreshold}
          onThresholdChange={setMcqKThreshold}
        />
      </div>

      {/* ── Outcomes Row: CO Attainment & Toggleable CO-PO / CO-PSO ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-4">
          <DeptCoAttainmentCard selectedDeptIds={selectedDeptIds} />
        </div>
        <div className="lg:col-span-8">
          <DeptOutcomesMatrixCard selectedDeptIds={selectedDeptIds} />
        </div>
      </div>

      {/* ── Batch-Wise Sections (CIA, MCQ, K-Level) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <DeptBatchCiaCard selectedDeptIds={selectedDeptIds} />
        <DeptBatchMcqCard selectedDeptIds={selectedDeptIds} />
        <DeptBatchKLevelCard selectedDeptIds={selectedDeptIds} />
      </div>

      {/* ── Attention Required (Academic Admin View) ── */}
      {showAttentionRequired && (
        <DeptAttentionRequiredCard
          selectedDeptIds={selectedDeptIds}
          syllabusThreshold={50}
          hideRedirectActions={hideRedirectActions}
        />
      )}

      {/* ── Classes Performance & Anomaly Detection ── */}
      <DeptClassesPerformanceCard
        selectedDeptIds={selectedDeptIds}
        hideRedirectActions={hideRedirectActions}
      />

      {/* ── Courses Breakdown Table ── */}
      <DeptCoursesBreakdownCard
        selectedDeptIds={selectedDeptIds}
        hideRedirectActions={hideRedirectActions}
      />

      {/* ── Key Insights & Suggestions / Remedies ── */}
      <DeptInsightsCard
        selectedDeptIds={selectedDeptIds}
        ciaKThreshold={ciaKThreshold}
        mcqKThreshold={mcqKThreshold}
      />
    </div>
  );
}
