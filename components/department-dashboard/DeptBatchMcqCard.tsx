import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { BarChart3, LineChart, Loader2 } from "lucide-react";
import Models from "@/imports/models.import";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface DeptBatchMcqCardProps {
  selectedDeptIds: (number | string)[] | undefined;
  selectedCourseIds?: (number | string)[] | undefined;
  selectedInstanceIds?: (number | string)[] | undefined;
}

export default function DeptBatchMcqCard({
  selectedDeptIds,
  selectedCourseIds,
  selectedInstanceIds,
}: DeptBatchMcqCardProps) {
  const [chartType, setChartType] = useState<"bar" | "line">("bar");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.department
      .analytics_batch_mcq(selectedDeptIds, selectedCourseIds, selectedInstanceIds)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch batch MCQ analytics", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDeptIds, selectedCourseIds, selectedInstanceIds]);

  const batches = data?.batches || [];
  const categories = useMemo(() => batches.map((b: any) => b.batch_name), [batches]);
  const series = useMemo(
    () => [
      { name: "Avg %", data: batches.map((b: any) => b.average_score_pct || 0) },
      { name: "Pass %", data: batches.map((b: any) => b.pass_rate_pct || 0) },
    ],
    [batches]
  );

  const chartOptions: any = useMemo(
    () => ({
      chart: { type: chartType, toolbar: { show: false }, fontFamily: "inherit" },
      colors: ["#6E33F9", "#10b981"],
      stroke: { curve: "smooth", width: chartType === "line" ? 2.5 : 0 },
      markers: { size: chartType === "line" ? 3.5 : 0 },
      plotOptions: chartType === "bar" ? { bar: { borderRadius: 4, columnWidth: "56%" } } : {},
      dataLabels: { enabled: false },
      xaxis: { categories, labels: { style: { fontSize: "10px", colors: "#64748b" } } },
      yaxis: { min: 0, max: 100, labels: { formatter: (v: number) => `${v}%`, style: { fontSize: "9px", colors: "#64748b" } } },
      legend: { position: "bottom", fontSize: "10px" },
      grid: { borderColor: "#f1f5f9" },
      tooltip: {
        y: {
          formatter: (val: number, { dataPointIndex }: any) => {
            const b = batches[dataPointIndex];
            return `${val}% (${b?.students_count || 0} students)`;
          },
        },
      },
    }),
    [chartType, categories, batches]
  );

  return (
    <div className="ui-card !p-3.5 flex flex-col justify-between h-full min-h-[290px]">
      <div className="flex items-center justify-between gap-2 mb-2">
        <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
          Batch-Wise MCQ Performance
        </h3>
        <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 flex-shrink-0">
          <button
            type="button"
            onClick={() => setChartType("bar")}
            className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer transition ${
              chartType === "bar" ? "bg-[#6E33F9] text-white" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <BarChart3 className="w-3 h-3" /> Bar
          </button>
          <button
            type="button"
            onClick={() => setChartType("line")}
            className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer transition ${
              chartType === "line" ? "bg-[#6E33F9] text-white" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <LineChart className="w-3 h-3" /> Line
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-[210px] flex items-center justify-center">
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-[#6E33F9]" />
        ) : data?.has_data ? (
          <div className="w-full h-full">
            <ReactApexChart key={`batch-mcq-${chartType}`} options={chartOptions} series={series} type={chartType} height={220} />
          </div>
        ) : (
          <p className="text-[11px] text-slate-400 font-medium">No batch-wise MCQ submissions for selection</p>
        )}
      </div>
    </div>
  );
}
