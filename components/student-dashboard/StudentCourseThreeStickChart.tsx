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
        "#345df0",
        "#94A3B8",
        ({ dataPointIndex }: any) => myMarkColors[dataPointIndex] || "#EF4444",
      ],
      fill: { opacity: 1 },
      stroke: { show: true, width: 4, colors: ["transparent"] },
      plotOptions: {
        bar: {
          borderRadius: 6,
          borderRadiusApplication: "end",
          columnWidth: "56%",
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
        labels: { style: { fontSize: "10px", fontWeight: 600, colors: "#64748b" } },
      },
      yaxis: {
        title: { text: unitLabel, style: { fontSize: "10px", color: "#64748b" } },
        axisBorder: { show: true, color: "rgba(15, 23, 42, 0.3)", width: 1 },
        axisTicks: { show: true, color: "rgba(15, 23, 42, 0.2)" },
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
    <div className="ui-card space-y-3">
      <div className="ui-card-header">
        <div className="flex items-center gap-2.5">
          <div className="ui-icon-badge shrink-0">
            <BarChart3 />
          </div>
          <div>
            <h3 className="section-ti">{title}</h3>
            <p className="ui-muted-text">{subtitle}</p>
          </div>
        </div>

        {/* Performance Color Legend */}
        <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500">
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
        <ReactApexChart options={chartOptions} series={series} type="bar" height={265} />
      ) : (
        <div className="ui-empty-state py-10">
          <p className="no-content-text">{emptyMessage}</p>
        </div>
      )}
    </div>
  );
}
