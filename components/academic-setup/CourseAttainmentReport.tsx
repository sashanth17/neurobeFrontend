import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/router";
import {
    FileSpreadsheet,
    Download,
    Search,
    RefreshCw,
    Award,
    Layers,
    CheckCircle2,
    Users,
    Target,
    BarChart3,
    TrendingUp,
    GraduationCap,
    Sparkles,
    ChevronDown,
    ChevronRight,
    ExternalLink,
    ShieldCheck,
    Percent,
    Sliders,
    Scale,
    Grid3X3,
    BookOpen,
    ArrowRight,
    Info,
} from "lucide-react";
import Models from "@/imports/models.import";
import StyledSelect from "@/components/academic-admin/StyledSelect";
import { Success, Failure, getErrorMessage } from "@/utils/function.utils";
import {
    NormalizedAttainmentData,
    AttainmentCalculationSummary,
    WeightedCOAttainment,
    POAttainmentResult,
    COPOMatrixData,
    fetchComprehensiveExtractionResults,
    fetchCopoMatrixDirect,
    normalizeCOCode,
    normalizeComprehensiveExtractionData,
    calculateComprehensiveAttainment,
    calculatePOAttainment,
    calculatePSOAttainment,
    fetchCopsoMatrixDirect,
    exportComprehensiveAttainmentToExcel,
    exportWeightedCOAttainmentToExcel,
    exportPOAttainmentToExcel,
    exportPSOAttainmentToExcel,
} from "@/services/attainmentReportService";

interface CourseAttainmentReportProps {
    courseId?: string | number | null;
    offeringId?: string | number | null;
    courseMetadata?: any;
}

const STAT_CARD_THEMES = [
    { cardClass: "stat-card-indigo", progressColor: "#714AFF" },
    { cardClass: "stat-card-cyan", progressColor: "#72E8FE" },
    { cardClass: "stat-card-amber", progressColor: "#FEBFAE" },
    { cardClass: "stat-card-purple", progressColor: "#714AFF" },
    { cardClass: "stat-card-emerald", progressColor: "#76F6A6" },
    { cardClass: "stat-card-rose", progressColor: "#FFBDFA" },
] as const;

const CourseAttainmentReport: React.FC<CourseAttainmentReportProps> = ({
    courseId,
    offeringId,
    courseMetadata,
}) => {
    const router = useRouter();

    const [loading, setLoading] = useState<boolean>(true);
    const [exporting, setExporting] = useState<boolean>(false);
    const [internalSearchQuery, setInternalSearchQuery] = useState<string>("");
    const [externalSearchQuery, setExternalSearchQuery] = useState<string>("");
    const [internalTargetPercentage, setInternalTargetPercentage] = useState<number>(60);
    const [externalTargetPercentage, setExternalTargetPercentage] = useState<number>(60);
    const [attainmentData, setAttainmentData] = useState<NormalizedAttainmentData | null>(null);
    const [expandedStudentId, setExpandedStudentId] = useState<string | number | null>(null);

    // Sub-tab within CO Attainment: "internal" | "external" | "weighted" | "po-attainment"
    const [subTab, setSubTab] = useState<"internal" | "external" | "weighted" | "po-attainment" | "pso-attainment">("internal");

    // Weightage state
    const [weightInternal, setWeightInternal] = useState<number>(0.5);
    const [weightExternal, setWeightExternal] = useState<number>(0.5);

    // CO-PO matrix state
    const [copoMatrix, setCopoMatrix] = useState<COPOMatrixData | null>(null);
    const [loadingCopo, setLoadingCopo] = useState<boolean>(false);

    // External assessment state
    const [externalAttainmentData, setExternalAttainmentData] = useState<NormalizedAttainmentData | null>(null);
    const [loadingExternal, setLoadingExternal] = useState<boolean>(false);

    // CIA test selection — Set of test_ids included in internal attainment calc
    const [selectedTestIds, setSelectedTestIds] = useState<Set<number>>(new Set());

    // Classrooms state
    const [instances, setInstances] = useState<any[]>([]);
    const [selectedInstanceId, setSelectedInstanceId] = useState<string | number | null>(offeringId);
    const [courseDetail, setCourseDetail] = useState<any>(null);
    const [instanceDetail, setInstanceDetail] = useState<any>(null);
    const [availableDepartments, setAvailableDepartments] = useState<any[]>([]);
    const [selectedDeptId, setSelectedDeptId] = useState<string | number | null>(null);


    // Fetch extraction results for the active course and selected instance
    const loadExtractionData = async (instanceIdToUse?: string | number | null) => {
        setLoading(true);
        try {
            const activeCourseId =
                courseId ||
                (router.query.courseId as string) ||
                (router.query.course_id as string) ||
                1;
            const instId =
                instanceIdToUse !== undefined && instanceIdToUse !== null
                    ? instanceIdToUse
                    : selectedInstanceId ||
                    offeringId ||
                    (router.query.course_instance_id as string) ||
                    (router.query.instanceId as string) ||
                    1;

            const raw = await fetchComprehensiveExtractionResults(activeCourseId, instId, false);

            // Find selected instance for coordinator details
            const matchedInst = instances.find((i) => String(i.id) === String(instId));
            const actualCoordinator = (
                matchedInst?.coordinator_name ||
                courseDetail?.coordinator_name ||
                courseMetadata?.coordinator_name ||
                courseMetadata?.course_coordinator ||
                ""
            ).trim();

            const normalized = normalizeComprehensiveExtractionData(
                raw,
                internalTargetPercentage,
                actualCoordinator
            );

            // Overlay course metadata if present
            if (courseMetadata || courseDetail) {
                const meta = courseMetadata || courseDetail;
                normalized.course_code = meta.course_code || normalized.course_code;
                normalized.course_name = meta.course_title || normalized.course_name;
                if (meta.semester) {
                    normalized.year_sem = `Year II / Sem ${meta.semester}`;
                }
                if (meta.department_name) {
                    normalized.department_name = meta.department_name;
                }
            }

            setAttainmentData(normalized);
            // Initialize all test IDs as selected
            setSelectedTestIds(new Set(normalized.tests.map((t) => Number(t.test_id))));
        } catch (err: any) {
            console.error("Failed to load comprehensive extraction results:", err);
            Failure(getErrorMessage(err, "Failed to load comprehensive extraction results"));
        } finally {
            setLoading(false);
        }
    };

    // Toggle a specific test in/out of the internal calculation
    const toggleTestId = (testId: number) => {
        setSelectedTestIds((prev) => {
            const next = new Set(prev);
            const id = Number(testId);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    };

    const loadExternalData = async (instanceIdToUse?: string | number | null) => {
        setLoadingExternal(true);
        try {
            const activeCourseId =
                courseId ||
                (router.query.courseId as string) ||
                (router.query.course_id as string) ||
                1;
            const instId =
                instanceIdToUse !== undefined && instanceIdToUse !== null
                    ? instanceIdToUse
                    : selectedInstanceId ||
                    offeringId ||
                    (router.query.course_instance_id as string) ||
                    (router.query.instanceId as string) ||
                    1;

            const raw = await fetchComprehensiveExtractionResults(activeCourseId, instId, true);

            const matchedInst = instances.find((i) => String(i.id) === String(instId));
            const actualCoordinator = (
                matchedInst?.coordinator_name ||
                courseDetail?.coordinator_name ||
                courseMetadata?.coordinator_name ||
                courseMetadata?.course_coordinator ||
                ""
            ).trim();

            const normalized = normalizeComprehensiveExtractionData(
                raw,
                externalTargetPercentage,
                actualCoordinator
            );

            if (courseMetadata || courseDetail) {
                const meta = courseMetadata || courseDetail;
                normalized.course_code = meta.course_code || normalized.course_code;
                normalized.course_name = meta.course_title || normalized.course_name;
                if (meta.semester) {
                    normalized.year_sem = `Year II / Sem ${meta.semester}`;
                }
                if (meta.department_name) {
                    normalized.department_name = meta.department_name;
                }
            }

            setExternalAttainmentData(normalized);
        } catch (err: any) {
            console.error("Failed to load external extraction results:", err);
        } finally {
            setLoadingExternal(false);
        }
    };

    useEffect(() => {
        if (offeringId !== undefined && offeringId !== null) {
            setSelectedInstanceId(offeringId);
        }
    }, [offeringId]);

    useEffect(() => {
        if (selectedInstanceId !== null) {
            loadExtractionData(selectedInstanceId);
            loadExternalData(selectedInstanceId);
        }
    }, [selectedInstanceId, courseId]);

    // Handle instance dropdown change
    const handleInstanceChange = (newInstanceId: string) => {
        setSelectedInstanceId(newInstanceId);
        // Update router query without full page reload
        router.replace(
            {
                pathname: router.pathname,
                query: {
                    ...router.query,
                    course_instance_id: newInstanceId,
                },
            },
            undefined,
            { shallow: true }
        );
    };

    // ── Filtered internal data (only selected CIAs contribute to co_totals) ──────
    const filteredInternalData = useMemo((): NormalizedAttainmentData | null => {
        if (!attainmentData) return null;
        // Which tests are selected for calculation (CIAs and/or assignments)
        // If selectedTestIds is empty (e.g. initial mount), default to all tests
        const activeCIAs = attainmentData.tests.filter(
            (t) => selectedTestIds.size === 0 || selectedTestIds.has(Number(t.test_id))
        );
        // Keep all tests visible in UI
        const allTests = attainmentData.tests;

        // Recompute co_totals for each student from selected CIAs only
        const students = attainmentData.students.map((st) => {
            const newCoTotals: Record<string, number> = {};
            attainmentData.cos.forEach((co) => {
                let total = 0;
                activeCIAs.forEach((test) => {
                    const testIdNum = Number(test.test_id);
                    const mark = st.test_marks[testIdNum]?.[co] ?? st.test_marks[test.test_id as number]?.[co];
                    if (mark != null) total += Number(mark);
                });
                newCoTotals[co] = Number(total.toFixed(2));
            });
            return { ...st, co_totals: newCoTotals };
        });

        // Recompute co_max_totals for selected CIAs only
        const coMaxTotals: Record<string, number> = {};
        attainmentData.cos.forEach((co) => {
            let max = 0;
            activeCIAs.forEach((t) => { max += t.max_marks[co] || 0; });
            coMaxTotals[co] = max;
        });

        return { ...attainmentData, tests: allTests, students, co_max_totals: coMaxTotals, target_percentage: internalTargetPercentage };
    }, [attainmentData, selectedTestIds, internalTargetPercentage]);

    // Internal summary (uses FILTERED data so CIA selection drives attainment)
    const summary: AttainmentCalculationSummary | null = useMemo(() => {
        if (!filteredInternalData) return null;
        return calculateComprehensiveAttainment(filteredInternalData, internalTargetPercentage);
    }, [filteredInternalData, internalTargetPercentage]);

    // ── Filtered external data (only first assessment, no assignment 9999, single test marks) ──────
    const filteredExternalData = useMemo((): NormalizedAttainmentData | null => {
        if (!externalAttainmentData) return null;

        // External has only ONE assessment (the first assessment, excluding 9999)
        const validTests = externalAttainmentData.tests.filter(
            (t) => Number(t.test_id) !== 9999
        );
        const firstTest = validTests[0] || externalAttainmentData.tests[0];
        if (!firstTest) return null;

        const testId = Number(firstTest.test_id);
        const externalCos = firstTest.cos && firstTest.cos.length > 0 ? firstTest.cos : externalAttainmentData.cos;

        // Max marks for each CO from this first assessment
        const coMaxTotals: Record<string, number> = {};
        externalCos.forEach((co) => {
            coMaxTotals[co] = firstTest.max_marks[co] || 0;
        });

        // Each student's mark for this single assessment and co_totals equal to this assessment mark
        const students = externalAttainmentData.students.map((st) => {
            const newCoTotals: Record<string, number> = {};
            const singleTestMarks: Record<number, Record<string, number | null>> = {
                [testId]: {},
            };

            externalCos.forEach((co) => {
                const mark = st.test_marks[testId]?.[co] ?? st.test_marks[firstTest.test_id as number]?.[co] ?? null;
                singleTestMarks[testId][co] = mark;
                newCoTotals[co] = mark !== null ? Number(mark) : 0;
            });

            return {
                ...st,
                test_marks: singleTestMarks,
                co_totals: newCoTotals,
            };
        });

        return {
            ...externalAttainmentData,
            tests: [firstTest],
            cos: externalCos,
            co_max_totals: coMaxTotals,
            students,
            total_strength: students.length,
            target_percentage: externalTargetPercentage,
        };
    }, [externalAttainmentData, externalTargetPercentage]);

    // External summary (calculated from filteredExternalData and externalTargetPercentage)
    const externalSummary: AttainmentCalculationSummary | null = useMemo(() => {
        if (!filteredExternalData) return null;
        return calculateComprehensiveAttainment(filteredExternalData, externalTargetPercentage);
    }, [filteredExternalData, externalTargetPercentage]);

    // Weighted CO attainment (uses filtered internal summary, not raw)
    const weightedCOAttainment = useMemo(() => {
        if (!summary) return [];
        const allCos = attainmentData?.cos || [];
        return allCos.map((co) => {
            const internalLevel = summary.cos_summary[co]?.attainment_level || 0;
            const externalLevel = externalSummary?.cos_summary[co]?.attainment_level || 0;
            const total = Number((weightInternal * internalLevel + weightExternal * externalLevel).toFixed(2));
            return { co, internal_attainment: internalLevel, external_attainment: externalLevel, total_attainment: total };
        });
    }, [summary, externalSummary, weightInternal, weightExternal, attainmentData]);

    // PO attainment calculation
    const poAttainment: POAttainmentResult[] = useMemo(() => {
        if (weightedCOAttainment.length === 0 || !copoMatrix) return [];
        return calculatePOAttainment(weightedCOAttainment, copoMatrix);
    }, [weightedCOAttainment, copoMatrix]);

    // Fetch active CO-PO matrix
    const loadCopoMatrix = useCallback(async () => {
        const activeCourseId = courseId || 1;
        setLoadingCopo(true);
        try {
            const matrix = await fetchCopoMatrixDirect(activeCourseId);
            if (matrix) setCopoMatrix(matrix);
        } catch (err) {
            console.warn("Could not load CO-PO matrix:", err);
        } finally {
            setLoadingCopo(false);
        }
    }, [courseId]);

    useEffect(() => {
        loadCopoMatrix();
    }, [loadCopoMatrix]);

    // CO-PSO matrix state & attainment
    const [copsoMatrix, setCopsoMatrix] = useState<any | null>(null);
    const [loadingCopso, setLoadingCopso] = useState<boolean>(false);

    const resolvedDeptId =
        selectedDeptId ||
        instanceDetail?.department_id ||
        courseDetail?.department_id ||
        courseMetadata?.department_id ||
        null;

    const loadCopsoMatrix = useCallback(
        async (overrideDeptId?: string | number | null) => {
            setLoadingCopso(true);
            try {
                const activeCourseId =
                    courseId ||
                    (router.query.courseId as string) ||
                    (router.query.course_id as string) ||
                    1;
                const matchedInst = instances.find(
                    (i) => String(i.id) === String(selectedInstanceId || offeringId)
                );
                const deptId =
                    overrideDeptId !== undefined
                        ? overrideDeptId
                        : resolvedDeptId || matchedInst?.department_id || null;
                const matrix = await fetchCopsoMatrixDirect(activeCourseId, deptId);
                setCopsoMatrix(matrix);
            } catch (err) {
                console.warn('Could not load CO-PSO matrix:', err);
            } finally {
                setLoadingCopso(false);
            }
        },
        [
            courseId,
            resolvedDeptId,
            selectedInstanceId,
            offeringId,
            router.query.courseId,
            router.query.course_id,
        ]
    );

    useEffect(() => {
        loadCopsoMatrix();
    }, [loadCopsoMatrix]);

    const psoAttainment = useMemo(() => {
        return calculatePSOAttainment(weightedCOAttainment, copsoMatrix);
    }, [weightedCOAttainment, copsoMatrix]);

    // Keep Wint + Wext = 1.0
    const handleWeightInternalChange = (val: number) => {
        const clamped = Math.max(0, Math.min(1, val));
        setWeightInternal(Number(clamped.toFixed(2)));
        setWeightExternal(Number((1 - clamped).toFixed(2)));
    };
    const handleWeightExternalChange = (val: number) => {
        const clamped = Math.max(0, Math.min(1, val));
        setWeightExternal(Number(clamped.toFixed(2)));
        setWeightInternal(Number((1 - clamped).toFixed(2)));
    };

    // Filter students based on search input (internal)
    const filteredStudents = useMemo(() => {
        const list = filteredInternalData?.students || attainmentData?.students || [];
        if (!internalSearchQuery.trim()) return list;
        const q = internalSearchQuery.toLowerCase().trim();
        return list.filter(
            (s) =>
                s.name.toLowerCase().includes(q) ||
                s.register_no.toLowerCase().includes(q) ||
                String(s.student_id).toLowerCase().includes(q)
        );
    }, [filteredInternalData, attainmentData, internalSearchQuery]);

    // Filter students based on search input (external)
    const filteredExternalStudents = useMemo(() => {
        const list = filteredExternalData?.students || [];
        if (!externalSearchQuery.trim()) return list;
        const q = externalSearchQuery.toLowerCase().trim();
        return list.filter(
            (s) =>
                s.name.toLowerCase().includes(q) ||
                s.register_no.toLowerCase().includes(q) ||
                String(s.student_id).toLowerCase().includes(q)
        );
    }, [filteredExternalData, externalSearchQuery]);

    // Handle Excel Export
    const handleExportExcel = () => {
        if (subTab === "pso-attainment") {
            const activeData = filteredInternalData ?? attainmentData;
            if (psoAttainment.length === 0 || !activeData || !copsoMatrix) {
                Failure("PSO attainment data or CO-PSO matrix is not ready for export");
                return;
            }
            try {
                setExporting(true);
                const filename = `${activeData.course_code}_PSO_Attainment.xlsx`;
                exportPSOAttainmentToExcel(
                    activeData,
                    psoAttainment,
                    copsoMatrix,
                    weightedCOAttainment,
                    filename
                );
                Success("PSO Attainment exported successfully!");
            } catch (err: any) {
                console.error("Excel export error:", err);
                Failure(getErrorMessage(err, "Failed to export Excel file"));
            } finally {
                setExporting(false);
            }
            return;
        }

        if (subTab === "po-attainment") {
            const activeData = filteredInternalData ?? attainmentData;
            if (poAttainment.length === 0 || !activeData || !copoMatrix) {
                Failure("PO attainment data or CO-PO matrix is not ready for export");
                return;
            }
            try {
                setExporting(true);
                const filename = `${activeData.course_code}_PO_Attainment.xlsx`;
                exportPOAttainmentToExcel(activeData, poAttainment, copoMatrix, weightedCOAttainment, filename);
                Success("PO Attainment exported successfully!");
            } catch (err: any) {
                console.error("Excel export error:", err);
                Failure(getErrorMessage(err, "Failed to export Excel file"));
            } finally {
                setExporting(false);
            }
            return;
        }

        if (subTab === "weighted") {
            const activeData = filteredInternalData ?? attainmentData;
            if (weightedCOAttainment.length === 0 || !activeData) {
                Failure("Weighted CO attainment data is not ready for export");
                return;
            }
            try {
                setExporting(true);
                const filename = `${activeData.course_code}_Weighted_CO_Attainment.xlsx`;
                exportWeightedCOAttainmentToExcel(
                    activeData,
                    weightedCOAttainment,
                    weightInternal,
                    weightExternal,
                    filename
                );
                Success("Weighted CO Attainment exported successfully!");
            } catch (err: any) {
                console.error("Excel export error:", err);
                Failure(getErrorMessage(err, "Failed to export Excel file"));
            } finally {
                setExporting(false);
            }
            return;
        }

        const isExternal = subTab === "external";
        const dataToExport = isExternal ? filteredExternalData : (filteredInternalData ?? attainmentData);
        const summaryToExport = isExternal ? externalSummary : summary;

        if (!dataToExport || !summaryToExport) {
            Failure(isExternal ? "External attainment data is not ready for export" : "Internal attainment data is not ready for export");
            return;
        }
        try {
            setExporting(true);
            const suffix = isExternal ? "External_CO" : "Internal_CO";
            const filename = `${dataToExport.course_code}_${suffix}_Attainment_Report.xlsx`;
            exportComprehensiveAttainmentToExcel(dataToExport, summaryToExport, filename, isExternal);
            Success("Attainment report exported to Excel successfully!");
        } catch (err: any) {
            console.error("Excel export error:", err);
            Failure(getErrorMessage(err, "Failed to export Excel file"));
        } finally {
            setExporting(false);
        }
    };

    const formatMark = (val: number | null | undefined) => {
        if (val === null || val === undefined) return "-";
        return Number(val.toFixed(2));
    };

    if (loading && !attainmentData) {
        return (
            <div className="flex min-h-[460px] flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white p-12 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="relative">
                    <div className="h-12 w-12 rounded-2xl bg-indigo-50 flex items-center justify-center text-[#003d8e] dark:bg-indigo-950/60 dark:text-indigo-400">
                        <RefreshCw className="h-6 w-6 animate-spin" />
                    </div>
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                    Fetching Extraction Results...
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Loading student evaluation marks for Course Instance {selectedInstanceId ? `#${selectedInstanceId}` : ""}
                </p>
            </div>
        );
    }

    if (!attainmentData) {
        return (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                <p className="font-semibold">Unable to load attainment data</p>
                <button
                    type="button"
                    onClick={() => loadExtractionData()}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700"
                >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Try Again</span>
                </button>
            </div>
        );
    }

    const hasCoordinator = Boolean(attainmentData.course_coordinator && attainmentData.course_coordinator.trim() !== "");

    return (
        <div className="space-y-6">
            {/* ── Control & Action Toolbar (Aligned with Page UI) ── */}
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:flex-row lg:items-center lg:justify-between">
                <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 font-mono text-xs font-bold text-[#003d8e] dark:bg-indigo-950/50 dark:text-indigo-400">
                            {attainmentData.course_code}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                            Live Extraction Results
                        </span>
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            {attainmentData.total_strength} Students Enrolled
                        </span>
                        {hasCoordinator && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                                <ShieldCheck className="h-3.5 w-3.5" />
                                Coord: {attainmentData.course_coordinator}
                            </span>
                        )}
                    </div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        {attainmentData.course_name} — Outcome Attainment Report
                    </h2>
                </div>

                {/* Toolbar Controls */}
                <div className="flex flex-wrap items-center gap-2.5">
                    {/* Search Box (First) */}
                    <div className="relative flex items-center">
                        <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                        <input
                            type="text"
                            placeholder={subTab === "external" ? "Search external student..." : "Search student or reg no..."}
                            value={subTab === "external" ? externalSearchQuery : internalSearchQuery}
                            onChange={(e) => {
                                if (subTab === "external") {
                                    setExternalSearchQuery(e.target.value);
                                } else {
                                    setInternalSearchQuery(e.target.value);
                                }
                            }}
                            className="h-9 w-60 rounded-full border border-[#DDE3FA] bg-white pl-9 pr-8 text-xs font-medium text-[#0F172A] placeholder:text-slate-400 shadow-2xs transition hover:border-indigo-300 focus:!border-[#0178ca] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        />
                        {(subTab === "external" ? externalSearchQuery : internalSearchQuery) && (
                            <button
                                type="button"
                                onClick={() => {
                                    if (subTab === "external") {
                                        setExternalSearchQuery("");
                                    } else {
                                        setInternalSearchQuery("");
                                    }
                                }}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                            >
                                ✕
                            </button>
                        )}
                    </div>

                    {/* Target Percentage Dropdown */}
                    <div className="flex items-center gap-1.5 text-xs">
                        <span className="ui-label">
                            {subTab === "external" ? "Ext Target:" : "Int Target:"}
                        </span>
                        <StyledSelect
                            value={subTab === "external" ? externalTargetPercentage : internalTargetPercentage}
                            onChange={(e) => {
                                const val = Number(e.target.value);
                                if (subTab === "external") {
                                    setExternalTargetPercentage(val);
                                } else {
                                    setInternalTargetPercentage(val);
                                }
                            }}
                            className="ui-select cursor-pointer min-w-[90px]"
                        >
                            {[50, 60, 70, 80].map((pct) => (
                                <option key={pct} value={pct}>
                                    {pct}%
                                </option>
                            ))}
                        </StyledSelect>
                    </div>

                    {/* Export as Excel Button */}
                    <button
                        type="button"
                        onClick={handleExportExcel}
                        disabled={exporting}
                        title={exporting ? "Exporting..." : "Export as Excel"}
                        aria-label="Export as Excel"
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 text-xs font-bold !text-white [&_span]:!text-white shadow-sm transition hover:bg-emerald-700 active:scale-95 disabled:opacity-50"
                    >
                        <Download className={`h-3.5 w-3.5 text-white shrink-0 ${exporting ? "animate-bounce" : ""}`} />
                        <span>{exporting ? "Exporting..." : "Excel"}</span>
                    </button>

                    {/* Refresh Icon Button */}
                    <button
                        type="button"
                        onClick={() => loadExtractionData()}
                        disabled={loading}
                        className="ui-btn-icon border border-[#DDE3FA] bg-white shadow-2xs dark:border-slate-700 dark:bg-slate-800"
                        title="Refresh Extraction Results"
                        aria-label="Refresh Extraction Results"
                    >
                        <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-indigo-500" : ""}`} />
                    </button>
                </div>
            </div>

            {/* ── Sub-Tab Navigation ── */}
            <nav className="ui-tab-bar mt-4">
                <button
                    type="button"
                    onClick={() => setSubTab("internal")}
                    className={`ui-tab-pill ${subTab === "internal" ? "ui-tab-pill-active" : "ui-tab-pill-idle"}`}
                    style={
                        subTab === "internal"
                            ? { background: "linear-gradient(120deg, #015fc6 0%, #015fc6 48%, #015fc6 100%)" }
                            : undefined
                    }
                >
                    <BarChart3 className={`h-3.5 w-3.5 shrink-0 ${subTab === "internal" ? "text-white" : "text-tabicon"}`} />
                    <span>Internal Assessment</span>
                </button>
                <button
                    type="button"
                    onClick={() => setSubTab("external")}
                    className={`ui-tab-pill ${subTab === "external" ? "ui-tab-pill-active" : "ui-tab-pill-idle"}`}
                    style={
                        subTab === "external"
                            ? { background: "linear-gradient(120deg, #015fc6 0%, #015fc6 48%, #015fc6 100%)" }
                            : undefined
                    }
                >
                    <BarChart3 className={`h-3.5 w-3.5 shrink-0 ${subTab === "external" ? "text-white" : "text-tabicon"}`} />
                    <span>External Assessment</span>
                </button>
                <button
                    type="button"
                    onClick={() => setSubTab("weighted")}
                    className={`ui-tab-pill ${subTab === "weighted" ? "ui-tab-pill-active" : "ui-tab-pill-idle"}`}
                    style={
                        subTab === "weighted"
                            ? { background: "linear-gradient(120deg, #015fc6 0%, #015fc6 48%, #015fc6 100%)" }
                            : undefined
                    }
                >
                    <Scale className={`h-3.5 w-3.5 shrink-0 ${subTab === "weighted" ? "text-white" : "text-tabicon"}`} />
                    <span>Weighted CO Attainment</span>
                </button>
                <button
                    type="button"
                    onClick={() => setSubTab("po-attainment")}
                    className={`ui-tab-pill ${subTab === "po-attainment" ? "ui-tab-pill-active" : "ui-tab-pill-idle"}`}
                    style={
                        subTab === "po-attainment"
                            ? { background: "linear-gradient(120deg, #015fc6 0%, #015fc6 48%, #015fc6 100%)" }
                            : undefined
                    }
                >
                    <Grid3X3 className={`h-3.5 w-3.5 shrink-0 ${subTab === "po-attainment" ? "text-white" : "text-tabicon"}`} />
                    <span>PO Attainment</span>
                </button>

                <button
                    type="button"
                    onClick={() => setSubTab("pso-attainment")}
                    className={`ui-tab-pill ${subTab === "pso-attainment" ? "ui-tab-pill-active" : "ui-tab-pill-idle"}`}
                    style={
                        subTab === "pso-attainment"
                            ? { background: "linear-gradient(120deg, #015fc6 0%, #015fc6 48%, #015fc6 100%)" }
                            : undefined
                    }
                >
                    <Target className={`h-3.5 w-3.5 shrink-0 ${subTab === "pso-attainment" ? "text-white" : "text-tabicon"}`} />
                    <span>PSO Attainment</span>
                </button>
            </nav>

            {/* ══════════════════════════════════════════════════════════════════ */}
            {/* ── SUB-TAB: Internal & External Assessment ──────────── */}
            {/* ══════════════════════════════════════════════════════════════════ */}
            {(subTab === "internal" || subTab === "external") && ((currentAttainmentData: any, currentSummary: any) => {
                const isExternal = subTab === "external";

                if (isExternal && loadingExternal && !currentAttainmentData) {
                    return (
                        <div className="ui-empty-state">
                            <RefreshCw className="h-8 w-8 animate-spin text-[#003d8e]" />
                            <p className="mt-4 text-sm font-semibold text-slate-700 dark:text-slate-300">Loading external assessment data...</p>
                        </div>
                    );
                }

                if (!currentAttainmentData || (isExternal && currentAttainmentData.tests.length === 0)) {
                    return (
                        <div className="ui-empty-state">
                            <div className="rounded-full bg-[#d3f4ff] p-4 dark:bg-slate-800">
                                <BarChart3 className="h-8 w-8 text-[#003d8e] dark:text-indigo-400" />
                            </div>
                            <p className="mt-4 section-ti-sec">
                                {isExternal ? "No external assessment data available" : "No internal assessment data available"}
                            </p>
                            {isExternal && (
                                <p className="section-mini-cap mt-1">
                                    External assessment results have not been processed for this course.
                                </p>
                            )}
                        </div>
                    );
                }

                // Alias for the rest of the block to avoid renaming everything
                const attainmentData = currentAttainmentData;
                const summary = currentSummary;
                const currentTargetPercentage = isExternal ? externalTargetPercentage : internalTargetPercentage;
                const currentQuery = isExternal ? externalSearchQuery : internalSearchQuery;

                const filteredStudentsForTab = isExternal
                    ? filteredExternalStudents
                    : filteredStudents;

                const assessmentTitle = isExternal
                    ? "External Assessment — Attainment of Course Outcomes (Through End Semester)"
                    : "Internal Assessment — Attainment of Course Outcomes (Through Direct Assessment)";

                return (
                    <>
                        {/* ── CO Attainment KPI Cards (Clean SaaS Design) ── */}
                        {summary && (
                            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                                {attainmentData.cos.map((co, idx) => {
                                    const data = summary.cos_summary[co];
                                    const level = data?.attainment_level || 0;
                                    const { cardClass: cardColorClass, progressColor } =
                                        STAT_CARD_THEMES[idx % STAT_CARD_THEMES.length];
                                    const levelColor =
                                        level === 3
                                            ? "bg-white text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-400"
                                            : level === 2
                                                ? "bg-white text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:border-blue-800 dark:text-blue-400"
                                                : level === 1
                                                    ? "bg-white text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-400"
                                                    : "bg-white text-slate-600 border-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400";

                                    return (
                                        <div
                                            key={co}
                                            className={`stat-card ${cardColorClass} stat-card-col relative overflow-hidden shadow-xs transition hover:shadow-md`}
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-mono text-sm font-extrabold text-[#003d8e] dark:text-indigo-400">
                                                        {co}
                                                    </span>
                                                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                                        (Max {data?.max_marks || 0} Marks)
                                                    </span>
                                                </div>
                                                <span
                                                    className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-bold ${levelColor}`}
                                                >
                                                    Level {level}
                                                </span>
                                            </div>

                                            <div className="mt-3 flex items-baseline justify-between">
                                                <div>
                                                    <span className="text-2xl font-black text-slate-900 dark:text-white">
                                                        {data?.percentage_above_target || 0}%
                                                    </span>
                                                    <span className="ml-1.5 text-xs text-slate-600 dark:text-slate-400">
                                                        students ≥ {currentTargetPercentage}%
                                                    </span>
                                                </div>
                                                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                                    {data?.students_above_target_count || 0} / {summary.total_students}
                                                </span>
                                            </div>

                                            {/* Progress Bar */}
                                            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/80 dark:bg-slate-800">
                                                <div
                                                    className="h-full rounded-full transition-all duration-500"
                                                    style={{
                                                        width: `${Math.min(data?.percentage_above_target || 0, 100)}%`,
                                                        backgroundColor: progressColor,
                                                    }}
                                                />
                                            </div>

                                            <div className="mt-3 flex justify-between border-t border-white/80 pt-2 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-400">
                                                <span>Target Value:</span>
                                                <span className="font-semibold text-slate-800 dark:text-slate-200">
                                                    {data?.target_value} marks
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {/* ── Main Sheet Container (Excel-Identical Structure, Modern SaaS Alignment) ── */}
                        <div className="ui-card p-0 overflow-hidden">
                            {/* Institutional & Academic Header Strip */}
                            <div className="border-b border-[#eceffb] bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900">
                                <h3 className="text-base font-extrabold uppercase tracking-wide text-slate-900 dark:text-white sm:text-lg">
                                    Karpagam Institute of Technology, Coimbatore - 641105
                                </h3>
                                <p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                                    {attainmentData.department_name}
                                </p>
                                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                    {attainmentData.academic_year}
                                </p>
                                <div className="ui-badge-code mt-2">
                                    {assessmentTitle}
                                </div>
                            </div>

                            <div className="p-6 space-y-6">
                                {/* ── Course Information & Attainment Level Scale Table (Unified Exact Excel Structure) ── */}
                                <div className="overflow-x-auto rounded-xl border border-[#eceffb] bg-white dark:border-slate-700 dark:bg-slate-900/50">
                                    <table className="ui-table mt-0">
                                        <tbody>
                                            {/* 1. Course Code */}
                                            <tr className="border-b border-[#eceffb] dark:border-slate-700">
                                                <td className="w-48 border-r border-[#eceffb] bg-[#d3f4ff]/70 p-2.5 font-bold uppercase text-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                                                    COURSE CODE
                                                </td>
                                                <td className="border-r border-[#eceffb] bg-[#fff] p-2.5 font-mono font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-900/40 dark:text-white">
                                                    {attainmentData.course_code}
                                                </td>
                                                <td className="w-48 border-r border-[#eceffb] bg-[#d3f4ff]/70 p-2.5 font-bold uppercase text-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                                                    YEAR / SEM / CLASS
                                                </td>
                                                <td className="w-44 bg-[#fff] p-2.5 font-bold text-slate-900 dark:bg-slate-900/40 dark:text-white">
                                                    {attainmentData.year_sem}
                                                </td>
                                            </tr>

                                            {/* 2. Course Title */}
                                            <tr className="border-b border-[#eceffb] dark:border-slate-700">
                                                <td className="w-48 border-r border-[#eceffb] bg-[#d3f4ff]/70 p-2.5 font-bold uppercase text-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                                                    COURSE TITLE
                                                </td>
                                                <td className="border-r border-[#eceffb] bg-[#fff] p-2.5 font-bold uppercase text-slate-900 dark:border-slate-700 dark:bg-slate-900/40 dark:text-white">
                                                    {attainmentData.course_name}
                                                </td>
                                                <td className="w-48 border-r border-[#eceffb] bg-[#d3f4ff]/70 p-2.5 font-bold uppercase text-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                                                    TARGET (%)
                                                </td>
                                                <td className="w-44 bg-[#fff] p-2.5 font-bold text-[#003d8e] dark:bg-slate-900/40 dark:text-indigo-400">
                                                    {currentTargetPercentage}%
                                                </td>
                                            </tr>

                                            {/* 3. Course Coordinator & Total Strength */}
                                            {hasCoordinator ? (
                                                <tr className="border-b border-[#eceffb] dark:border-slate-700">
                                                    <td className="w-48 border-r border-[#eceffb] bg-[#d3f4ff]/70 p-2.5 font-bold uppercase text-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                                                        COURSE COORDINATOR
                                                    </td>
                                                    <td className="border-r border-[#eceffb] bg-[#fff] p-2.5 font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900/40 dark:text-white">
                                                        {attainmentData.course_coordinator}
                                                    </td>
                                                    <td className="w-48 border-r border-[#eceffb] bg-[#d3f4ff]/70 p-2.5 font-bold uppercase text-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                                                        TOTAL STRENGTH
                                                    </td>
                                                    <td className="w-44 bg-[#fff] p-2.5 font-bold text-slate-900 dark:bg-slate-900/40 dark:text-white">
                                                        {attainmentData.total_strength}
                                                    </td>
                                                </tr>
                                            ) : (
                                                <tr className="border-b border-[#eceffb] dark:border-slate-700">
                                                    <td className="w-48 border-r border-[#eceffb] bg-[#d3f4ff]/70 p-2.5 font-bold uppercase text-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                                                        TOTAL STRENGTH
                                                    </td>
                                                    <td colSpan={3} className="bg-[#fff] p-2.5 font-bold text-slate-900 dark:bg-slate-900/40 dark:text-white">
                                                        {attainmentData.total_strength} Students Enrolled
                                                    </td>
                                                </tr>
                                            )}

                                            {/* 4. Attainment Level Header */}
                                            <tr className="border-b border-indigo-200/80 bg-[#d3f4ff] dark:border-slate-700 dark:bg-slate-800/60 font-bold">
                                                <td
                                                    rowSpan={attainmentData.attainment_levels.length + 1}
                                                    className="w-48 border-r border-[#eceffb] p-3 text-center font-bold uppercase text-slate-800 dark:border-slate-700 dark:text-slate-200 align-middle bg-[#d3f4ff] dark:bg-slate-800/80"
                                                >
                                                    ATTAINMENT LEVEL
                                                </td>
                                                <td className="w-32 border-r border-indigo-200/60 p-2.5 text-center font-bold uppercase tracking-wider text-slate-800 dark:border-slate-700 dark:text-slate-200">
                                                    Level
                                                </td>
                                                <td
                                                    colSpan={2}
                                                    className="p-2.5 text-center font-bold uppercase tracking-wider text-slate-800 dark:border-slate-700 dark:text-slate-200"
                                                >
                                                    Range
                                                </td>
                                            </tr>

                                            {/* 5. Attainment Levels (1, 2, 3) */}
                                            {attainmentData.attainment_levels.map((lvl, idx) => (
                                                <tr
                                                    key={lvl.level}
                                                    className={`bg-[#fff] dark:bg-slate-900/40 ${idx < attainmentData.attainment_levels.length - 1
                                                        ? "border-b border-[#eceffb] dark:border-slate-700"
                                                        : ""
                                                        }`}
                                                >
                                                    <td className="w-32 border-r border-[#eceffb] p-2 text-center font-bold text-slate-900 dark:border-slate-700 dark:text-white">
                                                        {lvl.level}
                                                    </td>
                                                    <td
                                                        colSpan={2}
                                                        className="p-2 text-left font-medium text-slate-700 dark:text-slate-300"
                                                    >
                                                        {lvl.range}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                {/* ── Main Assessment Spreadsheet Matrix Table ── */}
                                <div className="overflow-x-auto rounded-xl border border-[#eceffb] bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900/50">
                                    <table className="ui-table mt-0 text-center">
                                        {/* ── Table Headers ── */}
                                        <thead className="sticky top-0 z-20 bg-[#d3f4ff] dark:bg-slate-800">
                                            {/* Header Row 1 */}
                                            <tr className="border-b border-indigo-200/80 font-bold text-slate-800 dark:border-slate-700 dark:text-white">
                                                <th
                                                    rowSpan={2}
                                                    className="sticky left-0 z-30 min-w-[50px] border-r border-indigo-200/60 bg-[#d3f4ff] p-2.5 uppercase tracking-wider dark:border-slate-700 dark:bg-slate-800"
                                                >
                                                    S.NO
                                                </th>
                                                <th
                                                    rowSpan={2}
                                                    className="sticky left-[50px] z-30 min-w-[130px] border-r border-indigo-200/60 bg-[#d3f4ff] p-2.5 uppercase tracking-wider dark:border-slate-700 dark:bg-slate-800"
                                                >
                                                    REG NO
                                                </th>
                                                <th
                                                    rowSpan={2}
                                                    className="sticky left-[180px] z-30 min-w-[190px] border-r border-indigo-200/60 bg-[#d3f4ff] p-2.5 text-left uppercase tracking-wider dark:border-slate-700 dark:bg-slate-800"
                                                >
                                                    NAME OF THE STUDENT
                                                </th>

                                                {/* Dynamic Tests Header Spans — with checkbox for CIAs & assignments (internal only) */}
                                                {attainmentData.tests.map((test) => {
                                                    const testIdNum = Number(test.test_id);
                                                    const isSelected = selectedTestIds.has(testIdNum);
                                                    return (
                                                        <th
                                                            key={test.test_id}
                                                            colSpan={test.cos.length}
                                                            className={`border-r border-slate-200 p-1.5 text-center uppercase tracking-tight dark:border-slate-700 ${!isExternal && !isSelected ? "opacity-40" : ""
                                                                }`}
                                                        >
                                                            {!isExternal && (
                                                                <div className="flex items-center justify-center gap-1.5 mb-0.5">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={isSelected}
                                                                        onChange={() => toggleTestId(testIdNum)}
                                                                        title={`${isSelected ? "Exclude" : "Include"} ${test.test_name} from attainment`}
                                                                        className="h-3 w-3 cursor-pointer accent-indigo-600"
                                                                    />
                                                                    <span className="text-[9px] font-semibold text-[#003d8e] dark:text-indigo-400">
                                                                        {isSelected ? "included" : "excluded"}
                                                                    </span>
                                                                </div>
                                                            )}
                                                            <span className="text-[10px]">{test.test_name}</span>
                                                        </th>
                                                    );
                                                })}

                                                {/* Cumulative CO Header Span — Internal only */}
                                                {!isExternal && (
                                                    <th colSpan={attainmentData.cos.length} className="p-2 text-center uppercase tracking-tight">
                                                        CO WISE MARKS SCORED
                                                    </th>
                                                )}
                                            </tr>

                                            {/* Header Row 2 (Sub-headers: CO1..COn) */}
                                            <tr className="border-b border-slate-200 font-bold text-slate-700 dark:border-slate-700 dark:text-slate-300">
                                                {/* Per-test CO columns */}
                                                {attainmentData.tests.map((test) =>
                                                    test.cos.map((co) => (
                                                        <th
                                                            key={`${test.test_id}-${co}`}
                                                            className="min-w-[48px] border-r border-slate-200 p-1.5 text-center dark:border-slate-700"
                                                        >
                                                            {co}
                                                        </th>
                                                    ))
                                                )}
                                                {/* Total CO columns — Internal only */}
                                                {!isExternal &&
                                                    attainmentData.cos.map((co, idx) => (
                                                        <th
                                                            key={`tot-${co}`}
                                                            className={`min-w-[48px] p-1.5 text-center ${idx < attainmentData.cos.length - 1
                                                                ? "border-r border-slate-200 dark:border-slate-700"
                                                                : ""
                                                                }`}
                                                        >
                                                            {co}
                                                        </th>
                                                    ))}
                                            </tr>

                                            {/* Header Row 3 (Allotted Marks) */}
                                            <tr className="border-b-2 border-slate-300 bg-sky-50/70 font-bold text-sky-700 dark:border-slate-600 dark:bg-sky-950/30 dark:text-sky-300">
                                                <td className="sticky left-0 z-30 border-r border-slate-200 bg-sky-50 dark:border-slate-700 dark:bg-sky-950/40 p-1.5"></td>
                                                <td className="sticky left-[50px] z-30 border-r border-slate-200 bg-sky-50 dark:border-slate-700 dark:bg-sky-950/40 p-1.5"></td>
                                                <td className="sticky left-[180px] z-30 border-r border-slate-200 bg-sky-50 dark:border-slate-700 dark:bg-sky-950/40 p-1.5 text-left uppercase text-[11px] tracking-wider text-sky-800 dark:text-sky-200">
                                                    MARKS ALLOTTED
                                                </td>
                                                {attainmentData.tests.map((test) =>
                                                    test.cos.map((co) => (
                                                        <td
                                                            key={`max-${test.test_id}-${co}`}
                                                            className="border-r border-slate-200 p-1.5 dark:border-slate-700"
                                                        >
                                                            {test.max_marks[co] ?? "-"}
                                                        </td>
                                                    ))
                                                )}
                                                {!isExternal &&
                                                    attainmentData.cos.map((co, idx) => (
                                                        <td
                                                            key={`max-tot-${co}`}
                                                            className={`p-1.5 font-black text-sky-900 dark:text-sky-100 ${idx < attainmentData.cos.length - 1
                                                                ? "border-r border-slate-200 dark:border-slate-700"
                                                                : ""
                                                                }`}
                                                        >
                                                            {attainmentData.co_max_totals[co] ?? "-"}
                                                        </td>
                                                    ))}
                                            </tr>
                                        </thead>

                                        {/* ── Student Rows ── */}
                                        <tbody className="divide-y divide-[#eceffb] bg-[#fff] text-slate-800 dark:divide-slate-800 dark:bg-slate-900/40 dark:text-slate-200">
                                            {filteredStudentsForTab.map((st: any, idx: number) => {
                                                const isExpanded = expandedStudentId === st.student_id;

                                                return (
                                                    <React.Fragment key={st.student_id}>
                                                        <tr className="transition-colors hover:bg-[#d3f4ff]/60 dark:hover:bg-slate-800/60">
                                                            {/* S.No */}
                                                            <td className="sticky left-0 z-10 border-r border-slate-200 bg-white p-2 font-mono text-[11px] text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                                                                {idx + 1}
                                                            </td>
                                                            {/* Reg No */}
                                                            <td className="sticky left-[50px] z-10 border-r border-slate-200 bg-white p-2 font-mono text-[11px] font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white">
                                                                {st.register_no}
                                                            </td>
                                                            {/* Student Name */}
                                                            <td className="sticky left-[180px] z-10 border-r border-slate-200 bg-white p-2 text-left font-semibold text-slate-900 truncate max-w-[210px] dark:border-slate-700 dark:bg-slate-900 dark:text-white">
                                                                <div className="flex items-center justify-between">
                                                                    <span className="truncate">{st.name}</span>
                                                                    {st.test_details && Object.keys(st.test_details).length > 0 && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                setExpandedStudentId(isExpanded ? null : st.student_id)
                                                                            }
                                                                            className="text-slate-400 hover:text-[#003d8e] dark:hover:text-indigo-400 p-0.5"
                                                                            title="Toggle question breakdown"
                                                                        >
                                                                            {isExpanded ? (
                                                                                <ChevronDown className="h-3 w-3" />
                                                                            ) : (
                                                                                <ChevronRight className="h-3 w-3" />
                                                                            )}
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </td>

                                                            {/* Per-test Marks */}
                                                            {attainmentData.tests.map((test) =>
                                                                test.cos.map((co) => (
                                                                    <td
                                                                        key={`st-${st.student_id}-${test.test_id}-${co}`}
                                                                        className="border-r border-slate-100 p-1.5 font-medium tabular-nums dark:border-slate-800"
                                                                    >
                                                                        {formatMark(st.test_marks[Number(test.test_id)]?.[co] ?? st.test_marks[test.test_id]?.[co])}
                                                                    </td>
                                                                ))
                                                            )}

                                                            {/* Cumulative CO Total Marks — Internal only */}
                                                            {!isExternal &&
                                                                attainmentData.cos.map((co, cIdx) => {
                                                                    const score = st.co_totals[co] ?? 0;
                                                                    const target = summary?.cos_summary?.[co]?.target_value || 0;
                                                                    const isAbove = score >= target - 0.001;

                                                                    return (
                                                                        <td
                                                                            key={`st-${st.student_id}-tot-${co}`}
                                                                            className={`p-1.5 font-bold tabular-nums ${cIdx < attainmentData.cos.length - 1
                                                                                ? "border-r border-slate-100 dark:border-slate-800"
                                                                                : ""
                                                                                } ${isAbove
                                                                                    ? "text-emerald-700 dark:text-emerald-400"
                                                                                    : "text-slate-600 dark:text-slate-400"
                                                                                }`}
                                                                        >
                                                                            {score}
                                                                        </td>
                                                                    );
                                                                })}
                                                        </tr>

                                                        {/* Optional Question-Level Detail Row */}
                                                        {isExpanded && st.test_details && (
                                                            <tr className="bg-indigo-50/30 dark:bg-indigo-950/20 text-[11px]">
                                                                <td colSpan={3} className="sticky left-0 border-r border-slate-200 bg-indigo-50/40 p-2.5 text-left font-semibold text-indigo-900 dark:border-slate-700 dark:bg-indigo-950/40 dark:text-indigo-200">
                                                                    Question Breakdown for {st.name}:
                                                                </td>
                                                                <td colSpan={100} className="p-2.5 text-left">
                                                                    <div className="flex flex-wrap gap-2">
                                                                        {(Object.values(st.test_details) as any[]).map((td: any) => (
                                                                            <div
                                                                                key={td.cia_test_id}
                                                                                className="rounded-lg border border-indigo-100 bg-white p-2 shadow-2xs dark:border-slate-700 dark:bg-slate-800"
                                                                            >
                                                                                <p className="font-bold text-slate-800 dark:text-slate-200">
                                                                                    {td.cia_test_name} (Total: {td.final_total_mark} / {td.actual_max_mark})
                                                                                </p>
                                                                                <div className="mt-1 flex flex-wrap gap-1.5">
                                                                                    {(td.marks || []).map((m: any, mIdx: number) => (
                                                                                        <span
                                                                                            key={mIdx}
                                                                                            className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                                                                                        >
                                                                                            {m.question_key} ({m.target_co}): {m.final_mark}/{m.max_marks_assigned}
                                                                                        </span>
                                                                                    ))}
                                                                                </div>
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        )}
                                                    </React.Fragment>
                                                );
                                            })}

                                            {filteredStudentsForTab.length === 0 && (
                                                <tr>
                                                    <td colSpan={100} className="p-8 text-center text-xs text-slate-400">
                                                        No students found matching "{currentQuery}".
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>

                                        {/* ── Summary Calculation Rows (Exact Match) ── */}
                                        {summary && (
                                            <tfoot className="border-t-2 border-slate-300 bg-slate-50 text-xs font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white">
                                                {/* Row 1: CO's Target Value */}
                                                <tr className="border-b border-slate-200 dark:border-slate-700">
                                                    <td
                                                        colSpan={3}
                                                        className="sticky left-0 z-10 border-r border-slate-200 bg-slate-50 p-2.5 text-right font-extrabold uppercase dark:border-slate-700 dark:bg-slate-800"
                                                    >
                                                        CO's Target Value
                                                    </td>
                                                    {!isExternal && (
                                                        <td
                                                            colSpan={attainmentData.tests.reduce((acc: number, t: any) => acc + t.cos.length, 0)}
                                                            className="border-r border-slate-200 p-2 text-center text-slate-400 dark:border-slate-700"
                                                        >
                                                            ({currentTargetPercentage}% of CO Total Allotted Marks)
                                                        </td>
                                                    )}
                                                    {attainmentData.cos.map((co: string, idx: number) => (
                                                        <td
                                                            key={`sum-target-${co}`}
                                                            className={`p-2 font-mono font-extrabold text-indigo-700 dark:text-indigo-400 ${idx < attainmentData.cos.length - 1
                                                                ? "border-r border-slate-200 dark:border-slate-700"
                                                                : ""
                                                                }`}
                                                        >
                                                            {summary.cos_summary[co]?.target_value}
                                                        </td>
                                                    ))}
                                                </tr>

                                                {/* Row 2: No. of Students scored above Target Value */}
                                                <tr className="border-b border-slate-200 dark:border-slate-700">
                                                    <td
                                                        colSpan={3}
                                                        className="sticky left-0 z-10 border-r border-slate-200 bg-slate-50 p-2.5 text-right font-extrabold uppercase dark:border-slate-700 dark:bg-slate-800"
                                                    >
                                                        No. of Students scored above CO's Target Value
                                                    </td>
                                                    {!isExternal && (
                                                        <td
                                                            colSpan={attainmentData.tests.reduce((acc: number, t: any) => acc + t.cos.length, 0)}
                                                            className="border-r border-slate-200 p-2 text-center text-slate-400 dark:border-slate-700"
                                                        >
                                                            —
                                                        </td>
                                                    )}
                                                    {attainmentData.cos.map((co: string, idx: number) => (
                                                        <td
                                                            key={`sum-count-${co}`}
                                                            className={`p-2 font-mono font-extrabold text-slate-900 dark:text-white ${idx < attainmentData.cos.length - 1
                                                                ? "border-r border-slate-200 dark:border-slate-700"
                                                                : ""
                                                                }`}
                                                        >
                                                            {summary.cos_summary[co]?.students_above_target_count}
                                                        </td>
                                                    ))}
                                                </tr>

                                                {/* Row 3: Percentage of Students scored above Target */}
                                                <tr className="border-b border-slate-200 dark:border-slate-700">
                                                    <td
                                                        colSpan={3}
                                                        className="sticky left-0 z-10 border-r border-slate-200 bg-slate-50 p-2.5 text-right font-extrabold uppercase dark:border-slate-700 dark:bg-slate-800"
                                                    >
                                                        Percentage of Students scored above Target
                                                    </td>
                                                    {!isExternal && (
                                                        <td
                                                            colSpan={attainmentData.tests.reduce((acc: number, t: any) => acc + t.cos.length, 0)}
                                                            className="border-r border-slate-200 p-2 text-center text-slate-400 dark:border-slate-700"
                                                        >
                                                            —
                                                        </td>
                                                    )}
                                                    {attainmentData.cos.map((co: string, idx: number) => (
                                                        <td
                                                            key={`sum-pct-${co}`}
                                                            className={`p-2 font-mono font-extrabold ${summary.cos_summary[co]?.attainment_level > 0
                                                                ? "text-emerald-600 dark:text-emerald-400"
                                                                : "text-slate-600 dark:text-slate-300"
                                                                } ${idx < attainmentData.cos.length - 1
                                                                    ? "border-r border-slate-200 dark:border-slate-700"
                                                                    : ""
                                                                }`}
                                                        >
                                                            {summary.cos_summary[co]?.percentage_above_target}%
                                                        </td>
                                                    ))}
                                                </tr>

                                                {/* Row 4: CO Attainment Level */}
                                                <tr className="border-b border-slate-200 bg-indigo-50/50 dark:border-slate-700 dark:bg-indigo-950/20">
                                                    <td
                                                        colSpan={3}
                                                        className="sticky left-0 z-10 border-r border-slate-200 bg-indigo-50/70 p-2.5 text-right font-extrabold uppercase text-indigo-900 dark:border-slate-700 dark:bg-indigo-950/50 dark:text-indigo-200"
                                                    >
                                                        CO Attainment
                                                    </td>
                                                    {!isExternal && (
                                                        <td
                                                            colSpan={attainmentData.tests.reduce((acc: number, t: any) => acc + t.cos.length, 0)}
                                                            className="border-r border-slate-200 p-2 text-center text-xs font-semibold text-[#003d8e] dark:border-slate-700 dark:text-indigo-400"
                                                        >
                                                            Level achieved based on % students above target
                                                        </td>
                                                    )}
                                                    {attainmentData.cos.map((co: string, idx: number) => {
                                                        const lvl = summary.cos_summary[co]?.attainment_level || 0;
                                                        return (
                                                            <td
                                                                key={`sum-level-${co}`}
                                                                className={`p-2 font-mono text-sm font-black ${lvl > 0
                                                                    ? "text-indigo-700 dark:text-indigo-300"
                                                                    : "text-slate-500 dark:text-slate-400"
                                                                    } ${idx < attainmentData.cos.length - 1
                                                                        ? "border-r border-slate-200 dark:border-slate-700"
                                                                        : ""
                                                                    }`}
                                                            >
                                                                {lvl.toFixed(2)}
                                                            </td>
                                                        );
                                                    })}
                                                </tr>

                                                {/* Row 5: CO attainment Values to plot the Graph */}
                                                <tr>
                                                    <td
                                                        colSpan={3}
                                                        className="sticky left-0 z-10 border-r border-slate-200 bg-slate-50 p-2.5 text-right font-extrabold uppercase text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                                    >
                                                        CO attainment Values to plot the Graph
                                                    </td>
                                                    {!isExternal && (
                                                        <td
                                                            colSpan={attainmentData.tests.reduce((acc: number, t: any) => acc + t.cos.length, 0)}
                                                            className="border-r border-slate-200 p-2 text-center text-slate-400 dark:border-slate-700"
                                                        >
                                                            —
                                                        </td>
                                                    )}
                                                    {attainmentData.cos.map((co: string, idx: number) => (
                                                        <td
                                                            key={`sum-graph-${co}`}
                                                            className={`p-2 font-mono text-sm font-extrabold text-slate-900 dark:text-white ${idx < attainmentData.cos.length - 1
                                                                ? "border-r border-slate-200 dark:border-slate-700"
                                                                : ""
                                                                }`}
                                                        >
                                                            {summary.cos_summary[co]?.attainment_level || 0}
                                                        </td>
                                                    ))}
                                                </tr>
                                            </tfoot>
                                        )}
                                    </table>
                                </div>

                                {/* ── Signatures Section ── */}
                                <div className="mt-8 flex items-center justify-between px-6 pt-4 text-xs font-bold text-slate-800 dark:text-slate-200">
                                    <div>
                                        <div className="h-0.5 w-40 bg-slate-400 dark:bg-slate-600 mb-2"></div>
                                        <p>Faculty Incharge</p>
                                        {hasCoordinator ? (
                                            <p className="text-[11px] font-medium text-slate-500">
                                                {attainmentData.course_coordinator}
                                            </p>
                                        ) : null}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </>
                );
            })(
                subTab === "external"
                    ? filteredExternalData
                    : (filteredInternalData ?? attainmentData),
                subTab === "external" ? externalSummary : summary
            )}

            {/* ══════════════════════════════════════════════════════════════════ */}
            {/* ── SUB-TAB: Weighted CO Attainment ──────────────────────────── */}
            {/* ══════════════════════════════════════════════════════════════════ */}
            {subTab === "weighted" && (
                <div className="space-y-6">

                    {/* ── Weightage Controls ── */}
                    <div className="ui-card">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="space-y-1">
                                <h3 className="section-ti flex items-center gap-2">
                                    <Sliders className="h-4 w-4 text-[#003d8e]" />
                                    Internal &amp; External Weightage
                                </h3>
                                <p className="section-mini-cap">
                                    Adjust the weightage for internal (CIA + Direct Assessment) and external (End Semester) components. Total must equal 1.0.
                                </p>
                            </div>

                            <div className="flex items-center gap-6">
                                <div className="flex flex-col items-center gap-1.5">
                                    <label className="text-[10px] font-bold uppercase tracking-wider text-[#003d8e] dark:text-indigo-400">
                                        W<sub>int</sub> (Internal)
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="range"
                                            min={0}
                                            max={1}
                                            step={0.05}
                                            value={weightInternal}
                                            onChange={(e) => handleWeightInternalChange(Number(e.target.value))}
                                            className="h-1.5 w-28 cursor-pointer appearance-none rounded-full bg-indigo-200 accent-indigo-600 dark:bg-indigo-900"
                                        />
                                        <span className="ui-badge-code min-w-[44px] justify-center font-mono">
                                            {weightInternal.toFixed(2)}
                                        </span>
                                    </div>
                                </div>

                                <div className="text-lg font-light text-slate-300 dark:text-slate-600">+</div>

                                <div className="flex flex-col items-center gap-1.5">
                                    <label className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                                        W<sub>ext</sub> (External)
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="range"
                                            min={0}
                                            max={1}
                                            step={0.05}
                                            value={weightExternal}
                                            onChange={(e) => handleWeightExternalChange(Number(e.target.value))}
                                            className="h-1.5 w-28 cursor-pointer appearance-none rounded-full bg-emerald-200 accent-emerald-600 dark:bg-emerald-900"
                                        />
                                        <span className="ui-badge-success min-w-[44px] justify-center font-mono !rounded-md">
                                            {weightExternal.toFixed(2)}
                                        </span>
                                    </div>
                                </div>

                                <div className="text-lg font-light text-slate-300 dark:text-slate-600">=</div>

                                <span className="rounded-xl border border-[#eceffb] bg-white px-3 py-1.5 font-mono text-sm font-black text-slate-900 shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                                    {(weightInternal + weightExternal).toFixed(2)}
                                </span>
                            </div>
                        </div>

                        {/* Quick presets */}
                        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#eceffb] pt-3 dark:border-slate-800">
                            <span className="ui-label uppercase tracking-wider">Presets:</span>
                            <div className="inline-flex items-center gap-1 rounded-full border border-[#eceffb] bg-white p-0.5 shadow-2xs dark:border-slate-700 dark:bg-slate-800">
                                {[
                                    { label: "60 / 40", wi: 0.6, we: 0.4 },
                                    { label: "50 / 50", wi: 0.5, we: 0.5 },
                                    { label: "70 / 30", wi: 0.7, we: 0.3 },
                                    { label: "80 / 20", wi: 0.8, we: 0.2 },
                                ].map((p) => {
                                    const isActivePreset = weightInternal === p.wi && weightExternal === p.we;
                                    return (
                                        <button
                                            key={p.label}
                                            type="button"
                                            onClick={() => { setWeightInternal(p.wi); setWeightExternal(p.we); }}
                                            className={`ui-tab-pill ${isActivePreset ? "ui-tab-pill-active" : "ui-tab-pill-idle"}`}
                                            style={
                                                isActivePreset
                                                    ? { background: "linear-gradient(120deg, #015fc6 0%, #015fc6 48%, #015fc6 100%)" }
                                                    : undefined
                                            }
                                        >
                                            <span>{p.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* ── Weighted CO Attainment Summary Table ── */}
                    <div className="ui-card p-0 overflow-hidden">
                        <div className="border-b border-[#eceffb] bg-white px-6 py-4 dark:border-slate-800 dark:bg-slate-900">
                            <h3 className="section-ti flex items-center gap-2">
                                <Scale className="h-4 w-4 text-[#003d8e]" />
                                Total CO Attainment — Weighted Calculation
                            </h3>
                            <p className="section-mini-cap mt-0.5">
                                Formula: <span className="font-mono font-bold text-[#003d8e] dark:text-indigo-400">W<sub>int</sub> × Internal + W<sub>ext</sub> × External</span>
                                {" "}= <span className="font-mono font-bold">{weightInternal} × Internal + {weightExternal} × External</span>
                            </p>
                        </div>
                        <div className="p-6">
                            <div className="overflow-x-auto rounded-xl border border-[#eceffb] bg-white dark:border-slate-700 dark:bg-slate-900/50">
                                <table className="ui-table mt-0 text-center">
                                    <thead>
                                        <tr>
                                            <th className="text-left">CO</th>
                                            <th className="text-center">Internal Attainment<br /><span className="text-[10px] font-semibold normal-case text-[#003d8e] dark:text-indigo-300">(Level 0-3)</span></th>
                                            <th className="text-center">External Attainment<br /><span className="text-[10px] font-semibold normal-case text-emerald-600 dark:text-emerald-300">(Level 0-3)</span></th>
                                            <th className="text-center">
                                                <span className="text-violet-700 dark:text-violet-300">Total Attainment</span>
                                                <br /><span className="text-[10px] font-semibold normal-case text-violet-600 dark:text-violet-400">{weightInternal}×Int + {weightExternal}×Ext</span>
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {weightedCOAttainment.map((w) => {
                                            const totalLevel = w.total_attainment >= 2.5 ? 3 : w.total_attainment >= 1.5 ? 2 : w.total_attainment >= 0.5 ? 1 : 0;
                                            const levelColor =
                                                totalLevel === 3 ? "text-emerald-700 dark:text-emerald-400"
                                                    : totalLevel === 2 ? "text-blue-700 dark:text-blue-400"
                                                        : totalLevel === 1 ? "text-amber-700 dark:text-amber-400"
                                                            : "text-slate-500";

                                            return (
                                                <tr key={w.co}>
                                                    <td className="ui-table-code text-left">{w.co}</td>
                                                    <td className="text-center font-bold text-indigo-700 bg-indigo-50/40 dark:text-indigo-300 dark:bg-indigo-950/10">{w.internal_attainment}</td>
                                                    <td className="text-center font-bold text-emerald-700 bg-emerald-50/40 dark:text-emerald-300 dark:bg-emerald-950/10">{w.external_attainment}</td>
                                                    <td className={`text-center font-black text-base bg-violet-50/40 dark:bg-violet-950/10 ${levelColor}`}>
                                                        {w.total_attainment}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Visual bar representation */}
                            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                {weightedCOAttainment.map((w, idx) => {
                                    const { cardClass, progressColor } =
                                        STAT_CARD_THEMES[idx % STAT_CARD_THEMES.length];
                                    return (
                                        <div key={`bar-${w.co}`} className={`stat-card ${cardClass} stat-card-col`}>
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="font-mono text-xs font-bold text-[#003d8e] dark:text-indigo-400">{w.co}</span>
                                                <span className="font-mono text-sm font-black text-slate-900 dark:text-white">{w.total_attainment} / 3</span>
                                            </div>
                                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/80 dark:bg-slate-700">
                                                <div
                                                    className="h-full rounded-full transition-all duration-700"
                                                    style={{
                                                        width: `${Math.min((w.total_attainment / 3) * 100, 100)}%`,
                                                        backgroundColor: progressColor,
                                                    }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ══════════════════════════════════════════════════════════════════ */}
            {/* ── SUB-TAB: PO Attainment ───────────────────────────────────── */}
            {/* ══════════════════════════════════════════════════════════════════ */}
            {subTab === "po-attainment" && (
                <div className="space-y-6">

                    {/* CO-PO Matrix Status */}
                    <div className="ui-card">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="space-y-1">
                                <h3 className="section-ti flex items-center gap-2">
                                    <Grid3X3 className="h-4 w-4 text-[#003d8e]" />
                                    Program Outcome (PO) Attainment
                                </h3>
                                <p className="section-mini-cap">
                                    PO attainment is calculated by mapping weighted CO attainment through the active CO-PO matrix.
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                {copoMatrix ? (
                                    <span className="ui-badge-success">
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        CO-PO Matrix Loaded (ID: {copoMatrix.copo_id})
                                    </span>
                                ) : loadingCopo ? (
                                    <span className="ui-badge-code">
                                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                                        Loading CO-PO Matrix...
                                    </span>
                                ) : (
                                    <span className="ui-badge-warning">
                                        <Info className="h-3.5 w-3.5" />
                                        No active CO-PO matrix found
                                    </span>
                                )}
                                <button
                                    type="button"
                                    onClick={() => loadCopoMatrix()}
                                    disabled={loadingCopo}
                                    className="ui-btn-icon border border-[#DDE3FA] bg-white shadow-2xs dark:border-slate-700 dark:bg-slate-800"
                                    title="Refresh CO-PO Matrix"
                                    aria-label="Refresh CO-PO Matrix"
                                >
                                    <RefreshCw className={`h-4 w-4 ${loadingCopo ? "animate-spin text-indigo-500" : ""}`} />
                                </button>
                            </div>
                        </div>
                    </div>

                    {poAttainment.length > 0 && copoMatrix ? (() => {
                        // Collect all PO codes in sorted order
                        const allPOs = poAttainment.map((p) => p.po_code);
                        // Build lookup: co -> po_code -> mapping_value
                        const copoLookup: Record<string, Record<string, number>> = {};
                        const allCos = attainmentData?.cos || [];
                        allCos.forEach((co) => { copoLookup[co] = {}; });
                        copoMatrix.matrix_entries.forEach((e) => {
                            const co = normalizeCOCode(e.co_code || `CO${e.course_outcome_id}`);
                            const po = e.po_code || `PO${e.po_id}`;
                            if (!copoLookup[co]) copoLookup[co] = {};
                            copoLookup[co][po] = e.matrix_value || 0;
                        });
                        // po attainment lookup
                        const poAttLookup: Record<string, number> = {};
                        poAttainment.forEach((p) => { poAttLookup[p.po_code] = p.attainment_value; });
                        const weightedCOLookup: Record<string, number> = {};
                        weightedCOAttainment.forEach((w) => { weightedCOLookup[w.co] = w.total_attainment; });

                        return (
                            <>
                                {/* ── Institutional Header ── */}
                                <div className="ui-card p-0 overflow-hidden">
                                    <div className="border-b border-[#eceffb] bg-white p-5 text-center dark:border-slate-800 dark:bg-slate-900">
                                        <h3 className="text-sm font-extrabold uppercase tracking-wide text-slate-900 dark:text-white">
                                            Karpagam Institute of Technology, Coimbatore - 641105
                                        </h3>
                                        <p className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-300">{attainmentData?.department_name}</p>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{attainmentData?.academic_year}</p>
                                    </div>

                                    <div className="p-6 space-y-8">

                                        {/* ── Summary Cards: Direct Program Outcome (PO) Attainment ── */}
                                        <div>
                                            <div className="flex items-center justify-between mb-3">
                                                <h4 className="section-ti-sec uppercase tracking-wider flex items-center gap-2">
                                                    <Award className="w-4 h-4 text-[#003d8e]" />
                                                    Program Outcome (PO) Attainment Summary (Accredited 3-Point Scale)
                                                </h4>
                                                <span className="ui-badge-code">
                                                    Target Threshold: ≥ 2.10 (70%)
                                                </span>
                                            </div>
                                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                                                {allPOs.map((po, idx) => {
                                                    const attVal = poAttLookup[po] ?? 0;
                                                    const pct = Math.round((attVal / 3.0) * 100);
                                                    const isAtt = pct >= 70;
                                                    const { cardClass, progressColor } =
                                                        STAT_CARD_THEMES[idx % STAT_CARD_THEMES.length];
                                                    return (
                                                        <div
                                                            key={po}
                                                            className={`stat-card ${cardClass} stat-card-col`}
                                                        >
                                                            <div className="flex items-center justify-between mb-1">
                                                                <span className="font-extrabold text-xs text-slate-900 dark:text-slate-200">
                                                                    {po}
                                                                </span>
                                                                <span
                                                                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border bg-white ${isAtt
                                                                        ? "border-emerald-200 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                                                                        : "border-amber-200 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                                                                        }`}
                                                                >
                                                                    {pct}%
                                                                </span>
                                                            </div>
                                                            <div className="mt-1">
                                                                <span className="text-base font-extrabold text-[#003d8e] dark:text-indigo-400">
                                                                    {attVal > 0 ? attVal.toFixed(2) : "-"}
                                                                </span>
                                                                <span className="text-[10px] text-slate-500 font-semibold ml-1">/ 3.0</span>
                                                            </div>
                                                            <div className="w-full h-1.5 rounded-full bg-white/80 dark:bg-slate-700 overflow-hidden mt-2">
                                                                <div
                                                                    className="h-full rounded-full transition-all duration-500"
                                                                    style={{ width: `${Math.min(100, pct)}%`, backgroundColor: progressColor }}
                                                                />
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        {/* ── Table 1: CO-PO Articulation Correlation Matrix ── */}
                                        <div>
                                            <h4 className="mb-3 section-ti-sec uppercase tracking-wider">
                                                CO-PO Articulation Correlation Matrix (Weights 1 - 3)
                                            </h4>
                                            <div className="overflow-x-auto rounded-xl border border-[#eceffb] bg-white dark:border-slate-700 dark:bg-slate-900/50">
                                                <table className="ui-table mt-0 text-center">
                                                    <thead>
                                                        <tr>
                                                            <th className="text-left border-r border-indigo-200/60 dark:border-slate-700">Course</th>
                                                            {allPOs.map((po) => (
                                                                <th key={po} className="min-w-[52px] text-center border-r border-indigo-200/60 dark:border-slate-700">{po}</th>
                                                            ))}
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {allCos.map((co) => (
                                                            <tr key={co}>
                                                                <td className="ui-table-code text-left border-r border-[#eceffb] dark:border-slate-700">{co}</td>
                                                                {allPOs.map((po) => {
                                                                    const val = copoLookup[co]?.[po] ?? 0;
                                                                    return (
                                                                        <td key={po} className={`text-center font-semibold border-r border-[#eceffb] dark:border-slate-800 ${val === 0 ? "text-slate-400" : "text-slate-800 dark:text-slate-100"
                                                                            }`}>
                                                                            {val === 0 ? "-" : val.toFixed(2)}
                                                                        </td>
                                                                    );
                                                                })}
                                                            </tr>
                                                        ))}
                                                        {/* Average row */}
                                                        <tr className="bg-[#d3f4ff]/70 border-t-2 border-indigo-200/80 font-extrabold dark:bg-sky-950/30 dark:border-sky-800">
                                                            <td className="ui-table-code text-left border-r border-[#eceffb] dark:text-sky-200 dark:border-slate-700">{attainmentData?.course_code}</td>
                                                            {allPOs.map((po) => {
                                                                const vals = allCos.map((co) => copoLookup[co]?.[po] ?? 0).filter((v) => v > 0);
                                                                const avg = vals.length > 0 ? (vals.reduce((s, v) => s + v, 0) / vals.length) : 0;
                                                                return (
                                                                    <td key={po} className="text-center font-bold text-indigo-700 border-r border-[#eceffb] dark:text-sky-300 dark:border-slate-800">
                                                                        {avg > 0 ? avg.toFixed(2) : "-"}
                                                                    </td>
                                                                );
                                                            })}
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>

                                        {/* ── Table 2: PO Attainment Level ── */}
                                        <div>
                                            <h4 className="mb-3 section-ti-sec uppercase tracking-wider">
                                                Program Outcome (PO) Attainment Matrix (NBA Scale: 0 - 3.0)
                                                <span className="ml-2 normal-case text-[11px] font-normal text-slate-400">
                                                    = (CO Attainment × Mapping Weight) / 3.0 per cell, averaged per PO
                                                </span>
                                            </h4>
                                            <div className="overflow-x-auto rounded-xl border border-[#eceffb] bg-white dark:border-slate-700 dark:bg-slate-900/50">
                                                <table className="ui-table mt-0 text-center">
                                                    <thead>
                                                        <tr>
                                                            <th className="text-left border-r border-indigo-200/60 dark:border-slate-700">Course</th>
                                                            {allPOs.map((po) => (
                                                                <th key={po} className="min-w-[52px] text-center border-r border-indigo-200/60 dark:border-slate-700">{po}</th>
                                                            ))}
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {allCos.map((co) => {
                                                            const coAtt = weightedCOLookup[co] ?? 0;
                                                            return (
                                                                <tr key={co}>
                                                                    <td className="ui-table-code text-left border-r border-[#eceffb] dark:border-slate-700">{co}</td>
                                                                    {allPOs.map((po) => {
                                                                        const mappingVal = copoLookup[co]?.[po] ?? 0;
                                                                        const cellVal = mappingVal > 0 ? (coAtt * mappingVal) / 3 : 0;
                                                                        return (
                                                                            <td key={po} className={`text-center font-semibold border-r border-[#eceffb] dark:border-slate-800 ${mappingVal === 0 ? "text-slate-400" : "text-emerald-700 dark:text-emerald-400"
                                                                                }`}>
                                                                                {mappingVal === 0 ? "-" : cellVal.toFixed(2)}
                                                                            </td>
                                                                        );
                                                                    })}
                                                                </tr>
                                                            );
                                                        })}
                                                        {/* Average row = PO attainment */}
                                                        <tr className="bg-emerald-50/70 border-t-2 border-emerald-200 font-extrabold dark:bg-emerald-950/30 dark:border-emerald-800">
                                                            <td className="text-left font-bold text-emerald-800 border-r border-[#eceffb] dark:text-emerald-200 dark:border-slate-700">{attainmentData?.course_code}</td>
                                                            {allPOs.map((po) => (
                                                                <td key={po} className="text-center font-bold text-emerald-700 border-r border-[#eceffb] dark:text-emerald-300 dark:border-slate-800">
                                                                    {poAttLookup[po] != null ? (poAttLookup[po] > 0 ? poAttLookup[po].toFixed(2) : "-") : "-"}
                                                                </td>
                                                            ))}
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>

                                        {/* ── Table 3: Attainment of POs and PSOs ── */}
                                        <div>
                                            <h4 className="mb-3 section-ti-sec uppercase tracking-wider">
                                                Attainment of POs and PSOs
                                            </h4>
                                            <div className="overflow-x-auto rounded-xl border border-[#eceffb] bg-white dark:border-slate-700 dark:bg-slate-900/50">
                                                <table className="ui-table mt-0 text-center">
                                                    <thead>
                                                        <tr>
                                                            <th className="text-left border-r border-indigo-200/60 dark:border-slate-700">{attainmentData?.course_code}</th>
                                                            {allPOs.map((po) => (
                                                                <th key={po} className="min-w-[52px] text-center border-r border-indigo-200/60 dark:border-slate-700">{po}</th>
                                                            ))}
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {/* Mapping Average row */}
                                                        <tr className="bg-[#fff] dark:bg-sky-950/20">
                                                            <td className="ui-table-code text-left border-r border-[#eceffb] dark:border-slate-700 dark:text-sky-200">
                                                                Mapping Average
                                                            </td>
                                                            {allPOs.map((po) => {
                                                                const vals = allCos.map((co) => copoLookup[co]?.[po] ?? 0).filter((v) => v > 0);
                                                                const avg = vals.length > 0 ? (vals.reduce((s, v) => s + v, 0) / vals.length) : 0;
                                                                return (
                                                                    <td key={po} className="text-center font-bold text-indigo-700 border-r border-[#eceffb] dark:text-sky-300 dark:border-slate-800">
                                                                        {avg > 0 ? avg.toFixed(2) : "-"}
                                                                    </td>
                                                                );
                                                            })}
                                                        </tr>
                                                        {/* Attained row */}
                                                        <tr className="bg-emerald-50/60 dark:bg-emerald-950/20">
                                                            <td className="text-left font-extrabold text-emerald-800 border-r border-[#eceffb] dark:border-slate-700 dark:text-emerald-200">
                                                                Attained
                                                            </td>
                                                            {allPOs.map((po) => {
                                                                const attVal = poAttLookup[po];
                                                                return (
                                                                    <td key={po} className="text-center font-extrabold text-emerald-700 border-r border-[#eceffb] dark:text-emerald-300 dark:border-slate-800">
                                                                        {attVal != null && attVal > 0 ? attVal.toFixed(2) : "-"}
                                                                    </td>
                                                                );
                                                            })}
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>

                                    </div>
                                </div>
                            </>
                        );
                    })() : (
                        <div className="ui-empty-state">
                            <Grid3X3 className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
                            <h4 className="mt-3 section-ti-sec">
                                PO Attainment Not Available
                            </h4>
                            <p className="mt-1 section-mini-cap max-w-md mx-auto">
                                {!copoMatrix
                                    ? "No active CO-PO matrix found for this course. Please generate and activate a CO-PO matrix in the CO-PO Mapping tab first."
                                    : "No weighted CO attainment data available. Ensure extraction results and assessment data are loaded."}
                            </p>
                        </div>
                    )}
                </div>
            )}


            {/* ── Sub-tab 5: PSO Attainment ── */}
            {subTab === "pso-attainment" && (
                <div className="space-y-6">

                    {/* CO-PSO Matrix & Classroom Department Status */}
                    <div className="ui-card">
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className="space-y-1">
                                <h3 className="section-ti flex items-center gap-2">
                                    <Target className="h-4 w-4 text-[#003d8e]" />
                                    Program Specific Outcome (PSO) Attainment
                                </h3>
                                <p className="section-mini-cap">
                                    PSO attainment is calculated by mapping weighted CO attainment through the active CO-PSO matrix for this classroom.
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                {/* Classroom / Offering Badge */}
                                {(selectedInstanceId || offeringId) && (
                                    <span className="ui-badge-code">
                                        <Users className="h-3.5 w-3.5 mr-1" />
                                        Classroom #{selectedInstanceId || offeringId}
                                        {instanceDetail?.section ? ` (${instanceDetail.section})` : ""}
                                    </span>
                                )}

                                {/* Department Selector / Badge */}
                                {availableDepartments.length > 1 ? (
                                    <div className="flex items-center gap-1.5">
                                        <span className="ui-label">Dept:</span>
                                        <StyledSelect
                                            value={selectedDeptId || ""}
                                            onChange={(e) => {
                                                const newId = e.target.value ? Number(e.target.value) : null;
                                                setSelectedDeptId(newId);
                                                loadCopsoMatrix(newId);
                                            }}
                                            className="ui-select cursor-pointer"
                                        >
                                            {availableDepartments.map((dept: any) => (
                                                <option key={dept.department_id} value={dept.department_id}>
                                                    {dept.department_name} ({dept.department_code})
                                                </option>
                                            ))}
                                        </StyledSelect>
                                    </div>
                                ) : (
                                    <span className="ui-badge-purple">
                                        <BookOpen className="h-3.5 w-3.5" />
                                        {copsoMatrix?.department_name || instanceDetail?.department_name || (availableDepartments[0]?.department_name) || "Department PSO"}
                                    </span>
                                )}

                                {/* Matrix Status */}
                                {copsoMatrix ? (
                                    <span className="ui-badge-success">
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        CO-PSO Matrix Loaded (ID: {copsoMatrix.copso_id || copsoMatrix.id})
                                    </span>
                                ) : loadingCopso ? (
                                    <span className="ui-badge-code">
                                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                                        Loading CO-PSO Matrix...
                                    </span>
                                ) : (
                                    <span className="ui-badge-warning">
                                        <Info className="h-3.5 w-3.5" />
                                        No active CO-PSO matrix found
                                    </span>
                                )}

                                <button
                                    type="button"
                                    onClick={() => loadCopsoMatrix()}
                                    disabled={loadingCopso}
                                    className="ui-btn-icon border border-[#DDE3FA] bg-white shadow-2xs dark:border-slate-700 dark:bg-slate-800"
                                    title="Refresh CO-PSO Matrix"
                                    aria-label="Refresh CO-PSO Matrix"
                                >
                                    <RefreshCw className={`h-4 w-4 ${loadingCopso ? "animate-spin text-indigo-500" : ""}`} />
                                </button>
                            </div>
                        </div>
                    </div>

                    {psoAttainment.length > 0 && copsoMatrix ? (() => {
                        // Collect all PSO codes in sorted order
                        const psoCodesSet = new Set<string>();
                        (copsoMatrix.matrix_entries || []).forEach((e: any) => {
                            const pso = e.pso_code || `PSO${e.pso_id}`;
                            if (pso) psoCodesSet.add(pso);
                        });
                        const allPSOs = Array.from(psoCodesSet).sort((a, b) => {
                            const numA = parseInt(a.replace(/\D/g, "")) || 0;
                            const numB = parseInt(b.replace(/\D/g, "")) || 0;
                            return numA - numB;
                        });

                        // Build lookup: co -> pso_code -> mapping_value
                        const copsoLookup: Record<string, Record<string, number>> = {};
                        const allCos = attainmentData?.cos || [];
                        allCos.forEach((co) => { copsoLookup[co] = {}; });
                        (copsoMatrix.matrix_entries || []).forEach((e: any) => {
                            const co = normalizeCOCode(e.co_code || `CO${e.course_outcome_id}`);
                            const pso = e.pso_code || `PSO${e.pso_id}`;
                            if (!copsoLookup[co]) copsoLookup[co] = {};
                            copsoLookup[co][pso] = Number(e.matrix_value) || 0;
                        });

                        // pso attainment lookup
                        const psoAttLookup: Record<string, number> = {};
                        psoAttainment.forEach((p) => { psoAttLookup[p.po_code] = p.attainment_value; });
                        const weightedCOLookup: Record<string, number> = {};
                        weightedCOAttainment.forEach((w) => { weightedCOLookup[normalizeCOCode(w.co)] = w.total_attainment; });

                        const displayDeptName = copsoMatrix.department_name || instanceDetail?.department_name || attainmentData?.department_name || "Department";

                        return (
                            <>
                                {/* Institutional Header */}
                                <div className="ui-card p-0 overflow-hidden">
                                    <div className="border-b border-[#eceffb] bg-white p-5 text-center dark:border-slate-800 dark:bg-slate-900">
                                        <h3 className="text-sm font-extrabold uppercase tracking-wide text-slate-900 dark:text-white">
                                            Karpagam Institute of Technology, Coimbatore - 641105
                                        </h3>
                                        <p className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                                            {displayDeptName}
                                        </p>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                            {attainmentData?.academic_year || instanceDetail?.batch_name || ""} {attainmentData?.year_sem ? `• ${attainmentData.year_sem}` : ""}
                                        </p>
                                    </div>

                                    <div className="p-6 space-y-8">

                                        {/* ── Summary Cards: Direct Program Specific Outcome (PSO) Attainment ── */}
                                        <div>
                                            <div className="flex items-center justify-between mb-3">
                                                <h4 className="section-ti-sec uppercase tracking-wider flex items-center gap-2">
                                                    <Award className="w-4 h-4 text-[#003d8e]" />
                                                    Program Specific Outcome (PSO) Attainment Summary
                                                </h4>
                                                <span className="ui-badge-code">
                                                    Target Threshold: ≥ 2.10 (70%)
                                                </span>
                                            </div>
                                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                                                {allPSOs.map((pso, idx) => {
                                                    const attVal = psoAttLookup[pso] ?? 0;
                                                    const pct = Math.round((attVal / 3.0) * 100);
                                                    const isAtt = pct >= 70;
                                                    const { cardClass, progressColor } =
                                                        STAT_CARD_THEMES[idx % STAT_CARD_THEMES.length];
                                                    return (
                                                        <div
                                                            key={pso}
                                                            className={`stat-card ${cardClass} stat-card-col`}
                                                        >
                                                            <div className="flex items-center justify-between mb-1">
                                                                <span className="font-extrabold text-xs text-slate-900 dark:text-slate-200">
                                                                    {pso}
                                                                </span>
                                                                <span
                                                                    className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border bg-white ${isAtt
                                                                        ? "border-emerald-200 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                                                                        : "border-amber-200 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                                                                        }`}
                                                                >
                                                                    {pct}%
                                                                </span>
                                                            </div>
                                                            <div className="mt-1">
                                                                <span className="text-base font-extrabold text-[#003d8e] dark:text-purple-400">
                                                                    {attVal > 0 ? attVal.toFixed(2) : "-"}
                                                                </span>
                                                                <span className="text-[10px] text-slate-500 font-semibold ml-1">/ 3.0</span>
                                                            </div>
                                                            <div className="w-full h-1.5 rounded-full bg-white/80 dark:bg-slate-700 overflow-hidden mt-2">
                                                                <div
                                                                    className="h-full rounded-full transition-all duration-500"
                                                                    style={{ width: `${Math.min(100, pct)}%`, backgroundColor: progressColor }}
                                                                />
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>

                                        {/* Table 1: CO-PSO Articulation Correlation Matrix */}
                                        <div>
                                            <h4 className="mb-3 section-ti-sec uppercase tracking-wider">
                                                CO-PSO Articulation Correlation Matrix (Weights 1 - 3)
                                            </h4>
                                            <div className="overflow-x-auto rounded-xl border border-[#eceffb] bg-white dark:border-slate-700 dark:bg-slate-900/50">
                                                <table className="ui-table mt-0 text-center">
                                                    <thead>
                                                        <tr>
                                                            <th className="text-left border-r border-indigo-200/60 dark:border-slate-700">Course</th>
                                                            {allPSOs.map((pso) => (
                                                                <th key={pso} className="min-w-[56px] text-center border-r border-indigo-200/60 dark:border-slate-700">{pso}</th>
                                                            ))}
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {allCos.map((co) => (
                                                            <tr key={co}>
                                                                <td className="ui-table-code text-left border-r border-[#eceffb] dark:border-slate-700">{co}</td>
                                                                {allPSOs.map((pso) => {
                                                                    const val = copsoLookup[co]?.[pso] ?? 0;
                                                                    return (
                                                                        <td key={pso} className={`text-center font-semibold border-r border-[#eceffb] dark:border-slate-800 ${val === 0 ? "text-slate-400" : "text-slate-800 dark:text-slate-100"}`}>
                                                                            {val === 0 ? "-" : val.toFixed(2)}
                                                                        </td>
                                                                    );
                                                                })}
                                                            </tr>
                                                        ))}
                                                        {/* Average row */}
                                                        <tr className="bg-[#d3f4ff]/70 border-t-2 border-indigo-200/80 font-extrabold dark:bg-purple-950/30 dark:border-purple-800">
                                                            <td className="ui-table-code text-left border-r border-[#eceffb] dark:text-purple-200 dark:border-slate-700">{attainmentData?.course_code}</td>
                                                            {allPSOs.map((pso) => {
                                                                const vals = allCos.map((co) => copsoLookup[co]?.[pso] ?? 0).filter((v) => v > 0);
                                                                const avg = vals.length > 0 ? (vals.reduce((s, v) => s + v, 0) / vals.length) : 0;
                                                                return (
                                                                    <td key={pso} className="text-center font-bold text-indigo-700 border-r border-[#eceffb] dark:text-purple-300 dark:border-slate-800">
                                                                        {avg > 0 ? avg.toFixed(2) : "-"}
                                                                    </td>
                                                                );
                                                            })}
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>

                                        {/* Table 2: PSO Attainment Level */}
                                        <div>
                                            <h4 className="mb-3 section-ti-sec uppercase tracking-wider">
                                                Program Specific Outcome (PSO) Attainment Matrix (Accredited Calculation)
                                                <span className="ml-2 normal-case text-[11px] font-normal text-slate-400">
                                                    = (CO Attainment × Mapping Weight) / 3.0 per cell, averaged per PSO
                                                </span>
                                            </h4>
                                            <div className="overflow-x-auto rounded-xl border border-[#eceffb] bg-white dark:border-slate-700 dark:bg-slate-900/50">
                                                <table className="ui-table mt-0 text-center">
                                                    <thead>
                                                        <tr>
                                                            <th className="text-left border-r border-indigo-200/60 dark:border-slate-700">Course</th>
                                                            {allPSOs.map((pso) => (
                                                                <th key={pso} className="min-w-[56px] text-center border-r border-indigo-200/60 dark:border-slate-700">{pso}</th>
                                                            ))}
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {allCos.map((co) => {
                                                            const normCo = normalizeCOCode(co);
                                                            const coAtt = weightedCOLookup[normCo] ?? 0;
                                                            return (
                                                                <tr key={co}>
                                                                    <td className="ui-table-code text-left border-r border-[#eceffb] dark:border-slate-700">{co}</td>
                                                                    {allPSOs.map((pso) => {
                                                                        const mappingVal = copsoLookup[co]?.[pso] ?? 0;
                                                                        const cellVal = mappingVal > 0 ? (coAtt * mappingVal) / 3 : 0;
                                                                        return (
                                                                            <td key={pso} className={`text-center font-semibold border-r border-[#eceffb] dark:border-slate-800 ${mappingVal === 0 ? "text-slate-400" : "text-emerald-700 dark:text-emerald-400"}`}>
                                                                                {mappingVal === 0 ? "-" : cellVal.toFixed(2)}
                                                                            </td>
                                                                        );
                                                                    })}
                                                                </tr>
                                                            );
                                                        })}
                                                        {/* Attainment row */}
                                                        <tr className="bg-emerald-50/70 border-t-2 border-emerald-200 font-extrabold dark:bg-emerald-950/30 dark:border-emerald-800">
                                                            <td className="text-left font-bold text-emerald-800 border-r border-[#eceffb] dark:text-emerald-200 dark:border-slate-700">{attainmentData?.course_code}</td>
                                                            {allPSOs.map((pso) => (
                                                                <td key={pso} className="text-center font-bold text-emerald-700 border-r border-[#eceffb] dark:text-emerald-300 dark:border-slate-800">
                                                                    {psoAttLookup[pso] != null ? (psoAttLookup[pso] > 0 ? psoAttLookup[pso].toFixed(2) : "-") : "-"}
                                                                </td>
                                                            ))}
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>

                                        {/* Table 3: Attainment of PSOs Summary */}
                                        <div>
                                            <h4 className="mb-3 section-ti-sec uppercase tracking-wider">
                                                Attainment of PSOs
                                            </h4>
                                            <div className="overflow-x-auto rounded-xl border border-[#eceffb] bg-white dark:border-slate-700 dark:bg-slate-900/50">
                                                <table className="ui-table mt-0 text-center">
                                                    <thead>
                                                        <tr>
                                                            <th className="text-left border-r border-indigo-200/60 dark:border-slate-700">{attainmentData?.course_code}</th>
                                                            {allPSOs.map((pso) => (
                                                                <th key={pso} className="min-w-[56px] text-center border-r border-indigo-200/60 dark:border-slate-700">{pso}</th>
                                                            ))}
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {/* Mapping Average row */}
                                                        <tr className="bg-[#fff] dark:bg-sky-950/20">
                                                            <td className="ui-table-code text-left border-r border-[#eceffb] dark:border-slate-700 dark:text-sky-200">
                                                                Mapping Average
                                                            </td>
                                                            {allPSOs.map((pso) => {
                                                                const vals = allCos.map((co) => copsoLookup[co]?.[pso] ?? 0).filter((v) => v > 0);
                                                                const avg = vals.length > 0 ? (vals.reduce((s, v) => s + v, 0) / vals.length) : 0;
                                                                return (
                                                                    <td key={pso} className="text-center font-bold text-indigo-700 border-r border-[#eceffb] dark:text-sky-300 dark:border-slate-800">
                                                                        {avg > 0 ? avg.toFixed(2) : "-"}
                                                                    </td>
                                                                );
                                                            })}
                                                        </tr>
                                                        {/* Attained row */}
                                                        <tr className="bg-emerald-50/60 dark:bg-purple-950/20">
                                                            <td className="text-left font-extrabold text-emerald-800 border-r border-[#eceffb] dark:border-slate-700 dark:text-purple-200">
                                                                Attained
                                                            </td>
                                                            {allPSOs.map((pso) => {
                                                                const attVal = psoAttLookup[pso];
                                                                return (
                                                                    <td key={pso} className="text-center font-extrabold text-emerald-700 border-r border-[#eceffb] dark:text-purple-300 dark:border-slate-800">
                                                                        {attVal != null && attVal > 0 ? attVal.toFixed(2) : "-"}
                                                                    </td>
                                                                );
                                                            })}
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>

                                    </div>
                                </div>
                            </>
                        );
                    })() : (
                        <div className="ui-empty-state">
                            <Target className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
                            <h4 className="mt-3 section-ti-sec">
                                PSO Attainment Not Available
                            </h4>
                            <p className="mt-1 section-mini-cap max-w-md mx-auto">
                                {!copsoMatrix
                                    ? "No active CO-PSO matrix found for this classroom's department. Please ensure an active CO-PSO matrix is configured in the CO-PSO Mapping section."
                                    : "No weighted CO attainment data available. Ensure extraction results and assessment data are loaded."}
                            </p>
                        </div>
                    )}
                </div>
            )}

        </div>
    );
};

export default CourseAttainmentReport;

