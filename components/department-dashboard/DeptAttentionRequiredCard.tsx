import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { AlertTriangle, Award, BookOpen, ChevronRight, Loader2, TrendingDown } from "lucide-react";
import Models from "@/imports/models.import";

interface DeptAttentionRequiredCardProps {
  selectedDeptIds: (number | string)[] | undefined;
  selectedCourseIds?: (number | string)[] | undefined;
  selectedInstanceIds?: (number | string)[] | undefined;
  syllabusThreshold?: number;
  hideRedirectActions?: boolean;
}

export default function DeptAttentionRequiredCard({
  selectedDeptIds,
  selectedCourseIds,
  selectedInstanceIds,
  syllabusThreshold = 50,
  hideRedirectActions = false,
}: DeptAttentionRequiredCardProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.department
      .analytics_attention_required(
        selectedDeptIds,
        syllabusThreshold,
        selectedCourseIds,
        selectedInstanceIds
      )
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch attention required data", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDeptIds, syllabusThreshold, selectedCourseIds, selectedInstanceIds]);

  const lowSyllabus = data?.low_syllabus_classes || [];
  const poorClasses = data?.poor_performing_classes || [];
  const goodClasses = data?.good_performing_classes || [];

  return (
    <div className="ui-card space-y-3">
      <div className="ui-card-header">
        <div className="flex items-center gap-2.5">
          <div className="ui-icon-badge shrink-0">
            <AlertTriangle className="text-amber-500" />
          </div>
          <h3 className="section-ti">
            Attention Required &amp; Course-Level Class Highlights
          </h3>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-[#003d8e]" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {/* 1. Low Syllabus Coverage Classes */}
          <div className="ui-subcard !border-amber-200/80 dark:!border-amber-900/60 !bg-amber-50/30 dark:!bg-amber-950/15 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                Low Syllabus Coverage (&lt;{syllabusThreshold}%)
              </span>
              <span className="ui-badge-warning !text-[10px] !py-0.5 !px-2">
                {lowSyllabus.length}
              </span>
            </div>
            <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
              {lowSyllabus.length > 0 ? (
                lowSyllabus.map((c: any) => (
                  <div
                    key={c.instance_id}
                    className="rounded-xl border border-amber-200/70 dark:border-amber-800/50 bg-white dark:bg-slate-900 p-2.5 text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 dark:text-slate-100 truncate">
                        {c.classroom_name} • {c.course_code || c.course_title}
                      </div>
                      <div className="ui-muted-text !text-[11px] truncate">
                        {c.department_name} • Faculty: {c.instructor_name}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <span className="ui-badge-danger !text-[10px] !py-0.5 !px-2">
                        {c.syllabus_pct}%
                      </span>
                      {!hideRedirectActions && (
                        <button
                          type="button"
                          onClick={() =>
                            router.push(`/neurobe/course-instance/${c.instance_id}?courseId=${c.course_id}`)
                          }
                          className="ui-btn-icon !p-1 cursor-pointer"
                          title="View Classroom"
                        >
                          <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <p className="no-content-text py-4 text-center">
                  All classes meet ≥ {syllabusThreshold}% syllabus coverage
                </p>
              )}
            </div>
          </div>

          {/* 2. Specific Classes Performing Poor in a Course (With Instructor Name) */}
          <div className="ui-subcard !border-rose-200/80 dark:!border-rose-900/60 !bg-rose-50/30 dark:!bg-rose-950/15 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-bold text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                <TrendingDown className="w-3.5 h-3.5" />
                Poor Performing Classes (Per Course)
              </span>
              <span className="ui-badge-danger !text-[10px] !py-0.5 !px-2">
                {poorClasses.length}
              </span>
            </div>
            <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
              {poorClasses.length > 0 ? (
                poorClasses.map((c: any) => (
                  <div
                    key={c.instance_id}
                    className="rounded-xl border border-rose-200/70 dark:border-rose-800/50 bg-white dark:bg-slate-900 p-2.5 text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 dark:text-slate-100 truncate">
                        {c.classroom_name} • {c.course_code || c.course_title}
                      </div>
                      <div className="ui-muted-text !text-[11px] truncate">
                        Instructor: <span className="font-semibold text-slate-700 dark:text-slate-300">{c.instructor_name}</span> • {c.department_name}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <span className="ui-badge-danger !text-[10px] !py-0.5 !px-2">
                        {c.combined_score}%
                      </span>
                      {!hideRedirectActions && (
                        <button
                          type="button"
                          onClick={() =>
                            router.push(`/neurobe/course-instance/${c.instance_id}?courseId=${c.course_id}`)
                          }
                          className="ui-btn-icon !p-1 cursor-pointer"
                          title="View Classroom"
                        >
                          <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <p className="no-content-text py-4 text-center">
                  No underperforming classes flagged
                </p>
              )}
            </div>
          </div>

          {/* 3. Specific Classes Performing Good in a Course (With Instructor Name) */}
          <div className="ui-subcard !border-emerald-200/80 dark:!border-emerald-900/60 !bg-emerald-50/30 dark:!bg-emerald-950/15 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5" />
                Top Performing Classes (Per Course)
              </span>
              <span className="ui-badge-success !text-[10px] !py-0.5 !px-2">
                {goodClasses.length}
              </span>
            </div>
            <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
              {goodClasses.length > 0 ? (
                goodClasses.map((c: any) => (
                  <div
                    key={c.instance_id}
                    className="rounded-xl border border-emerald-200/70 dark:border-emerald-800/50 bg-white dark:bg-slate-900 p-2.5 text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 dark:text-slate-100 truncate">
                        {c.classroom_name} • {c.course_code || c.course_title}
                      </div>
                      <div className="ui-muted-text !text-[11px] truncate">
                        Instructor: <span className="font-semibold text-slate-700 dark:text-slate-300">{c.instructor_name}</span> • {c.department_name}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <span className="ui-badge-success !text-[10px] !py-0.5 !px-2">
                        {c.combined_score}%
                      </span>
                      {!hideRedirectActions && (
                        <button
                          type="button"
                          onClick={() =>
                            router.push(`/neurobe/course-instance/${c.instance_id}?courseId=${c.course_id}`)
                          }
                          className="ui-btn-icon !p-1 cursor-pointer"
                          title="View Classroom"
                        >
                          <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <p className="no-content-text py-4 text-center">
                  No standout classes recorded yet
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
