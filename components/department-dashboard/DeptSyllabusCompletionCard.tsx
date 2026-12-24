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
      colors: ["#345df0", "#ff9517", "#ee433d"],
      fill: { opacity: 1 },
      plotOptions: {
        bar: {
          borderRadius: 6,
          borderRadiusApplication: "end",
          borderRadiusWhenStacked: "last",
          columnWidth: "26%",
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
        axisBorder: { show: true, color: "rgba(15, 23, 42, 0.3)", height: 1 },
        axisTicks: { show: true, color: "rgba(15, 23, 42, 0.2)" },
        labels: { style: { fontSize: "10px", fontWeight: 600, colors: "#64748b" } },
      },
      yaxis: {
        min: 0,
        max: 100,
        axisBorder: { show: true, color: "rgba(15, 23, 42, 0.3)", width: 1 },
        axisTicks: { show: true, color: "rgba(15, 23, 42, 0.2)" },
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
    <div className="ui-card flex flex-col">
      <div className="ui-card-header mb-3">
        <div className="flex items-center gap-2.5">
          <div className="ui-icon-badge">
            <BookOpen />
          </div>
          <h3 className="section-ti">
            Department Syllabus Completion (%)
          </h3>
        </div>
      </div>

      <div className="min-h-[260px] flex items-center justify-center">
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-[#003d8e]" />
        ) : departments.length > 0 ? (
          <div className="w-full">
            <ReactApexChart options={chartOptions} series={series} type="bar" height={265} />
          </div>
        ) : (
          <p className="no-content-text">No departments selected</p>
        )}
      </div>
    </div>
  );
}
