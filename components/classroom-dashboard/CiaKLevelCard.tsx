import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Loader2, Sliders } from "lucide-react";
import Models from "@/imports/models.import";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface CiaKLevelCardProps {
  instanceId: string | number;
  selectedCiaIds: (number | string)[] | undefined;
  threshold: number;
  onThresholdChange: (nextThreshold: number) => void;
}

export default function CiaKLevelCard({
  instanceId,
  selectedCiaIds,
  threshold,
  onThresholdChange,
}: CiaKLevelCardProps) {
  const [draftThreshold, setDraftThreshold] = useState<string>(String(threshold));
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    setDraftThreshold(String(threshold));
  }, [threshold]);

  useEffect(() => {
    if (!instanceId) return;
    let cancelled = false;
    setLoading(true);
    Models.course_instance
      .getCiaKLevel(instanceId, selectedCiaIds, threshold)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch CIA K-level distribution", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [instanceId, selectedCiaIds, threshold]);

  const applyThreshold = (val: string) => {
    const num = Number(val);
    if (!Number.isNaN(num)) {
      const clamped = Math.max(0, Math.min(100, Math.round(num)));
      onThresholdChange(clamped);
    }
  };

  const dist = data?.distribution || [];
  const categories = useMemo(() => dist.map((d: any) => d.level), [dist]);
  const series = useMemo(
    () => [
      {
        name: `Eligible (>= ${threshold}%)`,
        data: dist.map((d: any) => d.eligible_count || 0),
      },
    ],
    [dist, threshold]
  );

  const chartOptions: any = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
      colors: ["#0ea5e9"],
      plotOptions: {
        bar: { borderRadius: 4, columnWidth: "52%", dataLabels: { position: "top" } },
      },
      dataLabels: {
        enabled: true,
        offsetY: -14,
        style: { fontSize: "9px", fontWeight: 700, colors: ["#334155"] },
      },
      xaxis: {
        categories,
        labels: { style: { fontSize: "9px", fontWeight: 600, colors: "#64748b" } },
      },
      yaxis: {
        labels: { style: { fontSize: "9px", colors: "#64748b" } },
        min: 0,
        forceNiceScale: true,
      },
      grid: { borderColor: "#f1f5f9", padding: { top: -4, bottom: -6, left: 4, right: 4 } },
      tooltip: {
        y: {
          formatter: (val: number, { dataPointIndex }: any) => {
            const item = dist[dataPointIndex];
            if (!item) return `${val} students`;
            return `${val}/${item.total_students} students (${item.eligible_pct}%) • Avg ${item.avg_score_pct}%`;
          },
        },
      },
    }),
    [categories, dist]
  );

  return (
    <div className="ui-card !p-3.5 flex flex-col justify-between h-full min-h-[300px]">
      <div className="flex items-center justify-between gap-2 mb-2">
        <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
          K-Level Distribution (CIA)
        </h3>
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1.5 py-0.5 flex-shrink-0">
          <Sliders className="w-3 h-3 text-sky-600" />
          <input
            type="number"
            min={0}
            max={100}
            value={draftThreshold}
            onChange={(e) => setDraftThreshold(e.target.value)}
            onBlur={() => applyThreshold(draftThreshold)}
            onKeyDown={(e) => {
              if (e.key === "Enter") applyThreshold(draftThreshold);
            }}
            aria-label="CIA K-Level Threshold Percentage"
            className="w-10 bg-transparent text-[11px] font-bold text-slate-800 dark:text-slate-100 text-right focus:outline-none"
          />
          <span className="text-[10px] font-bold text-slate-500">%</span>
        </div>
      </div>

      <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 mb-1 flex-shrink-0">
        <span>Eligible students scoring ≥ {threshold}%</span>
        <div className="flex items-center gap-1">
          {[40, 50, 60, 75].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => onThresholdChange(preset)}
              className={`px-1 py-0.5 rounded text-[9px] font-bold cursor-pointer transition ${
                threshold === preset
                  ? "bg-sky-600 text-white"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800"
              }`}
            >
              {preset}%
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-[180px] flex items-center justify-center">
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
        ) : data?.has_data ? (
          <div className="w-full h-full">
            <ReactApexChart options={chartOptions} series={series} type="bar" height={185} />
          </div>
        ) : (
          <p className="text-[11px] text-slate-400 font-medium">No CIA K-level data for selection</p>
        )}
      </div>
    </div>
  );
}
