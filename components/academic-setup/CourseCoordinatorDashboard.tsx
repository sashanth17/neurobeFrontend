import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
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
import CourseSyllabusCompletionCard from "@/components/course-dashboard/CourseSyllabusCompletionCard";
import CourseCiaDistributionCard from "@/components/course-dashboard/CourseCiaDistributionCard";
import CourseMcqDistributionCard from "@/components/course-dashboard/CourseMcqDistributionCard";
import CourseCiaKLevelCard from "@/components/course-dashboard/CourseCiaKLevelCard";
import CourseMcqKLevelCard from "@/components/course-dashboard/CourseMcqKLevelCard";
import CourseCoAttainmentCard from "@/components/course-dashboard/CourseCoAttainmentCard";
import CourseOutcomesMatrixCard from "@/components/course-dashboard/CourseOutcomesMatrixCard";
import CourseClassroomPerformanceCard from "@/components/course-dashboard/CourseClassroomPerformanceCard";
import CourseQuestionBankCard from "@/components/course-dashboard/CourseQuestionBankCard";
import CourseInsightsCard from "@/components/course-dashboard/CourseInsightsCard";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface CourseCoordinatorDashboardProps {
  courseId: number | string;
  courseMetadata?: any;
  onNavigateToTab?: (tab: string) => void;
}

export default function CourseCoordinatorDashboard({
  courseId,
}: CourseCoordinatorDashboardProps) {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<any>(null);
  const [allClassrooms, setAllClassrooms] = useState<any[]>([]);
  const [selectedInstanceIds, setSelectedInstanceIds] = useState<(number | string)[] | undefined>(
    undefined
  );
  const [filterExpanded, setFilterExpanded] = useState(false);

  const [ciaKThreshold, setCiaKThreshold] = useState<number>(50);
  const [mcqKThreshold, setMcqKThreshold] = useState<number>(50);

  // Initial load: fetch overview to populate classroom list + select all classrooms
  useEffect(() => {
    if (!courseId) return;
    let cancelled = false;
    setLoading(true);
    Models.course
      .analytics_overview(courseId)
      .then((res) => {
        if (cancelled) return;
        setOverview(res);
        const cls = res?.classrooms || [];
        setAllClassrooms(cls);
        setSelectedInstanceIds(cls.map((c: any) => c.instance_id));
      })
      .catch((err) => {
        console.error("Failed to fetch course analytics overview", err);
        if (!cancelled) setOverview(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  // Refetch summary counters whenever classroom filter changes
  useEffect(() => {
    if (!courseId || selectedInstanceIds === undefined) return;
    let cancelled = false;
    Models.course
      .analytics_overview(courseId, selectedInstanceIds)
      .then((res) => {
        if (!cancelled) setOverview(res);
      })
      .catch((err) => {
        console.error("Failed to refresh course overview summary", err);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId, selectedInstanceIds]);

  const toggleClassroom = (id: number | string) => {
    setSelectedInstanceIds((prev) => {
      const current = prev ?? allClassrooms.map((c) => c.instance_id);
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
      {/* ── Always-Visible Sticky Parent Section (#1 Classroom Filter + #2 Summary Cards) ── */}
      <div className="sticky top-0 z-10 flex flex-col gap-2.5 py-1 bg-slate-50/95 dark:bg-slate-950/95 backdrop-blur-sm">
        {/* #2: Small Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5">
          <div className="ui-card !p-2.5 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center flex-shrink-0">
              <GraduationCap className="w-4 h-4 text-[#2E24F6]" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                Classrooms
              </div>
              <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                {summary.total_classrooms ?? 0}
                <span className="ml-1 text-[10px] font-medium text-slate-400">
                  / {summary.all_classrooms_count ?? allClassrooms.length}
                </span>
              </div>
            </div>
          </div>

          <div className="ui-card !p-2.5 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center flex-shrink-0">
              <UserCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                Faculties Assigned
              </div>
              <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                {summary.total_faculties_assigned ?? 0}
              </div>
            </div>
          </div>

          <div className="ui-card !p-2.5 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center flex-shrink-0">
              <Users className="w-4 h-4 text-amber-600" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                Students Assigned
              </div>
              <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                {summary.total_students_assigned ?? 0}
              </div>
            </div>
          </div>

          <div className="ui-card !p-2.5 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-950/60 flex items-center justify-center flex-shrink-0">
              <CheckCircle2 className="w-4 h-4 text-sky-600" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                CIA Completed
              </div>
              <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                {summary.cia_completed_count ?? 0}
                <span className="ml-1 text-[10px] font-medium text-slate-400">
                  / {summary.cia_total_count ?? 0}
                </span>
              </div>
            </div>
          </div>

          <div className="ui-card !p-2.5 flex items-center justify-between gap-2 col-span-2 md:col-span-1">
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
                  <span className="ml-1 text-[9px] font-medium text-slate-500 dark:text-slate-400">
                    (Viva: {mcqAttended.with_viva_count} / No Viva: {mcqAttended.without_viva_count})
                  </span>
                </div>
              </div>
            </div>
            <div className="w-9 h-9 flex-shrink-0">
              {mcqPieSeries.some((v) => v > 0) ? (
                <ReactApexChart options={mcqPieOptions} series={mcqPieSeries} type="pie" height={36} width={36} />
              ) : (
                <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-700" />
              )}
            </div>
          </div>
        </div>

        {/* #1: Extendable Classroom Filter Box */}
        <div className="ui-card !p-2.5 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
              Classrooms Filter ({selectedInstanceIds?.length ?? 0}/{allClassrooms.length})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedInstanceIds(allClassrooms.map((c) => c.instance_id))}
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
              <button
                type="button"
                onClick={() => setFilterExpanded((v) => !v)}
                className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {filterExpanded ? (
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
              filterExpanded ? "max-h-32" : "max-h-10"
            }`}
          >
            {allClassrooms.length > 0 ? (
              allClassrooms.map((c) => {
                const checked = (selectedInstanceIds ?? []).includes(c.instance_id);
                return (
                  <label
                    key={c.instance_id}
                    className={`neurobe-filter-choice inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer transition ${
                      checked
                        ? "bg-indigo-50 border-indigo-300 text-[#2E24F6] dark:bg-indigo-950/60 dark:border-indigo-700 dark:text-indigo-300"
                        : "bg-white border-slate-200 text-slate-600 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-400"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleClassroom(c.instance_id)}
                      className="accent-[#2E24F6] w-3 h-3 flex-shrink-0"
                    />
                    <MarqueeFilterText
                      text={c.classroom_name}
                      tooltip={c.classroom_name}
                      maxWidth={160}
                    />
                  </label>
                );
              })
            ) : (
              <span className="text-[11px] text-slate-400">No active classrooms mapped to this course</span>
            )}
          </div>
        </div>
      </div>

      {/* ── #3, #4, #5, #6: Distributions & Per-Classroom K-Level Stats ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        <CourseCiaDistributionCard
          courseId={courseId}
          selectedInstanceIds={selectedInstanceIds}
        />
        <CourseMcqDistributionCard
          courseId={courseId}
          selectedInstanceIds={selectedInstanceIds}
        />
        <CourseCiaKLevelCard
          courseId={courseId}
          selectedInstanceIds={selectedInstanceIds}
          threshold={ciaKThreshold}
          onThresholdChange={setCiaKThreshold}
        />
        <CourseMcqKLevelCard
          courseId={courseId}
          selectedInstanceIds={selectedInstanceIds}
          threshold={mcqKThreshold}
          onThresholdChange={setMcqKThreshold}
        />
      </div>

      {/* ── #9: Syllabus Completion Section on Top ── */}
      <CourseSyllabusCompletionCard
        courseId={courseId}
        selectedInstanceIds={selectedInstanceIds}
      />

      {/* ── #7 & #8: Aggregated CO Attainment & Toggleable CO-PO / CO-PSO Matrix ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-4">
          <CourseCoAttainmentCard
            courseId={courseId}
            selectedInstanceIds={selectedInstanceIds}
          />
        </div>
        <div className="lg:col-span-8">
          <CourseOutcomesMatrixCard
            courseId={courseId}
            selectedInstanceIds={selectedInstanceIds}
          />
        </div>
      </div>

      {/* ── Classroom-Wise Performance (Full Page only) ── */}
      <CourseClassroomPerformanceCard
        courseId={courseId}
        selectedInstanceIds={selectedInstanceIds}
      />

      {/* ── Question Bank Section at Last ── */}
      <CourseQuestionBankCard courseId={courseId} />

      {/* ── Key Insights & Suggestions / Remedies at Last ── */}
      <CourseInsightsCard
        courseId={courseId}
        selectedInstanceIds={selectedInstanceIds}
        ciaKThreshold={ciaKThreshold}
        mcqKThreshold={mcqKThreshold}
      />
    </div>
  );
}
