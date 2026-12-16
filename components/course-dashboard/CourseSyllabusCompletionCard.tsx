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
  const series = useMemo(
    () => [
      {
        name: "Syllabus Completed (%)",
        data: classrooms.map((c: any) => c.completion_pct || 0),
      },
    ],
    [classrooms]
  );

  const chartOptions: any = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
      colors: ["#2E24F6"],
      plotOptions: {
        bar: { borderRadius: 5, columnWidth: "44%", dataLabels: { position: "top" } },
      },
      dataLabels: {
        enabled: true,
        offsetY: -16,
        formatter: (v: number) => `${v}%`,
        style: { fontSize: "10px", fontWeight: 700, colors: ["#334155"] },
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
        y: {
          formatter: (val: number, { dataPointIndex }: any) => {
            const item = classrooms[dataPointIndex];
            if (!item) return `${val}%`;
            return `${val}% (${item.completed_topics}/${item.total_topics} topics)`;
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
