import React, { useMemo } from "react";
import dynamic from "next/dynamic";
import { BarChart3 } from "lucide-react";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

export interface ThreeStickItem {
  test_name: string;
  test_code?: string;
  top_mark: number;
  avg_mark: number;
  my_mark: number;
  has_my_mark?: boolean;
  max_marks?: number;
}

interface StudentCourseThreeStickChartProps {
  title: string;
  subtitle: string;
  items: ThreeStickItem[];
  unitLabel?: string;
  emptyMessage?: string;
}

const getMyMarkColor = (my: number, avg: number, top: number): string => {
  if (top > 0 && my >= top) return "#10B981"; // Green: top
  if (my >= avg) return "#F59E0B"; // Yellow/Amber: >= avg & < top
  return "#EF4444"; // Red: below avg
};

export default function StudentCourseThreeStickChart({
  title,
  subtitle,
  items,
  unitLabel = "Marks",
  emptyMessage = "No assessment data available yet.",
}: StudentCourseThreeStickChartProps) {
  const categories = useMemo(
    () => items.map((i) => i.test_name || i.test_code || "Test"),
    [items]
  );

  const myMarkColors = useMemo(
    () => items.map((i) => getMyMarkColor(i.my_mark, i.avg_mark, i.top_mark)),
    [items]
  );

  const series = useMemo(
    () => [
      {
        name: "Top Mark",
        data: items.map((i) => i.top_mark),
      },
      {
        name: "Avg Mark",
        data: items.map((i) => i.avg_mark),
      },
      {
        name: "My Mark",
        data: items.map((i) => i.my_mark),
      },
    ],
    [items]
  );

  const chartOptions: any = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
      colors: [
        "#6366F1",
        "#94A3B8",
        ({ dataPointIndex }: any) => myMarkColors[dataPointIndex] || "#EF4444",
      ],
      plotOptions: {
        bar: { borderRadius: 4, columnWidth: "58%", dataLabels: { position: "top" } },
      },
      dataLabels: {
        enabled: true,
        offsetY: -14,
        style: { fontSize: "9px", fontWeight: 700, colors: ["#334155"] },
      },
      xaxis: {
        categories,
        labels: { style: { fontSize: "10px", fontWeight: 600, colors: "#64748b" } },
      },
      yaxis: {
        title: { text: unitLabel, style: { fontSize: "10px", color: "#64748b" } },
        labels: { style: { fontSize: "10px", colors: "#64748b" } },
        min: 0,
        forceNiceScale: true,
      },
      legend: {
        position: "top",
        horizontalAlign: "right",
        fontSize: "10px",
      },
      grid: { borderColor: "#f1f5f9" },
      tooltip: {
        y: {
          formatter: (val: number, { dataPointIndex }: any) => {
            const item = items[dataPointIndex];
            const mx = item?.max_marks ? ` / ${item.max_marks}` : "";
            return `${val}${mx}`;
          },
        },
      },
    }),
    [categories, items, myMarkColors, unitLabel]
  );

  return (
    <div className="ui-card !p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[#2E24F6]" />
          <div>
            <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">{title}</h3>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
        </div>

        {/* Performance Color Legend */}
        <div className="flex items-center gap-3 text-[10px] font-semibold text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" /> Below Avg
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> Above Avg
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Top Score
          </span>
        </div>
      </div>

      {items.length > 0 ? (
        <ReactApexChart options={chartOptions} series={series} type="bar" height={245} />
      ) : (
        <div className="py-10 text-center text-xs text-slate-400">{emptyMessage}</div>
      )}
    </div>
  );
}
