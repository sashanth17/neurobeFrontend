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
    <div className="ui-card flex flex-col h-full min-h-[360px]">
      <div className="ui-card-header mb-3 flex-shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="ui-icon-badge shrink-0">
            <Grid3X3 />
          </div>
          <h3 className="section-ti truncate">
            CO-PO Attainment Matrix
          </h3>
        </div>
        {data?.has_data && data?.average_po_level != null ? (
          <span className="ui-badge-success flex-shrink-0">
            PO Avg: {data.average_po_level}/3.0 ({data.average_po_percentage}%)
          </span>
        ) : (
          <span className="ui-badge-code flex-shrink-0">
            No Matrix Data
          </span>
        )}
      </div>

      <div className="flex-1 overflow-x-auto">
        {loading ? (
          <div className="h-full flex items-center justify-center py-6">
            <Loader2 className="w-5 h-5 animate-spin text-[#003d8e]" />
          </div>
        ) : data?.has_data && matrix.length > 0 ? (
          <table className="ui-table !mt-0">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 whitespace-nowrap">CO</th>
                <th className="text-center whitespace-nowrap">CO %</th>
                {poColumns.map((po) => (
                  <th key={po} className="text-center whitespace-nowrap !px-2">
                    {po}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.map((row: any) => (
                <tr key={row.co} className="group">
                  <td className="sticky left-0 z-10 bg-white font-bold text-[#082A56] whitespace-nowrap transition-colors group-hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-100 dark:group-hover:bg-slate-800/40">
                    {row.co}
                  </td>
                  <td className="text-center !px-2">
                    <span className="inline-flex min-w-[46px] items-center justify-center rounded-md bg-[#eef5ff] px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-[#003d8e] ring-1 ring-inset ring-[#cfe0f8]/90 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-800/60">
                      {row.co_percentage}%
                    </span>
                  </td>
                  {poColumns.map((po) => {
                    const attVal = row.attainments?.[po] || 0;
                    let levelCls = "ui-level-none";
                    if (attVal >= 2.0) {
                      levelCls = "ui-level-high";
                    } else if (attVal >= 1.5) {
                      levelCls = "ui-level-mid";
                    } else if (attVal > 0) {
                      levelCls = "ui-level-low";
                    }
                    return (
                      <td key={po} className="text-center !py-2.5 !px-1.5">
                        <span className={`ui-level-circle ${levelCls}`}>
                          {attVal > 0 ? attVal.toFixed(2) : "-"}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50/90 dark:bg-slate-900/90 font-bold">
              <tr>
                <td
                  colSpan={2}
                  className="py-2.5 px-3 text-left text-xs font-bold text-[#082A56] dark:text-slate-300 border-t border-slate-200 dark:border-slate-700"
                >
                  PO Level
                </td>
                {poColumns.map((po) => {
                  const p = poAttainmentsMap[po];
                  return (
                    <td
                      key={po}
                      className="py-2.5 px-1.5 text-center text-xs font-bold tabular-nums text-[#003d8e] dark:text-indigo-400 border-t border-slate-200 dark:border-slate-700"
                    >
                      {p?.level != null ? p.level.toFixed(2) : "—"}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        ) : (
          <div className="ui-empty-state h-full !py-6 !border-0">
            <Info className="w-5 h-5 mb-1 text-slate-400 opacity-60" />
            <p className="no-content-text">No CO-PO attainment data for selected CIA tests</p>
          </div>
        )}
      </div>
    </div>
  );
}
