import React from "react";
import { Plus, Award, Layers, Clock, Archive } from "lucide-react";
import { CIATestItem } from "@/types/cia-test.types";

interface CiaTestsHeaderProps {
  courseCode: string;
  courseTitle: string;
  activeCount: number;
  archivedCount: number;
  onCreateClick: () => void;
}

export const CiaTestsHeader: React.FC<CiaTestsHeaderProps> = ({
  courseCode,
  courseTitle,
  activeCount,
  archivedCount,
  onCreateClick,
}) => {
  return (
    <div className="ui-card space-y-4">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        {/* Title and metadata */}
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span className="ui-badge-code">{courseCode || "COURSE"}</span>
            <span className="section-mini-cap">
              Continuous Internal Assessment (CIA) Management
            </span>
          </div>
          <h2 className="section-ti">
            {courseTitle || "Course Assessments"}
          </h2>
          <p className="section-mini-cap mt-1">
            Create and schedule unified assessments across multiple course sections, manage question papers, and archive past exams.
          </p>
        </div>

        {/* Create CIA CTA Button */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onCreateClick}
            className="ui-btn-primary"
          >
            <Plus className="h-4 w-4" />
            <span>Create CIA Test</span>
          </button>
        </div>
      </div>

      {/* Quick Status Stats Row */}
      <div className="grid grid-cols-1 gap-3 border-t border-indigo-100/80 pt-4 dark:border-slate-800 sm:grid-cols-2 lg:grid-cols-4">
        <div className="stat-card stat-card-indigo">
          <div className="ui-icon-badge shrink-0">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <p className="stat-value">{activeCount}</p>
            <p className="stat-label">Active Exams</p>
          </div>
        </div>

        <div className="stat-card stat-card-amber">
          <div className="ui-icon-badge shrink-0 text-amber-600 dark:text-amber-400">
            <Archive className="h-5 w-5" />
          </div>
          <div>
            <p className="stat-value">{archivedCount}</p>
            <p className="stat-label">Archived Records</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CiaTestsHeader;
