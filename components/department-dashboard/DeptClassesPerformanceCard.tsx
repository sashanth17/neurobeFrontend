import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
  GraduationCap,
  Loader2,
  Minus,
} from "lucide-react";
import Models from "@/imports/models.import";

interface DeptClassesPerformanceCardProps {
  selectedDeptIds: (number | string)[] | undefined;
  selectedCourseIds?: (number | string)[] | undefined;
  selectedInstanceIds?: (number | string)[] | undefined;
  hideRedirectActions?: boolean;
}

export default function DeptClassesPerformanceCard({
  selectedDeptIds,
  selectedCourseIds,
  selectedInstanceIds,
  hideRedirectActions = false,
}: DeptClassesPerformanceCardProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.department
      .analytics_classes_performance(selectedDeptIds, selectedCourseIds, selectedInstanceIds)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch classes performance & anomalies", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDeptIds, selectedCourseIds, selectedInstanceIds]);

  const classrooms = data?.classrooms || [];

  return (
    <div className="ui-card !p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <GraduationCap className="w-4 h-4 text-[#2E24F6]" />
          <div>
            <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
              Classes Performance &amp; Anomaly Detection
            </h3>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              Peer comparison across selected departments (Mean μ = {data?.mean ?? 0}% • Std Dev σ = {data?.std_dev ?? 0}%)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 px-2 py-0.5">
            <ArrowUpRight className="w-3 h-3" />
            Pushing Up: {data?.pushing_up_count ?? 0}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 px-2 py-0.5">
            <ArrowDownRight className="w-3 h-3" />
            Pulling Down: {data?.pulling_down_count ?? 0}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-800 border border-rose-200 px-2 py-0.5">
            <AlertTriangle className="w-3 h-3" />
            Anomalies: {data?.anomaly_count ?? 0}
          </span>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-[#2E24F6]" />
        </div>
      ) : classrooms.length > 0 ? (
        <div className="overflow-x-auto max-h-[360px]">
          <table className="ui-table min-w-[820px]">
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-900">
              <tr>
                <th>Classroom</th>
                <th>Department</th>
                <th>Course</th>
                <th>Batch</th>
                <th className="text-center">CIA Avg</th>
                <th className="text-center">MCQ Avg</th>
                <th className="text-center">Combined</th>
                <th className="text-center">Delta vs Dept μ</th>
                <th className="text-center">Impact / Anomaly</th>
                {!hideRedirectActions && <th className="text-right">Action</th>}
              </tr>
            </thead>
            <tbody>
              {classrooms.map((c: any) => (
                <tr
                  key={c.instance_id}
                  className={c.is_anomaly ? "bg-rose-50/40 dark:bg-rose-950/20" : ""}
                >
                  <td className="ui-table-code font-bold">{c.classroom_name}</td>
                  <td className="ui-body-text">{c.department_name}</td>
                  <td className="ui-body-text">
                    {c.course_code ? `${c.course_code} — ` : ""}{c.course_title}
                  </td>
                  <td className="ui-body-text">{c.batch_name}</td>
                  <td className="ui-body-text text-center font-semibold">
                    {c.cia_avg !== null && c.cia_avg !== undefined ? `${c.cia_avg}%` : "—"}
                  </td>
                  <td className="ui-body-text text-center font-semibold">
                    {c.mcq_avg !== null && c.mcq_avg !== undefined ? `${c.mcq_avg}%` : "—"}
                  </td>
                  <td className="ui-body-text text-center font-extrabold">
                    {c.combined_score !== null && c.combined_score !== undefined ? `${c.combined_score}%` : "—"}
                  </td>
                  <td className="text-center font-bold text-xs">
                    {c.delta !== null && c.delta !== undefined ? (
                      <span
                        className={
                          c.delta > 0
                            ? "text-emerald-600"
                            : c.delta < 0
                            ? "text-rose-600"
                            : "text-slate-500"
                        }
                      >
                        {c.delta > 0 ? `+${c.delta}%` : `${c.delta}%`}
                        {c.z_score !== null ? ` (z=${c.z_score})` : ""}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="text-center">
                    <div className="inline-flex items-center gap-1 flex-wrap justify-center">
                      {c.trend === "pushing_up" && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold">
                          <ArrowUpRight className="w-3 h-3" /> Pushing Up
                        </span>
                      )}
                      {c.trend === "pulling_down" && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-bold">
                          <ArrowDownRight className="w-3 h-3" /> Pulling Down
                        </span>
                      )}
                      {c.trend === "aligned" && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 text-slate-600 px-2 py-0.5 text-[10px] font-semibold">
                          <Minus className="w-3 h-3" /> Aligned
                        </span>
                      )}
                      {c.trend === "no_data" && (
                        <span className="text-[10px] text-slate-400">No marks</span>
                      )}
                      {c.is_anomaly && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-600 text-white px-2 py-0.5 text-[10px] font-extrabold">
                          <AlertTriangle className="w-2.5 h-2.5" /> Anomaly
                        </span>
                      )}
                    </div>
                  </td>
                  {!hideRedirectActions && (
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() =>
                          router.push(
                            `/neurobe/course-instance/${c.instance_id}${c.course_id ? `?courseId=${c.course_id}` : ""}`
                          )
                        }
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
          <p className="no-content-text">No classrooms found for selected departments</p>
        </div>
      )}
    </div>
  );
}
