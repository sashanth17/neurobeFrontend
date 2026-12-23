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
      colors: ["#345df0"],
      fill: { opacity: 1 },
      plotOptions: {
        bar: {
          borderRadius: 6,
          borderRadiusApplication: "end",
          columnWidth: "36%",
          dataLabels: { position: "top" },
        },
      },
      dataLabels: {
        enabled: true,
        offsetY: -14,
        style: { fontSize: "9px", fontWeight: 700, colors: ["#334155"] },
      },
      xaxis: {
        categories,
        axisBorder: { show: true, color: "rgba(15, 23, 42, 0.3)", height: 1 },
        axisTicks: { show: true, color: "rgba(15, 23, 42, 0.2)" },
        labels: { style: { fontSize: "9px", fontWeight: 600, colors: "#64748b" } },
      },
      yaxis: {
        axisBorder: { show: true, color: "rgba(15, 23, 42, 0.3)", width: 1 },
        axisTicks: { show: true, color: "rgba(15, 23, 42, 0.2)" },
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
    <div className="ui-card flex flex-col justify-between h-full min-h-[385px]">
      <div className="ui-card-header !pb-2.5 mb-2.5">
        <h3 className="section-ti truncate">
          K-Level Distribution (CIA)
        </h3>
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 flex-shrink-0">
          <Sliders className="w-3.5 h-3.5 text-color2" />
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
            className="w-10 bg-transparent text-xs font-bold text-slate-800 dark:text-slate-100 text-right focus:outline-none"
          />
          <span className="text-xs font-semibold text-slate-500">%</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2 flex-shrink-0">
        <span className="ui-muted-text">Eligible students scoring ≥ {threshold}%</span>
        <div className="ui-tab-bar-in !flex-nowrap !gap-0.5 !p-0.5">
          {[40, 50, 60, 75].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => onThresholdChange(preset)}
              className={`ui-tab-pill cursor-pointer !px-2 !py-0.5 !text-[11px] ${
                threshold === preset ? "ui-tab-pill-active" : "ui-tab-pill-idle"
              }`}
            >
              <span>{preset}%</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-[260px] flex items-center justify-center">
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-[#003d8e]" />
        ) : data?.has_data ? (
          <div className="w-full h-full">
            <ReactApexChart options={chartOptions} series={series} type="bar" height={265} />
          </div>
        ) : (
          <p className="no-content-text">No CIA K-level data for selection</p>
        )}
      </div>
    </div>
  );
}
