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
      <div className="ui-card !py-3 !px-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="ui-icon-badge-2">
            <BookOpen className="w-4 h-4" />
          </div>
          <h2 className="section-ti">
            My Enrolled Courses ({filtered.length})
          </h2>
        </div>

        <div className="ui-search-wrap w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search courses..."
            className="ui-search-input"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="ui-card ui-empty-state">
          <p className="no-content-text">No enrolled courses found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {filtered.map((c) => (
            <button
              key={c.course_instance_id}
              type="button"
              onClick={() => setSelectedCourse(c)}
              className="ui-card !p-4 text-left flex flex-col justify-between gap-3 hover:border-[#003d8e]/50 hover:shadow-md transition cursor-pointer group"
            >
              <div className="space-y-1.5 w-full">
                <div className="flex items-center justify-between gap-2">
                  <span className="ui-badge-code !text-[10px] !py-0.5 !px-2">
                    {c.course_code}
                  </span>
                  <span
                    className={
                      c.is_archived
                        ? "ui-badge-pill !text-[10px] !py-0.5 !px-2"
                        : "ui-badge-success !text-[10px] !py-0.5 !px-2"
                    }
                  >
                    {c.is_archived ? "Archived" : "Live"}
                  </span>
                </div>

                <h3 className="section-ti-sec line-clamp-2 group-hover:text-[#003d8e] transition">
                  {c.course_name}
                </h3>

                <div className="ui-muted-text !text-[11px] flex items-center gap-2">
                  {c.instance_name && <span className="text-inherit">{c.instance_name}</span>}
                  {c.semester && <span className="text-inherit">• Sem {c.semester}</span>}
                  {c.credits && <span className="text-inherit">• {c.credits} Cr</span>}
                </div>
              </div>

              <div className="w-full flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] font-bold text-color2">
                <span className="text-inherit">Open Course</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
