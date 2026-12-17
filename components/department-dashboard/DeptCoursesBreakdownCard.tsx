import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { BookOpen, ChevronRight, Loader2 } from "lucide-react";
import Models from "@/imports/models.import";

interface DeptCoursesBreakdownCardProps {
  selectedDeptIds: (number | string)[] | undefined;
  selectedCourseIds?: (number | string)[] | undefined;
  selectedInstanceIds?: (number | string)[] | undefined;
  hideRedirectActions?: boolean;
}

export default function DeptCoursesBreakdownCard({
  selectedDeptIds,
  selectedCourseIds,
  selectedInstanceIds,
  hideRedirectActions = false,
}: DeptCoursesBreakdownCardProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.department
      .analytics_courses_breakdown(selectedDeptIds, selectedCourseIds, selectedInstanceIds)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch dept courses breakdown", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDeptIds, selectedCourseIds, selectedInstanceIds]);

  const courses = data?.courses || [];

  return (
    <div className="ui-card !p-3.5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#2E24F6]" />
          <div>
            <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
              Courses Performance Across Selected Departments
            </h3>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              Course-level CIA and MCQ averages across active classrooms
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-[#2E24F6]" />
        </div>
      ) : courses.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="ui-table min-w-[680px]">
            <thead>
              <tr>
                <th>Course Code</th>
                <th>Course Title</th>
                <th>Department</th>
                <th className="text-center">Classrooms</th>
                <th className="text-center">Enrolled</th>
                <th className="text-center">CIA Avg</th>
                <th className="text-center">MCQ Avg</th>
                {!hideRedirectActions && <th className="text-right">Action</th>}
              </tr>
            </thead>
            <tbody>
              {courses.map((c: any) => (
                <tr key={c.course_id}>
                  <td className="ui-table-code font-bold">{c.course_code || `#${c.course_id}`}</td>
                  <td className="ui-body-text font-semibold">{c.course_title}</td>
                  <td className="ui-body-text">{c.department_name}</td>
                  <td className="ui-body-text text-center font-semibold">{c.classrooms_count}</td>
                  <td className="ui-body-text text-center font-semibold">{c.enrolled_students}</td>
                  <td className="ui-body-text text-center font-semibold">
                    {c.cia_avg !== null && c.cia_avg !== undefined ? `${c.cia_avg}%` : "—"}
                  </td>
                  <td className="ui-body-text text-center font-semibold">
                    {c.mcq_avg !== null && c.mcq_avg !== undefined ? `${c.mcq_avg}%` : "—"}
                  </td>
                  {!hideRedirectActions && (
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => router.push(`/neurobe/course-artifacts?course_id=${c.course_id}`)}
                        className="ui-btn-secondary-sm cursor-pointer inline-flex items-center gap-1"
                      >
                        <span>View Full Page</span>
                        <ChevronRight className="h-3 w-3" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="ui-empty-state py-6">
          <p className="no-content-text">No courses found for selected departments</p>
        </div>
      )}
    </div>
  );
}
