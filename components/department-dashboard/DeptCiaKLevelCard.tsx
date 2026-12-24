import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Loader2, Sliders } from "lucide-react";
import Models from "@/imports/models.import";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface DeptCiaKLevelCardProps {
  selectedDeptIds: (number | string)[] | undefined;
  selectedCourseIds?: (number | string)[] | undefined;
  selectedInstanceIds?: (number | string)[] | undefined;
  threshold: number;
  onThresholdChange: (next: number) => void;
}

const K_CODES = ["K1", "K2", "K3", "K4", "K5", "K6"];
const K_COLORS = ["#345df0", "#2ac661", "#7a38e0", "#ff9517", "#2fbdbd", "#ee433d"];

export default function DeptCiaKLevelCard({
  selectedDeptIds,
  selectedCourseIds,
  selectedInstanceIds,
  threshold,
  onThresholdChange,
}: DeptCiaKLevelCardProps) {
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
      .analytics_cia_k_level(selectedDeptIds, threshold, selectedCourseIds, selectedInstanceIds)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch dept CIA K-level", err);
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
      fill: { opacity: 1 },
      stroke: { show: true, width: 4, colors: ["transparent"] },
      plotOptions: {
        bar: {
          borderRadius: 6,
          borderRadiusApplication: "end",
          columnWidth: "56%",
        },
      },
      dataLabels: { enabled: false },
      xaxis: {
        categories,
        axisBorder: { show: true, color: "rgba(15, 23, 42, 0.3)", height: 1 },
        axisTicks: { show: true, color: "rgba(15, 23, 42, 0.2)" },
        labels: {
          rotate: 0,
          trim: true,
          maxHeight: 42,
          formatter: (v: string) =>
            typeof v === "string" && v.length > 18 ? `${v.slice(0, 16)}…` : v,
          style: { fontSize: "10px", fontWeight: 600, colors: "#64748b" },
        },
      },
      yaxis: {
        axisBorder: { show: true, color: "rgba(15, 23, 42, 0.3)", width: 1 },
        axisTicks: { show: true, color: "rgba(15, 23, 42, 0.2)" },
        labels: { style: { fontSize: "9px", colors: "#64748b" } },
        min: 0,
        forceNiceScale: true,
      },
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
    <div className="ui-card flex flex-col justify-between h-full min-h-[385px]">
      <div className="ui-card-header !pb-2.5 mb-2.5">
        <h3 className="section-ti truncate">
          CIA K-Level by Department
        </h3>
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 flex-shrink-0">
          <Sliders className="w-3.5 h-3.5 text-color2" />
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
            aria-label="Dept CIA K-Level Threshold"
            className="w-10 bg-transparent text-xs font-bold text-slate-800 dark:text-slate-100 text-right focus:outline-none"
          />
          <span className="text-xs font-semibold text-slate-500">%</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
        <span className="ui-muted-text">Eligible ≥ {threshold}%</span>
        <div className="ui-tab-bar-in !flex-nowrap !gap-0.5 !p-0.5">
          {[40, 50, 60, 75].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onThresholdChange(p)}
              className={`ui-tab-pill cursor-pointer !px-2 !py-0.5 !text-[11px] ${
                threshold === p ? "ui-tab-pill-active" : "ui-tab-pill-idle"
              }`}
            >
              <span>{p}%</span>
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
