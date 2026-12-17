import React, { useEffect, useState } from "react";
import { Grid3X3, Info, Loader2 } from "lucide-react";
import Models from "@/imports/models.import";
import StyledSelect from "@/components/academic-admin/StyledSelect";

type ScopeOption = "live" | "overall" | "average";

const cellColor = (pct?: number) => {
  if (pct === undefined || pct === null) return "bg-slate-50 dark:bg-slate-900/40 text-slate-300";
  if (pct >= 70) return "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold";
  if (pct >= 50) return "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-semibold";
  return "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-semibold";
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
    <div className="ui-card !p-4 flex flex-col space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Grid3X3 className="w-4 h-4 text-[#2E24F6] flex-shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
              Program Outcome (PO1–PO12) Attainment Matrix
            </h3>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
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
          <Loader2 className="w-5 h-5 animate-spin text-[#2E24F6]" />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800">
            <table className="w-full text-center border-collapse text-[11px]">
              <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="py-2 px-3 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[170px] sticky left-0 bg-slate-50 dark:bg-slate-900 z-10">
                    Course
                  </th>
                  {poDefs.map((po) => (
                    <th
                      key={po.po_code}
                      title={`${po.po_code}: ${po.name}${po.description ? ` — ${po.description}` : ""}`}
                      className="py-2 px-2 font-bold text-slate-700 dark:text-slate-200 min-w-[64px]"
                    >
                      <div className="leading-tight">{po.po_code}</div>
                      <div className="text-[9px] font-normal text-slate-400 truncate max-w-[74px] mx-auto">
                        {po.name}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {scope !== "average" &&
                  courses.map((c) => (
                    <tr key={c.course_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2 px-3 text-left sticky left-0 bg-white dark:bg-slate-950 z-10 border-r border-slate-100 dark:border-slate-800">
                        <div className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                          <span className="font-mono text-[10px] text-[#2E24F6]">{c.course_code}</span>
                          {c.is_archived && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                              Archived
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate max-w-[180px]">
                          {c.course_name}
                        </div>
                      </td>
                      {poDefs.map((po) => {
                        const cell = c.po_values?.[po.po_code];
                        return (
                          <td
                            key={po.po_code}
                            className={`py-2 px-1.5 border-r border-slate-100/70 dark:border-slate-800/70 ${cellColor(
                              cell?.percentage
                            )}`}
                          >
                            {cell ? (
                              <div>
                                <div>{cell.level}</div>
                                <div className="text-[9px] opacity-80">{cell.percentage}%</div>
                              </div>
                            ) : (
                              "—"
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}

                {/* Final Row: Average of All Courses */}
                <tr className="bg-indigo-50/60 dark:bg-indigo-950/30 border-t-2 border-indigo-200 dark:border-indigo-800 font-extrabold">
                  <td className="py-2.5 px-3 text-left sticky left-0 bg-indigo-50/90 dark:bg-indigo-950/80 z-10 border-r border-indigo-200 dark:border-indigo-800 text-[#2E24F6] dark:text-indigo-300">
                    Average of Courses
                  </td>
                  {poDefs.map((po) => {
                    const cell = averageRow[po.po_code];
                    return (
                      <td
                        key={po.po_code}
                        className="py-2.5 px-1.5 border-r border-indigo-100 dark:border-indigo-900 text-[#2E24F6] dark:text-indigo-300"
                      >
                        {cell ? (
                          <div>
                            <div>{cell.level}</div>
                            <div className="text-[9px] font-semibold">{cell.percentage}%</div>
                          </div>
                        ) : (
                          "—"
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
            <div className="rounded-xl bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800 p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                <Info className="w-3.5 h-3.5 text-[#2E24F6]" />
                <span>PO Definitions (NBA PO1 – PO12)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 text-[10px]">
                {poDefs.map((po) => (
                  <div key={po.po_code} className="leading-snug text-slate-600 dark:text-slate-300">
                    <span className="font-mono font-extrabold text-[#2E24F6] dark:text-indigo-400">
                      {po.po_code}:
                    </span>{" "}
                    <span className="font-semibold text-slate-800 dark:text-slate-100">{po.name}</span>
                    {po.description ? (
                      <span className="text-slate-500 dark:text-slate-400"> — {po.description}</span>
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
