import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { ChevronRight, Loader2, Users } from "lucide-react";
import Models from "@/imports/models.import";

interface CourseClassroomPerformanceCardProps {
  courseId: number | string;
  selectedInstanceIds: (number | string)[] | undefined;
}

export default function CourseClassroomPerformanceCard({
  courseId,
  selectedInstanceIds,
}: CourseClassroomPerformanceCardProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!courseId) return;
    let cancelled = false;
    setLoading(true);
    Models.course
      .analytics_classroom_performance(courseId, selectedInstanceIds)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch classroom performance", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId, selectedInstanceIds]);

  const classrooms = data?.classrooms || [];

  return (
    <div className="ui-card !p-3.5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-[#2E24F6]" />
          <div>
            <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
              Classroom-Wise Performance
            </h3>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              Selected classrooms mapped to this course
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-[#2E24F6]" />
        </div>
      ) : classrooms.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="ui-table min-w-[740px]">
            <thead>
              <tr>
                <th>Classroom / Section</th>
                <th>Department</th>
                <th>Assigned Instructor</th>
                <th className="text-center">Enrolled</th>
                <th className="text-center">CIA (Confirmed)</th>
                <th className="text-center">MCQ &amp; Viva</th>
                <th className="text-center">Syllabus %</th>
                <th className="text-center">Combined Pass %</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {classrooms.map((c: any) => (
                <tr key={c.instance_id}>
                  <td className="ui-table-code font-bold">{c.classroom_name}</td>
                  <td className="ui-body-text">{c.department_name}</td>
                  <td className="ui-body-text">{c.instructor_name}</td>
                  <td className="ui-body-text text-center font-semibold">
                    {c.enrolled_students}
                  </td>
                  <td className="ui-body-text text-center font-semibold">
                    {c.cia_average_score !== null && c.cia_average_score !== undefined
                      ? `${c.cia_average_score}% (Pass: ${c.cia_pass_percentage ?? "—"}%)`
                      : "—"}
                  </td>
                  <td className="ui-body-text text-center font-semibold">
                    {c.mcq_average_score !== null && c.mcq_average_score !== undefined
                      ? `${c.mcq_average_score}% (Pass: ${c.mcq_pass_percentage ?? "—"}%)`
                      : "—"}
                  </td>
                  <td className="text-center">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        (c.syllabus_coverage_pct ?? 0) < 50
                          ? "border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                          : "ui-badge-success"
                      }`}
                    >
                      {c.syllabus_coverage_pct ?? 0}%
                    </span>
                  </td>
                  <td className="text-center">
                    {c.combined_pass !== null && c.combined_pass !== undefined ? (
                      <span
                        className={
                          c.combined_pass >= 70
                            ? "ui-badge-success"
                            : c.combined_pass >= 50
                            ? "ui-badge-warning"
                            : "inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                        }
                      >
                        {c.combined_pass}% (Avg {c.combined_avg}%)
                      </span>
                    ) : (
                      <span className="no-content-text">No marks</span>
                    )}
                  </td>
                  <td className="text-right">
                    <button
                      type="button"
                      onClick={() =>
                        router.push(`/neurobe/course-instance/${c.instance_id}?courseId=${courseId}`)
                      }
                      className="ui-btn-secondary-sm cursor-pointer inline-flex items-center gap-1"
                    >
                      <span>View Full Page</span>
                      <ChevronRight className="h-3 w-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="ui-empty-state py-6">
          <p className="no-content-text">No classrooms selected</p>
        </div>
      )}
    </div>
  );
}
