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
      colors: ["#2E24F6"],
      stroke: { curve: "smooth", width: chartType === "line" ? 2.5 : 0 },
      markers: { size: chartType === "line" ? 3.5 : 0 },
      plotOptions:
        chartType === "bar"
          ? { bar: { borderRadius: 4, columnWidth: "52%" } }
          : {},
      dataLabels: { enabled: false },
      xaxis: {
        categories,
        labels: { style: { fontSize: "9px", colors: "#64748b" } },
      },
      yaxis: {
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
    <div className="ui-card !p-3.5 flex flex-col justify-between h-full min-h-[300px]">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
          CIA Mark Range Distribution
        </h3>
        <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 flex-shrink-0">
          <button
            type="button"
            onClick={() => setChartType("line")}
            title="Line Chart"
            className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer transition ${
              chartType === "line"
                ? "bg-[#2E24F6] text-white"
                : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
            }`}
          >
            <LineChart className="w-3 h-3" />
            Line
          </button>
          <button
            type="button"
            onClick={() => setChartType("bar")}
            title="Bar Chart"
            className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 cursor-pointer transition ${
              chartType === "bar"
                ? "bg-[#2E24F6] text-white"
                : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
            }`}
          >
            <BarChart3 className="w-3 h-3" />
            Bar
          </button>
        </div>
      </div>

      {/* 3 Small Stat Cards */}
      <div className="grid grid-cols-3 gap-2 mb-2.5 flex-shrink-0">
        <div className="rounded-lg border border-slate-200/80 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-800/50 p-1.5 flex items-center gap-1.5">
          <div className="w-9 h-9 flex-shrink-0">
            {pieSeries.some((v) => v > 0) ? (
              <ReactApexChart options={pieOptions} series={pieSeries} type="pie" height={36} width={36} />
            ) : (
              <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-700" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-[9px] font-semibold text-slate-500 dark:text-slate-400 leading-tight">Pass %</div>
            <div className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 leading-tight">
              {passInfo.pass_pct}%
            </div>
            <div className="text-[8px] text-slate-400 truncate">
              F:{passInfo.fail_count} A:{passInfo.absent_count}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200/80 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-800/50 p-1.5 flex flex-col justify-center">
          <div className="text-[9px] font-semibold text-slate-500 dark:text-slate-400 leading-tight">Class Avg</div>
          <div className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400 mt-0.5">
            {data?.has_data ? `${data.class_average}%` : "—"}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200/80 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-800/50 p-1.5 flex flex-col justify-center">
          <div className="text-[9px] font-semibold text-slate-500 dark:text-slate-400 leading-tight">High / Low</div>
          <div className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100 mt-0.5">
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
      <div className="flex-1 min-h-[165px] flex items-center justify-center">
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-[#2E24F6]" />
        ) : data?.has_data ? (
          <div className="w-full h-full">
            <ReactApexChart
              key={`cia-dist-${chartType}`}
              options={chartOptions}
              series={series}
              type={chartType}
              height={170}
            />
          </div>
        ) : (
          <p className="text-[11px] text-slate-400 font-medium">No confirmed CIA marks for selection</p>
        )}
      </div>
    </div>
  );
}
