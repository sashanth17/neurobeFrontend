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
    <div className="ui-card flex flex-col h-full min-h-[360px]">
      <div className="ui-card-header mb-3 flex-shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="ui-icon-badge shrink-0">
            <Grid3X3 />
          </div>
          <h3 className="section-ti truncate">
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
              className="ui-select !h-8 !py-1 !text-xs max-w-[200px]"
            >
              {selectedDepts.map((d) => (
                <option key={d.department_id} value={d.department_id}>
                  {d.department_name}
                </option>
              ))}
            </select>
          )}

          {active.has_data && active.average_level != null && (
            <span className="ui-badge-success">
              Avg: {active.average_level}/3.0 ({active.average_percentage}%)
            </span>
          )}
          <div className="ui-tab-bar-in !flex-nowrap !gap-0.5 !p-0.5">
            <button
              type="button"
              onClick={() => setMode("copo")}
              className={`ui-tab-pill cursor-pointer !px-3 !py-1 !text-xs ${
                mode === "copo" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
              }`}
            >
              <span>CO-PO</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("copso")}
              className={`ui-tab-pill cursor-pointer !px-3 !py-1 !text-xs ${
                mode === "copso" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
              }`}
            >
              <span>CO-PSO</span>
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable container showing ~5 latest batches with remaining scrollable */}
      <div className="flex-1 overflow-x-auto">
        {loading ? (
          <div className="h-full flex items-center justify-center py-6">
            <Loader2 className="w-5 h-5 animate-spin text-[#003d8e]" />
          </div>
        ) : batches.length > 0 ? (
          <table className="ui-table !mt-0">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 whitespace-nowrap">Batch</th>
                <th className="text-center whitespace-nowrap">Avg Level</th>
                {active.columns.map((col: string) => (
                  <th key={col} className="text-center whitespace-nowrap !px-2">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {batches.map((b: any) => (
                <tr
                  key={b.batch_id}
                  className="group"
                  title={`${b.batch_name} (${b.courses_count ?? 0} courses, ${b.students_count ?? 0} students)`}
                >
                  <td className="sticky left-0 z-10 bg-white font-bold text-[#082A56] whitespace-nowrap transition-colors group-hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-100 dark:group-hover:bg-slate-800/40">
                    <span>{b.batch_name}</span>
                    <span className="ml-1.5 text-[10px] font-medium text-slate-400">
                      ({b.courses_count ?? 0}c)
                    </span>
                  </td>
                  <td className="text-center !px-2">
                    <span className="inline-flex min-w-[46px] items-center justify-center rounded-md bg-[#eef5ff] px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-[#003d8e] ring-1 ring-inset ring-[#cfe0f8]/90 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-800/60">
                      {b.average_level != null ? b.average_level.toFixed(2) : "-"}
                    </span>
                  </td>
                  {active.columns.map((col: string) => {
                    const val = b.attainments?.[col];
                    let levelCls = "ui-level-none";
                    if (val != null && val >= 2.0) {
                      levelCls = "ui-level-high";
                    } else if (val != null && val >= 1.5) {
                      levelCls = "ui-level-mid";
                    } else if (val != null && val > 0) {
                      levelCls = "ui-level-low";
                    }
                    return (
                      <td key={col} className="text-center !py-2.5 !px-1.5">
                        <span className={`ui-level-circle ${levelCls}`}>
                          {val != null && val > 0 ? val.toFixed(2) : "-"}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50/95 dark:bg-slate-900/95 font-bold">
              <tr>
                <td
                  colSpan={2}
                  className="py-2.5 px-3 text-left text-xs font-bold text-[#082A56] dark:text-slate-300 border-t border-slate-200 dark:border-slate-700"
                >
                  {mode === "copo" ? "Overall PO Level" : "Overall PSO Level"}
                </td>
                {active.columns.map((col: string) => {
                  const s = summaryMap[col];
                  return (
                    <td
                      key={col}
                      className="py-2.5 px-1.5 text-center text-xs font-bold tabular-nums text-[#003d8e] dark:text-indigo-400 border-t border-slate-200 dark:border-slate-700"
                    >
                      {s?.level != null ? s.level.toFixed(2) : "—"}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        ) : (
          <div className="ui-empty-state h-full !py-6 !border-0">
            <Info className="w-5 h-5 mb-1 text-slate-400 opacity-60" />
            <p className="no-content-text">
              No active batch {mode === "copo" ? "CO-PO" : "CO-PSO"} attainment data for selected department
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
