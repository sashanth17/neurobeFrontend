import React, { useState } from "react";
import { ArrowRight, BookOpen, Search } from "lucide-react";
import { StudentEnrolledCourse, StudentProfile } from "@/models/student.model";
import StudentCourseDetailView from "./StudentCourseDetailView";

interface StudentMyCoursesSectionProps {
  courses: StudentEnrolledCourse[];
  student: StudentProfile | null;
}

export default function StudentMyCoursesSection({
  courses,
  student,
}: StudentMyCoursesSectionProps) {
  const [selectedCourse, setSelectedCourse] = useState<StudentEnrolledCourse | null>(null);
  const [search, setSearch] = useState("");

  if (selectedCourse) {
    return (
      <StudentCourseDetailView
        course={selectedCourse}
        student={student}
        onBack={() => setSelectedCourse(null)}
      />
    );
  }

  const filtered = courses.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.course_code.toLowerCase().includes(q) ||
      c.course_name.toLowerCase().includes(q) ||
      (c.instance_name || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="ui-card !p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#2E24F6]" />
          <h2 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
            My Enrolled Courses ({filtered.length})
          </h2>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search courses..."
            className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2E24F6]/30"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="ui-card !p-10 text-center text-xs text-slate-400">
          No enrolled courses found.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filtered.map((c) => (
            <button
              key={c.course_instance_id}
              type="button"
              onClick={() => setSelectedCourse(c)}
              className="ui-card !p-4 text-left flex flex-col justify-between gap-3 hover:border-[#2E24F6]/50 hover:shadow-md transition cursor-pointer group"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="ui-badge-code !text-[10px] !py-0.5 !px-2">
                    {c.course_code}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      c.is_archived
                        ? "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:border-slate-700"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                    }`}
                  >
                    {c.is_archived ? "Archived" : "Live"}
                  </span>
                </div>

                <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-100 line-clamp-2 group-hover:text-[#2E24F6] transition">
                  {c.course_name}
                </h3>

                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
                  {c.instance_name && <span>{c.instance_name}</span>}
                  {c.semester && <span>• Sem {c.semester}</span>}
                  {c.credits && <span>• {c.credits} Cr</span>}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] font-bold text-[#2E24F6]">
                <span>Open Course</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
