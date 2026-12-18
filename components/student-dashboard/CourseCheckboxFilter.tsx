import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, Filter } from "lucide-react";
import MarqueeFilterText from "@/components/common/MarqueeFilterText";

export interface CourseFilterOption {
  course_id: number;
  course_code: string;
  course_name: string;
}

interface CourseCheckboxFilterProps {
  courses: CourseFilterOption[];
  selectedIds: number[] | undefined;
  onChange: (nextIds: number[]) => void;
}

export default function CourseCheckboxFilter({
  courses,
  selectedIds,
  onChange,
}: CourseCheckboxFilterProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const allIds = courses.map((c) => c.course_id);
  const activeIds = selectedIds ?? allIds;

  const toggleCourse = (cid: number) => {
    if (activeIds.includes(cid)) {
      onChange(activeIds.filter((id) => id !== cid));
    } else {
      onChange([...activeIds, cid]);
    }
  };

  const label =
    activeIds.length === courses.length || courses.length === 0
      ? "All Courses"
      : activeIds.length === 0
        ? "No Courses"
        : `${activeIds.length} Selected`;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
      >
        <Filter className="w-3 h-3 text-[#2E24F6]" />
        <span>{label}</span>
        <ChevronDown className="w-3 h-3 text-slate-400" />
      </button>

      {open && (
        <div className="absolute right-0 mt-1.5 w-60 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg z-30 p-2 space-y-1">
          <div className="flex items-center justify-between px-1.5 pb-1 border-b border-slate-100 dark:border-slate-800 text-[10px] font-bold text-slate-500">
            <span>Filter Courses</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChange(allIds)}
                className="text-[#2E24F6] hover:underline cursor-pointer"
              >
                All
              </button>
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-slate-400 hover:text-slate-600 hover:underline cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>
          <div className="max-h-48 overflow-y-auto space-y-0.5">
            {courses.length === 0 ? (
              <p className="text-[11px] text-slate-400 px-2 py-1.5">No courses available</p>
            ) : (
              courses.map((c) => {
                const checked = activeIds.includes(c.course_id);
                return (
                  <label
                    key={c.course_id}
                    className="neurobe-filter-choice flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer text-[11px]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCourse(c.course_id)}
                      className="rounded border-slate-300 text-[#2E24F6] focus:ring-[#2E24F6] flex-shrink-0"
                    />
                    <span className="font-mono font-bold text-slate-600 dark:text-slate-300 flex-shrink-0">
                      {c.course_code}
                    </span>
                    <MarqueeFilterText
                      text={c.course_name}
                      tooltip={`${c.course_code} — ${c.course_name}`}
                      maxWidth={160}
                      className="text-slate-700 dark:text-slate-200"
                    />
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
