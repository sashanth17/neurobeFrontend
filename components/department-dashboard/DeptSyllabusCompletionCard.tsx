import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { BookOpen, Loader2 } from "lucide-react";
import Models from "@/imports/models.import";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface DeptSyllabusCompletionCardProps {
  selectedDeptIds: (number | string)[] | undefined;
  selectedCourseIds?: (number | string)[] | undefined;
  selectedInstanceIds?: (number | string)[] | undefined;
}

export default function DeptSyllabusCompletionCard({
  selectedDeptIds,
  selectedCourseIds,
  selectedInstanceIds,
}: DeptSyllabusCompletionCardProps) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.department
      .analytics_syllabus_completion(selectedDeptIds, selectedCourseIds, selectedInstanceIds)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch dept syllabus completion", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDeptIds, selectedCourseIds, selectedInstanceIds]);

  const departments = data?.departments || [];
  const categories = useMemo(
    () => departments.map((d: any) => d.department_name),
    [departments]
  );
  const series = useMemo(() => {
    const onTimeData: number[] = [];
    const amberData: number[] = [];
    const redData: number[] = [];

    departments.forEach((d: any) => {
      const pct = Math.min(100, Math.max(0, Number(d.completion_pct || 0)));
      const onTime = d.on_time_pct != null ? Number(d.on_time_pct) : pct;
      const amber = Number(d.amber_overtime_pct || 0);
      const red = Number(d.red_overtime_pct || 0);
      onTimeData.push(onTime);
      amberData.push(amber);
      redData.push(red);
    });

    return [
      { name: "On-Time (%)", data: onTimeData },
      { name: "Overtime ≤10% (%)", data: amberData },
      { name: "Overtime >10% (%)", data: redData },
    ];
  }, [departments]);

  const chartOptions: any = useMemo(
    () => ({
      chart: { type: "bar", stacked: true, toolbar: { show: false }, fontFamily: "inherit" },
      colors: ["#2E24F6", "#f59e0b", "#ef4444"],
      plotOptions: {
        bar: {
          borderRadius: 4,
          columnWidth: "42%",
          dataLabels: {
            total: {
              enabled: true,
              offsetY: -4,
              formatter: (_val: any, opts: any) => {
                const item = departments[opts?.dataPointIndex];
                return item ? `${item.completion_pct || 0}%` : "";
              },
              style: { fontSize: "10px", fontWeight: 700, color: "#334155" },
            },
          },
        },
      },
      dataLabels: {
        enabled: false,
      },
      legend: {
        show: true,
        position: "top",
        fontSize: "10px",
        markers: { width: 8, height: 8, radius: 2 },
      },
      xaxis: {
        categories,
        labels: { style: { fontSize: "10px", fontWeight: 600, colors: "#64748b" } },
      },
      yaxis: {
        min: 0,
        max: 100,
        labels: { formatter: (v: number) => `${v}%`, style: { fontSize: "10px", colors: "#64748b" } },
      },
      grid: { borderColor: "#f1f5f9" },
      tooltip: {
        shared: true,
        intersect: false,
        y: {
          formatter: (val: number, { dataPointIndex, seriesIndex }: any) => {
            const item = departments[dataPointIndex];
            if (!item) return `${val}%`;
            if (seriesIndex === 0) {
              const timeStr =
                item.allotted_minutes > 0 || item.actual_minutes > 0
                  ? ` | ${item.actual_minutes ?? 0}m / ${item.allotted_minutes ?? 0}m`
                  : "";
              return `${val}% (Total: ${item.completion_pct}%, ${item.classrooms_count} classrooms${timeStr})`;
            }
            if (!val || val <= 0) return undefined;
            const otStr = item.overtime_pct > 0 ? ` (+${item.overtime_pct}% overall)` : "";
            return `${val}%${otStr}`;
          },
        },
      },
    }),
    [categories, departments]
  );

  return (
    <div className="ui-card !p-3.5 flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#2E24F6]" />
          <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
            Department Syllabus Completion (%)
          </h3>
        </div>
      </div>

      <div className="min-h-[185px] flex items-center justify-center">
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-[#2E24F6]" />
        ) : departments.length > 0 ? (
          <div className="w-full">
            <ReactApexChart options={chartOptions} series={series} type="bar" height={190} />
          </div>
        ) : (
          <p className="text-xs text-slate-400 font-medium">No departments selected</p>
        )}
      </div>
    </div>
  );
}
