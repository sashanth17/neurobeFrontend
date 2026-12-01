import React from "react";
import { Search, Archive, Layers, Filter, X } from "lucide-react";
import StyledSelect from "@/components/academic-admin/StyledSelect";

interface CiaTestsTabsProps {
  activeTab: "active" | "archived";
  onTabChange: (tab: "active" | "archived") => void;
  activeCount: number;
  archivedCount: number;
  search: string;
  onSearchChange: (val: string) => void;
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
}

export const CiaTestsTabs: React.FC<CiaTestsTabsProps> = ({
  activeTab,
  onTabChange,
  activeCount,
  archivedCount,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
}) => {
  return (
    <div className="ui-card flex flex-col justify-between gap-3 md:flex-row md:items-center">
      {/* Primary Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onTabChange("active")}
          className={`ui-tab-pill-2 ${
            activeTab === "active" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>Active Assessments</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              activeTab === "active"
                ? "bg-white/20 text-white"
                : "bg-white text-slate-700 dark:bg-slate-700 dark:text-slate-200"
            }`}
          >
            {activeCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange("archived")}
          className={`ui-tab-pill-2 ${
            activeTab === "archived" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
          }`}
        >
          <Archive className="h-4 w-4" />
          <span>Archived Assessments</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
              activeTab === "archived"
                ? "bg-white/20 text-white"
                : "bg-white text-slate-700 dark:bg-slate-700 dark:text-slate-200"
            }`}
          >
            {archivedCount}
          </span>
        </button>
      </div>

      {/* Filter and Search on Right */}
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Search */}
        <div className="ui-search-wrap w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search test name or code..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="ui-search-input"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              title="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Status Dropdown */}
        <div className="flex items-center gap-1.5">
          <Filter className="h-3.5 w-3.5 shrink-0 text-tabicon" />
          <StyledSelect
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="ui-select"
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="scheduled">Scheduled</option>
            <option value="published">Published</option>
            <option value="completed">Completed</option>
          </StyledSelect>
        </div>
      </div>
    </div>
  );
};

export default CiaTestsTabs;
