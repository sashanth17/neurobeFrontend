import React, { useEffect, useState } from "react";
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

  return (
    <div className="ui-card flex flex-col h-full min-h-[360px]">
      <div className="ui-card-header mb-3 flex-shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="ui-icon-badge shrink-0">
            <Grid3X3 />
          </div>
          <h3 className="section-ti truncate">
            {mode === "copo" ? "CO-PO Attainment Matrix" : "CO-PSO Attainment Matrix"}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
          {mode === "copso" && departments.length > 0 && (
            <StyledSelect
              value={selectedDeptId ?? data?.active_department_id ?? ""}
              onChange={(e: any) => setSelectedDeptId(Number(e.target.value))}
              className="ui-select !h-8 !py-1 !text-xs min-w-[140px] max-w-[200px]"
            >
              {departments.map((d) => (
                <option key={d.department_id} value={d.department_id}>
                  {d.department_name}
                </option>
              ))}
            </StyledSelect>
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

      <div className="flex-1 overflow-x-auto">
        {loading ? (
          <div className="h-full flex items-center justify-center py-6">
            <Loader2 className="w-5 h-5 animate-spin text-[#003d8e]" />
          </div>
        ) : active.has_data && active.matrix.length > 0 ? (
          <table className="ui-table !mt-0">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 whitespace-nowrap">CO</th>
                <th className="text-center whitespace-nowrap">CO %</th>
                {active.columns.map((col: string) => (
                  <th key={col} className="text-center whitespace-nowrap !px-2">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {active.matrix.map((row: any) => (
                <tr key={row.co} className="group">
                  <td className="sticky left-0 z-10 bg-white font-bold text-[#082A56] whitespace-nowrap transition-colors group-hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-100 dark:group-hover:bg-slate-800/40">
                    {row.co}
                  </td>
                  <td className="text-center !px-2">
                    <span className="inline-flex min-w-[46px] items-center justify-center rounded-md bg-[#eef5ff] px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-[#003d8e] ring-1 ring-inset ring-[#cfe0f8]/90 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-800/60">
                      {row.co_percentage}%
                    </span>
                  </td>
                  {active.columns.map((col: string) => {
                    const val = row.attainments?.[col] || 0;
                    let levelCls = "ui-level-none";
                    let levelLabel = "Not Mapped";
                    if (val >= 2.0) {
                      levelCls = "ui-level-high";
                      levelLabel = "High";
                    } else if (val >= 1.5) {
                      levelCls = "ui-level-mid";
                      levelLabel = "Moderate";
                    } else if (val > 0) {
                      levelCls = "ui-level-low";
                      levelLabel = "Developing";
                    }
                    return (
                      <td key={col} className="text-center !py-2.5 !px-1.5">
                        <span
                          title={
                            val > 0
                              ? `${row.co} → ${col}: ${val.toFixed(2)} / 3.00 (${levelLabel})`
                              : `${row.co} → ${col}: ${levelLabel}`
                          }
                          className={`ui-level-circle ${levelCls}`}
                        >
                          {val > 0 ? val.toFixed(2) : "—"}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="ui-empty-state h-full !py-6 !border-0">
            <Info className="w-5 h-5 mb-1 text-slate-400 opacity-60" />
            <p className="no-content-text">
              No {mode === "copo" ? "CO-PO" : "CO-PSO"} attainment data for selected classrooms
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
