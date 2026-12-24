import React, { useState } from "react";
import { ArrowLeft, FileSpreadsheet, Layers, LayoutDashboard } from "lucide-react";
import { StudentEnrolledCourse, StudentProfile } from "@/models/student.model";
import StudentCourseDashboardTab from "./StudentCourseDashboardTab";
import StudentCourseMcqTab from "./StudentCourseMcqTab";
import StudentCiaPaperView from "./StudentCiaPaperView";

interface StudentCourseDetailViewProps {
  course: StudentEnrolledCourse;
  student: StudentProfile | null;
  onBack: () => void;
}

type CourseSubTab = "dashboard" | "mcq" | "cia";

const SUB_TABS: Array<{ id: CourseSubTab; label: string; icon: any }> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "mcq", label: "MCQ Tests", icon: Layers },
  { id: "cia", label: "CIA Tests", icon: FileSpreadsheet },
];

export default function StudentCourseDetailView({
  course,
  student,
  onBack,
}: StudentCourseDetailViewProps) {
  const [subTab, setSubTab] = useState<CourseSubTab>("dashboard");

  return (
    <div className="space-y-4">
      {/* Compact Course Header + Sub-tabs */}
      <div className="ui-card !py-3 !px-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="ui-btn-secondary-sm cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>My Courses</span>
          </button>
          <div className="min-w-0 flex items-center gap-2">
            <span className="ui-badge-code !text-[10px] !py-0.5 !px-1.5 flex-shrink-0">
              {course.course_code}
            </span>
            <h2 className="section-ti truncate">
              {course.course_name}
            </h2>
            {course.instance_name && (
              <span className="ui-muted-text !text-[11px] hidden sm:inline truncate">
                • {course.instance_name}
              </span>
            )}
          </div>
        </div>

        <div className="ui-tab-bar-in !flex-nowrap !gap-0.5 !p-0.5">
          {SUB_TABS.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`ui-tab-pill cursor-pointer whitespace-nowrap !px-3 !py-1.5 !text-xs ${
                  active ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sub-tab Body */}
      {subTab === "dashboard" && (
        <StudentCourseDashboardTab courseInstanceId={course.course_instance_id} />
      )}
      {subTab === "mcq" && (
        <StudentCourseMcqTab courseInstanceId={course.course_instance_id} student={student} />
      )}
      {subTab === "cia" && (
        <StudentCiaPaperView courseInstanceId={course.course_instance_id} />
      )}
    </div>
  );
}
