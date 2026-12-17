import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Loader2, Sliders } from "lucide-react";
import Models from "@/imports/models.import";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface DeptMcqKLevelCardProps {
  selectedDeptIds: (number | string)[] | undefined;
  selectedCourseIds?: (number | string)[] | undefined;
  selectedInstanceIds?: (number | string)[] | undefined;
  threshold: number;
  onThresholdChange: (next: number) => void;
}

const K_CODES = ["K1", "K2", "K3", "K4", "K5", "K6"];
const K_COLORS = ["#8b5cf6", "#a855f7", "#ec4899", "#f43f5e", "#f59e0b", "#10b981"];

export default function DeptMcqKLevelCard({
  selectedDeptIds,
  selectedCourseIds,
  selectedInstanceIds,
  threshold,
  onThresholdChange,
}: DeptMcqKLevelCardProps) {
  const [draft, setDraft] = useState(String(threshold));
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    setDraft(String(threshold));
  }, [threshold]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.department
      .analytics_mcq_k_level(selectedDeptIds, threshold, selectedCourseIds, selectedInstanceIds)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch dept MCQ K-level", err);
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
      onThresholdChange(Math.max(0, Math.min(100, Math.round(num))));
    }
  };

  const departments = data?.departments || [];
  const categories = useMemo(
    () => departments.map((d: any) => d.department_name),
    [departments]
  );

  const series = useMemo(
    () =>
      K_CODES.map((k) => ({
        name: k,
        data: departments.map((d: any) => d.k_levels?.[k]?.eligible_count || 0),
      })),
    [departments]
  );

  const chartOptions: any = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
      colors: K_COLORS,
      plotOptions: { bar: { borderRadius: 2, columnWidth: "72%" } },
      dataLabels: { enabled: false },
      xaxis: {
        categories,
        labels: {
          rotate: 0,
          trim: true,
          maxHeight: 42,
          formatter: (v: string) =>
            typeof v === "string" && v.length > 18 ? `${v.slice(0, 16)}…` : v,
          style: { fontSize: "10px", fontWeight: 600, colors: "#64748b" },
        },
      },
      yaxis: { labels: { style: { fontSize: "9px", colors: "#64748b" } }, min: 0, forceNiceScale: true },
      legend: {
        position: "bottom",
        fontSize: "10px",
        markers: { width: 8, height: 8 },
        itemMargin: { horizontal: 6, vertical: 2 },
      },
      grid: { borderColor: "#f1f5f9", padding: { top: 4, bottom: 0, left: 10, right: 8 } },
      tooltip: {
        x: {
          formatter: (val: string, opts: any) =>
            departments[opts?.dataPointIndex]?.department_name || val,
        },
        y: {
          formatter: (val: number, { seriesIndex, dataPointIndex }: any) => {
            const k = K_CODES[seriesIndex];
            const item = departments[dataPointIndex]?.k_levels?.[k];
            if (!item) return `${val} students`;
            return `${val}/${item.total_students} eligible (${item.eligible_pct}%)`;
          },
        },
      },
    }),
    [categories, departments]
  );

  return (
    <div className="ui-card !p-3.5 flex flex-col h-full min-h-[300px]">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
          MCQ K-Level by Department
        </h3>
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-1.5 py-0.5 flex-shrink-0">
          <Sliders className="w-3 h-3 text-violet-600" />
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
            aria-label="Dept MCQ K-Level Threshold"
            className="w-10 bg-transparent text-[11px] font-bold text-slate-800 dark:text-slate-100 text-right focus:outline-none"
          />
          <span className="text-[10px] font-bold text-slate-500">%</span>
        </div>
      </div>

      <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 mb-1.5">
        <span>Eligible ≥ {threshold}%</span>
        <div className="flex items-center gap-1">
          {[40, 50, 60, 75].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onThresholdChange(p)}
              className={`px-1 py-0.5 rounded text-[9px] font-bold cursor-pointer transition ${
                threshold === p
                  ? "bg-violet-600 text-white"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800"
              }`}
            >
              {p}%
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-[210px] flex items-center justify-center">
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-violet-600" />
        ) : data?.has_data ? (
          <div className="w-full h-full">
            <ReactApexChart options={chartOptions} series={series} type="bar" height={215} />
          </div>
        ) : (
          <p className="text-[11px] text-slate-400 font-medium">No MCQ K-level data for selection</p>
        )}
      </div>
    </div>
  );
}
