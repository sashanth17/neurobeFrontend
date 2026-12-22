import React, { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/router";
import {
  Sparkles,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Search,
  Calculator,
  Briefcase,
  Code2,
  HelpCircle,
  RotateCcw,
  CheckSquare,
  Square,
  Minus,
  Plus,
  Layers,
  ExternalLink,
} from "lucide-react";
import { PEDAGOGICAL_PRESETS } from "./types";

export interface SubtopicItem {
  id?: string;
  code?: string;
  title: string;
}

export interface TopicItem {
  id?: string;
  code?: string;
  title: string;
  subtopics?: SubtopicItem[];
}

export interface HierarchyUnitItem {
  unit_number: number;
  unit_title: string;
  topics: TopicItem[];
}

export interface SimplifiedMCQGeneratorProps {
  courseId?: string | number;
  courseCode: string;
  courseTitle: string;
  hierarchyUnits: HierarchyUnitItem[];
  loadingHierarchy?: boolean;
  onGenerate: (payload: {
    selectedUnits: HierarchyUnitItem[];
    bloomCounts: Record<string, number>;
    totalQuestions: number;
    activePresetId: string | null;
    activePresetDescription: string;
    includeExplanation: boolean;
    shuffleOptions: boolean;
    enableBreakdown?: boolean;
    difficultyBreakdown?: Record<string, { easy: number; medium: number; hard: number }>;
  }) => Promise<void>;
  isGeneratingAI: boolean;
  generationStatus?: "idle" | "generating" | "completed" | "failed";
  generationError?: string | null;
  generatedCount?: number;
  onViewBank?: () => void;
}

const BLOOM_LEVELS = [
  {
    level: "K1",
    label: "K1 – Remembering",
    shortName: "Remembering",
    verbs: "Recall facts, definitions & terms",
    color: "indigo",
  },
  {
    level: "K2",
    label: "K2 – Understanding",
    shortName: "Understanding",
    verbs: "Explain concepts, summarize & classify",
    color: "blue",
  },
  {
    level: "K3",
    label: "K3 – Applying",
    shortName: "Applying",
    verbs: "Solve problems, calculate & demonstrate",
    color: "emerald",
  },
  {
    level: "K4",
    label: "K4 – Analyzing",
    shortName: "Analyzing",
    verbs: "Differentiate, compare & draw links",
    color: "amber",
  },
  {
    level: "K5",
    label: "K5 – Evaluating",
    shortName: "Evaluating",
    verbs: "Assess, justify, critique & validate",
    color: "orange",
  },
  {
    level: "K6",
    label: "K6 – Creating",
    shortName: "Creating",
    verbs: "Design, construct & formulate solutions",
    color: "purple",
  },
];

export const SimplifiedMCQGenerator: React.FC<SimplifiedMCQGeneratorProps> = ({
  courseId,
  courseCode,
  courseTitle,
  hierarchyUnits,
  loadingHierarchy = false,
  onGenerate,
  isGeneratingAI,
  generationStatus = "idle",
  generationError = null,
  generatedCount,
  onViewBank,
}) => {
  const router = useRouter();
  // Topic search term
  const [topicSearch, setTopicSearch] = useState("");

  // Accordion state for units (all collapsed by default)
  const [expandedUnits, setExpandedUnits] = useState<Record<number, boolean>>({});

  // Selected topics & subtopics tracked by unique keys
  // Key format: "u{unit_number}-t{topicIndex}" and "u{unit_number}-t{topicIndex}-s{subtopicIndex}"
  const [selectedTopicKeys, setSelectedTopicKeys] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    // Default select all topics & subtopics of first unit if available
    if (hierarchyUnits && hierarchyUnits.length > 0) {
      const u1 = hierarchyUnits[0];
      (u1.topics || []).forEach((t, tIdx) => {
        initial.add(`u${u1.unit_number}-t${tIdx}`);
        (t.subtopics || []).forEach((_, sIdx) => {
          initial.add(`u${u1.unit_number}-t${tIdx}-s${sIdx}`);
        });
      });
    }
    return initial;
  });

  // Bloom's Stratification (1D) counts: K1..K6
  const [bloomCounts, setBloomCounts] = useState<Record<string, number>>({
    K1: 2,
    K2: 2,
    K3: 1,
    K4: 0,
    K5: 0,
    K6: 0,
  });

  // Question Breakdown by difficulty toggle (Easy / Medium / Hard)
  const [enableBreakdown, setEnableBreakdown] = useState<boolean>(false);

  // Difficulty breakdown state per knowledge level
  const [difficultyBreakdown, setDifficultyBreakdown] = useState<
    Record<string, { easy: number; medium: number; hard: number }>
  >({
    K1: { easy: 2, medium: 0, hard: 0 },
    K2: { easy: 1, medium: 1, hard: 0 },
    K3: { easy: 0, medium: 1, hard: 0 },
    K4: { easy: 0, medium: 0, hard: 0 },
    K5: { easy: 0, medium: 0, hard: 0 },
    K6: { easy: 0, medium: 0, hard: 0 },
  });

  // Automatically select first unit topics when hierarchyUnits are loaded/updated
  useEffect(() => {
    if (hierarchyUnits && hierarchyUnits.length > 0) {
      setSelectedTopicKeys((prev) => {
        // If selection is empty or has keys not present in current hierarchyUnits, reinitialize
        const validKeyExists = Array.from(prev).some((k) => {
          const match = k.match(/^u(\d+)-t(\d+)$/);
          if (!match) return false;
          const uNum = Number(match[1]);
          const tIdx = Number(match[2]);
          const u = hierarchyUnits.find((unit) => unit.unit_number === uNum);
          return u && u.topics && u.topics[tIdx];
        });

        if (!validKeyExists || prev.size === 0) {
          const initial = new Set<string>();
          const u1 = hierarchyUnits[0];
          (u1.topics || []).forEach((t, tIdx) => {
            initial.add(`u${u1.unit_number}-t${tIdx}`);
            (t.subtopics || []).forEach((_, sIdx) => {
              initial.add(`u${u1.unit_number}-t${tIdx}-s${sIdx}`);
            });
          });
          return initial;
        }
        return prev;
      });
    }
  }, [hierarchyUnits]);

  // Pedagogical Focus: exactly the 4 presets
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  // Settings
  const [includeExplanation, setIncludeExplanation] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(true);

  // Total questions count derived from either difficulty breakdown or Bloom's levels
  const totalQuestions = useMemo(() => {
    if (enableBreakdown) {
      return Object.values(difficultyBreakdown).reduce(
        (acc, diff) => acc + (diff.easy || 0) + (diff.medium || 0) + (diff.hard || 0),
        0
      );
    }
    return Object.values(bloomCounts).reduce((acc, v) => acc + (Number(v) || 0), 0);
  }, [enableBreakdown, difficultyBreakdown, bloomCounts]);

  // Topic Selection Helpers
  const toggleUnitAccordion = (uNum: number) => {
    setExpandedUnits((prev) => ({ ...prev, [uNum]: !prev[uNum] }));
  };

  const handleToggleTopic = (uNum: number, tIdx: number, topic: TopicItem) => {
    const tKey = `u${uNum}-t${tIdx}`;
    const next = new Set(selectedTopicKeys);
    const isCurrentlySelected = next.has(tKey);

    if (isCurrentlySelected) {
      // Deselect topic and all its subtopics
      next.delete(tKey);
      (topic.subtopics || []).forEach((_, sIdx) => {
        next.delete(`u${uNum}-t${tIdx}-s${sIdx}`);
      });
    } else {
      // Select topic and all its subtopics
      next.add(tKey);
      (topic.subtopics || []).forEach((_, sIdx) => {
        next.add(`u${uNum}-t${tIdx}-s${sIdx}`);
      });
    }

    setSelectedTopicKeys(next);
  };

  const handleToggleSubtopic = (uNum: number, tIdx: number, sIdx: number) => {
    const sKey = `u${uNum}-t${tIdx}-s${sIdx}`;
    const tKey = `u${uNum}-t${tIdx}`;
    const next = new Set(selectedTopicKeys);

    if (next.has(sKey)) {
      next.delete(sKey);
    } else {
      next.add(sKey);
      // Ensure parent topic is checked
      next.add(tKey);
    }

    setSelectedTopicKeys(next);
  };

  const handleToggleUnitAll = (unit: HierarchyUnitItem) => {
    const next = new Set(selectedTopicKeys);
    // Check if all topics in this unit are currently selected
    const allSelected = (unit.topics || []).every((_, tIdx) =>
      next.has(`u${unit.unit_number}-t${tIdx}`)
    );

    (unit.topics || []).forEach((t, tIdx) => {
      const tKey = `u${unit.unit_number}-t${tIdx}`;
      if (allSelected) {
        next.delete(tKey);
        (t.subtopics || []).forEach((_, sIdx) => {
          next.delete(`u${unit.unit_number}-t${tIdx}-s${sIdx}`);
        });
      } else {
        next.add(tKey);
        (t.subtopics || []).forEach((_, sIdx) => {
          next.add(`u${unit.unit_number}-t${tIdx}-s${sIdx}`);
        });
      }
    });

    setSelectedTopicKeys(next);
  };

  const handleSelectAllAll = () => {
    const next = new Set<string>();
    hierarchyUnits.forEach((u) => {
      (u.topics || []).forEach((t, tIdx) => {
        next.add(`u${u.unit_number}-t${tIdx}`);
        (t.subtopics || []).forEach((_, sIdx) => {
          next.add(`u${u.unit_number}-t${tIdx}-s${sIdx}`);
        });
      });
    });
    setSelectedTopicKeys(next);
  };

  const handleDeselectAllAll = () => {
    setSelectedTopicKeys(new Set());
  };

  const MAX_MCQ_QUESTIONS = 60;

  // Bloom's Count Helpers
  const updateBloomCount = (level: string, delta: number) => {
    setBloomCounts((prev) => {
      const current = prev[level] || 0;
      const otherTotal = Object.entries(prev).reduce(
        (sum, [k, v]) => (k === level ? sum : sum + (Number(v) || 0)),
        0,
      );
      const maxForLevel = Math.max(0, MAX_MCQ_QUESTIONS - otherTotal);
      const nextVal = Math.max(0, Math.min(maxForLevel, current + delta));
      return { ...prev, [level]: nextVal };
    });
  };

  const setBloomExact = (level: string, val: number) => {
    const safeVal = Math.max(0, isNaN(val) ? 0 : val);
    setBloomCounts((prev) => {
      const otherTotal = Object.entries(prev).reduce(
        (sum, [k, v]) => (k === level ? sum : sum + (Number(v) || 0)),
        0,
      );
      const maxForLevel = Math.max(0, MAX_MCQ_QUESTIONS - otherTotal);
      return {
        ...prev,
        [level]: Math.min(maxForLevel, safeVal),
      };
    });
  };

  // Difficulty Breakdown Helpers (Easy / Medium / Hard)
  const updateDifficultyCount = (level: string, diff: "easy" | "medium" | "hard", delta: number) => {
    setDifficultyBreakdown((prev) => {
      const current = prev[level] || { easy: 0, medium: 0, hard: 0 };
      const totalAcrossAll = Object.values(prev).reduce(
        (sum, b) => sum + (b.easy || 0) + (b.medium || 0) + (b.hard || 0),
        0,
      );
      const currentDiffVal = current[diff] || 0;
      const otherAllTotal = totalAcrossAll - currentDiffVal;
      const maxForDiff = Math.max(0, MAX_MCQ_QUESTIONS - otherAllTotal);
      const nextVal = Math.max(0, Math.min(maxForDiff, currentDiffVal + delta));
      const updatedLevel = { ...current, [diff]: nextVal };
      const nextBreakdown = { ...prev, [level]: updatedLevel };

      // Sync bloomCounts[level] with the new level total
      const newLevelTotal = updatedLevel.easy + updatedLevel.medium + updatedLevel.hard;
      setBloomCounts((bPrev) => ({ ...bPrev, [level]: newLevelTotal }));

      return nextBreakdown;
    });
  };

  const setDifficultyExact = (level: string, diff: "easy" | "medium" | "hard", val: number) => {
    const safeVal = Math.max(0, isNaN(val) ? 0 : val);
    setDifficultyBreakdown((prev) => {
      const current = prev[level] || { easy: 0, medium: 0, hard: 0 };
      const totalAcrossAll = Object.values(prev).reduce(
        (sum, b) => sum + (b.easy || 0) + (b.medium || 0) + (b.hard || 0),
        0,
      );
      const currentDiffVal = current[diff] || 0;
      const otherAllTotal = totalAcrossAll - currentDiffVal;
      const maxForDiff = Math.max(0, MAX_MCQ_QUESTIONS - otherAllTotal);
      const cleanVal = Math.min(maxForDiff, safeVal);
      const updatedLevel = { ...current, [diff]: cleanVal };
      const nextBreakdown = { ...prev, [level]: updatedLevel };

      // Sync bloomCounts[level] with the new level total
      const newLevelTotal = updatedLevel.easy + updatedLevel.medium + updatedLevel.hard;
      setBloomCounts((bPrev) => ({ ...bPrev, [level]: newLevelTotal }));

      return nextBreakdown;
    });
  };

  const toggleBreakdown = () => {
    const nextState = !enableBreakdown;
    setEnableBreakdown(nextState);
    if (nextState) {
      // Synchronize difficulty breakdown so it matches the current bloomCounts
      setDifficultyBreakdown((prev) => {
        const updated = { ...prev };
        BLOOM_LEVELS.forEach((bl) => {
          const total = bloomCounts[bl.level] || 0;
          const currentTotal =
            (updated[bl.level]?.easy || 0) +
            (updated[bl.level]?.medium || 0) +
            (updated[bl.level]?.hard || 0);

          if (currentTotal !== total) {
            if (bl.level === "K1") {
              updated[bl.level] = { easy: total, medium: 0, hard: 0 };
            } else if (bl.level === "K2") {
              const med = Math.floor(total / 2);
              updated[bl.level] = { easy: total - med, medium: med, hard: 0 };
            } else if (bl.level === "K3") {
              const easy = Math.floor(total / 3);
              const hard = Math.floor(total / 3);
              updated[bl.level] = { easy, medium: total - easy - hard, hard };
            } else if (bl.level === "K4") {
              const hard = Math.floor(total / 2);
              updated[bl.level] = { easy: 0, medium: total - hard, hard };
            } else {
              updated[bl.level] = { easy: 0, medium: 0, hard: total };
            }
          }
        });
        return updated;
      });
    }
  };

  const applyPreset = (preset: "balanced" | "foundational" | "advanced" | "reset") => {
    let nextBloom = { K1: 2, K2: 3, K3: 2, K4: 1, K5: 0, K6: 0 };
    let nextDiff = {
      K1: { easy: 2, medium: 0, hard: 0 },
      K2: { easy: 1, medium: 2, hard: 0 },
      K3: { easy: 0, medium: 2, hard: 0 },
      K4: { easy: 0, medium: 0, hard: 1 },
      K5: { easy: 0, medium: 0, hard: 0 },
      K6: { easy: 0, medium: 0, hard: 0 },
    };

    if (preset === "reset") {
      nextBloom = { K1: 0, K2: 0, K3: 0, K4: 0, K5: 0, K6: 0 };
      nextDiff = {
        K1: { easy: 0, medium: 0, hard: 0 },
        K2: { easy: 0, medium: 0, hard: 0 },
        K3: { easy: 0, medium: 0, hard: 0 },
        K4: { easy: 0, medium: 0, hard: 0 },
        K5: { easy: 0, medium: 0, hard: 0 },
        K6: { easy: 0, medium: 0, hard: 0 },
      };
    } else if (preset === "foundational") {
      nextBloom = { K1: 3, K2: 3, K3: 0, K4: 0, K5: 0, K6: 0 };
      nextDiff = {
        K1: { easy: 2, medium: 1, hard: 0 },
        K2: { easy: 1, medium: 2, hard: 0 },
        K3: { easy: 0, medium: 0, hard: 0 },
        K4: { easy: 0, medium: 0, hard: 0 },
        K5: { easy: 0, medium: 0, hard: 0 },
        K6: { easy: 0, medium: 0, hard: 0 },
      };
    } else if (preset === "advanced") {
      nextBloom = { K1: 0, K2: 1, K3: 3, K4: 3, K5: 1, K6: 0 };
      nextDiff = {
        K1: { easy: 0, medium: 0, hard: 0 },
        K2: { easy: 0, medium: 1, hard: 0 },
        K3: { easy: 0, medium: 2, hard: 1 },
        K4: { easy: 0, medium: 1, hard: 2 },
        K5: { easy: 0, medium: 0, hard: 1 },
        K6: { easy: 0, medium: 0, hard: 0 },
      };
    }

    setBloomCounts(nextBloom);
    setDifficultyBreakdown(nextDiff);
  };

  // Build the filtered selected units for payload
  const buildSelectedUnitsPayload = (): HierarchyUnitItem[] => {
    const selectedUnits: HierarchyUnitItem[] = [];

    hierarchyUnits.forEach((u) => {
      const matchedTopics: TopicItem[] = [];

      (u.topics || []).forEach((t, tIdx) => {
        const isTopicSelected = selectedTopicKeys.has(`u${u.unit_number}-t${tIdx}`);

        // Filter subtopics that are selected
        const matchedSubtopics = (t.subtopics || []).filter((_, sIdx) =>
          selectedTopicKeys.has(`u${u.unit_number}-t${tIdx}-s${sIdx}`)
        );

        if (isTopicSelected || matchedSubtopics.length > 0) {
          matchedTopics.push({
            id: t.id || String(tIdx + 1),
            code: t.code || `${u.unit_number}.${tIdx + 1}`,
            title: t.title,
            subtopics: matchedSubtopics.map((st, sIdx) => ({
              id: st.id || String(sIdx + 1),
              code: st.code || `${u.unit_number}.${tIdx + 1}.${sIdx + 1}`,
              title: st.title,
            })),
          });
        }
      });

      if (matchedTopics.length > 0) {
        selectedUnits.push({
          unit_number: u.unit_number,
          unit_title: u.unit_title,
          topics: matchedTopics,
        });
      }
    });

    return selectedUnits;
  };

  const selectedUnitsPayload = useMemo(buildSelectedUnitsPayload, [hierarchyUnits, selectedTopicKeys]);

  const totalSelectedTopicsCount = selectedUnitsPayload.reduce(
    (acc, u) => acc + (u.topics?.length || 0),
    0
  );

  const totalSelectedSubtopicsCount = selectedUnitsPayload.reduce(
    (acc, u) => acc + (u.topics || []).reduce((s, t) => s + (t.subtopics?.length || 0), 0),
    0
  );

  // Validate form
  const effectiveIsGenerating = isGeneratingAI || generationStatus === "generating";
  const canGenerate = totalQuestions > 0 && totalQuestions <= MAX_MCQ_QUESTIONS && totalSelectedTopicsCount > 0 && !effectiveIsGenerating;

  const handleGenerateClick = () => {
    if (!canGenerate) return;

    const preset = PEDAGOGICAL_PRESETS.find((p) => p.id === activePresetId);
    onGenerate({
      selectedUnits: selectedUnitsPayload,
      bloomCounts,
      totalQuestions,
      activePresetId,
      activePresetDescription: preset ? preset.description : "",
      includeExplanation,
      shuffleOptions,
      enableBreakdown,
      difficultyBreakdown,
    });
  };

  const getPresetIcon = (iconName: string) => {
    switch (iconName) {
      case "Calculator":
        return <Calculator className="h-4 w-4" />;
      case "Briefcase":
        return <Briefcase className="h-4 w-4" />;
      case "Code2":
        return <Code2 className="h-4 w-4" />;
      case "BookOpen":
      default:
        return <BookOpen className="h-4 w-4" />;
    }
  };

  const BLOOM_STYLE_MAP: Record<
    string,
    { cardClass: string; codeColor: string }
  > = {
    K1: {
      cardClass: "stat-card-purple",
      codeColor: "!text-[#7046F8] dark:!text-purple-300",
    },
    K2: {
      cardClass: "stat-card-cyan",
      codeColor: "!text-cyan-600 dark:!text-cyan-300",
    },
    K3: {
      cardClass: "stat-card-amber",
      codeColor: "!text-amber-500 dark:!text-amber-300",
    },
    K4: {
      cardClass: "stat-card-indigo",
      codeColor: "!text-indigo-600 dark:!text-indigo-300",
    },
    K5: {
      cardClass: "stat-card-emerald",
      codeColor: "!text-emerald-600 dark:!text-emerald-300",
    },
    K6: {
      cardClass: "stat-card-rose",
      codeColor: "!text-rose-600 dark:!text-rose-300",
    },
  };

  return (
    <div className="space-y-4">
      {/* ── SECTION 1: Topics & Subtopics Selection ── */}
      <div className="ui-card  space-y-3.5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="ui-icon-badge">
              <BookOpen />
            </div>
            <span className="ui-badge-code">Step 1</span>
            <h3 className="section-ti">Select Topics &amp; Subtopics</h3>
          </div>

          {/* Quick Selection Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {(onViewBank || courseId) && (
              <button
                type="button"
                onClick={() => {
                  if (onViewBank) {
                    onViewBank();
                  } else if (courseId) {
                    router.push(`/neurobe/course-artifacts?course_id=${courseId}&tab=mcq_generation`);
                  }
                }}
                className="ui-btn-secondary-sm !rounded-full"
                title="Open MCQ Question Bank"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>View Question Bank</span>
                {!onViewBank && <ExternalLink className="h-3 w-3 opacity-70" />}
              </button>
            )}
            <span className="ui-badge-code !rounded-full !py-1">
              {totalSelectedTopicsCount} Topics &bull;{" "}
              {totalSelectedSubtopicsCount} Subtopics Selected
            </span>
          </div>
        </div>

        {/* Search bar */}
        <div className="ui-search-wrap">
          <Search className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search topics or subtopics in syllabus..."
            value={topicSearch}
            onChange={(e) => setTopicSearch(e.target.value)}
            className="ui-search-input !h-9 !rounded-xl"
          />
        </div>

        {loadingHierarchy ? (
          <div className="no-content-text py-8 text-center">
            Loading topic hierarchy...
          </div>
        ) : hierarchyUnits.length === 0 ? (
          <div className="ui-empty-state">
            <p className="no-content-text">
              No topics found. Please ensure topic hierarchy or syllabus
              extraction is active for this course.
            </p>
          </div>
        ) : (
          <div className="scrollbar-thin max-h-[380px] space-y-3 overflow-y-auto pr-1">
            {hierarchyUnits.map((u) => {
              const isExpanded =
                Boolean(expandedUnits[u.unit_number]) ||
                Boolean(topicSearch.trim());
              const unitTopics = u.topics || [];
              const filteredTopics = unitTopics.filter((t) => {
                if (!topicSearch) return true;
                const term = topicSearch.toLowerCase();
                const matchTopic = t.title.toLowerCase().includes(term);
                const matchSub = (t.subtopics || []).some((st) =>
                  st.title.toLowerCase().includes(term),
                );
                return matchTopic || matchSub;
              });

              if (filteredTopics.length === 0 && topicSearch) return null;

              const allInUnitSelected =
                unitTopics.length > 0 &&
                unitTopics.every((_, tIdx) =>
                  selectedTopicKeys.has(`u${u.unit_number}-t${tIdx}`),
                );

              const someInUnitSelected =
                !allInUnitSelected &&
                unitTopics.some((_, tIdx) =>
                  selectedTopicKeys.has(`u${u.unit_number}-t${tIdx}`),
                );

              const selectedInUnitCount = unitTopics.filter((_, tIdx) =>
                selectedTopicKeys.has(`u${u.unit_number}-t${tIdx}`),
              ).length;

              return (
                <div key={u.unit_number} className="space-y-2.5">
                  {/* Unit Accordion Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F5] bg-[#F5F7FF] px-3.5 py-2 dark:border-slate-700/80 dark:bg-slate-800/80">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={allInUnitSelected}
                        ref={(el) => {
                          if (el) el.indeterminate = someInUnitSelected;
                        }}
                        onChange={() => handleToggleUnitAll(u)}
                        className="h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => toggleUnitAccordion(u.unit_number)}
                        className="flex min-w-0 items-center gap-2 text-left"
                      >
                        <span className="ui-badge-code shrink-0">
                          Unit {u.unit_number}
                        </span>
                        <span className="section-ti-sec truncate">
                          {u.unit_title}
                        </span>
                      </button>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="ui-muted-text">
                        {selectedInUnitCount} / {unitTopics.length} Topics
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleUnitAccordion(u.unit_number)}
                        className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Unit Topics Grid */}
                  {isExpanded && (
                    <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                      {filteredTopics.map((topic) => {
                        const origTIdx = unitTopics.findIndex(
                          (t) => t.title === topic.title,
                        );
                        const tIdx = origTIdx >= 0 ? origTIdx : 0;
                        const tKey = `u${u.unit_number}-t${tIdx}`;
                        const isTopicChecked = selectedTopicKeys.has(tKey);
                        const subtopics = topic.subtopics || [];

                        return (
                          <div
                            key={tKey}
                            className={`rounded-xl border px-3.5 py-2.5 transition-colors ${
                              isTopicChecked
                                ? "border-indigo-300 bg-indigo-50/40 dark:border-indigo-800 dark:bg-indigo-950/20"
                                : "border-slate-200/75 bg-[#FAFBFF] hover:border-indigo-200 dark:border-slate-700/60 dark:bg-slate-800/30"
                            }`}
                          >
                            {/* Topic Checkbox + Title */}
                            <label className="flex cursor-pointer items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={isTopicChecked}
                                onChange={() =>
                                  handleToggleTopic(u.unit_number, tIdx, topic)
                                }
                                className="h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                              />
                              <span className="card-ti truncate">
                                {topic.title}
                              </span>
                            </label>

                            {/* Nested Subtopics */}
                            {subtopics.length > 0 && (
                              <div className="ml-6 mt-2 space-y-1.5 border-l-2 border-indigo-200 pl-2.5 dark:border-indigo-800/60">
                                {subtopics.map((st, sIdx) => {
                                  const sKey = `u${u.unit_number}-t${tIdx}-s${sIdx}`;
                                  const isSubChecked =
                                    selectedTopicKeys.has(sKey);
                                  return (
                                    <label
                                      key={sKey}
                                      className="ui-muted-text flex cursor-pointer items-start gap-2"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={isSubChecked}
                                        onChange={() =>
                                          handleToggleSubtopic(
                                            u.unit_number,
                                            tIdx,
                                            sIdx,
                                          )
                                        }
                                        className="mt-0.5 h-3 w-3 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                      />
                                      <span className="leading-tight">
                                        {st.title}
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── SECTION 2: Knowledge Levels (Bloom's Stratification 1D) ── */}
      <div className="ui-card space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="ui-icon-badge">
              <Layers />
            </div>
            <span className="ui-badge-code">Step 2</span>
            <h3 className="section-ti">
              Knowledge Levels (Bloom&apos;s Taxonomy)
            </h3>
          </div>

          {/* Controls: Breakdown Toggle & Preset Buttons */}
          <div className="flex flex-wrap items-center gap-5">
            {/* Question Breakdown Toggle Button */}
            <div className="flex items-center gap-2 rounded-full border border-[#DDE3FA] bg-[#F8FAFF] px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800/60">
              <button
                type="button"
                role="switch"
                aria-checked={enableBreakdown}
                onClick={toggleBreakdown}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  enableBreakdown
                    ? "bg-[#4F46E5]"
                    : "bg-slate-300 dark:bg-slate-600"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ease-in-out ${
                    enableBreakdown ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
              <label
                onClick={toggleBreakdown}
                className="cursor-pointer select-none pb-0 mb-0"
              >
                Question Breakdown
              </label>
            </div>

            {/* Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[14px] font-bold uppercase tracking-wider text-[#000]">
                PRESETS:
              </span>
              <button
                type="button"
                onClick={() => applyPreset("balanced")}
                className="ui-badge-pill cursor-pointer "
              >
                Balanced (K1–K4)
              </button>
              <button
                type="button"
                onClick={() => applyPreset("foundational")}
                className="ui-badge-pill"
              >
                Foundational (K1–K2)
              </button>
              <button
                type="button"
                onClick={() => applyPreset("advanced")}
                className="ui-badge-pill "
              >
                Advanced (K3–K6)
              </button>
              <button
                type="button"
                onClick={() => applyPreset("reset")}
                className="ui-btn-secondary-sm !rounded-full !text-gray-600"
              >
                Reset
              </button>
            </div>
          </div>
        </div>

        {/* Horizontal Pastel Cards Grid for K1..K6 */}
        <div className="scrollbar-thin flex gap-3 overflow-x-auto pb-1.5 p-2">
          {BLOOM_LEVELS.map((bl) => {
            const count = bloomCounts[bl.level] || 0;
            const isFilled = count > 0;
            const diff = difficultyBreakdown[bl.level] || {
              easy: 0,
              medium: 0,
              hard: 0,
            };
            const styleCfg = BLOOM_STYLE_MAP[bl.level] || BLOOM_STYLE_MAP.K1;

            return (
              <div
                key={bl.level}
                className={`stat-card ${styleCfg.cardClass} !min-w-[300px] flex-1 !flex-col !items-stretch !gap-3 !p-3.5 ${
                  isFilled ? "!ring-2 !ring-indigo-400/50" : ""
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`shrink-0 text-xl font-extrabold leading-none mt-4 ${styleCfg.codeColor}`}
                  >
                    {bl.level}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="section-ti">{bl.shortName}</span>
                      {isFilled && (
                        <span className="ui-badge-code !px-1.5 !py-0 text-[10px]">
                          {count} Qs
                        </span>
                      )}
                    </div>
                    {!enableBreakdown && (
                      <p className="stat-label mt-0.5 line-clamp-2 w-[80%] !font-medium">
                        {bl.verbs}
                      </p>
                    )}
                  </div>
                </div>

                {!enableBreakdown ? (
                  /* Separate White Pill Stepper Controls */
                  <div className="mt-auto flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => updateBloomCount(bl.level, -1)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-slate-800 shadow-sm transition hover:bg-slate-50 active:scale-95 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={count}
                      onChange={(e) =>
                        setBloomExact(bl.level, parseInt(e.target.value) || 0)
                      }
                      className="h-9 min-w-0 flex-1 rounded-xl border-0 bg-white text-center text-sm font-extrabold text-slate-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-400/40 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none dark:bg-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => updateBloomCount(bl.level, 1)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-slate-800 shadow-sm transition hover:bg-slate-50 active:scale-95 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  /* Difficulty Breakdown Inputs (Easy / Medium / Hard) */
                  <div className="mt-auto space-y-1.5 border-t border-white/60 pt-2 dark:border-slate-700/60">
                    {/* Easy */}
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Easy
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateDifficultyCount(bl.level, "easy", -1)
                          }
                          className="flex h-5 w-5 items-center justify-center rounded bg-white/90 text-xs font-bold text-slate-700 shadow-sm hover:bg-white dark:bg-slate-800 dark:text-slate-200"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          value={diff.easy}
                          onChange={(e) =>
                            setDifficultyExact(
                              bl.level,
                              "easy",
                              parseInt(e.target.value) || 0,
                            )
                          }
                          className="w-8 rounded border border-slate-200 bg-white py-0.5 text-center text-[11px] font-bold text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateDifficultyCount(bl.level, "easy", 1)
                          }
                          className="flex h-5 w-5 items-center justify-center rounded bg-white/90 text-xs font-bold text-slate-700 shadow-sm hover:bg-white dark:bg-slate-800 dark:text-slate-200"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Medium */}
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                        Med
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateDifficultyCount(bl.level, "medium", -1)
                          }
                          className="flex h-5 w-5 items-center justify-center rounded bg-white/90 text-xs font-bold text-slate-700 shadow-sm hover:bg-white dark:bg-slate-800 dark:text-slate-200"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          value={diff.medium}
                          onChange={(e) =>
                            setDifficultyExact(
                              bl.level,
                              "medium",
                              parseInt(e.target.value) || 0,
                            )
                          }
                          className="w-8 rounded border border-slate-200 bg-white py-0.5 text-center text-[11px] font-bold text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateDifficultyCount(bl.level, "medium", 1)
                          }
                          className="flex h-5 w-5 items-center justify-center rounded bg-white/90 text-xs font-bold text-slate-700 shadow-sm hover:bg-white dark:bg-slate-800 dark:text-slate-200"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    {/* Hard */}
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1 font-semibold text-rose-700 dark:text-rose-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                        Hard
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            updateDifficultyCount(bl.level, "hard", -1)
                          }
                          className="flex h-5 w-5 items-center justify-center rounded bg-white/90 text-xs font-bold text-slate-700 shadow-sm hover:bg-white dark:bg-slate-800 dark:text-slate-200"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          value={diff.hard}
                          onChange={(e) =>
                            setDifficultyExact(
                              bl.level,
                              "hard",
                              parseInt(e.target.value) || 0,
                            )
                          }
                          className="w-8 rounded border border-slate-200 bg-white py-0.5 text-center text-[11px] font-bold text-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateDifficultyCount(bl.level, "hard", 1)
                          }
                          className="flex h-5 w-5 items-center justify-center rounded bg-white/90 text-xs font-bold text-slate-700 shadow-sm hover:bg-white dark:bg-slate-800 dark:text-slate-200"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── SECTION 3: Pedagogical Focus & Question Style (Just the 4 options) ── */}
      <div className="ui-card space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="ui-icon-badge">
              <Code2 />
            </div>
            <span className="ui-badge-warning">Step 3 (Optional)</span>
            <h3 className="section-ti">Pedagogical Focus &amp; Question Style</h3>
          </div>

          {activePresetId && (
            <button
              type="button"
              onClick={() => setActivePresetId(null)}
              className="ui-muted-text transition hover:text-rose-600"
            >
              Reset Style
            </button>
          )}
        </div>

        {/* 4 Options Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PEDAGOGICAL_PRESETS.map((p) => {
            const isSelected = activePresetId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePresetId(isSelected ? null : p.id)}
                className={`relative flex items-start gap-3 rounded-2xl border p-4 text-left transition-all ${
                  isSelected
                    ? "border-2 border-[#4338CA] bg-white shadow-sm dark:border-indigo-500 dark:bg-slate-900"
                    : "border-[#DFE6F2] bg-[#FAFCFF] hover:border-indigo-200 hover:bg-white dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-slate-700"
                }`}
              >
                {isSelected && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-white shadow-sm">
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                )}

                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    isSelected
                      ? "bg-[#EEF2FF] text-color2 dark:bg-indigo-950/60 dark:text-indigo-300"
                      : "bg-[#E9EDF5] text-[#466386] dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {getPresetIcon(p.iconName)}
                </div>

                <div className="min-w-0 flex-1">
                  <span className="section-ti block">{p.label}</span>
                  <p className="ui-text-body mt-1 line-clamp-3 leading-relaxed">
                    {p.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── SECTION 4: Generation Action Bar ── */}
      <div className="ui-card !py-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Left: Total Questions & Inline Options */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2.5">
              <div className="ui-icon-badge">
                <Layers />
              </div>
              <span className="section-ti">
                Total Questions to Generate:
              </span>
              <span className="ui-btn-primary-sm !rounded-full !px-3.5 !py-1">
                <span>{totalQuestions} Questions</span>
              </span>
            </div>

            <div className="hidden h-7 w-px bg-slate-200 dark:bg-slate-700 lg:block" />

            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700 dark:text-slate-300">
                <span>
                  Scope: <strong>{totalSelectedTopicsCount} Topics</strong>{" "}
                  &amp; <strong>{totalSelectedSubtopicsCount} Subtopics</strong>{" "}
                  across {selectedUnitsPayload.length} Units
                </span>
                <div className="hidden h-7 w-px bg-slate-200 dark:bg-slate-700 lg:block" />

                <div className="flex items-center gap-5">
                <label className="flex cursor-pointer items-center gap-3 mb-0">
                  <input
                    type="checkbox"
                    checked={includeExplanation}
                    onChange={(e) => setIncludeExplanation(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Include Explanations</span>
                </label>
                <label className="flex cursor-pointer items-center gap-1.5 mb-0">
                  <input
                    type="checkbox"
                    checked={shuffleOptions}
                    onChange={(e) => setShuffleOptions(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Shuffle Options</span>
                </label>
                </div>
              </div>

              {generationStatus === "generating" || effectiveIsGenerating ? (
                <div className="flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-[11px] font-semibold text-indigo-700 dark:border-indigo-800/60 dark:bg-indigo-950/40 dark:text-indigo-300">
                  <span className="h-2 w-2 rounded-full bg-indigo-600 animate-pulse" />
                  <span>Status: Generating — Please wait until this generation finishes before starting another.</span>
                </div>
              ) : generationStatus === "completed" ? (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <Check className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Status: Completed{generatedCount ? ` — ${generatedCount} MCQs generated successfully.` : " — MCQs generated successfully."}
                  </span>
                </div>
              ) : generationStatus === "failed" ? (
                <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300">
                  <span>
                    Status: Failed — {generationError || "Failed due to an unexpected error during generation."}
                  </span>
                </div>
              ) : null}

              {!canGenerate && !effectiveIsGenerating && (
                <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                  {totalQuestions === 0
                    ? "⚠ Set at least 1 question in the Bloom's levels (Step 2) to generate."
                    : totalQuestions > MAX_MCQ_QUESTIONS
                    ? `⚠ Maximum ${MAX_MCQ_QUESTIONS} questions allowed per attempt.`
                    : totalSelectedTopicsCount === 0
                    ? "⚠ Select at least 1 topic or subtopic (Step 1) to generate."
                    : null}
                </div>
              )}
            </div>
          </div>

          {/* Right: Generate Button */}
          <div className="flex shrink-0 items-center justify-end gap-2">
            {totalQuestions > 0 && (
              <div className="hidden items-center gap-1 xl:flex">
                {Object.entries(bloomCounts)
                  .filter(([, c]) => c > 0)
                  .map(([k, c]) => (
                    <span key={k} className="ui-badge-code">
                      {k}: {c}
                    </span>
                  ))}
              </div>
            )}

            <button
              type="button"
              disabled={!canGenerate}
              onClick={handleGenerateClick}
              className="ui-btn-primary !px-5 !py-2.5 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {effectiveIsGenerating ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate {totalQuestions} Questions</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SimplifiedMCQGenerator;
