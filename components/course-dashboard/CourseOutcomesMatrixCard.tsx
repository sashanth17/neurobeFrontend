import React, { useEffect, useMemo, useState } from "react";
import { Grid3X3, Info, Loader2 } from "lucide-react";
import Models from "@/imports/models.import";
import StyledSelect from "@/components/academic-admin/StyledSelect";

interface CourseOutcomesMatrixCardProps {
  courseId: number | string;
  selectedInstanceIds: (number | string)[] | undefined;
}

export default function CourseOutcomesMatrixCard({
  courseId,
  selectedInstanceIds,
}: CourseOutcomesMatrixCardProps) {
  const [mode, setMode] = useState<"copo" | "copso">("copo");
  const [selectedDeptId, setSelectedDeptId] = useState<number | string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!courseId) return;
    let cancelled = false;
    setLoading(true);
    Models.course
      .analytics_outcomes_matrix(courseId, selectedInstanceIds, selectedDeptId)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        if (selectedDeptId === undefined && res?.active_department_id != null) {
          setSelectedDeptId(res.active_department_id);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch outcomes matrix", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId, selectedInstanceIds, selectedDeptId]);

  const departments: Array<{ department_id: number; department_name: string }> =
    data?.departments || [];

  const active = data?.[mode] || {
    has_data: false,
    columns: mode === "copo" ? Array.from({ length: 12 }, (_, i) => `PO${i + 1}`) : ["PSO1", "PSO2", "PSO3"],
    matrix: [],
    summary: [],
    average_level: null,
    average_percentage: null,
  };

  const summaryMap = useMemo(() => {
    const map: Record<string, any> = {};
    (active.summary || []).forEach((s: any) => {
      map[s.code] = s;
    });
    return map;
  }, [active]);

  return (
    <div className="ui-card !p-3.5 flex flex-col h-full min-h-[250px] max-h-[340px]">
      <div className="flex items-center justify-between gap-2 mb-2.5 flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Grid3X3 className="w-3.5 h-3.5 text-[#2E24F6] flex-shrink-0" />
          <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
            {mode === "copo" ? "CO-PO Attainment Matrix" : "CO-PSO Attainment Matrix"}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
          {mode === "copso" && departments.length > 0 && (
            <StyledSelect
              value={selectedDeptId ?? data?.active_department_id ?? ""}
              onChange={(e: any) => setSelectedDeptId(Number(e.target.value))}
              className="ui-select !h-7 !py-0.5 !text-[10px] min-w-[140px] max-w-[200px]"
            >
              {departments.map((d) => (
                <option key={d.department_id} value={d.department_id}>
                  {d.department_name}
                </option>
              ))}
            </StyledSelect>
          )}
          {active.has_data && active.average_level != null && (
            <span className="ui-badge-success !text-[10px] !py-0.5 !px-1.5">
              Avg: {active.average_level}/3.0 ({active.average_percentage}%)
            </span>
          )}
          <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
            <button
              type="button"
              onClick={() => setMode("copo")}
              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${
                mode === "copo"
                  ? "bg-[#2E24F6] text-white"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              CO-PO
            </button>
            <button
              type="button"
              onClick={() => setMode("copso")}
              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${
                mode === "copso"
                  ? "bg-[#6E33F9] text-white"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              CO-PSO
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-auto rounded-lg border border-slate-200/80 dark:border-slate-800">
        {loading ? (
          <div className="h-full flex items-center justify-center py-6">
            <Loader2 className="w-5 h-5 animate-spin text-[#2E24F6]" />
          </div>
        ) : active.has_data && active.matrix.length > 0 ? (
          <table className="w-full text-center border-collapse text-[10px]">
            <thead className="bg-slate-50 dark:bg-slate-900 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="py-1.5 px-2 text-left font-bold text-slate-600 dark:text-slate-300">CO</th>
                <th className="py-1.5 px-1.5 font-bold text-slate-600 dark:text-slate-300">CO %</th>
                {active.columns.map((col: string) => (
                  <th key={col} className="py-1.5 px-1.5 font-bold text-slate-600 dark:text-slate-300">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {active.matrix.map((row: any) => (
                <tr key={row.co} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-1 px-2 text-left font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {row.co}
                  </td>
                  <td className="py-1 px-1.5 font-bold text-[#2E24F6] dark:text-indigo-400">
                    {row.co_percentage}%
                  </td>
                  {active.columns.map((col: string) => {
                    const val = row.attainments?.[col] || 0;
                    let cls = "text-slate-300 dark:text-slate-600";
                    if (val >= 2.0) {
                      cls = "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-bold";
                    } else if (val >= 1.5) {
                      cls = "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 font-semibold";
                    } else if (val > 0) {
                      cls = "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 font-medium";
                    }
                    return (
                      <td key={col} className={`py-1 px-1 ${cls}`}>
                        {val > 0 ? val.toFixed(2) : "-"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50/90 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-700 font-bold">
              <tr>
                <td colSpan={2} className="py-1.5 px-2 text-left text-slate-700 dark:text-slate-300">
                  {mode === "copo" ? "PO Level" : "PSO Level"}
                </td>
                {active.columns.map((col: string) => {
                  const s = summaryMap[col];
                  return (
                    <td key={col} className="py-1.5 px-1 text-[#2E24F6] dark:text-indigo-400">
                      {s?.level != null ? s.level.toFixed(2) : "—"}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        ) : (
          <div className="h-full flex flex-col items-center justify-center py-6 text-slate-400">
            <Info className="w-5 h-5 mb-1 opacity-60" />
            <p className="text-[11px] font-medium">
              No {mode === "copo" ? "CO-PO" : "CO-PSO"} attainment data for selected classrooms
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
