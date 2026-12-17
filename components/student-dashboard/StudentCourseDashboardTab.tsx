import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import Models from "@/imports/models.import";
import StudentCourseThreeStickChart from "./StudentCourseThreeStickChart";

interface StudentCourseDashboardTabProps {
  courseInstanceId: number;
}

export default function StudentCourseDashboardTab({
  courseInstanceId,
}: StudentCourseDashboardTabProps) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.student
      .getCourseDashboard(courseInstanceId)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        console.error("Failed to fetch course dashboard", err);
        if (!cancelled) setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [courseInstanceId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-[#2E24F6]" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <StudentCourseThreeStickChart
        title="CIA Exams — Top vs Average vs My Marks"
        subtitle="Comparison of your confirmed CIA marks against class average and highest score"
        items={data?.cia_comparison || []}
        unitLabel="Marks"
        emptyMessage="No confirmed CIA marks found for this course yet."
      />

      <StudentCourseThreeStickChart
        title="MCQ Tests — Top vs Average vs My Score (%)"
        subtitle="Comparison of your MCQ percentage against class average and highest score"
        items={data?.mcq_comparison || []}
        unitLabel="Score (%)"
        emptyMessage="No submitted MCQ test scores found for this course yet."
      />
    </div>
  );
}
