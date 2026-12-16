import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Layers,
  Award,
  CheckCircle2,
  PlusCircle,
  XCircle,
  HelpCircle,
  Edit,
  Plus,
  Trash2,
  ArrowRightLeft,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  QuestionPaperTemplate,
  CandidateQuestion,
  COSummaryItem,
} from "@/types/cia-test.types";
import FormattedMathText from "@/components/common-components/FormattedMathText";
import QuestionPaperStudioService from "@/services/questionPaperStudioService";
import { toast } from "react-toastify";
import { useCourseOutcomes } from "@/hook/useCourseOutcomes";

interface BlueprintSlotsPaneProps {
  courseId?: string | number;
  templateId?: string | number;
  template: QuestionPaperTemplate | null;
  candidates: CandidateQuestion[];
  coCodes?: string[];
  activeSlotId: number | null;
  activeSubId?: string | null;
  actionLoadingId: number | string | null;
  onSelectSlot: (slotId: number, subId?: string | null) => void;
  onUnassignSlot: (slotId: number, subId?: string | null) => void;
  onAssignSlot?: (slotId: number, questionId: number, subId?: string | null) => void;
  onEditQuestion?: (question: CandidateQuestion) => void;
  onUpdateSlotStructure?: (slotId: number, payload: any) => Promise<boolean>;
}

const toRoman = (num: number): string => {
  const romans = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"];
  return romans[num - 1] || `${num}`;
};

export const BlueprintSlotsPane: React.FC<BlueprintSlotsPaneProps> = ({
  courseId,
  templateId,
  template,
  candidates,
  coCodes: propCoCodes,
  activeSlotId,
  activeSubId,
  actionLoadingId,
  onSelectSlot,
  onUnassignSlot,
  onAssignSlot,
  onEditQuestion,
  onUpdateSlotStructure,
}) => {
  const [dragOverSlotKey, setDragOverSlotKey] = useState<string | null>(null);

  // Real-time CO Summary State
  const [apiCoSummary, setApiCoSummary] = useState<COSummaryItem[]>([]);
  const [, setApiIsBalanced] = useState<boolean>(false);
  const [, setCoLoading] = useState<boolean>(false);

  // Local draft marks to support smooth numerical inputs
  const [editingMarks, setEditingMarks] = useState<Record<string, number>>({});

  const sections = template?.sections || [];

  // Fetch Real-time CO Attainment and Budget Summary
  const fetchCoSummary = useCallback(async () => {
    if (!courseId || !templateId) return;
    try {
      setCoLoading(true);
      const res = await QuestionPaperStudioService.getTemplateCOSummary(courseId, templateId);
      if (res && res.co_summary) {
        setApiCoSummary(res.co_summary);
        setApiIsBalanced(res.is_co_fully_balanced);
      }
    } catch (err) {
      console.warn("Could not fetch remote CO summary:", err);
    } finally {
      setCoLoading(false);
    }
  }, [courseId, templateId]);

  useEffect(() => {
    fetchCoSummary();
  }, [fetchCoSummary, template, candidates]);

  // Fallback Live Calculation if API summary is still loading
  const liveCoSummary = useMemo(() => {
    if (apiCoSummary.length > 0) return apiCoSummary;

    const rawDist = template?.co_distribution || {};
    const budgetMap: Record<string, number> = {};
    if (Array.isArray(rawDist)) {
      rawDist.forEach((item: any) => {
        if (item && item.co_code) {
          budgetMap[String(item.co_code).toUpperCase()] = Number(item.max_marks || 0);
        }
      });
    } else if (typeof rawDist === "object" && rawDist !== null) {
      Object.entries(rawDist).forEach(([k, v]) => {
        budgetMap[k.toUpperCase()] = Number(v || 0);
      });
    }

    const assignedMarksMap: Record<string, number> = {};

    sections.forEach((sec) => {
      (sec.questions || []).forEach((slot: any) => {
        if (slot.actual_question_id) {
          const matchedQ = candidates.find((c) => c.id === slot.actual_question_id);
          const co = (matchedQ?.co_level || matchedQ?.course_outcome || slot.target_co || "UNASSIGNED").toUpperCase();
          assignedMarksMap[co] = (assignedMarksMap[co] || 0) + Number(slot.max_marks || 0);
        } else if (slot.sub_question_structure) {
          const struct = slot.sub_question_structure;
          const targetCo = (struct.target_co || slot.target_co || "UNASSIGNED").toUpperCase();
          if (struct.type === "either_or") {
            const optASum = (struct.option_a?.sub_questions || [])
              .filter((sq: any) => sq.assigned_question_id)
              .reduce((sum: number, sq: any) => sum + Number(sq.marks || 0), 0);
            const optBSum = (struct.option_b?.sub_questions || [])
              .filter((sq: any) => sq.assigned_question_id)
              .reduce((sum: number, sq: any) => sum + Number(sq.marks || 0), 0);
            const eff = Math.min(Number(slot.max_marks || 0), Math.max(optASum, optBSum));
            if (eff > 0) {
              assignedMarksMap[targetCo] = (assignedMarksMap[targetCo] || 0) + eff;
            }
          } else {
            (struct.sub_questions || []).forEach((sq: any) => {
              if (sq.assigned_question_id) {
                const sqCo = (sq.co_level || targetCo).toUpperCase();
                assignedMarksMap[sqCo] = (assignedMarksMap[sqCo] || 0) + Number(sq.marks || 0);
              }
            });
          }
        }
      });
    });

    const allCos = Array.from(new Set([...Object.keys(budgetMap), ...Object.keys(assignedMarksMap)])).sort();
    return allCos.map((co) => {
      const allocated = budgetMap[co] || 0;
      const assigned = assignedMarksMap[co] || 0;
      return {
        co_code: co,
        allocated_marks: allocated,
        assigned_marks: assigned,
        remaining_marks: Math.max(0, allocated - assigned),
        is_fulfilled: allocated > 0 ? Math.abs(assigned - allocated) < 0.01 : assigned === 0,
      };
    });
  }, [apiCoSummary, template, candidates, sections]);

  const { coCodes: fetchedCoCodes } = useCourseOutcomes(courseId);
  const activeCourseCoCodes = propCoCodes && propCoCodes.length > 0 ? propCoCodes : fetchedCoCodes;

  // ── Helper: Resolve Slot Structure (Defaults Either/Or to 11.a and 11.b) ──
  const getResolvedStructure = useCallback((slot: any) => {
    const isEitherOr =
      slot.question_type === "either_or" ||
      slot.sub_question_structure?.type === "either_or";

    if (isEitherOr) {
      const existing = slot.sub_question_structure;
      if (existing && existing.type === "either_or") {
        const optASubs = (existing.option_a?.sub_questions || []).length > 0
          ? existing.option_a.sub_questions
          : [
              {
                sub_id: "a",
                label: `${slot.question_number}.a`,
                marks: Number(slot.max_marks),
                co_level: existing.target_co || slot.target_co,
                assigned_question_id: slot.actual_question_id || null,
              },
            ];
        const optBSubs = (existing.option_b?.sub_questions || []).length > 0
          ? existing.option_b.sub_questions
          : [
              {
                sub_id: "b",
                label: `${slot.question_number}.b`,
                marks: Number(slot.max_marks),
                co_level: existing.target_co || slot.target_co,
                assigned_question_id: null,
              },
            ];

        return {
          type: "either_or",
          target_co: existing.target_co || slot.target_co,
          option_a: {
            label: "a",
            sub_questions: optASubs,
          },
          option_b: {
            label: "b",
            sub_questions: optBSubs,
          },
        };
      }

      // By default: Option A (11.a) and Option B (11.b)
      return {
        type: "either_or",
        target_co: slot.target_co,
        option_a: {
          label: "a",
          sub_questions: [
            {
              sub_id: "a",
              label: `${slot.question_number}.a`,
              marks: Number(slot.max_marks),
              co_level: slot.target_co,
              assigned_question_id: slot.actual_question_id || null,
            },
          ],
        },
        option_b: {
          label: "b",
          sub_questions: [
            {
              sub_id: "b",
              label: `${slot.question_number}.b`,
              marks: Number(slot.max_marks),
              co_level: slot.target_co,
              assigned_question_id: null,
            },
          ],
        },
      };
    }

    if (slot.sub_question_structure && slot.sub_question_structure.type === "direct") {
      return slot.sub_question_structure;
    }

    return null;
  }, []);

  // ── Helper: Distribute Total Marks Evenly Across Sub-Questions ──
  const distributeMarks = (totalMarks: number, count: number): number[] => {
    if (count <= 0) return [];
    const base = Math.floor(totalMarks / count);
    const remainder = totalMarks % count;
    return Array.from({ length: count }, (_, i) => base + (i >= count - remainder ? 1 : 0));
  };

  // ── Action: Add Sub-Question in-place ──
  const handleAddSubQuestion = async (slot: any, branch: "option_a" | "option_b" | "direct") => {
    if (!onUpdateSlotStructure) return;
    const currentStruct = getResolvedStructure(slot);
    const slotMarks = Number(slot.max_marks);
    const targetCo = slot.target_co || activeCourseCoCodes[0] || "CO1";

    if (branch === "option_a" || branch === "option_b") {
      const isBranchA = branch === "option_a";
      const branchKey = isBranchA ? "option_a" : "option_b";
      const prefix = isBranchA ? "a" : "b";
      const currentSubs = [...(currentStruct?.[branchKey]?.sub_questions || [])];

      const newCount =
        currentSubs.length <= 1 && (currentSubs.length === 0 || currentSubs[0].sub_id === prefix)
          ? 2
          : currentSubs.length + 1;

      // Mathematically guaranteed to sum to slotMarks exactly
      const marksList = distributeMarks(slotMarks, newCount);

      const newSubs = marksList.map((m, idx) => {
        const subId = `${prefix}.${idx + 1}`;
        const existingSub = currentSubs[idx];
        return {
          sub_id: subId,
          label: `${slot.question_number}.${prefix} (${toRoman(idx + 1)})`,
          marks: m,
          co_level: existingSub?.co_level || targetCo,
          assigned_question_id: existingSub?.assigned_question_id || null,
        };
      });

      const updatedPayload = {
        question_type: "either_or",
        target_co: currentStruct?.target_co || targetCo,
        sub_question_structure: {
          type: "either_or",
          target_co: currentStruct?.target_co || targetCo,
          option_a: {
            label: "a",
            sub_questions: isBranchA
              ? newSubs
              : (currentStruct?.option_a?.sub_questions || []),
          },
          option_b: {
            label: "b",
            sub_questions: !isBranchA
              ? newSubs
              : (currentStruct?.option_b?.sub_questions || []),
          },
        },
      };

      const ok = await onUpdateSlotStructure(slot.id, updatedPayload);
      if (ok) fetchCoSummary();
    } else {
      // Direct compulsory question with subparts
      const currentSubs = [...(currentStruct?.sub_questions || [])];
      const newCount = currentSubs.length === 0 ? 2 : currentSubs.length + 1;
      const marksList = distributeMarks(slotMarks, newCount);

      const newSubs = marksList.map((m, idx) => {
        const char = String.fromCharCode(97 + idx); // a, b, c...
        const existingSub = currentSubs[idx];
        return {
          sub_id: char,
          label: `${slot.question_number}.${char}`,
          marks: m,
          co_level: existingSub?.co_level || targetCo,
          assigned_question_id: existingSub?.assigned_question_id || null,
        };
      });

      const updatedPayload = {
        question_type: "direct",
        target_co: targetCo,
        sub_question_structure: {
          type: "direct",
          target_co: targetCo,
          sub_questions: newSubs,
        },
      };

      const ok = await onUpdateSlotStructure(slot.id, updatedPayload);
      if (ok) fetchCoSummary();
    }
  };

  // ── Action: Delete Sub-Question in-place ──
  const handleDeleteSubQuestion = async (
    slot: any,
    branch: "option_a" | "option_b" | "direct",
    subId: string
  ) => {
    if (!onUpdateSlotStructure) return;
    const currentStruct = getResolvedStructure(slot);
    const slotMarks = Number(slot.max_marks);
    const targetCo = slot.target_co || activeCourseCoCodes[0] || "CO1";

    if (branch === "option_a" || branch === "option_b") {
      const isBranchA = branch === "option_a";
      const branchKey = isBranchA ? "option_a" : "option_b";
      const prefix = isBranchA ? "a" : "b";
      const remaining = (currentStruct?.[branchKey]?.sub_questions || []).filter(
        (sq: any) => sq.sub_id !== subId
      );

      let updatedSubs: any[] = [];
      if (remaining.length <= 1) {
        // Revert back to single default option (e.g. 11.a) with full slot marks
        const remainingSub = remaining[0];
        // If remaining subquestion had a question assigned, verify marks match the new full slotMarks
        const canKeepAssigned =
          remainingSub?.assigned_question_id &&
          Number(remainingSub.marks) === slotMarks;

        updatedSubs = [
          {
            sub_id: prefix,
            label: `${slot.question_number}.${prefix}`,
            marks: slotMarks,
            co_level: targetCo,
            assigned_question_id: canKeepAssigned ? remainingSub.assigned_question_id : null,
            assigned_question: canKeepAssigned ? remainingSub.assigned_question : null,
          },
        ];
      } else {
        const marksList = distributeMarks(slotMarks, remaining.length);
        updatedSubs = remaining.map((sq: any, idx: number) => {
          const newMarks = marksList[idx];
          const canKeep =
            sq.assigned_question_id && Number(sq.marks) === newMarks;
          return {
            ...sq,
            sub_id: `${prefix}.${idx + 1}`,
            label: `${slot.question_number}.${prefix} (${toRoman(idx + 1)})`,
            marks: newMarks,
            assigned_question_id: canKeep ? sq.assigned_question_id : null,
            assigned_question: canKeep ? sq.assigned_question : null,
          };
        });
      }

      const updatedPayload = {
        question_type: "either_or",
        target_co: currentStruct?.target_co || targetCo,
        sub_question_structure: {
          type: "either_or",
          target_co: currentStruct?.target_co || targetCo,
          option_a: {
            label: "a",
            sub_questions: isBranchA
              ? updatedSubs
              : (currentStruct?.option_a?.sub_questions || []),
          },
          option_b: {
            label: "b",
            sub_questions: !isBranchA
              ? updatedSubs
              : (currentStruct?.option_b?.sub_questions || []),
          },
        },
      };

      const ok = await onUpdateSlotStructure(slot.id, updatedPayload);
      if (ok) fetchCoSummary();
    } else {
      // Direct slot deletion
      const remaining = (currentStruct?.sub_questions || []).filter(
        (sq: any) => sq.sub_id !== subId
      );
      if (remaining.length <= 1) {
        const ok = await onUpdateSlotStructure(slot.id, {
          question_type: "direct",
          target_co: targetCo,
          sub_question_structure: null,
        });
        if (ok) fetchCoSummary();
      } else {
        const marksList = distributeMarks(slotMarks, remaining.length);
        const updatedSubs = remaining.map((sq: any, idx: number) => {
          const char = String.fromCharCode(97 + idx);
          const newMarks = marksList[idx];
          const canKeep =
            sq.assigned_question_id && Number(sq.marks) === newMarks;
          return {
            ...sq,
            sub_id: char,
            label: `${slot.question_number}.${char}`,
            marks: newMarks,
            assigned_question_id: canKeep ? sq.assigned_question_id : null,
            assigned_question: canKeep ? sq.assigned_question : null,
          };
        });
        const ok = await onUpdateSlotStructure(slot.id, {
          question_type: "direct",
          target_co: targetCo,
          sub_question_structure: {
            type: "direct",
            target_co: targetCo,
            sub_questions: updatedSubs,
          },
        });
        if (ok) fetchCoSummary();
      }
    }
  };

  // ── Action: Update Sub-Question Marks in-place ──
  const handleUpdateSubMarks = async (
    slot: any,
    branch: "option_a" | "option_b" | "direct",
    subId: string,
    newMarks: number
  ) => {
    if (!onUpdateSlotStructure) return;
    const currentStruct = getResolvedStructure(slot);
    const slotMarks = Number(slot.max_marks);
    const targetCo = slot.target_co || activeCourseCoCodes[0] || "CO1";

    if (branch === "option_a" || branch === "option_b") {
      const isBranchA = branch === "option_a";
      const branchKey = isBranchA ? "option_a" : "option_b";
      const subs = currentStruct?.[branchKey]?.sub_questions || [];

      let updatedSubs = subs.map((sq: any) => {
        if (sq.sub_id === subId) {
          return { ...sq, marks: Math.max(1, newMarks) };
        }
        return sq;
      });

      // If exactly 2 subparts, auto-balance the other subpart to guarantee exact sum
      if (subs.length === 2) {
        const clampedNew = Math.min(Math.max(1, newMarks), slotMarks - 1);
        const otherMarks = slotMarks - clampedNew;
        updatedSubs = subs.map((sq: any) => {
          if (sq.sub_id === subId) {
            return { ...sq, marks: clampedNew };
          }
          return { ...sq, marks: otherMarks };
        });
        setEditingMarks((prev) => {
          const next = { ...prev };
          subs.forEach((sq: any) => delete next[`${slot.id}-${sq.sub_id}`]);
          return next;
        });
      }

      const sum = updatedSubs.reduce((acc: number, sq: any) => acc + Number(sq.marks || 0), 0);
      if (Math.abs(sum - slotMarks) > 0.01) {
        toast.warning(
          `Sub-questions sum (${sum}M) must equal slot marks (${slotMarks}M). Please balance the marks.`
        );
        return;
      }

      const updatedPayload = {
        question_type: "either_or",
        target_co: currentStruct?.target_co || targetCo,
        sub_question_structure: {
          type: "either_or",
          target_co: currentStruct?.target_co || targetCo,
          option_a: {
            label: "a",
            sub_questions: isBranchA
              ? updatedSubs
              : (currentStruct?.option_a?.sub_questions || []),
          },
          option_b: {
            label: "b",
            sub_questions: !isBranchA
              ? updatedSubs
              : (currentStruct?.option_b?.sub_questions || []),
          },
        },
      };

      const ok = await onUpdateSlotStructure(slot.id, updatedPayload);
      if (ok) fetchCoSummary();
    } else {
      const subs = currentStruct?.sub_questions || [];
      let updatedSubs = subs.map((sq: any) => {
        if (sq.sub_id === subId) {
          return { ...sq, marks: Math.max(1, newMarks) };
        }
        return sq;
      });

      if (subs.length === 2) {
        const clampedNew = Math.min(Math.max(1, newMarks), slotMarks - 1);
        const otherMarks = slotMarks - clampedNew;
        updatedSubs = subs.map((sq: any) => {
          if (sq.sub_id === subId) {
            return { ...sq, marks: clampedNew };
          }
          return { ...sq, marks: otherMarks };
        });
        setEditingMarks((prev) => {
          const next = { ...prev };
          subs.forEach((sq: any) => delete next[`${slot.id}-${sq.sub_id}`]);
          return next;
        });
      }

      const sum = updatedSubs.reduce((acc: number, sq: any) => acc + Number(sq.marks || 0), 0);
      if (Math.abs(sum - slotMarks) > 0.01) {
        toast.warning(
          `Sub-questions sum (${sum}M) must equal slot marks (${slotMarks}M). Please balance the marks.`
        );
        return;
      }

      const ok = await onUpdateSlotStructure(slot.id, {
        question_type: "direct",
        target_co: targetCo,
        sub_question_structure: {
          type: "direct",
          target_co: targetCo,
          sub_questions: updatedSubs,
        },
      });
      if (ok) fetchCoSummary();
    }
  };

  // ── Drop Guard & Assignment Validation ──
  const handleDropQuestion = (
    e: React.DragEvent,
    slot: any,
    targetMarks: number,
    targetCo?: string | null,
    subId?: string | null
  ) => {
    e.preventDefault();
    setDragOverSlotKey(null);
    try {
      const raw = e.dataTransfer.getData("application/json");
      if (!raw) return;
      const data = JSON.parse(raw);
      const qId = Number(data.questionId);
      const qMarks = Number(data.maxMarks);
      const qCo = data.courseOutcome;

      // 1. Marks Check
      if (qMarks !== targetMarks) {
        toast.error(
          `Marks Mismatch: Question carries ${qMarks}M, but target requires ${targetMarks}M.`
        );
        return;
      }

      if (onAssignSlot) {
        onAssignSlot(slot.id, qId, subId);
      }
    } catch (err) {
      console.error("Drop handling failed:", err);
    }
  };

  // ── Render Mark Validation Badge ──
  const renderMarkValidationBadge = (currentSum: number, slotMaxMarks: number) => {
    const diff = slotMaxMarks - currentSum;
    if (Math.abs(diff) < 0.01) {
      return (
        <span className="ui-badge-success">
          <CheckCircle2 className="h-3 w-3" />
          <span>{currentSum}/{slotMaxMarks}M (Balanced)</span>
        </span>
      );
    }
    if (diff > 0) {
      return (
        <span className="ui-badge-warning">
          <HelpCircle className="h-3 w-3" />
          <span>{currentSum}/{slotMaxMarks}M ({diff}M remaining)</span>
        </span>
      );
    }
    return (
      <span className="ui-badge-warning !border-rose-200 !bg-rose-50 !text-rose-700 dark:!border-rose-800 dark:!bg-rose-950/40 dark:!text-rose-300">
        <ShieldAlert className="h-3 w-3" />
        <span>{currentSum}/{slotMaxMarks}M (Exceeds by {Math.abs(diff)}M)</span>
      </span>
    );
  };

  return (
    <div className="ui-card !p-3 flex flex-col lg:h-[calc(100vh-120px)] min-h-[680px]">
      {/* ── 1. Pane Header ────────────────────────────────────────────────────── */}
      <div className="ui-card-header mb-2 !pb-2">
        <div className="flex items-center gap-2">
          <div className="ui-icon-badge !h-7 !w-7 shrink-0">
            <Layers className="h-3.5 w-3.5" />
          </div>
          <div>
            <h2 className="text-xs font-bold text-slate-900 dark:text-white">
              Question Paper Blueprint Slots
            </h2>
            <p className="text-[10px] text-slate-500">
              Enforce CO Mark Attainment &amp; Either/Or Invariants
            </p>
          </div>
        </div>
      </div>

      {/* ── 2. Live CO Budget Tracker Header ─────────────────────────────────── */}
      <div className="ui-subcard mb-2.5 space-y-1.5 border-indigo-200/80 bg-[#EEF2FF]/45 !p-2.5 dark:border-slate-700 dark:bg-slate-800/60">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Award className="h-3.5 w-3.5 text-tabicon" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              CO Marks Budget
            </span>
          </div>
          <span className="ui-badge-code !text-[10px] !py-0 !px-1.5">
            {liveCoSummary.filter((c) => c.is_fulfilled).length}/{liveCoSummary.length} COs Balanced
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 xl:grid-cols-5">
          {liveCoSummary.map((item) => {
            const isFulfilled = item.is_fulfilled;
            const diff = item.allocated_marks - item.assigned_marks;
            const isExceeded = diff < -0.01;

            return (
              <div
                key={item.co_code}
                className={`rounded-lg border p-1.5 text-[10px] transition-all ${
                  isFulfilled
                    ? "border-emerald-300 bg-emerald-50/80 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200"
                    : isExceeded
                    ? "border-rose-300 bg-rose-50/80 text-rose-950 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-200"
                    : "border-indigo-200/80 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase">
                    {item.co_code}
                  </span>
                  {isFulfilled ? (
                    <span className="flex items-center text-[9px] font-bold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="mr-0.5 h-2.5 w-2.5" /> OK
                    </span>
                  ) : isExceeded ? (
                    <span className="text-[9px] font-bold text-rose-600">+{Math.abs(diff)}M</span>
                  ) : (
                    <span className="text-[9px] font-bold text-amber-600">-{diff}M</span>
                  )}
                </div>
                <div className="mt-0.5 flex items-baseline justify-between text-[10px]">
                  <span className="font-bold text-color1 dark:text-white">
                    {item.assigned_marks}M
                  </span>
                  <span className="ui-muted-text !text-[9px]">/ {item.allocated_marks}M</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── 3. Sections & Blueprint Slots List ──────────────────────────────── */}
      {sections.length === 0 ? (
        <div className="no-content-text flex-1 py-12 text-center">
          No sections defined for this template blueprint.
        </div>
      ) : (
        <div className="flex-1 space-y-5 overflow-y-auto pr-1 scrollbar-thin">
          {sections.map((sec, secIdx) => {
            const questions = sec.questions || [];
            const isSectionEitherOr = sec.section_type === "either_or";

            return (
              <div
                key={sec.id || secIdx}
                className="ui-subcard space-y-3.5 bg-white p-3.5 sm:p-4 dark:bg-slate-900/50"
              >
                {/* Section Header */}
                <div className="ui-card-header !pb-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="ui-badge-code uppercase tracking-wider">
                      {sec.section_name}
                    </span>
                    <h3 className="section-ti-sec">
                      {sec.section_title || `Part ${secIdx + 1}`}
                    </h3>

                    {/* Section Type Badge */}
                    {isSectionEitherOr ? (
                      <span className="ui-badge-warning">
                        <ArrowRightLeft className="h-3 w-3" />
                        <span>Either / Or Choice</span>
                      </span>
                    ) : (
                      <span className="ui-badge-info">
                        Direct Compulsory
                      </span>
                    )}
                  </div>

                  <span className="ui-badge-purple">
                    {sec.allocated_marks} Marks Total
                  </span>
                </div>

                {/* Slots List */}
                <div className="space-y-3.5">
                  {questions.map((slot: any) => {
                    const isEitherOrSlot =
                      slot.question_type === "either_or" ||
                      slot.sub_question_structure?.type === "either_or";
                    const resolvedStruct = getResolvedStructure(slot);
                    const targetCo = slot.target_co || resolvedStruct?.target_co;

                    // Direct whole slot assignment check
                    const isWholeSlotAssigned = Boolean(
                      slot.actual_question_id || (slot as any).assigned_question
                    );
                    const assignedCandidateWhole =
                      (slot as any).assigned_question ||
                      (slot.actual_question_id
                        ? candidates.find((c) => c.id === slot.actual_question_id)
                        : null);

                    const slotKey = `slot-${slot.id}`;

                    return (
                      <div
                        key={slot.id}
                        className="ui-subcard group relative space-y-3 bg-[#f9faff] p-3.5 transition-all dark:bg-slate-800/70"
                      >
                        {/* Slot Header: Question Number, Marks, Target CO, Type */}
                        <div className="ui-card-header !pb-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="ui-badge-code !px-2.5 !py-1 font-extrabold">
                              Q{slot.question_number}
                            </span>

                            <span className="ui-badge-purple">
                              {slot.max_marks} Marks
                            </span>

                            {targetCo && (
                              <span className="ui-badge-code">
                                Target: {targetCo}
                              </span>
                            )}

                            {isEitherOrSlot ? (
                              <span className="ui-badge-warning">
                                Either / Or
                              </span>
                            ) : (
                              <span className="ui-badge-info">
                                Direct
                              </span>
                            )}
                          </div>

                          {/* Direct Question (Non-Either-Or) Slot Header Controls */}
                          {!isEitherOrSlot && !resolvedStruct?.sub_questions && (
                            <div className="flex flex-wrap items-center gap-2">
                              {onUpdateSlotStructure && (
                                <button
                                  type="button"
                                  onClick={() => handleAddSubQuestion(slot, "direct")}
                                  className="ui-btn-secondary-sm"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  <span>Sub-Question</span>
                                </button>
                              )}

                              {isWholeSlotAssigned ? (
                                <button
                                  type="button"
                                  onClick={() => slot.id && onUnassignSlot(slot.id)}
                                  disabled={actionLoadingId === `slot-unassign-${slot.id}`}
                                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-600 transition hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-400"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  <span>Unassign</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => slot.id && onSelectSlot(slot.id, null)}
                                  className={
                                    activeSlotId === slot.id && !activeSubId
                                      ? "ui-btn-primary-sm"
                                      : "ui-btn-secondary-sm"
                                  }
                                >
                                  <PlusCircle className="h-3.5 w-3.5" />
                                  <span>{activeSlotId === slot.id && !activeSubId ? "Active Target" : "Select Slot"}</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* ── Slot Body ── */}
                        {isEitherOrSlot ? (
                          <div className="space-y-3">
                            {/* ─── OPTION A CONTAINER ─── */}
                            {(() => {
                              const optASubs = resolvedStruct?.option_a?.sub_questions || [];
                              const isSingleChoice =
                                optASubs.length === 1 &&
                                (optASubs[0].sub_id === "a" || optASubs[0].sub_id === "a.1");
                              const sumMarksA = optASubs.reduce(
                                (acc: number, sq: any) =>
                                  acc + (editingMarks[`${slot.id}-${sq.sub_id}`] ?? Number(sq.marks || 0)),
                                0
                              );

                              return (
                                <div className="rounded-xl border border-indigo-200/80 bg-white p-3 dark:border-indigo-900/50 dark:bg-slate-900/40">
                                  {/* Option A Sub-Header */}
                                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="section-ti-sec uppercase tracking-wider !text-xs">
                                        Option A
                                      </span>
                                      {renderMarkValidationBadge(sumMarksA, slot.max_marks)}
                                    </div>

                                    {onUpdateSlotStructure && (
                                      <button
                                        type="button"
                                        onClick={() => handleAddSubQuestion(slot, "option_a")}
                                        className="ui-btn-secondary-sm"
                                      >
                                        <Plus className="h-3.5 w-3.5" />
                                        <span>Sub-Question</span>
                                      </button>
                                    )}
                                  </div>

                                  {/* Sub-Questions inside Option A */}
                                  <div className="space-y-2.5">
                                    {optASubs.map((sub: any) => {
                                      const subKey = `slot-${slot.id}-${sub.sub_id}`;
                                      const isTargetActive =
                                        activeSlotId === slot.id && activeSubId === sub.sub_id;
                                      const assignedQ =
                                        candidates.find((c) => c.id === sub.assigned_question_id) ||
                                        (sub.sub_id === "a" && slot.actual_question_id
                                          ? candidates.find((c) => c.id === slot.actual_question_id)
                                          : null);
                                      const isSubAssigned = Boolean(
                                        sub.assigned_question_id ||
                                          (sub.sub_id === "a" && slot.actual_question_id)
                                      );
                                      const isOverThisSub = dragOverSlotKey === subKey;
                                      const currentSubMarks =
                                        editingMarks[`${slot.id}-${sub.sub_id}`] ?? Number(sub.marks || 0);

                                      return (
                                        <div
                                          key={sub.sub_id}
                                          onDragOver={(e) => {
                                            e.preventDefault();
                                            e.dataTransfer.dropEffect = "move";
                                          }}
                                          onDragEnter={(e) => {
                                            e.preventDefault();
                                            setDragOverSlotKey(subKey);
                                          }}
                                          onDragLeave={(e) => {
                                            if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                                            setDragOverSlotKey(null);
                                          }}
                                          onDrop={(e) =>
                                            handleDropQuestion(
                                              e,
                                              slot,
                                              currentSubMarks,
                                              sub.co_level || targetCo,
                                              sub.sub_id
                                            )
                                          }
                                          className={`rounded-xl border p-3 transition-all duration-150 ${
                                            isOverThisSub
                                              ? "border-indigo-500 bg-[#EEF2FF] ring-2 ring-indigo-500"
                                              : isTargetActive
                                              ? "border-[#4338CA] bg-[#EEF2FF]/60 ring-2 ring-indigo-400/40 dark:border-indigo-500 dark:bg-indigo-950/30"
                                              : isSubAssigned
                                              ? "border-emerald-200 bg-white dark:border-emerald-900/40 dark:bg-slate-800"
                                              : "border-dashed border-slate-300 bg-[#f9faff] hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800/60"
                                          }`}
                                        >
                                          {/* Sub-question Header Row */}
                                          <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5">
                                            <div className="flex flex-wrap items-center gap-2">
                                              <span className="ui-badge-code">
                                                {sub.label || `${slot.question_number}.a`}
                                              </span>

                                              {!isSingleChoice ? (
                                                <div className="flex items-center gap-1">
                                                  <input
                                                    type="number"
                                                    min="1"
                                                    max={slot.max_marks}
                                                    value={currentSubMarks}
                                                    onChange={(e) => {
                                                      const val = Number(e.target.value) || 0;
                                                      setEditingMarks((prev) => ({
                                                        ...prev,
                                                        [`${slot.id}-${sub.sub_id}`]: val,
                                                      }));
                                                    }}
                                                    onBlur={() => {
                                                      const val =
                                                        editingMarks[`${slot.id}-${sub.sub_id}`] ??
                                                        Number(sub.marks || 0);
                                                      handleUpdateSubMarks(slot, "option_a", sub.sub_id, val);
                                                    }}
                                                    className="ui-input-sm !w-14 !px-1.5 !py-0.5 text-center font-bold"
                                                  />
                                                  <span className="ui-muted-text !text-[11px] font-bold">M</span>
                                                </div>
                                              ) : (
                                                <span className="section-ti-sec !text-xs">
                                                  {sub.marks} Marks
                                                </span>
                                              )}

                                              <span className="ui-badge-purple !text-[10px]">
                                                {sub.co_level || targetCo}
                                              </span>
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                              {!isSingleChoice && onUpdateSlotStructure && (
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    handleDeleteSubQuestion(slot, "option_a", sub.sub_id)
                                                  }
                                                  title="Delete this sub-question"
                                                  className="ui-btn-icon-danger !p-1"
                                                >
                                                  <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                              )}

                                              {isSubAssigned ? (
                                                <button
                                                  type="button"
                                                  onClick={() => onUnassignSlot(slot.id, sub.sub_id)}
                                                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-rose-600 transition hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                                >
                                                  <XCircle className="h-3.5 w-3.5" />
                                                  <span>Unassign</span>
                                                </button>
                                              ) : (
                                                <button
                                                  type="button"
                                                  onClick={() => onSelectSlot(slot.id, sub.sub_id)}
                                                  className={isTargetActive ? "ui-btn-primary-sm" : "ui-btn-secondary-sm"}
                                                >
                                                  <PlusCircle className="h-3.5 w-3.5" />
                                                  <span>{isTargetActive ? "Active Target" : "Assign Question"}</span>
                                                </button>
                                              )}
                                            </div>
                                          </div>

                                          {/* Sub-Question Body: Assigned Question Preview OR Drop Zone */}
                                          {isSubAssigned && assignedQ ? (
                                            <div className="mt-2 rounded-xl border border-slate-100 bg-[#f9faff] p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900/60">
                                              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                                                <div className="flex items-center gap-1.5">
                                                  {(assignedQ.course_outcome || assignedQ.co_level) && (
                                                    <span className="ui-badge-code !text-[10px]">
                                                      {assignedQ.course_outcome || assignedQ.co_level}
                                                    </span>
                                                  )}
                                                  {(assignedQ.bloom_level || assignedQ.knowledge_level) && (
                                                    <span className="ui-badge-purple !text-[10px]">
                                                      {assignedQ.bloom_level || assignedQ.knowledge_level}
                                                    </span>
                                                  )}
                                                </div>
                                                {onEditQuestion && (
                                                  <button
                                                    type="button"
                                                    onClick={() => onEditQuestion(assignedQ)}
                                                    className="ui-btn-ghost !text-[11px]"
                                                  >
                                                    <Edit className="h-3 w-3" />
                                                    <span>Edit</span>
                                                  </button>
                                                )}
                                              </div>
                                              <FormattedMathText
                                                text={assignedQ.question_text}
                                                className="ui-body-text line-clamp-2 block !text-xs"
                                              />
                                            </div>
                                          ) : isTargetActive ? (
                                            <div className="mt-2 flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-indigo-400 bg-[#EEF2FF] p-2.5 text-xs font-semibold text-color2 dark:bg-indigo-950/30 dark:text-indigo-300 animate-pulse">
                                              <Sparkles className="h-4 w-4 shrink-0" />
                                              <span>Active Target — Drop {currentSubMarks}M question or click Assign in candidate pool</span>
                                            </div>
                                          ) : (
                                            <div className="no-content-text mt-2 rounded-xl border border-dashed border-slate-200 bg-white p-2 text-center dark:border-slate-700 dark:bg-slate-800/40">
                                              Drop {currentSubMarks}M ({sub.co_level || targetCo}) question here
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })()}

                            {/* ─── CENTRAL OR DIVIDER ─── */}
                            <div className="relative my-2 flex items-center justify-center">
                              <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-indigo-200 dark:border-indigo-800" />
                              </div>
                              <div className="ui-badge-pill relative flex items-center gap-1.5 !px-3.5 !py-1 !text-[11px]">
                                <ArrowRightLeft className="h-3.5 w-3.5" />
                                <span>OR (Student chooses Option A or Option B • {slot.max_marks}M towards {targetCo})</span>
                              </div>
                            </div>

                            {/* ─── OPTION B CONTAINER ─── */}
                            {(() => {
                              const optBSubs = resolvedStruct?.option_b?.sub_questions || [];
                              const isSingleChoice =
                                optBSubs.length === 1 &&
                                (optBSubs[0].sub_id === "b" || optBSubs[0].sub_id === "b.1");
                              const sumMarksB = optBSubs.reduce(
                                (acc: number, sq: any) =>
                                  acc + (editingMarks[`${slot.id}-${sq.sub_id}`] ?? Number(sq.marks || 0)),
                                0
                              );

                              return (
                                <div className="rounded-xl border border-indigo-200/80 bg-white p-3 dark:border-indigo-900/50 dark:bg-slate-900/40">
                                  {/* Option B Sub-Header */}
                                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="section-ti-sec uppercase tracking-wider !text-xs">
                                        Option B
                                      </span>
                                      {renderMarkValidationBadge(sumMarksB, slot.max_marks)}
                                    </div>

                                    {onUpdateSlotStructure && (
                                      <button
                                        type="button"
                                        onClick={() => handleAddSubQuestion(slot, "option_b")}
                                        className="ui-btn-secondary-sm"
                                      >
                                        <Plus className="h-3.5 w-3.5" />
                                        <span>Sub-Question</span>
                                      </button>
                                    )}
                                  </div>

                                  {/* Sub-Questions inside Option B */}
                                  <div className="space-y-2.5">
                                    {optBSubs.map((sub: any) => {
                                      const subKey = `slot-${slot.id}-${sub.sub_id}`;
                                      const isTargetActive =
                                        activeSlotId === slot.id && activeSubId === sub.sub_id;
                                      const assignedQ = candidates.find((c) => c.id === sub.assigned_question_id);
                                      const isSubAssigned = Boolean(sub.assigned_question_id);
                                      const isOverThisSub = dragOverSlotKey === subKey;
                                      const currentSubMarks =
                                        editingMarks[`${slot.id}-${sub.sub_id}`] ?? Number(sub.marks || 0);

                                      return (
                                        <div
                                          key={sub.sub_id}
                                          onDragOver={(e) => {
                                            e.preventDefault();
                                            e.dataTransfer.dropEffect = "move";
                                          }}
                                          onDragEnter={(e) => {
                                            e.preventDefault();
                                            setDragOverSlotKey(subKey);
                                          }}
                                          onDragLeave={(e) => {
                                            if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                                            setDragOverSlotKey(null);
                                          }}
                                          onDrop={(e) =>
                                            handleDropQuestion(
                                              e,
                                              slot,
                                              currentSubMarks,
                                              sub.co_level || targetCo,
                                              sub.sub_id
                                            )
                                          }
                                          className={`rounded-xl border p-3 transition-all duration-150 ${
                                            isOverThisSub
                                              ? "border-indigo-500 bg-[#EEF2FF] ring-2 ring-indigo-500"
                                              : isTargetActive
                                              ? "border-[#4338CA] bg-[#EEF2FF]/60 ring-2 ring-indigo-400/40 dark:border-indigo-500 dark:bg-indigo-950/30"
                                              : isSubAssigned
                                              ? "border-emerald-200 bg-white dark:border-emerald-900/40 dark:bg-slate-800"
                                              : "border-dashed border-slate-300 bg-[#f9faff] hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800/60"
                                          }`}
                                        >
                                          {/* Sub-question Header Row */}
                                          <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5">
                                            <div className="flex flex-wrap items-center gap-2">
                                              <span className="ui-badge-code">
                                                {sub.label || `${slot.question_number}.b`}
                                              </span>

                                              {!isSingleChoice ? (
                                                <div className="flex items-center gap-1">
                                                  <input
                                                    type="number"
                                                    min="1"
                                                    max={slot.max_marks}
                                                    value={currentSubMarks}
                                                    onChange={(e) => {
                                                      const val = Number(e.target.value) || 0;
                                                      setEditingMarks((prev) => ({
                                                        ...prev,
                                                        [`${slot.id}-${sub.sub_id}`]: val,
                                                      }));
                                                    }}
                                                    onBlur={() => {
                                                      const val =
                                                        editingMarks[`${slot.id}-${sub.sub_id}`] ??
                                                        Number(sub.marks || 0);
                                                      handleUpdateSubMarks(slot, "option_b", sub.sub_id, val);
                                                    }}
                                                    className="ui-input-sm !w-14 !px-1.5 !py-0.5 text-center font-bold"
                                                  />
                                                  <span className="ui-muted-text !text-[11px] font-bold">M</span>
                                                </div>
                                              ) : (
                                                <span className="section-ti-sec !text-xs">
                                                  {sub.marks} Marks
                                                </span>
                                              )}

                                              <span className="ui-badge-purple !text-[10px]">
                                                {sub.co_level || targetCo}
                                              </span>
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                              {!isSingleChoice && onUpdateSlotStructure && (
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    handleDeleteSubQuestion(slot, "option_b", sub.sub_id)
                                                  }
                                                  title="Delete this sub-question"
                                                  className="ui-btn-icon-danger !p-1"
                                                >
                                                  <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                              )}

                                              {isSubAssigned ? (
                                                <button
                                                  type="button"
                                                  onClick={() => onUnassignSlot(slot.id, sub.sub_id)}
                                                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-rose-600 transition hover:bg-rose-50 dark:hover:bg-rose-950/40"
                                                >
                                                  <XCircle className="h-3.5 w-3.5" />
                                                  <span>Unassign</span>
                                                </button>
                                              ) : (
                                                <button
                                                  type="button"
                                                  onClick={() => onSelectSlot(slot.id, sub.sub_id)}
                                                  className={isTargetActive ? "ui-btn-primary-sm" : "ui-btn-secondary-sm"}
                                                >
                                                  <PlusCircle className="h-3.5 w-3.5" />
                                                  <span>{isTargetActive ? "Active Target" : "Assign Question"}</span>
                                                </button>
                                              )}
                                            </div>
                                          </div>

                                          {/* Sub-Question Body: Assigned Question Preview OR Drop Zone */}
                                          {isSubAssigned && assignedQ ? (
                                            <div className="mt-2 rounded-xl border border-slate-100 bg-[#f9faff] p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900/60">
                                              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                                                <div className="flex items-center gap-1.5">
                                                  {(assignedQ.course_outcome || assignedQ.co_level) && (
                                                    <span className="ui-badge-code !text-[10px]">
                                                      {assignedQ.course_outcome || assignedQ.co_level}
                                                    </span>
                                                  )}
                                                  {(assignedQ.bloom_level || assignedQ.knowledge_level) && (
                                                    <span className="ui-badge-purple !text-[10px]">
                                                      {assignedQ.bloom_level || assignedQ.knowledge_level}
                                                    </span>
                                                  )}
                                                </div>
                                                {onEditQuestion && (
                                                  <button
                                                    type="button"
                                                    onClick={() => onEditQuestion(assignedQ)}
                                                    className="ui-btn-ghost !text-[11px]"
                                                  >
                                                    <Edit className="h-3 w-3" />
                                                    <span>Edit</span>
                                                  </button>
                                                )}
                                              </div>
                                              <FormattedMathText
                                                text={assignedQ.question_text}
                                                className="ui-body-text line-clamp-2 block !text-xs"
                                              />
                                            </div>
                                          ) : isTargetActive ? (
                                            <div className="mt-2 flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-indigo-400 bg-[#EEF2FF] p-2.5 text-xs font-semibold text-color2 dark:bg-indigo-950/30 dark:text-indigo-300 animate-pulse">
                                              <Sparkles className="h-4 w-4 shrink-0" />
                                              <span>Active Target — Drop {currentSubMarks}M question or click Assign in candidate pool</span>
                                            </div>
                                          ) : (
                                            <div className="no-content-text mt-2 rounded-xl border border-dashed border-slate-200 bg-white p-2 text-center dark:border-slate-700 dark:bg-slate-800/40">
                                              Drop {currentSubMarks}M ({sub.co_level || targetCo}) question here
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        ) : resolvedStruct?.sub_questions ? (
                          /* ─────────────────────────────────────────────────────────────
                             DIRECT SUB-QUESTIONS VIEW
                             ───────────────────────────────────────────────────────────── */
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="section-ti-sec !text-xs">
                                Sub-Questions
                              </span>
                              {onUpdateSlotStructure && (
                                <button
                                  type="button"
                                  onClick={() => handleAddSubQuestion(slot, "direct")}
                                  className="ui-btn-ghost"
                                >
                                  <Plus className="h-3 w-3" />
                                  <span>Sub-Question</span>
                                </button>
                              )}
                            </div>

                            <div className="space-y-2">
                              {resolvedStruct.sub_questions.map((sub: any) => {
                                const subKey = `slot-${slot.id}-${sub.sub_id}`;
                                const isTargetActive =
                                  activeSlotId === slot.id && activeSubId === sub.sub_id;
                                const assignedQ = candidates.find((c) => c.id === sub.assigned_question_id);
                                const isSubAssigned = Boolean(sub.assigned_question_id);
                                const isOverThisSub = dragOverSlotKey === subKey;
                                const currentSubMarks =
                                  editingMarks[`${slot.id}-${sub.sub_id}`] ?? Number(sub.marks || 0);

                                return (
                                  <div
                                    key={sub.sub_id}
                                    onDragOver={(e) => {
                                      e.preventDefault();
                                      e.dataTransfer.dropEffect = "move";
                                    }}
                                    onDragEnter={(e) => {
                                      e.preventDefault();
                                      setDragOverSlotKey(subKey);
                                    }}
                                    onDragLeave={(e) => {
                                      if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                                      setDragOverSlotKey(null);
                                    }}
                                    onDrop={(e) =>
                                      handleDropQuestion(
                                        e,
                                        slot,
                                        currentSubMarks,
                                        sub.co_level || targetCo,
                                        sub.sub_id
                                      )
                                    }
                                    className={`rounded-xl border p-2.5 transition-all text-xs ${
                                      isOverThisSub
                                        ? "border-indigo-500 bg-[#EEF2FF] ring-2 ring-indigo-500"
                                        : isTargetActive
                                        ? "border-[#4338CA] bg-[#EEF2FF]/60 ring-2 ring-indigo-400/40"
                                        : isSubAssigned
                                        ? "border-emerald-200 bg-white dark:border-emerald-900/40 dark:bg-slate-800"
                                        : "border-dashed border-slate-300 bg-white hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800"
                                    }`}
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-2 font-bold">
                                        <span className="ui-badge-code !px-1.5 !py-0.5">
                                          {sub.label}
                                        </span>
                                        <div className="flex items-center gap-1">
                                          <input
                                            type="number"
                                            min="1"
                                            max={slot.max_marks}
                                            value={currentSubMarks}
                                            onChange={(e) => {
                                              const val = Number(e.target.value) || 0;
                                              setEditingMarks((prev) => ({
                                                ...prev,
                                                [`${slot.id}-${sub.sub_id}`]: val,
                                              }));
                                            }}
                                            onBlur={() => {
                                              const val =
                                                editingMarks[`${slot.id}-${sub.sub_id}`] ??
                                                Number(sub.marks || 0);
                                              handleUpdateSubMarks(slot, "direct", sub.sub_id, val);
                                            }}
                                            className="ui-input-sm !w-12 !p-0.5 text-center font-bold"
                                          />
                                          <span className="ui-muted-text !text-[11px]">M</span>
                                        </div>
                                        <span className="ui-badge-purple !px-1.5 !py-0 !text-[10px]">
                                          {sub.co_level || targetCo}
                                        </span>
                                      </div>

                                      <div className="flex items-center gap-1.5">
                                        {onUpdateSlotStructure && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleDeleteSubQuestion(slot, "direct", sub.sub_id)
                                            }
                                            className="ui-btn-icon-danger !p-1"
                                          >
                                            <Trash2 className="h-3.5 w-3.5" />
                                          </button>
                                        )}

                                        {isSubAssigned ? (
                                          <button
                                            type="button"
                                            onClick={() => onUnassignSlot(slot.id, sub.sub_id)}
                                            className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600"
                                          >
                                            <XCircle className="h-3 w-3" />
                                            <span>Unassign</span>
                                          </button>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => onSelectSlot(slot.id, sub.sub_id)}
                                            className={isTargetActive ? "ui-btn-primary-sm" : "ui-btn-secondary-sm"}
                                          >
                                            <span>{isTargetActive ? "Active" : "Assign"}</span>
                                          </button>
                                        )}
                                      </div>
                                    </div>

                                    {isSubAssigned && assignedQ && (
                                      <div className="mt-1.5">
                                        <FormattedMathText
                                          text={assignedQ.question_text}
                                          className="ui-body-text line-clamp-2 block !text-xs"
                                        />
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ) : (
                          /* ─────────────────────────────────────────────────────────────
                             STANDARD SINGLE DIRECT SLOT DROP ZONE
                             ───────────────────────────────────────────────────────────── */
                          <div
                            onDragOver={(e) => {
                              e.preventDefault();
                              e.dataTransfer.dropEffect = "move";
                            }}
                            onDragEnter={(e) => {
                              e.preventDefault();
                              setDragOverSlotKey(slotKey);
                            }}
                            onDragLeave={(e) => {
                              if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                              setDragOverSlotKey(null);
                            }}
                            onDrop={(e) =>
                              handleDropQuestion(e, slot, Number(slot.max_marks), targetCo, null)
                            }
                            className={`rounded-xl transition-all ${
                              dragOverSlotKey === slotKey
                                ? "border border-indigo-500 bg-[#EEF2FF] p-3 ring-2 ring-indigo-500"
                                : ""
                            }`}
                          >
                            {isWholeSlotAssigned && assignedCandidateWhole ? (
                              <div className="rounded-xl border border-slate-100 bg-white p-3 text-xs dark:border-slate-700 dark:bg-slate-900/60">
                                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {(assignedCandidateWhole.course_outcome ||
                                      assignedCandidateWhole.co_level) && (
                                      <span className="ui-badge-code !text-[10px]">
                                        {assignedCandidateWhole.course_outcome ||
                                          assignedCandidateWhole.co_level}
                                      </span>
                                    )}
                                    {(assignedCandidateWhole.bloom_level ||
                                      assignedCandidateWhole.knowledge_level) && (
                                      <span className="ui-badge-purple !text-[10px]">
                                        {assignedCandidateWhole.bloom_level ||
                                          assignedCandidateWhole.knowledge_level}
                                      </span>
                                    )}
                                  </div>
                                  {onEditQuestion && (
                                    <button
                                      type="button"
                                      onClick={() => onEditQuestion(assignedCandidateWhole)}
                                      className="ui-btn-ghost !text-[11px]"
                                    >
                                      <Edit className="h-3 w-3" />
                                      <span>Edit</span>
                                    </button>
                                  )}
                                </div>

                                <FormattedMathText
                                  text={assignedCandidateWhole.question_text}
                                  className="ui-body-text line-clamp-2 block !text-xs"
                                />
                              </div>
                            ) : activeSlotId === slot.id && !activeSubId ? (
                              <div className="flex items-center gap-1.5 rounded-xl border border-dashed border-indigo-400 bg-[#EEF2FF] p-3 text-xs font-semibold text-color2 dark:text-indigo-300 animate-pulse">
                                <Sparkles className="h-4 w-4 shrink-0" />
                                <span>
                                  Active Target — Drop matching {slot.max_marks}M {targetCo ? `(${targetCo})` : ""} question here
                                </span>
                              </div>
                            ) : (
                              <div className="no-content-text rounded-xl border border-dashed border-slate-300 bg-white p-3 text-center dark:border-slate-700 dark:bg-slate-800/40">
                                Empty Slot — Drag question here or click &quot;Select Slot&quot;
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default BlueprintSlotsPane;