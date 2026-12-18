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
import MarqueeFilterText from "@/components/common/MarqueeFilterText";
import DeptSyllabusCompletionCard from "./DeptSyllabusCompletionCard";
import DeptCiaDistributionCard from "./DeptCiaDistributionCard";
import DeptMcqDistributionCard from "./DeptMcqDistributionCard";
import DeptCiaKLevelCard from "./DeptCiaKLevelCard";
import DeptMcqKLevelCard from "./DeptMcqKLevelCard";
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
  const [selectedCourseIds, setSelectedCourseIds] = useState<(number | string)[] | undefined>(
    undefined
  );
  const [selectedInstanceIds, setSelectedInstanceIds] = useState<(number | string)[] | undefined>(
    undefined
  );
  const [filterExpanded, setFilterExpanded] = useState(false);
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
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
      .analytics_overview(selectedDeptIds, selectedCourseIds, selectedInstanceIds)
      .then((res) => {
        if (!cancelled) setOverview(res);
      })
      .catch((err) => {
        console.error("Failed to refresh department overview", err);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDeptIds, selectedCourseIds, selectedInstanceIds]);

  const toggleDept = (id: number | string) => {
    setSelectedCourseIds(undefined);
    setSelectedInstanceIds(undefined);
    setSelectedDeptIds((prev) => {
      const current = prev ?? allDepts.map((d) => d.department_id);
      return current.includes(id)
        ? current.filter((x) => x !== id)
        : [...current, id];
    });
  };

  const availableCourses: any[] = overview?.filter_options?.courses || [];
  const availableClassrooms: any[] = overview?.filter_options?.classrooms || [];

  const effectiveCourseIds = useMemo(
    () => selectedCourseIds ?? availableCourses.map((c) => c.course_id),
    [selectedCourseIds, availableCourses]
  );

  const visibleClassrooms = useMemo(() => {
    if (selectedCourseIds === undefined) return availableClassrooms;
    const cSet = new Set(selectedCourseIds.map(String));
    return availableClassrooms.filter((cl) => cSet.has(String(cl.course_id)));
  }, [availableClassrooms, selectedCourseIds]);

  const effectiveInstanceIds = useMemo(
    () => selectedInstanceIds ?? visibleClassrooms.map((cl) => cl.instance_id),
    [selectedInstanceIds, visibleClassrooms]
  );

  const toggleCourse = (courseId: number | string) => {
    setSelectedInstanceIds(undefined);
    setSelectedCourseIds((prev) => {
      const current = prev ?? availableCourses.map((c) => c.course_id);
      return current.includes(courseId)
        ? current.filter((x) => x !== courseId)
        : [...current, courseId];
    });
  };

  const toggleClassroom = (instanceId: number | string) => {
    setSelectedInstanceIds((prev) => {
      const current = prev ?? visibleClassrooms.map((cl) => cl.instance_id);
      return current.includes(instanceId)
        ? current.filter((x) => x !== instanceId)
        : [...current, instanceId];
    });
  };

  const selectedDeptsList = useMemo(
    () => allDepts.filter((d) => (selectedDeptIds ?? []).includes(d.department_id)),
    [allDepts, selectedDeptIds]
  );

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
      <div className="sticky top-0 z-10 flex flex-col gap-2.5 py-1 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-sm">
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
                onClick={() => {
                  setSelectedCourseIds(undefined);
                  setSelectedInstanceIds(undefined);
                  setSelectedDeptIds(allDepts.map((d) => d.department_id));
                }}
                className="text-[10px] font-bold text-[#2E24F6] hover:underline cursor-pointer"
              >
                All
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCourseIds(undefined);
                  setSelectedInstanceIds(undefined);
                  setSelectedDeptIds([]);
                }}
                className="text-[10px] font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setMoreFiltersOpen((v) => !v)}
                className="text-[10px] font-bold text-[#6E33F9] hover:underline cursor-pointer"
              >
                {moreFiltersOpen ? "Hide Filters" : "More Filters"}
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
                    className={`neurobe-filter-choice inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer transition ${
                      checked
                        ? "bg-indigo-50 border-indigo-300 text-[#2E24F6] dark:bg-indigo-950/60 dark:border-indigo-700 dark:text-indigo-300"
                        : "bg-white border-slate-200 text-slate-600 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-400"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDept(d.department_id)}
                      className="accent-[#2E24F6] w-3 h-3 flex-shrink-0"
                    />
                    <MarqueeFilterText
                      text={d.department_name}
                      tooltip={d.department_name}
                      maxWidth={160}
                    />
                  </label>
                );
              })
            ) : (
              <span className="text-[11px] text-slate-400">No departments available</span>
            )}
          </div>

          {/* More Filters Panel: Courses & Classrooms grouped by selected department */}
          {moreFiltersOpen && (
            <div className="mt-1.5 pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* Courses per selected department */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-extrabold text-slate-700 dark:text-slate-200">
                    Courses ({effectiveCourseIds.length}/{availableCourses.length})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCourseIds(undefined);
                        setSelectedInstanceIds(undefined);
                      }}
                      className="text-[10px] font-bold text-[#2E24F6] hover:underline cursor-pointer"
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCourseIds([]);
                        setSelectedInstanceIds(undefined);
                      }}
                      className="text-[10px] font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="max-h-40 overflow-y-auto pr-1 flex flex-col gap-2 rounded-lg border border-slate-200/80 dark:border-slate-800 p-2 bg-slate-50/50 dark:bg-slate-900/40">
                  {selectedDeptsList.length > 0 ? (
                    selectedDeptsList.map((dept) => {
                      const deptCourses = availableCourses.filter(
                        (c) => String(c.department_id) === String(dept.department_id)
                      );
                      return (
                        <div key={dept.department_id} className="flex flex-col gap-1">
                          <div className="text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {dept.department_name} ({deptCourses.length})
                          </div>
                          <div className="max-h-20 overflow-y-auto flex flex-wrap gap-1 pr-1">
                            {deptCourses.length > 0 ? (
                              deptCourses.map((c) => {
                                const checked = effectiveCourseIds.includes(c.course_id);
                                const fullCourseName = `${c.course_code ? `${c.course_code} - ` : ""}${c.course_title}`;
                                return (
                                  <label
                                    key={c.course_id}
                                    className={`neurobe-filter-choice inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold cursor-pointer transition ${
                                      checked
                                        ? "bg-indigo-50 border-indigo-300 text-[#2E24F6] dark:bg-indigo-950/60 dark:border-indigo-700 dark:text-indigo-300"
                                        : "bg-white border-slate-200 text-slate-600 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-400"
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleCourse(c.course_id)}
                                      className="accent-[#2E24F6] w-2.5 h-2.5 flex-shrink-0"
                                    />
                                    <MarqueeFilterText
                                      text={fullCourseName}
                                      tooltip={fullCourseName}
                                      maxWidth={130}
                                    />
                                  </label>
                                );
                              })
                            ) : (
                              <span className="text-[9px] text-slate-400 italic">No courses</span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <span className="text-[10px] text-slate-400">Select a department first</span>
                  )}
                </div>
              </div>

              {/* Classrooms per selected department (filtered by selected courses) */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-extrabold text-slate-700 dark:text-slate-200">
                    Classrooms ({effectiveInstanceIds.length}/{visibleClassrooms.length})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedInstanceIds(undefined)}
                      className="text-[10px] font-bold text-[#2E24F6] hover:underline cursor-pointer"
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedInstanceIds([])}
                      className="text-[10px] font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="max-h-40 overflow-y-auto pr-1 flex flex-col gap-2 rounded-lg border border-slate-200/80 dark:border-slate-800 p-2 bg-slate-50/50 dark:bg-slate-900/40">
                  {selectedDeptsList.length > 0 ? (
                    selectedDeptsList.map((dept) => {
                      const deptClassrooms = visibleClassrooms.filter(
                        (cl) => String(cl.department_id) === String(dept.department_id)
                      );
                      return (
                        <div key={dept.department_id} className="flex flex-col gap-1">
                          <div className="text-[9px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {dept.department_name} ({deptClassrooms.length})
                          </div>
                          <div className="max-h-20 overflow-y-auto flex flex-wrap gap-1 pr-1">
                            {deptClassrooms.length > 0 ? (
                              deptClassrooms.map((cl) => {
                                const checked = effectiveInstanceIds.includes(cl.instance_id);
                                const courseLabel = `${cl.course_code ? `${cl.course_code} - ` : ""}${cl.course_title}`;
                                const hoverTitle = `${cl.classroom_name} | Course: ${courseLabel}`;
                                return (
                                  <label
                                    key={cl.instance_id}
                                    className={`neurobe-filter-choice inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold cursor-pointer transition ${
                                      checked
                                        ? "bg-purple-50 border-purple-300 text-[#6E33F9] dark:bg-purple-950/60 dark:border-purple-700 dark:text-purple-300"
                                        : "bg-white border-slate-200 text-slate-600 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-400"
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleClassroom(cl.instance_id)}
                                      className="accent-[#6E33F9] w-2.5 h-2.5 flex-shrink-0"
                                    />
                                    <MarqueeFilterText
                                      text={cl.classroom_name}
                                      tooltip={hoverTitle}
                                      maxWidth={130}
                                    />
                                  </label>
                                );
                              })
                            ) : (
                              <span className="text-[9px] text-slate-400 italic">No classrooms</span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <span className="text-[10px] text-slate-400">Select a department first</span>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Distributions & Per-Department K-Level Stats ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <DeptCiaDistributionCard
          selectedDeptIds={selectedDeptIds}
          selectedCourseIds={selectedCourseIds}
          selectedInstanceIds={selectedInstanceIds}
        />
        <DeptMcqDistributionCard
          selectedDeptIds={selectedDeptIds}
          selectedCourseIds={selectedCourseIds}
          selectedInstanceIds={selectedInstanceIds}
        />
        <DeptCiaKLevelCard
          selectedDeptIds={selectedDeptIds}
          selectedCourseIds={selectedCourseIds}
          selectedInstanceIds={selectedInstanceIds}
          threshold={ciaKThreshold}
          onThresholdChange={setCiaKThreshold}
        />
        <DeptMcqKLevelCard
          selectedDeptIds={selectedDeptIds}
          selectedCourseIds={selectedCourseIds}
          selectedInstanceIds={selectedInstanceIds}
          threshold={mcqKThreshold}
          onThresholdChange={setMcqKThreshold}
        />
      </div>

      {/* ── Syllabus Completion on Top ── */}
      <DeptSyllabusCompletionCard
        selectedDeptIds={selectedDeptIds}
        selectedCourseIds={selectedCourseIds}
        selectedInstanceIds={selectedInstanceIds}
      />

      {/* ── Batch-Wise Sections (CIA, MCQ, K-Level) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <DeptBatchCiaCard
          selectedDeptIds={selectedDeptIds}
          selectedCourseIds={selectedCourseIds}
          selectedInstanceIds={selectedInstanceIds}
        />
        <DeptBatchMcqCard
          selectedDeptIds={selectedDeptIds}
          selectedCourseIds={selectedCourseIds}
          selectedInstanceIds={selectedInstanceIds}
        />
        <DeptBatchKLevelCard
          selectedDeptIds={selectedDeptIds}
          selectedCourseIds={selectedCourseIds}
          selectedInstanceIds={selectedInstanceIds}
        />
      </div>


      {/* ── Outcomes Row: Batch-Wise CO-PO / CO-PSO (Full Row) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-12">
          <DeptOutcomesMatrixCard
            selectedDeptIds={selectedDeptIds}
            selectedDepts={selectedDeptsList}
            selectedCourseIds={selectedCourseIds}
            selectedInstanceIds={selectedInstanceIds}
          />
        </div>
      </div>

      {/* ── Attention Required (Academic Admin View) ── */}
      {showAttentionRequired && (
        <DeptAttentionRequiredCard
          selectedDeptIds={selectedDeptIds}
          selectedCourseIds={selectedCourseIds}
          selectedInstanceIds={selectedInstanceIds}
          syllabusThreshold={50}
          hideRedirectActions={hideRedirectActions}
        />
      )}

      {/* ── Classes Performance & Anomaly Detection ── */}
      <DeptClassesPerformanceCard
        selectedDeptIds={selectedDeptIds}
        selectedCourseIds={selectedCourseIds}
        selectedInstanceIds={selectedInstanceIds}
        hideRedirectActions={hideRedirectActions}
      />

      {/* ── Courses Breakdown Table ── */}
      <DeptCoursesBreakdownCard
        selectedDeptIds={selectedDeptIds}
        selectedCourseIds={selectedCourseIds}
        selectedInstanceIds={selectedInstanceIds}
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
