import React from "react";
import { BookOpen, Users, ArrowRight, ShieldCheck } from "lucide-react";
import { CoordinatorCourse } from "@/hook/useCoordinatorCourses";

interface CoordinatorCourseCardProps {
  course: CoordinatorCourse;
  onSelect: (course: CoordinatorCourse) => void;
}

export const CoordinatorCourseCard: React.FC<CoordinatorCourseCardProps> = ({
  course,
  onSelect,
}) => {
  const code = course.course_code || course.code || "COURSE";
  const title = course.course_title || course.title || course.name || "Untitled Course";
  const semester = course.semester ? `Sem ${course.semester}` : null;
  const student = course.students_count ?? 0;

  return (
    <div
      onClick={() => onSelect(course)}
      className="ui-card group relative flex cursor-pointer flex-col justify-between overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:hover:border-indigo-600"
    >
      <div>
        {/* Header Badges */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="ui-badge-code font-mono">{code}</span>
            <span className="ui-badge-purple">
              <ShieldCheck className="h-3 w-3" />
              Coordinator
            </span>
          </div>
          {semester && <span className="ui-badge-info">{semester}</span>}
        </div>

        {/* Title */}
        <h3 className="section-ti mt-3 line-clamp-2 min-h-[2.5rem] transition-colors group-hover:text-tabicon dark:group-hover:text-indigo-400">
          {title}
        </h3>

        {/* Metrics Subcard */}
        <div className="ui-subcard mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-tabicon shrink-0" />
            <span className="ui-muted-text">Enrolled Students</span>
          </div>
          <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{student}</span>
        </div>
      </div>

      {/* Footer CTA */}
      <div className="mt-3.5 border-t border-indigo-100/70 pt-3 dark:border-slate-800">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect(course);
          }}
          className="ui-btn-primary w-full"
        >
          <BookOpen className="h-3.5 w-3.5" />
          <span>Open Question Bank &amp; Tests</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>
    </div>
  );
};

export default CoordinatorCourseCard;
