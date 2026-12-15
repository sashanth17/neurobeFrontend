import React from "react";
import { Sliders } from "lucide-react";
import StyledSelect from "@/components/academic-admin/StyledSelect";

interface ThresholdControlsBarProps {
  passThreshold: number;
  onPassThresholdChange: (val: number) => void;
  kLevelThreshold: number;
  onKLevelThresholdChange: (val: number) => void;
  syllabusThreshold: number;
  onSyllabusThresholdChange: (val: number) => void;
}

const PRESETS = [30, 40, 50, 60, 70, 75, 80, 90];

export default function ThresholdControlsBar({
  passThreshold,
  onPassThresholdChange,
  kLevelThreshold,
  onKLevelThresholdChange,
  syllabusThreshold,
  onSyllabusThresholdChange,
}: ThresholdControlsBarProps) {
  const renderThresholdControl = (
    label: string,
    value: number,
    onChange: (v: number) => void,
    accentClass: string
  ) => (
    <div className="flex items-center gap-1.5 text-xs">
      <span className={`font-bold ${accentClass}`}>{label}:</span>
      <StyledSelect
        value={PRESETS.includes(value) ? value : "custom"}
        onChange={(e) => {
          if (e.target.value !== "custom") {
            onChange(Number(e.target.value));
          }
        }}
        className="ui-select !py-1 !px-2.5 !min-w-[82px] cursor-pointer text-xs"
      >
        {PRESETS.map((p) => (
          <option key={p} value={p}>
            {p}%
          </option>
        ))}
        {!PRESETS.includes(value) && <option value="custom">{value}%</option>}
      </StyledSelect>
      <input
        type="number"
        min={1}
        max={100}
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (!Number.isNaN(n) && n >= 1 && n <= 100) {
            onChange(n);
          }
        }}
        aria-label={`${label} custom percentage`}
        className="w-14 rounded-lg border border-slate-200 bg-white px-2 py-1 text-center text-xs font-bold text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
      />
    </div>
  );

  return (
    <div className="ui-card-compact !py-2.5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
        <Sliders className="h-3.5 w-3.5 text-indigo-600" />
        <span>Threshold Controls</span>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {renderThresholdControl("CIA & MCQ Pass", passThreshold, onPassThresholdChange, "text-indigo-700 dark:text-indigo-300")}
        {renderThresholdControl("K-Level Target", kLevelThreshold, onKLevelThresholdChange, "text-purple-700 dark:text-purple-300")}
        {renderThresholdControl("Syllabus Low-Coverage", syllabusThreshold, onSyllabusThresholdChange, "text-rose-700 dark:text-rose-300")}
      </div>
    </div>
  );
}
