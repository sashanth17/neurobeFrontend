import React, { useEffect, useMemo, useState } from "react";
import { Grid3X3, Info, Loader2 } from "lucide-react";
import Models from "@/imports/models.import";

interface DeptOption {
  department_id: number | string;
  department_name: string;
}

interface DeptOutcomesMatrixCardProps {
  selectedDeptIds: (number | string)[] | undefined;
  selectedDepts?: DeptOption[];
  selectedCourseIds?: (number | string)[] | undefined;
  selectedInstanceIds?: (number | string)[] | undefined;
}

export default function DeptOutcomesMatrixCard({
  selectedDeptIds,
  selectedDepts = [],
  selectedCourseIds,
  selectedInstanceIds,
}: DeptOutcomesMatrixCardProps) {
  const [mode, setMode] = useState<"copo" | "copso">("copo");
  const [activeDeptId, setActiveDeptId] = useState<number | string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  // Keep activeDeptId synced to one of the selected departments
  useEffect(() => {
    if (selectedDepts.length === 0) {
      setActiveDeptId(undefined);
      return;
    }
    const stillSelected = selectedDepts.some(
      (d) => String(d.department_id) === String(activeDeptId)
    );
    if (!stillSelected) {
      setActiveDeptId(selectedDepts[0].department_id);
    }
  }, [selectedDepts, activeDeptId]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.department
      .analytics_outcomes_matrix(
        selectedDeptIds,
        activeDeptId,
        selectedCourseIds,
        selectedInstanceIds
      )
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch dept outcomes matrix", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDeptIds, activeDeptId, selectedCourseIds, selectedInstanceIds]);

  const active = data?.[mode] || {
    has_data: false,
    columns: mode === "copo" ? Array.from({ length: 12 }, (_, i) => `PO${i + 1}`) : ["PSO1", "PSO2", "PSO3"],
    batches: [],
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

  const batches: any[] = active.batches || [];

  return (
    <div className="ui-card !p-3.5 flex flex-col h-full min-h-[260px] max-h-[360px]">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Grid3X3 className="w-3.5 h-3.5 text-[#2E24F6] flex-shrink-0" />
          <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
            {mode === "copo"
              ? "Batch-Wise CO-PO Attainment Matrix"
              : "Batch-Wise CO-PSO Attainment Matrix"}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
          {/* Single-department selector dropdown (from selected parent departments) */}
          {selectedDepts.length > 0 && (
            <select
              value={activeDeptId ?? ""}
              onChange={(e) => setActiveDeptId(e.target.value)}
              aria-label="Select department for attainment matrix"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[10px] font-bold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#2E24F6] max-w-[200px]"
            >
              {selectedDepts.map((d) => (
                <option key={d.department_id} value={d.department_id}>
                  {d.department_name}
                </option>
              ))}
            </select>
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
                mode === "copo" ? "bg-[#2E24F6] text-white" : "text-slate-500 dark:text-slate-400"
              }`}
            >
              CO-PO
            </button>
            <button
              type="button"
              onClick={() => setMode("copso")}
              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition ${
                mode === "copso" ? "bg-[#6E33F9] text-white" : "text-slate-500 dark:text-slate-400"
              }`}
            >
              CO-PSO
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable container showing ~5 latest batches with remaining scrollable */}
      <div className="flex-1 min-h-0 max-h-[250px] overflow-auto rounded-lg border border-slate-200/80 dark:border-slate-800">
        {loading ? (
          <div className="h-full flex items-center justify-center py-6">
            <Loader2 className="w-5 h-5 animate-spin text-[#2E24F6]" />
          </div>
        ) : batches.length > 0 ? (
          <table className="w-full text-center border-collapse text-[10px]">
            <thead className="bg-slate-50 dark:bg-slate-900 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="py-1.5 px-2.5 text-left font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  Batch
                </th>
                <th className="py-1.5 px-2 font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  Avg Level
                </th>
                {active.columns.map((col: string) => (
                  <th key={col} className="py-1.5 px-1.5 font-bold text-slate-600 dark:text-slate-300">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {batches.map((b: any) => (
                <tr
                  key={b.batch_id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  title={`${b.batch_name} (${b.courses_count ?? 0} courses, ${b.students_count ?? 0} students)`}
                >
                  <td className="py-1.5 px-2.5 text-left font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    <span>{b.batch_name}</span>
                    <span className="ml-1.5 text-[9px] font-medium text-slate-400">
                      ({b.courses_count ?? 0}c)
                    </span>
                  </td>
                  <td className="py-1.5 px-2 font-bold text-[#2E24F6] dark:text-indigo-400 whitespace-nowrap">
                    {b.average_level != null ? b.average_level.toFixed(2) : "-"}
                  </td>
                  {active.columns.map((col: string) => {
                    const val = b.attainments?.[col];
                    let cls = "text-slate-300 dark:text-slate-600";
                    if (val != null && val >= 2.0) {
                      cls = "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-bold";
                    } else if (val != null && val >= 1.5) {
                      cls = "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 font-semibold";
                    } else if (val != null && val > 0) {
                      cls = "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 font-medium";
                    }
                    return (
                      <td key={col} className={`py-1.5 px-1 ${cls}`}>
                        {val != null && val > 0 ? val.toFixed(2) : "-"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50/95 dark:bg-slate-900/95 sticky bottom-0 border-t border-slate-200 dark:border-slate-700 font-bold">
              <tr>
                <td colSpan={2} className="py-1.5 px-2.5 text-left text-slate-700 dark:text-slate-300">
                  {mode === "copo" ? "Overall PO Level" : "Overall PSO Level"}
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
              No active batch {mode === "copo" ? "CO-PO" : "CO-PSO"} attainment data for selected department
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
