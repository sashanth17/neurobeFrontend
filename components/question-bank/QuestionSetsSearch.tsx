import { Search } from "lucide-react";
import { useState } from "react";
import StyledSelect from "@/components/academic-admin/StyledSelect";

const UNIT_OPTIONS = [
  { value: "all", label: "All Units" },
  { value: "unit-1", label: "Unit 1" },
  { value: "unit-2", label: "Unit 2" },
  { value: "unit-3", label: "Unit 3" },
  { value: "unit-4", label: "Unit 4" },
];

export interface TabItem {
  key: string;
  label: string;
  count?: number;
}

interface QuestionSetsSearchProps {
  onSearch?: (value: string) => void;
  onUnitChange?: (unit: string) => void;
  tabs?: TabItem[];
  activeTab?: string;
  onTabChange?: (tabKey: string) => void;
  placeholder?: string;
  showUnitSelect?: boolean;
}

const QuestionSetsSearch = ({
  onSearch,
  onUnitChange,
  tabs,
  activeTab,
  onTabChange,
  placeholder = "Search Question Sets by name or topic...",
  showUnitSelect = true,
}: QuestionSetsSearchProps) => {
  const [unit, setUnit] = useState(UNIT_OPTIONS[0].value);

  return (
    <div className="ui-card-compact flex flex-col sm:flex-row items-center justify-between gap-3">
      {/* Search Input + Optional Unit Select */}
      <div className="flex flex-1 flex-wrap items-center gap-2.5 w-full">
        <div className="ui-search-wrap flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder={placeholder}
            className="ui-search-input !h-9"
            onChange={(e) => onSearch?.(e.target.value)}
          />
        </div>
        {showUnitSelect && (
          <StyledSelect
            value={unit}
            onChange={(e) => {
              const val = String(e.target.value || "all");
              setUnit(val);
              onUnitChange?.(val);
            }}
            className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5 min-w-[130px]"
          >
            {UNIT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </StyledSelect>
        )}
      </div>

      {/* Right Side Tabs (.ui-tab-bar-in + .ui-tab-pill) */}
      {tabs && tabs.length > 0 && (
        <div className="ui-tab-bar-in !flex-nowrap max-w-full overflow-x-auto scrollbar-thin shrink-0">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onTabChange?.(tab.key)}
                className={`ui-tab-pill !px-3 !py-1.5 cursor-pointer ${
                  isActive ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                }`}
              >
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default QuestionSetsSearch;
