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
      colors: ["#345df0", "#2ac661"],
      fill: { opacity: 1 },
      stroke:
        chartType === "line"
          ? { curve: "smooth", width: 2.5 }
          : { show: true, width: 4, colors: ["transparent"] },
      markers: { size: chartType === "line" ? 3.5 : 0 },
      plotOptions:
        chartType === "bar"
          ? {
              bar: {
                borderRadius: 6,
                borderRadiusApplication: "end",
                columnWidth: "46%",
              },
            }
          : {},
      dataLabels: { enabled: false },
      xaxis: {
        categories,
        axisBorder: { show: true, color: "rgba(15, 23, 42, 0.3)", height: 1 },
        axisTicks: { show: true, color: "rgba(15, 23, 42, 0.2)" },
        labels: { style: { fontSize: "10px", colors: "#64748b" } },
      },
      yaxis: {
        min: 0,
        max: 100,
        axisBorder: { show: true, color: "rgba(15, 23, 42, 0.3)", width: 1 },
        axisTicks: { show: true, color: "rgba(15, 23, 42, 0.2)" },
        labels: { formatter: (v: number) => `${v}%`, style: { fontSize: "9px", colors: "#64748b" } },
      },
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
    <div className="ui-card flex flex-col justify-between h-full min-h-[365px]">
      <div className="ui-card-header !pb-2.5 mb-2.5">
        <h3 className="section-ti truncate">
          Batch-Wise MCQ Performance
        </h3>
        <div className="ui-tab-bar-in !flex-nowrap !gap-0.5 !p-0.5 flex-shrink-0">
          <button
            type="button"
            onClick={() => setChartType("bar")}
            className={`ui-tab-pill cursor-pointer !gap-1 !px-2.5 !py-1 !text-[11px] ${
              chartType === "bar" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Bar</span>
          </button>
          <button
            type="button"
            onClick={() => setChartType("line")}
            className={`ui-tab-pill cursor-pointer !gap-1 !px-2.5 !py-1 !text-[11px] ${
              chartType === "line" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
            }`}
          >
            <LineChart className="w-3.5 h-3.5" />
            <span>Line</span>
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-[260px] flex items-center justify-center">
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-[#6E33F9]" />
        ) : data?.has_data ? (
          <div className="w-full h-full">
            <ReactApexChart key={`batch-mcq-${chartType}`} options={chartOptions} series={series} type={chartType} height={265} />
          </div>
        ) : (
          <p className="no-content-text">No batch-wise MCQ submissions for selection</p>
        )}
      </div>
    </div>
  );
}
