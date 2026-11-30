import React from "react";
import { FileText, Plus, Archive, HelpCircle } from "lucide-react";
import { CIATestItem } from "@/types/cia-test.types";
import CiaTestCard from "./CiaTestCard";

interface CiaTestListProps {
  tests: CIATestItem[];
  loading: boolean;
  isArchivedView: boolean;
  actionLoadingId: number | null;
  onArchive: (id: number) => void;
  onUnarchive: (id: number) => void;
  onDelete: (id: number) => void;
  onEdit?: (id: number) => void;
  onCreateClick: () => void;
}

export const CiaTestList: React.FC<CiaTestListProps> = ({
  tests,
  loading,
  isArchivedView,
  actionLoadingId,
  onArchive,
  onUnarchive,
  onDelete,
  onEdit,
  onCreateClick,
}) => {
  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="ui-subcard animate-pulse space-y-3 p-5"
          >
            <div className="flex justify-between">
              <div className="flex gap-2">
                <div className="h-6 w-16 rounded-md bg-slate-200 dark:bg-slate-700" />
                <div className="h-6 w-24 rounded-md bg-slate-200 dark:bg-slate-700" />
              </div>
              <div className="h-6 w-8 rounded-md bg-slate-200 dark:bg-slate-700" />
            </div>
            <div className="h-6 w-1/2 rounded-md bg-slate-200 dark:bg-slate-700" />
            <div className="h-10 w-full rounded-xl bg-slate-100 dark:bg-slate-700/60" />
            <div className="h-6 w-1/3 rounded-md bg-slate-200 dark:bg-slate-700" />
          </div>
        ))}
      </div>
    );
  }

  if (tests.length === 0) {
    return (
      <div className="ui-empty-state">
        <div className="ui-icon-badge !h-12 !w-12 mb-3">
          {isArchivedView ? (
            <Archive className="h-6 w-6" />
          ) : (
            <FileText className="h-6 w-6" />
          )}
        </div>
        <h3 className="section-ti mb-1">
          {isArchivedView ? "No Archived CIA Assessments" : "No Active CIA Assessments"}
        </h3>
        <p className="section-mini-cap max-w-md mb-5">
          {isArchivedView
            ? "Completed or retired CIA exams moved to the archive will appear here for historical mark records."
            : "No continuous internal assessment exams have been created for this course yet. Create one and assign it across multiple sections simultaneously."}
        </p>

        {!isArchivedView && (
          <button
            type="button"
            onClick={onCreateClick}
            className="ui-btn-primary-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Create First CIA Test</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {tests.map((test) => (
        <CiaTestCard
          key={test.id}
          test={test}
          isArchivedView={isArchivedView}
          actionLoading={actionLoadingId === test.id}
          onArchive={onArchive}
          onUnarchive={onUnarchive}
          onDelete={onDelete}
          onEdit={onEdit}
        />
      ))}
    </div>
  );
};

export default CiaTestList;
