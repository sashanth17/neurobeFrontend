import React, { useEffect, useState } from "react";
import { Grid3X3, Info, Loader2 } from "lucide-react";
import Models from "@/imports/models.import";
import StyledSelect from "@/components/academic-admin/StyledSelect";

type ScopeOption = "live" | "overall" | "average";

const cellLevelClass = (pct?: number) => {
  if (pct === undefined || pct === null) return "ui-level-none";
  if (pct >= 70) return "ui-level-high";
  if (pct >= 50) return "ui-level-mid";
  return "ui-level-low";
};

export default function StudentPoAttainmentMatrix() {
  const [scope, setScope] = useState<ScopeOption>("live");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.student
      .getPoAttainment({ scope })
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch student PO attainment", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [scope]);

  const poDefs: Array<{ po_code: string; name: string; description: string }> =
    data?.po_definitions || [];
  const courses: any[] = data?.courses || [];
  const averageRow: Record<string, { level: number; percentage: number } | null> =
    data?.average_row || {};

  return (
    <div className="ui-card flex flex-col space-y-4">
      <div className="ui-card-header">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="ui-icon-badge shrink-0">
            <Grid3X3 />
          </div>
          <div className="min-w-0">
            <h3 className="section-ti">
              Program Outcome (PO1–PO12) Attainment Matrix
            </h3>
            <p className="ui-muted-text">
              Course-wise PO attainment levels (0–3 scale &amp; %) and overall average
            </p>
          </div>
        </div>

        <StyledSelect
          value={scope}
          onChange={(e: any) => setScope(e.target.value as ScopeOption)}
          className="ui-select !h-8 !py-1 !text-xs min-w-[190px]"
        >
          <option value="live">Live Courses (Unarchived)</option>
          <option value="overall">Overall Average (Incl. Archived)</option>
          <option value="average">Average of All Courses</option>
        </StyledSelect>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-10">
          <Loader2 className="w-5 h-5 animate-spin text-[#003d8e]" />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="ui-table !mt-0 w-full">
              <thead>
                <tr>
                  <th className="min-w-[190px] sticky left-0 z-10 text-left">
                    Course
                  </th>
                  {poDefs.map((po) => (
                    <th
                      key={po.po_code}
                      title={`${po.po_code}: ${po.name}${po.description ? ` — ${po.description}` : ""}`}
                      className="text-center min-w-[74px] !px-2"
                    >
                      <div className="leading-tight font-bold text-center !text-white !text-xs">
                        {po.po_code}
                      </div>
                      <div className="font-normal text-center !text-[10px] !text-white/75 truncate max-w-[76px] mx-auto">
                        {po.name}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {scope !== "average" &&
                  courses.map((c) => (
                    <tr key={c.course_id} className="group">
                      <td className="sticky left-0 bg-white group-hover:bg-slate-50 dark:bg-slate-900 dark:group-hover:bg-slate-800/40 z-10 border-r border-slate-100 dark:border-slate-800 transition-colors">
                        <div className="flex items-center gap-1.5">
                          <span className="ui-table-code">{c.course_code}</span>
                          {c.is_archived && (
                            <span className="ui-badge-pill !text-[10px] !px-2 !py-0">
                              Archived
                            </span>
                          )}
                        </div>
                        <div className="ui-muted-text truncate max-w-[190px]">
                          {c.course_name}
                        </div>
                      </td>
                      {poDefs.map((po) => {
                        const cell = c.po_values?.[po.po_code];
                        return (
                          <td key={po.po_code} className="text-center !py-2.5 !px-1.5">
                            {cell ? (
                              <span
                                className={`ui-level-circle !h-11 !w-11 flex-col leading-tight mx-auto ${cellLevelClass(
                                  cell.percentage
                                )}`}
                              >
                                <span className="!text-inherit !text-[11px] font-bold leading-none tabular-nums">
                                  {cell.level}
                                </span>
                                <span className="!text-inherit !text-[9px] opacity-85 leading-none mt-0.5 tabular-nums">
                                  {cell.percentage}%
                                </span>
                              </span>
                            ) : (
                              <span className="ui-level-circle !h-11 !w-11 ui-level-none mx-auto">
                                —
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}

                {/* Final Row: Average of All Courses */}
                <tr className="bg-[#015fc6]/5 dark:bg-[#015fc6]/15 border-t-2 border-[#015fc6]/30 dark:border-[#015fc6]/40 font-extrabold">
                  <td className="sticky left-0 bg-[#eef5fc] dark:bg-[#0c2340] z-10 border-r border-[#015fc6]/20 dark:border-[#015fc6]/30 ui-body-text !text-[13px] font-bold !text-[#003d8e] dark:!text-sky-300">
                    Average of Courses
                  </td>
                  {poDefs.map((po) => {
                    const cell = averageRow[po.po_code];
                    return (
                      <td
                        key={po.po_code}
                        className="text-center !py-2.5 !px-1.5"
                      >
                        {cell ? (
                          <span
                            className={`ui-level-circle !h-11 !w-11 flex-col leading-tight mx-auto ${cellLevelClass(
                              cell.percentage
                            )}`}
                          >
                            <span className="!text-inherit !text-[11px] font-extrabold leading-none tabular-nums">
                              {cell.level}
                            </span>
                            <span className="!text-inherit !text-[9px] font-semibold opacity-85 leading-none mt-0.5 tabular-nums">
                              {cell.percentage}%
                            </span>
                          </span>
                        ) : (
                          <span className="ui-level-circle !h-11 !w-11 ui-level-none mx-auto">
                            —
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>

          {/* PO Definitions Legend */}
          {poDefs.length > 0 && (
            <div className="ui-subcard !p-4">
              <div className="flex items-center gap-2 section-ti-sec uppercase tracking-wider mb-3">
                <Info className="w-4 h-4 text-[#003d8e] dark:text-sky-400 shrink-0" />
                <span className="text-inherit font-bold">PO Definitions (NBA PO1 – PO12)</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-5 gap-y-3.5">
                {poDefs.map((po) => (
                  <div key={po.po_code} className="ui-body-text leading-relaxed">
                    <span className="ui-table-code !text-[14px]">
                      {po.po_code}:
                    </span>{" "}
                    <span className="section-ti-sec">{po.name}</span>
                    {po.description ? (
                      <span className="ui-body-text !font-normal !text-slate-600 dark:!text-slate-300"> — {po.description}</span>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
