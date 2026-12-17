import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { BookOpen, Loader2 } from "lucide-react";
import Models from "@/imports/models.import";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

interface CourseSyllabusCompletionCardProps {
  courseId: number | string;
  selectedInstanceIds: (number | string)[] | undefined;
}

export default function CourseSyllabusCompletionCard({
  courseId,
  selectedInstanceIds,
}: CourseSyllabusCompletionCardProps) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (!courseId) return;
    let cancelled = false;
    setLoading(true);
    Models.course
      .analytics_syllabus_completion(courseId, selectedInstanceIds)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch syllabus completion", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId, selectedInstanceIds]);

  const classrooms = data?.classrooms || [];
  const categories = useMemo(
    () => classrooms.map((c: any) => c.classroom_name),
    [classrooms]
  );
  const series = useMemo(() => {
    const onTimeData: number[] = [];
    const amberData: number[] = [];
    const redData: number[] = [];

    classrooms.forEach((c: any) => {
      const pct = Math.min(100, Math.max(0, Number(c.completion_pct || 0)));
      const actual = Number(c.actual_minutes || 0);
      const allotted = Number(c.allotted_minutes || 0);
      const overtimePct = Number(c.overtime_pct || 0);

      if (overtimePct > 0 && actual > 0 && allotted > 0) {
        const onTime = Number((pct * (allotted / actual)).toFixed(1));
        const overtimePart = Number(Math.max(0, pct - onTime).toFixed(1));
        onTimeData.push(onTime);
        if (overtimePct > 10) {
          amberData.push(0);
          redData.push(overtimePart);
        } else {
          amberData.push(overtimePart);
          redData.push(0);
        }
      } else {
        onTimeData.push(pct);
        amberData.push(0);
        redData.push(0);
      }
    });

    return [
      { name: "On-Time (%)", data: onTimeData },
      { name: "Overtime ≤10% (%)", data: amberData },
      { name: "Overtime >10% (%)", data: redData },
    ];
  }, [classrooms]);

  const chartOptions: any = useMemo(
    () => ({
      chart: { type: "bar", stacked: true, toolbar: { show: false }, fontFamily: "inherit" },
      colors: ["#2E24F6", "#f59e0b", "#ef4444"],
      plotOptions: {
        bar: {
          borderRadius: 4,
          columnWidth: "44%",
          dataLabels: {
            total: {
              enabled: true,
              offsetY: -4,
              formatter: (_val: any, opts: any) => {
                const item = classrooms[opts?.dataPointIndex];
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
          formatter: (_val: number, { dataPointIndex, seriesIndex }: any) => {
            const item = classrooms[dataPointIndex];
            if (!item) return `${_val}%`;
            if (seriesIndex !== 0) return undefined;
            const timeStr =
              item.allotted_minutes > 0 || item.actual_minutes > 0
                ? ` | ${item.actual_minutes ?? 0}m / ${item.allotted_minutes ?? 0}m`
                : "";
            const otStr = item.overtime_pct > 0 ? ` (+${item.overtime_pct}% overtime)` : "";
            return `${item.completion_pct}% (${item.completed_topics}/${item.total_topics} topics)${timeStr}${otStr}`;
          },
        },
      },
    }),
    [categories, classrooms]
  );

  return (
    <div className="ui-card !p-3.5 flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#2E24F6]" />
          <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
            Classroom Syllabus Completion (%)
          </h3>
        </div>
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          Total Topics: {data?.total_topics ?? 0}
        </span>
      </div>

      <div className="min-h-[190px] flex items-center justify-center">
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-[#2E24F6]" />
        ) : classrooms.length > 0 ? (
          <div className="w-full">
            <ReactApexChart options={chartOptions} series={series} type="bar" height={195} />
          </div>
        ) : (
          <p className="text-xs text-slate-400 font-medium">No classrooms selected</p>
        )}
      </div>
    </div>
  );
}
