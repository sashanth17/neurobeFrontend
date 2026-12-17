import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Loader2, Sliders } from "lucide-react";
import Models from "@/imports/models.import";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface DeptBatchKLevelCardProps {
  selectedDeptIds: (number | string)[] | undefined;
  selectedCourseIds?: (number | string)[] | undefined;
  selectedInstanceIds?: (number | string)[] | undefined;
}

const K_CODES = ["K1", "K2", "K3", "K4", "K5", "K6"];
const K_COLORS = ["#0ea5e9", "#2563eb", "#6366f1", "#8b5cf6", "#ec4899", "#f59e0b"];

export default function DeptBatchKLevelCard({
  selectedDeptIds,
  selectedCourseIds,
  selectedInstanceIds,
}: DeptBatchKLevelCardProps) {
  const [mode, setMode] = useState<"cia" | "mcq">("cia");
  const [threshold, setThreshold] = useState<number>(50);
  const [draft, setDraft] = useState("50");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    setDraft(String(threshold));
  }, [threshold]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.department
      .analytics_batch_k_level(selectedDeptIds, threshold, selectedCourseIds, selectedInstanceIds)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch batch K-level analytics", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDeptIds, threshold, selectedCourseIds, selectedInstanceIds]);

  const applyThreshold = (val: string) => {
    const num = Number(val);
    if (!Number.isNaN(num)) {
      setThreshold(Math.max(0, Math.min(100, Math.round(num))));
    }
  };

  const active = data?.[mode] || { has_data: false, batches: [] };
  const batches = active.batches || [];
  const categories = useMemo(() => batches.map((b: any) => b.batch_name), [batches]);
  const series = useMemo(
    () =>
      K_CODES.map((k) => ({
        name: k,
        data: batches.map((b: any) => b.k_levels?.[k]?.eligible_count || 0),
      })),
    [batches]
  );

  const chartOptions: any = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
      colors: K_COLORS,
      plotOptions: { bar: { borderRadius: 2, columnWidth: "72%" } },
      dataLabels: { enabled: false },
      xaxis: { categories, labels: { style: { fontSize: "10px", fontWeight: 600, colors: "#64748b" } } },
      yaxis: { labels: { style: { fontSize: "9px", colors: "#64748b" } }, min: 0, forceNiceScale: true },
      legend: { position: "bottom", fontSize: "9px", markers: { width: 8, height: 8 }, itemMargin: { horizontal: 4, vertical: 0 } },
      grid: { borderColor: "#f1f5f9" },
      tooltip: {
        y: {
          formatter: (val: number, { seriesIndex, dataPointIndex }: any) => {
            const k = K_CODES[seriesIndex];
            const item = batches[dataPointIndex]?.k_levels?.[k];
            if (!item) return `${val} students`;
            return `${val}/${item.total_students} eligible (${item.eligible_pct}%)`;
          },
        },
      },
    }),
    [categories, batches]
  );

  return (
    <div className="ui-card !p-3.5 flex flex-col justify-between h-full min-h-[290px]">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
          Batch-Wise K-Level
        </h3>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
            <button
              type="button"
              onClick={() => setMode("cia")}
              className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                mode === "cia" ? "bg-[#2E24F6] text-white" : "text-slate-500"
              }`}
            >
              CIA
            </button>
            <button
              type="button"
              onClick={() => setMode("mcq")}
              className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                mode === "mcq" ? "bg-[#6E33F9] text-white" : "text-slate-500"
              }`}
            >
              MCQ
            </button>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1.5 py-0.5">
            <Sliders className="w-3 h-3 text-sky-600" />
            <input
              type="number"
              min={0}
              max={100}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => applyThreshold(draft)}
              onKeyDown={(e) => {
                if (e.key === "Enter") applyThreshold(draft);
              }}
              aria-label="Batch K-Level Threshold"
              className="w-9 bg-transparent text-[11px] font-bold text-slate-800 dark:text-slate-100 text-right focus:outline-none"
            />
            <span className="text-[10px] font-bold text-slate-500">%</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1">
        <span>Eligible ≥ {threshold}%</span>
        <div className="flex items-center gap-1">
          {[40, 50, 60, 75].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setThreshold(p)}
              className={`px-1 py-0.5 rounded text-[9px] font-bold cursor-pointer ${
                threshold === p ? "bg-[#2E24F6] text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-500"
              }`}
            >
              {p}%
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-[195px] flex items-center justify-center">
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-[#2E24F6]" />
        ) : active.has_data ? (
          <div className="w-full h-full">
            <ReactApexChart key={`batch-k-${mode}`} options={chartOptions} series={series} type="bar" height={205} />
          </div>
        ) : (
          <p className="text-[11px] text-slate-400 font-medium">No batch {mode.toUpperCase()} K-level data</p>
        )}
      </div>
    </div>
  );
}
