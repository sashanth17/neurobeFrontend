import React from "react";
import {
  TrendingUp,
  BarChart3,
  ScatterChart as ScatterIcon,
  PieChart as PieIcon,
  Layers,
  CircleDot,
  Radio,
  Sliders,
} from "lucide-react";
import { ChartType } from "./ScoreChart";
import StyledSelect from "@/components/academic-admin/StyledSelect";

interface AxisControlsProps {
  chartType: ChartType;
  onChartTypeChange: (type: ChartType) => void;
  scaleMode: "percent" | "raw";
  onScaleModeChange: (mode: "percent" | "raw") => void;
  canUseRawMarks: boolean;
  yAxisMode: "count" | "percent";
  onYAxisModeChange: (mode: "count" | "percent") => void;
  bandStep: number;
  onBandStepChange: (step: number) => void;
}

const CHART_TYPES: { id: ChartType; label: string; icon: React.ReactNode }[] = [
  { id: "line", label: "Line", icon: <TrendingUp className="h-4 w-4" /> },
  { id: "spline", label: "Spline", icon: <TrendingUp className="h-4 w-4 stroke-[2.5]" /> },
  { id: "bar", label: "Grouped Bar", icon: <BarChart3 className="h-4 w-4" /> },
  { id: "histogram", label: "Histogram", icon: <Layers className="h-4 w-4" /> },
  { id: "scatter", label: "Scatter", icon: <ScatterIcon className="h-4 w-4" /> },
  { id: "bubble", label: "Bubble", icon: <CircleDot className="h-4 w-4" /> },
  { id: "radar", label: "Radar", icon: <Radio className="h-4 w-4" /> },
  { id: "pie", label: "Pie", icon: <PieIcon className="h-4 w-4" /> },
];

const AxisControls: React.FC<AxisControlsProps> = ({
  chartType,
  onChartTypeChange,
  scaleMode,
  onScaleModeChange,
  canUseRawMarks,
  yAxisMode,
  onYAxisModeChange,
  bandStep,
  onBandStepChange,
}) => {
  return (
    <div className="ui-card-compact flex flex-wrap items-center justify-between gap-4 overflow-x-auto scrollbar-thin">
      {/* Chart Type Selector */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-thin shrink-0 max-w-full">
        <span className="ui-label uppercase tracking-wider shrink-0">
          Chart:
        </span>
        <div className="ui-tab-bar-in !flex-nowrap shrink-0">
          {CHART_TYPES.map((t) => (
            <button
              type="button"
              key={t.id}
              onClick={() => onChartTypeChange(t.id)}
              className={`ui-tab-pill !px-3 !py-1.5 ${
                chartType === t.id
                  ? "ui-tab-pill-active"
                  : "ui-tab-pill-idle"
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Axis & Scale Adjustment */}
      <div className="flex flex-wrap items-center gap-3 shrink-0">
        {/* X-Axis Scale: Percent vs Raw */}
        <div className="flex items-center gap-2">
          <span className="ui-label shrink-0">X-Scale:</span>
          <div className="ui-tab-bar-in">
            <button
              type="button"
              onClick={() => onScaleModeChange("percent")}
              className={`ui-tab-pill !px-3 !py-1 ${
                scaleMode === "percent"
                  ? "ui-tab-pill-active"
                  : "ui-tab-pill-idle"
              }`}
            >
              <span>Percent (0–100%)</span>
            </button>
            <button
              type="button"
              onClick={() => canUseRawMarks && onScaleModeChange("raw")}
              disabled={!canUseRawMarks}
              title={
                !canUseRawMarks
                  ? "Raw marks mode is disabled because selected tests have different maximum marks."
                  : ""
              }
              className={`ui-tab-pill !px-3 !py-1 ${
                scaleMode === "raw"
                  ? "ui-tab-pill-active"
                  : "ui-tab-pill-idle"
              } disabled:cursor-not-allowed disabled:opacity-40`}
            >
              <span>Raw Marks</span>
            </button>
          </div>
        </div>

        {/* Band Width Slider/Buttons */}
        <div className="flex items-center gap-2">
          <span className="ui-label shrink-0">Band Width:</span>
          <StyledSelect
            value={bandStep}
            onChange={(e) => onBandStepChange(Number(e.target.value))}
            className="ui-select !py-1.5"
          >
            <option value={5}>5 marks / band</option>
            <option value={10}>10 marks / band</option>
            <option value={20}>20 marks / band</option>
          </StyledSelect>
        </div>

        {/* Y-Axis Mode: Student Count vs % of Class */}
        <div className="flex items-center gap-2">
          <span className="ui-label shrink-0">Y-Axis:</span>
          <div className="ui-tab-bar-in">
            <button
              type="button"
              onClick={() => onYAxisModeChange("count")}
              className={`ui-tab-pill !px-3 !py-1 ${
                yAxisMode === "count"
                  ? "ui-tab-pill-active"
                  : "ui-tab-pill-idle"
              }`}
            >
              <span>Count</span>
            </button>
            <button
              type="button"
              onClick={() => onYAxisModeChange("percent")}
              className={`ui-tab-pill !px-3 !py-1 ${
                yAxisMode === "percent"
                  ? "ui-tab-pill-active"
                  : "ui-tab-pill-idle"
              }`}
            >
              <span>% of Class</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AxisControls;
