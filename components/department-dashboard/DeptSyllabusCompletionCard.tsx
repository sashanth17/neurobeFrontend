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
  const series = useMemo(
    () => [
      {
        name: "Avg Syllabus Completed (%)",
        data: departments.map((d: any) => d.completion_pct || 0),
      },
    ],
    [departments]
  );

  const chartOptions: any = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
      colors: ["#2E24F6"],
      plotOptions: {
        bar: { borderRadius: 5, columnWidth: "42%", dataLabels: { position: "top" } },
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
            const item = departments[dataPointIndex];
            if (!item) return `${val}%`;
            return `${val}% (${item.classrooms_count} classrooms)`;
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
