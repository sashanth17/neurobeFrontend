import React, { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import { Download, Grid3X3, Info, Loader2, Users } from "lucide-react";
import Models from "@/imports/models.import";
import StyledSelect from "@/components/academic-admin/StyledSelect";

const cellColor = (pct?: number) => {
  if (pct === undefined || pct === null) return "bg-slate-50 dark:bg-slate-900/40 text-slate-300";
  if (pct >= 70) return "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold";
  if (pct >= 50) return "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-semibold";
  return "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-semibold";
};

export default function DepartmentPoAttainmentMatrix() {
  const [selectedBatchId, setSelectedBatchId] = useState<number | string | undefined>(undefined);
  const [selectedDeptId, setSelectedDeptId] = useState<number | string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.department
      .analytics_batch_po_attainment(selectedBatchId, selectedDeptId)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        if (selectedBatchId === undefined && res?.active_batch_id != null) {
          setSelectedBatchId(res.active_batch_id);
        }
        if (selectedDeptId === undefined && res?.active_department_id != null) {
          setSelectedDeptId(res.active_department_id);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch batch PO attainment", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedBatchId, selectedDeptId]);

  const batches: Array<{ batch_id: number; batch_name: string }> = data?.batches || [];
  const departments: Array<{ department_id: number; department_name: string }> = data?.departments || [];
  const poDefs: Array<{ po_code: string; name: string; description: string }> = data?.po_definitions || [];
  const courses: any[] = data?.courses || [];
  const averageRow: Record<string, { level: number; percentage: number } | null> = data?.average_row || {};

  const handleExportExcel = () => {
    if (!poDefs.length) return;
    const activeBatch = batches.find((b) => String(b.batch_id) === String(selectedBatchId ?? data?.active_batch_id));
    const activeDept = departments.find((d) => String(d.department_id) === String(selectedDeptId ?? data?.active_department_id));

    const rows = courses.map((c) => {
      const row: Record<string, any> = {
        "Course Code": c.course_code,
        "Course Name": c.course_name,
        "Enrolled Students": c.enrolled_student_count,
      };
      poDefs.forEach((po) => {
        const cell = c.po_values?.[po.po_code];
        row[po.po_code] = cell ? `${cell.level} (${cell.percentage}%)` : "-";
      });
      return row;
    });

    const avgExcelRow: Record<string, any> = {
      "Course Code": "AVERAGE",
      "Course Name": "Average of All Courses",
      "Enrolled Students": data?.student_count ?? "",
    };
    poDefs.forEach((po) => {
      const cell = averageRow[po.po_code];
      avgExcelRow[po.po_code] = cell ? `${cell.level} (${cell.percentage}%)` : "-";
    });
    rows.push(avgExcelRow);

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "PO Attainment");

    const defRows = poDefs.map((po) => ({
      "PO Code": po.po_code,
      "Name": po.name,
      "Description": po.description,
    }));
    const wsDefs = XLSX.utils.json_to_sheet(defRows);
    XLSX.utils.book_append_sheet(wb, wsDefs, "PO Definitions");

    const safeBatch = (activeBatch?.batch_name || "Batch").replace(/[^a-zA-Z0-9_-]/g, "_");
    const safeDept = (activeDept?.department_name || "Dept").replace(/[^a-zA-Z0-9_-]/g, "_");
    XLSX.writeFile(wb, `PO_Attainment_${safeDept}_${safeBatch}.xlsx`);
  };

  return (
    <div className="space-y-4">
      {/* Control Bar: Single Batch + Single Department + Export Excel */}
      <div className="ui-card !p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Grid3X3 className="w-4 h-4 text-[#2E24F6] flex-shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 truncate">
              Batch-Wise Department PO Attainment
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Student-averaged PO1–PO12 attainment across all enrolled courses for a batch &amp; department
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500">Batch:</span>
            <StyledSelect
              value={selectedBatchId ?? data?.active_batch_id ?? ""}
              onChange={(e: any) => setSelectedBatchId(Number(e.target.value))}
              className="ui-select !h-8 !py-1 !text-xs min-w-[160px]"
            >
              {batches.length === 0 ? (
                <option value="">No Batches</option>
              ) : (
                batches.map((b) => (
                  <option key={b.batch_id} value={b.batch_id}>
                    {b.batch_name}
                  </option>
                ))
              )}
            </StyledSelect>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500">Department:</span>
            <StyledSelect
              value={selectedDeptId ?? data?.active_department_id ?? ""}
              onChange={(e: any) => setSelectedDeptId(Number(e.target.value))}
              className="ui-select !h-8 !py-1 !text-xs min-w-[180px]"
            >
              {departments.length === 0 ? (
                <option value="">No Departments</option>
              ) : (
                departments.map((d) => (
                  <option key={d.department_id} value={d.department_id}>
                    {d.department_name}
                  </option>
                ))
              )}
            </StyledSelect>
          </div>

          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-[#2E24F6] dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
            <Users className="w-3.5 h-3.5" />
            {data?.student_count ?? 0} Students
          </span>

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={loading || courses.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-3 py-1.5 text-xs font-bold shadow-xs transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* Matrix Table */}
      <div className="ui-card !p-4 space-y-4">
        {loading ? (
          <div className="flex items-center justify-center py-14">
            <Loader2 className="w-6 h-6 animate-spin text-[#2E24F6]" />
          </div>
        ) : courses.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400">
            No enrolled courses found for the selected batch and department.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-slate-800">
              <table className="w-full text-center border-collapse text-[11px]">
                <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="py-2.5 px-3 text-left font-bold text-slate-700 dark:text-slate-200 min-w-[200px] sticky left-0 bg-slate-50 dark:bg-slate-900 z-10">
                      Course
                    </th>
                    <th className="py-2.5 px-2 font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      Enrolled
                    </th>
                    {poDefs.map((po) => (
                      <th
                        key={po.po_code}
                        title={`${po.po_code}: ${po.name}${po.description ? ` — ${po.description}` : ""}`}
                        className="py-2.5 px-2 font-bold text-slate-700 dark:text-slate-200 min-w-[66px]"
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
                  {courses.map((c) => (
                    <tr key={c.course_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2 px-3 text-left sticky left-0 bg-white dark:bg-slate-950 z-10 border-r border-slate-100 dark:border-slate-800">
                        <div className="font-mono font-bold text-[10px] text-[#2E24F6]">
                          {c.course_code}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 truncate max-w-[190px]">
                          {c.course_name}
                        </div>
                      </td>
                      <td className="py-2 px-2 font-bold text-slate-600 dark:text-slate-300 border-r border-slate-100 dark:border-slate-800">
                        {c.enrolled_student_count}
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

                  {/* Final Row: Whole Average of All Courses */}
                  <tr className="bg-indigo-50/70 dark:bg-indigo-950/30 border-t-2 border-indigo-200 dark:border-indigo-800 font-extrabold">
                    <td
                      colSpan={2}
                      className="py-2.5 px-3 text-left sticky left-0 bg-indigo-50/90 dark:bg-indigo-950/80 z-10 border-r border-indigo-200 dark:border-indigo-800 text-[#2E24F6] dark:text-indigo-300"
                    >
                      Average of All Courses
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
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
