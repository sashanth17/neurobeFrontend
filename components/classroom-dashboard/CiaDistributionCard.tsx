import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { BarChart3, LineChart, Loader2 } from "lucide-react";
import Models from "@/imports/models.import";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface CiaDistributionCardProps {
  instanceId: string | number;
  selectedCiaIds: (number | string)[] | undefined;
}

export default function CiaDistributionCard({
  instanceId,
  selectedCiaIds,
}: CiaDistributionCardProps) {
  const [chartType, setChartType] = useState<"line" | "bar">("line");
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!instanceId) return;
    let cancelled = false;
    setLoading(true);
    Models.course_instance
      .getCiaDistribution(instanceId, selectedCiaIds)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch CIA distribution", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [instanceId, selectedCiaIds]);

  const categories = useMemo(
    () => Object.keys(data?.mark_ranges || { "0-20%": 0, "21-40%": 0, "41-60%": 0, "61-80%": 0, "81-100%": 0 }),
    [data]
  );

  const series = useMemo(
    () => [
      {
        name: "Students",
        data: Object.values(data?.mark_ranges || { "0-20%": 0, "21-40%": 0, "41-60%": 0, "61-80%": 0, "81-100%": 0 }) as number[],
      },
    ],
    [data]
  );

  const chartOptions: any = useMemo(
    () => ({
      chart: {
        type: chartType,
        toolbar: { show: false },
        sparkline: { enabled: false },
        fontFamily: "inherit",
      },
      colors: ["#345df0"],
      fill: { opacity: 1 },
      stroke: { curve: "smooth", width: chartType === "line" ? 2.5 : 0 },
      markers: { size: chartType === "line" ? 3.5 : 0 },
      plotOptions:
        chartType === "bar"
          ? {
              bar: {
                borderRadius: 6,
                borderRadiusApplication: "end",
                columnWidth: "36%",
              },
            }
          : {},
      dataLabels: { enabled: false },
      xaxis: {
        categories,
        axisBorder: { show: true, color: "rgba(15, 23, 42, 0.3)", height: 1 },
        axisTicks: { show: true, color: "rgba(15, 23, 42, 0.2)" },
        labels: { style: { fontSize: "9px", colors: "#64748b" } },
      },
      yaxis: {
        axisBorder: { show: true, color: "rgba(15, 23, 42, 0.3)", width: 1 },
        axisTicks: { show: true, color: "rgba(15, 23, 42, 0.2)" },
        labels: { style: { fontSize: "9px", colors: "#64748b" } },
        min: 0,
        forceNiceScale: true,
      },
      grid: { borderColor: "#f1f5f9", padding: { top: -8, bottom: -6, left: 4, right: 4 } },
      tooltip: { y: { formatter: (v: number) => `${v} students` } },
    }),
    [chartType, categories]
  );

  const passInfo = data?.pass_percentage || {
    pass_pct: 0,
    fail_pct: 0,
    absent_pct: 0,
    pass_count: 0,
    fail_count: 0,
    absent_count: 0,
  };

  const pieSeries = useMemo(
    () => [passInfo.pass_count || 0, passInfo.fail_count || 0, passInfo.absent_count || 0],
    [passInfo]
  );

  const pieOptions: any = useMemo(
    () => ({
      chart: { type: "pie", toolbar: { show: false }, fontFamily: "inherit" },
      labels: ["Pass", "Fail", "Absent"],
      colors: ["#10b981", "#f43f5e", "#94a3b8"],
      legend: { show: false },
      dataLabels: { enabled: false },
      stroke: { width: 1 },
      tooltip: { y: { formatter: (v: number) => `${v} students` } },
    }),
    []
  );

  return (
    <div className="ui-card flex flex-col justify-between h-full min-h-[385px]">
      <div className="ui-card-header !pb-2.5 mb-3">
        <h3 className="section-ti truncate">
          CIA Mark Range Distribution
        </h3>
        <div className="ui-tab-bar-in !flex-nowrap !gap-0.5 !p-0.5 flex-shrink-0">
          <button
            type="button"
            onClick={() => setChartType("line")}
            title="Line Chart"
            className={`ui-tab-pill cursor-pointer !gap-1 !px-2.5 !py-1 !text-[11px] ${
              chartType === "line" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
            }`}
          >
            <LineChart className="w-3.5 h-3.5" />
            <span>Line</span>
          </button>
          <button
            type="button"
            onClick={() => setChartType("bar")}
            title="Bar Chart"
            className={`ui-tab-pill cursor-pointer !gap-1 !px-2.5 !py-1 !text-[11px] ${
              chartType === "bar" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Bar</span>
          </button>
        </div>
      </div>

      {/* 3 Small Stat Cards */}
      <div className="grid grid-cols-3 gap-2 mb-3 flex-shrink-0">
        <div className="ui-subcard !p-2 flex items-center gap-1.5">
          <div className="w-9 h-9 flex-shrink-0">
            {pieSeries.some((v) => v > 0) ? (
              <ReactApexChart options={pieOptions} series={pieSeries} type="pie" height={36} width={36} />
            ) : (
              <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-700" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 leading-tight">Pass %</div>
            <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 leading-tight">
              {passInfo.pass_pct}%
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              F:{passInfo.fail_count} A:{passInfo.absent_count}
            </div>
          </div>
        </div>

        <div className="ui-subcard !p-2 flex flex-col justify-center">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 leading-tight">Class Avg</div>
          <div className="text-base font-bold text-color2 dark:text-indigo-400 mt-0.5">
            {data?.has_data ? `${data.class_average}%` : "—"}
          </div>
        </div>

        <div className="ui-subcard !p-2 flex flex-col justify-center">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 leading-tight">High / Low</div>
          <div className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-0.5">
            {data?.has_data ? (
              <>
                <span className="text-emerald-600 dark:text-emerald-400">{data.highest_mark}%</span>
                <span className="text-slate-400 mx-0.5">/</span>
                <span className="text-rose-500">{data.lowest_mark}%</span>
              </>
            ) : (
              "—"
            )}
          </div>
        </div>
      </div>

      {/* Distribution Chart */}
      <div className="flex-1 min-h-[240px] flex items-center justify-center">
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-[#003d8e]" />
        ) : data?.has_data ? (
          <div className="w-full h-full">
            <ReactApexChart
              key={`cia-dist-${chartType}`}
              options={chartOptions}
              series={series}
              type={chartType}
              height={245}
            />
          </div>
        ) : (
          <p className="no-content-text">No confirmed CIA marks for selection</p>
        )}
      </div>
    </div>
  );
}
