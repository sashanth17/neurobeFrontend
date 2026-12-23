import React, { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { BrainCircuit, Loader2 } from "lucide-react";
import Models from "@/imports/models.import";
import CourseCheckboxFilter, { CourseFilterOption } from "./CourseCheckboxFilter";

const ReactApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

export default function StudentMcqKLevelChart() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [courses, setCourses] = useState<CourseFilterOption[]>([]);
  const [selectedCourseIds, setSelectedCourseIds] = useState<number[] | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.student
      .getMcqKLevel({ course_ids: selectedCourseIds })
      .then((res) => {
        if (cancelled) return;
        setData(res);
        if (res?.courses && courses.length === 0) {
          setCourses(res.courses);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch student MCQ K-level", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCourseIds]);

  const dist: any[] = data?.distribution || [];
  const categories = useMemo(() => dist.map((d) => `${d.level} (${d.name})`), [dist]);
  const series = useMemo(
    () => [
      {
        name: "MCQ Accuracy %",
        data: dist.map((d) => d.percentage || 0),
      },
    ],
    [dist]
  );

  const chartOptions: any = useMemo(
    () => ({
      chart: { type: "bar", toolbar: { show: false }, fontFamily: "inherit" },
      colors: ["#345df0"],
      fill: { opacity: 1 },
      plotOptions: {
        bar: {
          borderRadius: 6,
          borderRadiusApplication: "end",
          columnWidth: "36%",
          dataLabels: { position: "top" },
        },
      },
      dataLabels: {
        enabled: true,
        offsetY: -14,
        formatter: (val: number) => `${val}%`,
        style: { fontSize: "9px", fontWeight: 700, colors: ["#334155"] },
      },
      xaxis: {
        categories,
        axisBorder: { show: true, color: "rgba(15, 23, 42, 0.3)", height: 1 },
        axisTicks: { show: true, color: "rgba(15, 23, 42, 0.2)" },
        labels: { style: { fontSize: "9px", fontWeight: 600, colors: "#64748b" } },
      },
      yaxis: {
        min: 0,
        max: 100,
        axisBorder: { show: true, color: "rgba(15, 23, 42, 0.3)", width: 1 },
        axisTicks: { show: true, color: "rgba(15, 23, 42, 0.2)" },
        labels: {
          formatter: (val: number) => `${val}%`,
          style: { fontSize: "9px", colors: "#64748b" },
        },
      },
      grid: { borderColor: "#f1f5f9", padding: { top: 0, bottom: 0, left: 4, right: 4 } },
      tooltip: {
        y: {
          formatter: (val: number, { dataPointIndex }: any) => {
            const item = dist[dataPointIndex];
            if (!item) return `${val}%`;
            return `${val}% (${item.correct} / ${item.total} correct)`;
          },
        },
      },
    }),
    [categories, dist]
  );

  return (
    <div className="ui-card flex flex-col h-full min-h-[360px]">
      <div className="ui-card-header mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="ui-icon-badge shrink-0">
            <BrainCircuit />
          </div>
          <div className="min-w-0">
            <h3 className="section-ti truncate">
              MCQ Knowledge Level (K1–K6)
            </h3>
            <p className="ui-muted-text truncate">
              Bloom&apos;s taxonomy accuracy in MCQ tests
            </p>
          </div>
        </div>
        <CourseCheckboxFilter
          courses={courses}
          selectedIds={selectedCourseIds}
          onChange={setSelectedCourseIds}
        />
      </div>

      <div className="flex-1 min-h-[260px] flex items-center justify-center">
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-[#003d8e]" />
        ) : data?.has_data ? (
          <div className="w-full">
            <ReactApexChart options={chartOptions} series={series} type="bar" height={265} />
          </div>
        ) : (
          <p className="no-content-text">No MCQ K-level data for the selected courses.</p>
        )}
      </div>
    </div>
  );
}
