import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
  Award,
  Sparkles,
  Layers,
  Sliders,
  Check,
  RefreshCw,
  HelpCircle,
  Loader2,
} from "lucide-react";
import { CreateTemplatePayload, QuestionPaperTemplate } from "@/types/cia-test.types";
import { useCourseOutcomes } from "@/hook/useCourseOutcomes";
import StyledSelect from "@/components/academic-admin/StyledSelect";

interface CreateTemplateModalProps {
  isOpen: boolean;
  courseCode: string;
  courseId?: string | number;
  availableCos?: string[];
  initialData?: QuestionPaperTemplate | null;
  onClose: () => void;
  onSubmit: (payload: CreateTemplatePayload, editId?: number) => Promise<boolean>;
}

export const CreateTemplateModal: React.FC<CreateTemplateModalProps> = ({
  isOpen,
  courseCode,
  courseId,
  availableCos: customAvailableCos,
  initialData,
  onClose,
  onSubmit,
}) => {
  const { coCodes: fetchedCoCodes, loading: cosLoading } = useCourseOutcomes(courseId);
  const isEditing = Boolean(initialData);

  const [submitting, setSubmitting] = useState(false);
  const [templateName, setTemplateName] = useState("CIA-1 Standard Blueprint");
  const [totalMarks, setTotalMarks] = useState<number>(100);
  const [status, setStatus] = useState("drafted");
  const [description, setDescription] = useState(
    "Standard CIA question paper blueprint with short and analytical sections."
  );

  // Course Outcome Mark Distribution State (Record<string, number>) - Derived from questions ONLY
  const [coDistribution, setCoDistribution] = useState<Record<string, number>>({});

  // Default Sections (Standard 100M: Section A Direct 10x2 = 20M, Section B Either/Or 5x16 = 80M)
  // All questions initially start with target_co: null ("Not Assigned")
  const defaultSections = [
    {
      section_order: 1,
      section_name: "Section A",
      section_title: "Part A - Short Answer Questions",
      section_type: "direct",
      allocated_marks: 20,
      questions: [
        { question_number: 1, max_marks: 2, question_type: "direct", target_co: null },
        { question_number: 2, max_marks: 2, question_type: "direct", target_co: null },
        { question_number: 3, max_marks: 2, question_type: "direct", target_co: null },
        { question_number: 4, max_marks: 2, question_type: "direct", target_co: null },
        { question_number: 5, max_marks: 2, question_type: "direct", target_co: null },
        { question_number: 6, max_marks: 2, question_type: "direct", target_co: null },
        { question_number: 7, max_marks: 2, question_type: "direct", target_co: null },
        { question_number: 8, max_marks: 2, question_type: "direct", target_co: null },
        { question_number: 9, max_marks: 2, question_type: "direct", target_co: null },
        { question_number: 10, max_marks: 2, question_type: "direct", target_co: null },
      ],
    },
    {
      section_order: 2,
      section_name: "Section B",
      section_title: "Part B - Either/Or Analytical Problems",
      section_type: "either_or",
      allocated_marks: 80,
      questions: [
        { question_number: 1, max_marks: 16, question_type: "either_or", target_co: null },
        { question_number: 2, max_marks: 16, question_type: "either_or", target_co: null },
        { question_number: 3, max_marks: 16, question_type: "either_or", target_co: null },
        { question_number: 4, max_marks: 16, question_type: "either_or", target_co: null },
        { question_number: 5, max_marks: 16, question_type: "either_or", target_co: null },
      ],
    },
  ];

  const [sections, setSections] = useState(defaultSections);

  // STRICT Course-Scoped Active COs: Only show available COs for this course from syllabus
  const activeCos = useMemo(() => {
    const rawList =
      customAvailableCos && customAvailableCos.length > 0
        ? customAvailableCos
        : fetchedCoCodes && fetchedCoCodes.length > 0
        ? fetchedCoCodes
        : [];

    const list: string[] = [];
    rawList.forEach((code) => {
      if (!code) return;
      const clean = code.trim().toUpperCase();
      // Only accept approved course outcome codes (e.g. CO1, CO2, CO3...)
      if (/^CO\d+$/i.test(clean) && !list.includes(clean)) {
        list.push(clean);
      }
    });

    return list.sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, "") || "0", 10);
      const numB = parseInt(b.replace(/\D/g, "") || "0", 10);
      return numA - numB;
    });
  }, [customAvailableCos, fetchedCoCodes]);

  // Dynamic question CO statistics (Marks and Question counts for each CO)
  const questionCoStats = useMemo(() => {
    const stats: Record<string, { marks: number; count: number }> = {};
    activeCos.forEach((c) => {
      stats[c] = { marks: 0, count: 0 };
    });

    sections.forEach((sec) => {
      sec.questions.forEach((q) => {
        if (q.target_co) {
          const co = q.target_co.trim().toUpperCase();
          if (!stats[co]) {
            stats[co] = { marks: 0, count: 0 };
          }
          stats[co].marks += Number(q.max_marks) || 0;
          stats[co].count += 1;
        }
      });
    });

    return stats;
  }, [sections, activeCos]);

  const totalAssignedCoMarks = useMemo(() => {
    return Object.values(questionCoStats).reduce((sum, item) => sum + item.marks, 0);
  }, [questionCoStats]);

  const totalQuestionsCount = useMemo(() => {
    return sections.reduce((sum, s) => sum + s.questions.length, 0);
  }, [sections]);

  const assignedQuestionsCount = useMemo(() => {
    return sections.reduce(
      (sum, s) => sum + s.questions.filter((q) => Boolean(q.target_co)).length,
      0
    );
  }, [sections]);

  const unassignedQuestionsCount = totalQuestionsCount - assignedQuestionsCount;
  const unassignedMarks = Math.max(0, Number(totalMarks) - totalAssignedCoMarks);

  // Initialize or reset form data when opening modal or changing initialData
  useEffect(() => {
    if (initialData) {
      const cleanName = initialData.template_name
        .replace(new RegExp(` - ${courseCode}$`, "i"), "")
        .replace(new RegExp(` - ${initialData.course_code}$`, "i"), "");

      setTemplateName(cleanName || initialData.template_name);
      const parsedMarks = Number(initialData.total_maximum_marks) || 100;
      setTotalMarks(parsedMarks);
      setStatus(initialData.status || "drafted");
      setDescription(initialData.description || "");

      // Load Sections
      if (initialData.sections && initialData.sections.length > 0) {
        setSections(
          initialData.sections.map((sec, idx) => {
            const secType = sec.section_type || "direct";
            return {
              section_order: sec.section_order || idx + 1,
              section_name: sec.section_name || `Section ${String.fromCharCode(65 + idx)}`,
              section_title: sec.section_title || `Part ${String.fromCharCode(65 + idx)}`,
              section_type: secType,
              allocated_marks: Number(sec.allocated_marks) || 0,
              questions: (sec.questions || []).map((q, qIdx) => {
                const cleanCo = q.target_co ? q.target_co.trim().toUpperCase() : null;
                const validCo = cleanCo && activeCos.includes(cleanCo) ? cleanCo : null;
                return {
                  question_number: q.question_number || qIdx + 1,
                  max_marks: Number(q.max_marks) || 1,
                  question_type: q.question_type || (secType === "either_or" ? "either_or" : "direct"),
                  target_co: validCo,
                };
              }),
            };
          })
        );
      } else {
        setSections(defaultSections);
      }

      // Load CO Distribution (Strictly matching active syllabus Course Outcomes)
      if (initialData.co_distribution && Object.keys(initialData.co_distribution).length > 0) {
        const cleanDist: Record<string, number> = {};
        Object.entries(initialData.co_distribution).forEach(([k, v]) => {
          const cleanK = k.trim().toUpperCase();
          if (activeCos.includes(cleanK)) {
            cleanDist[cleanK] = Number(v) || 0;
          }
        });
        setCoDistribution(cleanDist);
      } else {
        setCoDistribution({});
      }
    } else {
      // Creation Mode: Clean state, NOT ASSIGNED for everything initially
      setTemplateName("CIA-1 Standard Blueprint");
      setTotalMarks(100);
      setStatus("drafted");
      setDescription("Standard CIA question paper blueprint with short and analytical sections.");
      setSections(defaultSections);
      setCoDistribution({});
    }
  }, [initialData, isOpen, courseCode, activeCos]);

  // Dynamically balance coDistribution whenever questions change (from questions ONLY)
  useEffect(() => {
    const nextDist: Record<string, number> = {};
    activeCos.forEach((c) => {
      const m = questionCoStats[c]?.marks || 0;
      if (m > 0) {
        nextDist[c] = m;
      }
    });

    // Also include any other COs assigned to questions
    Object.entries(questionCoStats).forEach(([co, data]) => {
      if (data.marks > 0 && !(co in nextDist)) {
        nextDist[co] = data.marks;
      }
    });

    setCoDistribution(nextDist);
  }, [questionCoStats, activeCos]);

  if (!isOpen) return null;

  // Mathematical Validations
  const sectionsSum = sections.reduce((sum, s) => sum + (Number(s.allocated_marks) || 0), 0);
  const isTemplateMarksValid = Math.abs(sectionsSum - Number(totalMarks)) < 0.01;

  const isSectionValid = (section: (typeof sections)[0]) => {
    const qSum = section.questions.reduce((sum, q) => sum + (Number(q.max_marks) || 0), 0);
    return Math.abs(qSum - Number(section.allocated_marks)) < 0.01;
  };

  const allSectionsValid = sections.every((s) => isSectionValid(s));

  // CO Marks Sum Validation
  const coSum = Object.values(coDistribution).reduce((sum, val) => sum + (Number(val) || 0), 0);
  const hasCoConfig = Object.keys(coDistribution).length > 0;
  // If template has active COs or CO configuration, it is valid when sum matches total marks (or if no CO config yet)
  const isCoDistributionValid = !hasCoConfig || Math.abs(coSum - Number(totalMarks)) < 0.01;

  const isFormValid =
    isTemplateMarksValid && allSectionsValid && isCoDistributionValid && templateName.trim() !== "";

  // Dynamic Balancing Actions (Questions-driven only)
  const handleAutoAssignCosToQuestions = () => {
    if (activeCos.length === 0) return;
    let coIdx = 0;
    setSections((prev) =>
      prev.map((sec) => ({
        ...sec,
        questions: sec.questions.map((q) => {
          const chosenCo = activeCos[coIdx % activeCos.length];
          coIdx++;
          return {
            ...q,
            target_co: chosenCo,
          };
        }),
      }))
    );
  };

  const handleResetAllQuestionCos = () => {
    setSections((prev) =>
      prev.map((sec) => ({
        ...sec,
        questions: sec.questions.map((q) => ({
          ...q,
          target_co: null,
        })),
      }))
    );
    setCoDistribution({});
  };

  // Section Handlers
  const handleAddSection = () => {
    const nextOrder = sections.length + 1;
    const letter = String.fromCharCode(65 + sections.length);
    setSections([
      ...sections,
      {
        section_order: nextOrder,
        section_name: `Section ${letter}`,
        section_title: `Part ${letter} Questions`,
        section_type: "direct",
        allocated_marks: 10,
        questions: [{ question_number: 1, max_marks: 10, question_type: "direct", target_co: null }],
      },
    ]);
  };

  const handleRemoveSection = (idx: number) => {
    if (sections.length <= 1) return;
    setSections(sections.filter((_, i) => i !== idx));
  };

  const handleUpdateSection = (idx: number, field: string, value: any) => {
    setSections(sections.map((s, i) => (i === idx ? { ...s, [field]: value } : s)));
  };

  const handleUpdateSectionType = (idx: number, newType: "direct" | "either_or") => {
    setSections(
      sections.map((s, i) => {
        if (i !== idx) return s;
        return {
          ...s,
          section_type: newType,
          questions: s.questions.map((q) => ({
            ...q,
            question_type: newType,
          })),
        };
      })
    );
  };

  // Question Handlers
  const handleAddQuestion = (secIdx: number) => {
    setSections(
      sections.map((sec, i) => {
        if (i !== secIdx) return sec;
        const nextQNo = sec.questions.length + 1;
        return {
          ...sec,
          questions: [
            ...sec.questions,
            {
              question_number: nextQNo,
              max_marks: sec.section_type === "either_or" ? 16 : 2,
              question_type: sec.section_type,
              target_co: null, // Initially Not Assigned
            },
          ],
        };
      })
    );
  };

  const handleRemoveQuestion = (secIdx: number, qIdx: number) => {
    setSections(
      sections.map((sec, i) => {
        if (i !== secIdx) return sec;
        if (sec.questions.length <= 1) return sec;
        return {
          ...sec,
          questions: sec.questions.filter((_, qi) => qi !== qIdx),
        };
      })
    );
  };

  const handleUpdateQuestion = (secIdx: number, qIdx: number, field: string, val: any) => {
    setSections(
      sections.map((sec, i) => {
        if (i !== secIdx) return sec;
        return {
          ...sec,
          questions: sec.questions.map((q, qi) => (qi === qIdx ? { ...q, [field]: val } : q)),
        };
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;

    setSubmitting(true);
    const payload: CreateTemplatePayload = {
      template_name: templateName.trim(),
      total_maximum_marks: Number(totalMarks),
      status,
      description: description.trim(),
      co_distribution: coDistribution,
      sections: sections.map((s, sIdx) => {
        const prevCount = sections
          .slice(0, sIdx)
          .reduce((acc, prevSec) => acc + prevSec.questions.length, 0);
        return {
          section_order: sIdx + 1,
          section_name: s.section_name,
          section_title: s.section_title,
          section_type: s.section_type,
          allocated_marks: Number(s.allocated_marks),
          questions: s.questions.map((q, qIdx) => ({
            question_number: prevCount + qIdx + 1,
            max_marks: Number(q.max_marks),
            question_type:
              s.section_type === "either_or" ? "either_or" : q.question_type || "direct",
            target_co: q.target_co ? q.target_co.trim().toUpperCase() : null,
          })),
        };
      }),
    };

    const success = await onSubmit(payload, initialData?.id);
    setSubmitting(false);
    if (success) {
      onClose();
    }
  };

  return (
    <div className="ui-modal-backdrop overflow-y-auto" onClick={onClose}>
      <div
        className="ui-card relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden !p-0 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="ui-card-header px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="ui-icon-badge">
              <Sparkles />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="ui-badge-code uppercase tracking-wider">
                  {courseCode}
                </span>
                <h3 className="section-ti">
                  {isEditing
                    ? "Edit Question Paper Blueprint Template"
                    : "Create Question Paper Blueprint Template"}
                </h3>
              </div>
              <p className="section-mini-cap mt-0.5">
                Configure blueprint sections, either/or choices, and dynamically balance Course Outcome
                marks from questions.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="ui-btn-icon"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto bg-white p-5 dark:bg-slate-900 sm:p-6">
          {/* Metadata Grid */}
          <div className="ui-subcard grid grid-cols-1 gap-4 p-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="ui-label block">
                Template Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="e.g. CIA-1 Standard Blueprint"
                className="ui-input"
              />
              <p className="ui-muted-text mt-1 flex items-center gap-1 !text-[11px]">
                <span>Stored name preview:</span>
                <strong className="text-tabicon">
                  {templateName.trim() || "Template"} - {courseCode}
                </strong>
              </p>
            </div>

            <div>
              <label className="ui-label block">
                Total Maximum Marks <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={10}
                max={300}
                value={totalMarks}
                onChange={(e) => setTotalMarks(Number(e.target.value))}
                className="ui-input font-bold !text-color2 dark:!text-indigo-300"
              />
            </div>

            <div>
              <label className="ui-label block">
                Lifecycle Status
              </label>
              <StyledSelect
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="ui-select mt-1 w-full !rounded-xl"
              >
                <option value="drafted">Drafted</option>
                <option value="build">Build</option>
                <option value="underreview">Under Review</option>
                <option value="verified">Verified</option>
              </StyledSelect>
            </div>

            <div className="sm:col-span-2">
              <label className="ui-label block">
                Description / Exam Notes
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief summary of pattern..."
                className="ui-input"
              />
            </div>
          </div>

          {/* Mathematical Marks Validation Banner */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold transition-colors ${
              isTemplateMarksValid
                ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300"
                : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300"
            }`}
          >
            <div className="flex items-center gap-2">
              {isTemplateMarksValid ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
              )}
              <span>
                {isTemplateMarksValid
                  ? "Section Marks Valid: Sum of section allocations equals Total Maximum Marks."
                  : `Section Marks Mismatch: Sum of sections (${sectionsSum}M) does not equal Total Maximum Marks (${totalMarks}M).`}
              </span>
            </div>
            <span className="text-sm font-extrabold">
              {sectionsSum} / {totalMarks} M
            </span>
          </div>

          {/* COURSE OUTCOME (CO) MARKS DISTRIBUTION & DYNAMIC BALANCER */}
          <div className="ui-subcard space-y-3 border-indigo-200/80 bg-[#f9faff] p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <div className="ui-card-header !pb-2.5">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-tabicon" />
                <h4 className="section-ti-sec uppercase tracking-wider !text-xs">
                  Course Outcome (CO) Marks Distribution
                </h4>
                {cosLoading && (
                  <span className="ui-muted-text flex items-center gap-1 !text-[11px]">
                    <Loader2 className="h-3 w-3 animate-spin" /> Loading COs...
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="ui-badge-purple">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Dynamic Auto-Sync from Questions Only</span>
                </span>

                {/* Auto Assign Questions */}
                {activeCos.length > 0 && (
                  <button
                    type="button"
                    onClick={handleAutoAssignCosToQuestions}
                    className="ui-btn-ghost"
                    title="Evenly assign available COs across all questions"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>Auto-Assign Questions</span>
                  </button>
                )}

                {/* Reset COs */}
                <button
                  type="button"
                  onClick={handleResetAllQuestionCos}
                  className="ui-btn-secondary-sm"
                  title="Make all questions Not Assigned"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Reset COs</span>
                </button>
              </div>
            </div>

            <p className="ui-muted-text !text-[11px]">
              Only Course Outcomes available for <strong>{courseCode}</strong> are shown. CO marks are calculated{" "}
              <strong>dynamically from questions only</strong> (manual editing disabled). Assign questions to COs below to balance.
            </p>

            {/* If No COs Available for Course */}
            {activeCos.length === 0 && !cosLoading && (
              <div className="ui-badge-warning !flex !rounded-xl !p-3 gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>
                  No Course Outcomes found for <strong>{courseCode}</strong> in syllabus. Please ensure Course Outcomes are configured for this course syllabus.
                </span>
              </div>
            )}

            {/* CO Chips Grid (Strictly available COs for this course) */}
            {activeCos.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
                {activeCos.map((co) => {
                  const stats = questionCoStats[co] || { marks: 0, count: 0 };
                  const markVal = coDistribution[co] || stats.marks || 0;
                  const isActive = markVal > 0 || stats.count > 0;
                  const percentage =
                    Number(totalMarks) > 0 ? Math.round((markVal / Number(totalMarks)) * 100) : 0;

                  return (
                    <div
                      key={co}
                      className={`rounded-xl border p-2.5 text-xs transition-all ${
                        isActive
                          ? "border-indigo-200 bg-white shadow-sm dark:border-indigo-800 dark:bg-slate-800"
                          : "border-slate-200/70 bg-slate-50/70 opacity-70 dark:border-slate-800 dark:bg-slate-900/40"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span
                          className={
                            isActive
                              ? "ui-badge-code !px-2 !py-0.5 !text-[11px]"
                              : "rounded-md bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-400"
                          }
                        >
                          {co}
                        </span>

                        <span className="ui-muted-text !text-[10px] font-bold">{percentage}%</span>
                      </div>

                      {/* Strictly Read-Only Dynamic Question-Derived Marks Display */}
                      <div className="flex items-center justify-between mt-1 pt-1 border-t border-slate-100 dark:border-slate-700">
                        <div className="flex items-baseline gap-1">
                          <span className="text-sm font-extrabold text-color2 dark:text-indigo-300">
                            {markVal}
                          </span>
                          <span className="ui-muted-text !text-[10px]">Marks</span>
                        </div>

                        <span className="ui-muted-text !text-[10px]">
                          {stats.count} {stats.count === 1 ? "Q" : "Qs"}
                        </span>
                      </div>

                      {/* Mini Progress Bar */}
                      <div className="w-full bg-slate-100 dark:bg-slate-700 h-1 rounded-full mt-2 overflow-hidden">
                        <div
                          className="bg-indigo-600 h-full rounded-full transition-all duration-300"
                          style={{ width: `${Math.min(100, percentage)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Dynamic Real-time CO Balance Status Banner */}
            <div
              className={`flex flex-wrap items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-colors gap-2 ${
                isCoDistributionValid && unassignedMarks === 0
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800"
                  : "bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800"
              }`}
            >
              <div className="flex items-center gap-2">
                {isCoDistributionValid && unassignedMarks === 0 ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                )}
                <span>
                  {unassignedQuestionsCount > 0 ? (
                    <span>
                      Dynamic Balancing: <strong>{unassignedMarks}M</strong> unassigned across{" "}
                      <strong>{unassignedQuestionsCount} question(s)</strong>. Assign COs to each
                      question below to balance.
                    </span>
                  ) : isCoDistributionValid ? (
                    <span>
                      ✓ Dynamic Balance Complete: All <strong>{totalMarks}M</strong> allocated across
                      questions strictly to course outcomes.
                    </span>
                  ) : (
                    <span>
                      ⚠️ CO Marks Allocation ({coSum}M) does not match Total Maximum Marks ({totalMarks}
                      M). Difference: {Number(totalMarks) - coSum}M.
                    </span>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="font-bold">
                  {coSum} / {totalMarks} M
                </span>
                <span className="ui-muted-text !text-[11px] font-normal">
                  ({assignedQuestionsCount}/{totalQuestionsCount} Qs assigned)
                </span>
              </div>
            </div>
          </div>

          {/* Sections Builder */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="section-ti-sec uppercase tracking-wider !text-xs text-tabicon">
                Blueprint Sections &amp; Question Allocations
              </h4>

              <button
                type="button"
                onClick={handleAddSection}
                className="ui-btn-secondary-sm"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Section</span>
              </button>
            </div>

            {sections.map((sec, secIdx) => {
              const secQSum = sec.questions.reduce(
                (sum, q) => sum + (Number(q.max_marks) || 0),
                0
              );
              const valid = Math.abs(secQSum - Number(sec.allocated_marks)) < 0.01;
              const isEitherOr = sec.section_type === "either_or";

              return (
                <div
                  key={secIdx}
                  className="ui-subcard space-y-3 bg-[#f9faff] p-4 dark:bg-slate-800/40"
                >
                  <div className="ui-card-header !pb-3">
                    <div className="flex items-center gap-2 flex-1 min-w-[280px]">
                      <input
                        type="text"
                        value={sec.section_name}
                        onChange={(e) =>
                          handleUpdateSection(secIdx, "section_name", e.target.value)
                        }
                        placeholder="Section A"
                        className="ui-input-sm !w-28 font-bold"
                      />
                      <input
                        type="text"
                        value={sec.section_title}
                        onChange={(e) =>
                          handleUpdateSection(secIdx, "section_title", e.target.value)
                        }
                        placeholder="Part A - Short Answer Questions"
                        className="ui-input-sm flex-1"
                      />
                    </div>

                    <div className="flex items-center gap-3">
                      {/* Section Type Toggle: Direct vs Either / Or */}
                      <div className="ui-tab-bar-in">
                        <button
                          type="button"
                          onClick={() => handleUpdateSectionType(secIdx, "direct")}
                          className={`ui-tab-pill !px-3 !py-1 ${
                            !isEitherOr
                              ? "ui-tab-pill-active"
                              : "ui-tab-pill-idle"
                          }`}
                        >
                          <span>Direct</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateSectionType(secIdx, "either_or")}
                          className={`ui-tab-pill !px-3 !py-1 ${
                            isEitherOr
                              ? "ui-tab-pill-active"
                              : "ui-tab-pill-idle"
                          }`}
                        >
                          <span>Either / Or</span>
                        </button>
                      </div>

                      {/* Allocated Marks */}
                      <div className="flex items-center gap-1.5 text-xs">
                        <span className="ui-label">Allocated:</span>
                        <input
                          type="number"
                          value={sec.allocated_marks}
                          onChange={(e) =>
                            handleUpdateSection(secIdx, "allocated_marks", Number(e.target.value))
                          }
                          className="ui-input-sm !w-16 text-center font-bold !text-color2 dark:!text-indigo-300"
                        />
                        <span className="ui-muted-text">M</span>
                      </div>

                      {sections.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveSection(secIdx)}
                          className="ui-btn-icon-danger !p-1.5"
                          title="Remove Section"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Section Question Sum Checker & Type Badge */}
                  <div className="flex flex-wrap items-center justify-between text-[11px] gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-semibold ${
                          valid
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {valid
                          ? `✓ Questions sum matches section allocated marks (${secQSum}M).`
                          : `⚠ Question marks sum (${secQSum}M) != Section allocated marks (${sec.allocated_marks}M).`}
                      </span>

                      {isEitherOr && (
                        <span className="ui-badge-purple !text-[10px]">
                          Either/Or Choices Inherited
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddQuestion(secIdx)}
                      className="ui-btn-ghost"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add Question</span>
                    </button>
                  </div>

                  {/* Questions Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
                    {sec.questions.map((q, qIdx) => {
                      const prevCount = sections
                        .slice(0, secIdx)
                        .reduce((acc, prevSec) => acc + prevSec.questions.length, 0);
                      const qNumber = prevCount + qIdx + 1;
                      const hasCo = Boolean(q.target_co);

                      return (
                        <div
                          key={qIdx}
                          className={`rounded-xl border p-2.5 text-xs transition-all shadow-sm space-y-2 min-w-0 overflow-hidden ${
                            hasCo
                              ? "border-indigo-200 bg-white dark:border-indigo-900/50 dark:bg-slate-800"
                              : "border-slate-200 bg-white/80 dark:border-slate-700 dark:bg-slate-800/80"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="section-ti-sec !text-xs shrink-0">
                                Q{qNumber}
                              </span>
                              {isEitherOr && (
                                <span className="ui-badge-purple !px-1.5 !py-0 !text-[10px] truncate">
                                  a OR b
                                </span>
                              )}
                            </div>

                            {sec.questions.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveQuestion(secIdx, qIdx)}
                                className="text-slate-400 hover:text-rose-500 text-sm font-bold leading-none cursor-pointer p-0.5"
                              >
                                ×
                              </button>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-1.5 min-w-0">
                            {/* Question Marks */}
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="ui-muted-text !text-[10px]">Marks:</span>
                              <input
                                type="number"
                                min={1}
                                step={1}
                                value={q.max_marks}
                                onChange={(e) =>
                                  handleUpdateQuestion(
                                    secIdx,
                                    qIdx,
                                    "max_marks",
                                    Number(e.target.value)
                                  )
                                }
                                className="ui-input-sm !w-11 !px-1 !py-0.5 text-center font-bold"
                              />
                              <span className="ui-muted-text !text-[10px]">M</span>
                            </div>

                            {/* STRICT Course Target CO Selector: Contained within card */}
                            <div className="flex items-center gap-1 min-w-0 flex-1 justify-end">
                              <span className="ui-muted-text !text-[10px] shrink-0">CO:</span>
                              <StyledSelect
                                value={q.target_co || ""}
                                onChange={(e) =>
                                  handleUpdateQuestion(
                                    secIdx,
                                    qIdx,
                                    "target_co",
                                    e.target.value ? e.target.value : null
                                  )
                                }
                                className={`w-full max-w-[92px] min-w-0 truncate rounded-lg border px-1.5 py-0.5 text-[11px] font-bold transition-all focus:outline-none cursor-pointer ${
                                  hasCo
                                    ? "border-indigo-300 bg-[#EEF2FF] text-[#2E24F6] shadow-sm dark:border-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300"
                                    : "border-slate-200 bg-white text-slate-400 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-400"
                                }`}
                              >
                                <option value="">None</option>
                                {activeCos.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </StyledSelect>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </form>

        {/* Footer */}
        <div className="ui-modal-footer !mt-0 flex-wrap justify-between border-t border-slate-100 bg-[#f9faff] px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
          <p className="ui-muted-text">
            * All section and Course Outcome totals must match before saving.
          </p>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="ui-btn-secondary"
            >
              <span>Cancel</span>
            </button>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting || !isFormValid}
              className="ui-btn-primary"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {submitting
                  ? isEditing
                    ? "Updating..."
                    : "Saving..."
                  : isEditing
                  ? "Update Blueprint Template"
                  : "Create Blueprint Template"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateTemplateModal;
  