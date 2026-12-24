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
    <div className="ui-card">
      <div className="ui-card-header mb-3">
        <div className="flex items-center gap-2.5">
          <div className="ui-icon-badge">
            <Users />
          </div>
          <div>
            <h3 className="section-ti">
              Classroom-Wise Performance
            </h3>
            <p className="ui-muted-text">
              Selected classrooms mapped to this course
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-[#003d8e]" />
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
                      className={
                        (c.syllabus_coverage_pct ?? 0) < 50
                          ? "ui-badge-danger"
                          : "ui-badge-success"
                      }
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
                            : "ui-badge-danger"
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
                      <ChevronRight className="h-3.5 w-3.5" />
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
