import React from "react";
import {
  GraduationCap,
  ArrowRight,
  ShieldCheck,
  UserCheck,
  Building2,
  Users,
} from "lucide-react";
import { useRouter } from "next/router";

export interface ActiveVersionsData {
  syllabus_id?: number | null;
  syllabus_version?: number | null;
  syllabus_state?: string | null;
  syllabus_approved?: boolean | null;
  extraction_id?: number | null;
  extraction_version?: number | null;
  extraction_state?: string | null;
  credits?: number | null;
  total_theory_hours?: number | null;
  total_lab_hours?: number | null;
  copo_id?: number | null;
  copo_version?: number | null;
  copo_state?: string | null;
  pedagogy_id?: number | null;
  pedagogy_version?: number | null;
  pedagogy_state?: string | null;
  lesson_plan_id?: number | null;
  lesson_plan_version?: number | null;
  lesson_plan_state?: string | null;
}

export interface AssignedCourseItem {
  course_id: number;
  course_code: string;
  course_title: string;
  department_name?: string;
  programme_name?: string;
  semester?: number | string | null;
  roles?: string[];
  is_coordinator?: boolean;
  can_edit?: boolean;
  active_versions?: ActiveVersionsData;
  readiness_percentage?: number;
  // Appended fields
  is_active?: boolean;
  status?: string;
  no_of_classrooms?: number;
  no_of_instructors?: number;
  total_students_enrolled?: number;
}

export interface AssignedCourseCardProps {
  course: AssignedCourseItem;
  viewMode?: "grid" | "list";
  onOpenCourse?: (courseId: number) => void;
}

const AssignedCourseCard: React.FC<AssignedCourseCardProps> = ({
  course,
  viewMode = "grid",
  onOpenCourse,
}) => {
  const router = useRouter();
  const cid = course.course_id;
  const isCoord = Boolean(course.is_coordinator);
  const isActive = course.is_active !== false && course.status !== "Inactive";

  const classroomsCount = course.no_of_classrooms ?? 0;
  const instructorsCount = course.no_of_instructors ?? 0;
  const studentsCount = course.total_students_enrolled ?? 0;

  const handleOpenArtifacts = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (onOpenCourse) {
      onOpenCourse(cid);
    } else {
      router.push(`/neurobe/course-artifacts?course_id=${cid}`);
    }
  };

  // Status Badge Component
  const StatusBadge = () => (
    <span className={isActive ? "ui-badge-success" : "ui-badge-warning"}>
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          isActive ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
        }`}
      />
      {isActive ? "Active" : "Inactive"}
    </span>
  );

  // List View Layout
  if (viewMode === "list") {
    return (
      <div
        onClick={() => handleOpenArtifacts()}
        className="ui-card group relative flex cursor-pointer flex-col justify-between gap-3 transition-all duration-150 hover:border-indigo-300 hover:shadow-md dark:hover:border-indigo-600 sm:flex-row sm:items-center"
      >
        {/* Left: Code, Role & Title */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="ui-badge-code font-mono">
              {course.course_code}
            </span>

            {isCoord ? (
              <span className="ui-badge-purple">
                <ShieldCheck className="h-3 w-3" />
                Coordinator
              </span>
            ) : (
              <span className="ui-badge-info">
                <UserCheck className="h-3 w-3" />
                Instructor
              </span>
            )}

            <StatusBadge />
          </div>

          <h3 className="section-ti truncate transition-colors group-hover:text-tabicon dark:group-hover:text-indigo-400">
            {course.course_title}
          </h3>
        </div>

        {/* Middle: 3 Required Metrics Only */}
        <div className="flex shrink-0 flex-wrap items-center gap-4 sm:gap-5">
          <div className="flex items-center gap-1.5 text-xs">
            <Building2 className="h-4 w-4 text-tabicon" />
            <span className="stat-label">Classrooms:</span>
            <span className="stat-value !text-[20px]">{classroomsCount}</span>
            
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <Users className="h-4 w-4 text-tabicon" />
            <span className="stat-label">Instructors:</span>
            <span className="stat-value  !text-[20px]">{instructorsCount}</span>
            
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <GraduationCap className="h-4 w-4 text-tabicon" />
             <span className="stat-label">Students:</span>
            <span className="stat-value !text-[20px]">{studentsCount}</span>
           
          </div>

          {/* Right: Actions */}
          <div className="flex items-center border-l border-indigo-100 pl-3 dark:border-slate-800">
            <button
              type="button"
              onClick={handleOpenArtifacts}
              className="ui-btn-primary-sm"
            >
              <span>Enter</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Grid View Layout
  return (
    <div
      onClick={() => handleOpenArtifacts()}
      className="ui-card group relative flex cursor-pointer flex-col justify-between overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:hover:border-indigo-600"
    >
      <div>
        {/* Header: Course Code, Role & Active Status */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="ui-badge-code font-mono">
              {course.course_code}
            </span>

            {isCoord ? (
              <span className="ui-badge-purple">
                <ShieldCheck className="h-3 w-3" />
                Coordinator
              </span>
            ) : (
              <span className="ui-badge-info">
                <UserCheck className="h-3 w-3" />
                Instructor
              </span>
            )}
          </div>

          <StatusBadge />
        </div>

        {/* Course Title */}
        <h3
          className="section-ti mt-3 line-clamp-2 min-h-[2.5rem] transition-colors group-hover:text-tabicon dark:group-hover:text-indigo-400"
          title={`${course.course_code} - ${course.course_title}`}
        >
          {course.course_title}
        </h3>

        {/* 3 Metrics: Classrooms, Instructors, Total Students Enrolled */}
        <div className="ui-subcard mt-3 grid grid-cols-3 gap-1.5">
          <div className="flex flex-col items-center text-center">
            
            <span className=" text-sm stat-value mt-3 !text-[20px]">
              
              {classroomsCount}
            </span>

            <span className="stat-label">Classrooms</span>
          </div>
          <div className="flex flex-col items-center border-x border-slate-200/70 px-1 text-center dark:border-slate-700/60">
            
            <span className=" text-sm stat-value mt-3 !text-[20px]">
              {instructorsCount}
            </span>

            <span className="stat-label">Instructors</span>
          </div>
          <div className="flex flex-col items-center text-center">
            
            <span className="text-sm stat-value mt-3 !text-[20px]">
              {studentsCount}
            </span>

            <span className="stat-label">Students</span>
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="mt-3.5 flex items-center gap-1.5 border-t border-indigo-100/70 pt-3 dark:border-slate-800">
        <button
          type="button"
          onClick={handleOpenArtifacts}
          className="ui-btn-primary w-full"
        >
          <span>{isCoord ? "Manage Workspace" : "View Artifacts"}</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>
    </div>
  );
};

export default AssignedCourseCard;
