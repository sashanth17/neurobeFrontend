import React, { useState } from "react";
import { AlertCircle, ChevronRight, X, UserX, AlertTriangle } from "lucide-react";
import { ExcludedStudentInfo } from "@/services/courseAnalyticsService";

interface ExcludedStudentsModalProps {
  excludedSummary?: {
    total_excluded: number;
    students: ExcludedStudentInfo[];
  };
}

const ExcludedStudentsModal: React.FC<ExcludedStudentsModalProps> = ({ excludedSummary }) => {
  const [isOpen, setIsOpen] = useState(false);

  if (!excludedSummary || excludedSummary.total_excluded === 0) {
    return null;
  }

  const { total_excluded, students } = excludedSummary;

  return (
    <>
      {/* Exclusion Notification Banner */}
      <div className="ui-card-compact flex flex-wrap items-center justify-between gap-3 border-amber-200/80 bg-amber-50/70 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-200">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span className="ui-body-text">
            <strong className="font-semibold">{total_excluded} student{total_excluded > 1 ? "s" : ""}</strong> excluded
            from the distribution because they haven't attended all selected tests.
          </span>
        </div>
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="ui-btn-secondary-sm"
        >
          <span>View Excluded Details</span>
          <ChevronRight className="h-3 w-3" />
        </button>
      </div>

      {/* Modal Dialog */}
      {isOpen && (
        <div className="ui-modal-backdrop">
          <div className="ui-card relative w-full max-w-2xl shadow-2xl sm:p-6">
            {/* Header */}
            <div className="ui-card-header">
              <div className="flex items-center gap-2.5">
                <div className="ui-icon-badge">
                  <UserX />
                </div>
                <div>
                  <h3 className="section-ti">
                    Excluded Students ({total_excluded})
                  </h3>
                  <p className="section-mini-cap">
                    Students omitted from analytics due to incomplete test attendance
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="ui-btn-icon"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* List */}
            <div className="mt-4 max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {students.map((st, i) => (
                <div key={i} className="py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="ui-badge-code font-mono">
                      {st.student_id}
                    </span>
                    <span className="section-ti-sec">
                      {st.student_name}
                    </span>
                    <span className="ui-muted-text">
                      {st.instance_name}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="ui-muted-text">Missed:</span>
                    {st.missed_tests.map((m, mi) => (
                      <span
                        key={mi}
                        className="ui-badge-warning"
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="ui-modal-footer">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="ui-btn-primary-sm"
              >
                <span>Close</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ExcludedStudentsModal;
