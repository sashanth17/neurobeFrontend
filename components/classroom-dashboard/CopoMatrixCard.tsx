import React, { useEffect, useMemo, useState } from "react";
import { Grid3X3, Loader2, Info } from "lucide-react";
import Models from "@/imports/models.import";

interface CopoMatrixCardProps {
  instanceId: string | number;
  selectedCiaIds: (number | string)[] | undefined;
}

export default function CopoMatrixCard({
  instanceId,
  selectedCiaIds,
}: CopoMatrixCardProps) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!instanceId) return;
    let cancelled = false;
    setLoading(true);
    Models.course_instance
      .getCopoAttainment(instanceId, selectedCiaIds)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch CO-PO attainment", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [instanceId, selectedCiaIds]);

  const poColumns: string[] = useMemo(
    () => data?.po_columns || Array.from({ length: 12 }, (_, i) => `PO${i + 1}`),
    [data]
  );

  const poAttainmentsMap = useMemo(() => {
    const map: Record<string, any> = {};
    (data?.po_attainments || []).forEach((p: any) => {
      map[p.po] = p;
    });
    return map;
  }, [data]);

  const matrix = data?.matrix || [];

  return (
    <div className="ui-card !p-3.5 flex flex-col h-full min-h-[250px] max-h-[340px]">
      <div className="flex items-center justify-between gap-2 mb-2.5 flex-shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <Grid3X3 className="w-3.5 h-3.5 text-[#2E24F6] flex-shrink-0" />
          <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
            CO-PO Attainment Matrix
          </h3>
        </div>
        {data?.has_data && data?.average_po_level != null ? (
          <span className="ui-badge-success !text-[10px] !py-0.5 !px-1.5 flex-shrink-0">
            PO Avg: {data.average_po_level}/3.0 ({data.average_po_percentage}%)
          </span>
        ) : (
          <span className="ui-badge-code !text-[10px] !py-0.5 !px-1.5 flex-shrink-0">
            No Matrix Data
          </span>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-auto rounded-lg border border-slate-200/80 dark:border-slate-800">
        {loading ? (
          <div className="h-full flex items-center justify-center py-6">
            <Loader2 className="w-5 h-5 animate-spin text-[#2E24F6]" />
          </div>
        ) : data?.has_data && matrix.length > 0 ? (
          <table className="w-full text-center border-collapse text-[10px]">
            <thead className="bg-slate-50 dark:bg-slate-900 sticky top-0 z-10 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="py-1 px-2 text-left font-bold text-slate-600 dark:text-slate-300">CO</th>
                <th className="py-1 px-1.5 font-bold text-slate-600 dark:text-slate-300">CO %</th>
                {poColumns.map((po) => (
                  <th key={po} className="py-1 px-1.5 font-bold text-slate-600 dark:text-slate-300">
                    {po}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {matrix.map((row: any) => (
                <tr key={row.co} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-1 px-2 text-left font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {row.co}
                  </td>
                  <td className="py-1 px-1.5 font-bold text-[#2E24F6] dark:text-indigo-400">
                    {row.co_percentage}%
                  </td>
                  {poColumns.map((po) => {
                    const attVal = row.attainments?.[po] || 0;
                    let cls = "text-slate-300 dark:text-slate-600";
                    if (attVal >= 2.0) {
                      cls = "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-bold";
                    } else if (attVal >= 1.5) {
                      cls = "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 font-semibold";
                    } else if (attVal > 0) {
                      cls = "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 font-medium";
                    }
                    return (
                      <td key={po} className={`py-1 px-1 ${cls}`}>
                        {attVal > 0 ? attVal.toFixed(2) : "-"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50/90 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-700 font-bold">
              <tr>
                <td colSpan={2} className="py-1 px-2 text-left text-slate-700 dark:text-slate-300">
                  PO Level
                </td>
                {poColumns.map((po) => {
                  const p = poAttainmentsMap[po];
                  return (
                    <td key={po} className="py-1 px-1 text-[#2E24F6] dark:text-indigo-400">
                      {p?.level != null ? p.level.toFixed(2) : "—"}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        ) : (
          <div className="h-full flex flex-col items-center justify-center py-6 text-slate-400">
            <Info className="w-5 h-5 mb-1 opacity-60" />
            <p className="text-[11px] font-medium">No CO-PO attainment data for selected CIA tests</p>
          </div>
        )}
      </div>
    </div>
  );
}
