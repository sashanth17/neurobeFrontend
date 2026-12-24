import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  FileText, ZoomIn, ZoomOut, Check, AlertTriangle, Save, Loader2, Info,
  AlertCircle, Lock, Unlock, Search, RotateCw, Sparkles, User, ShieldCheck, RefreshCw,
  ChevronLeft, ChevronRight, Share2, X, UserPlus, CheckCircle2, Trash2,
  Layers, ChevronDown, Zap
} from 'lucide-react';
import {
  MarkExtractionService,
  LatestExtractionResults,
  StudentMarks,
  QuestionMark,
  CIATestJobItem
} from '@/services/markExtraction.service';
import { Success, Failure } from '@/utils/function.utils';
import instance from '@/utils/axios.utils';
import StyledSelect from '@/components/academic-admin/StyledSelect';

interface ExtractedViewTabProps {
  ciaTestId: number;
  instanceId?: string;
  onGoToExtraction?: () => void;
  onRefreshCiaTests?: () => void;
}

const CO_CARD_THEMES = [
  { cardClass: 'stat-card-indigo', progressColor: '#714AFF', accentText: 'text-[#003d8e]' },
  { cardClass: 'stat-card-cyan', progressColor: '#0EA5E9', accentText: 'text-cyan-700' },
  { cardClass: 'stat-card-emerald', progressColor: '#10B981', accentText: 'text-emerald-700' },
  { cardClass: 'stat-card-purple', progressColor: '#8B5CF6', accentText: 'text-violet-700' },
  { cardClass: 'stat-card-amber', progressColor: '#F59E0B', accentText: 'text-amber-700' },
  { cardClass: 'stat-card-rose', progressColor: '#EC4899', accentText: 'text-rose-700' },
] as const;

export const isCoTotalMark = (questionKey?: string): boolean => {
  if (!questionKey) return false;
  const key = questionKey.toLowerCase().trim();
  return (
    key.includes('co totals') ||
    key.includes('(co totals)') ||
    key.includes('co total') ||
    key.includes('(co total') ||
    /^co\s*\d+(\s*\(?totals?\)?)?$/i.test(key) ||
    /total/i.test(key)
  );
};

export const isIndividualQuestionMark = (mark?: QuestionMark | null): boolean => {
  if (!mark || !mark.question_key) return false;
  if (isCoTotalMark(mark.question_key)) return false;
  const qNum = parseInt(mark.question_key.replace(/\D/g, '') || '0', 10);
  return qNum > 0 && qNum <= 15;
};

export const normalizeStudentMarks = (student: StudentMarks, coDist: Record<string, number>): StudentMarks => {
  if (!student || !student.marks) return student;

  // 1. Separate individual questions from CO totals / aggregate rows
  const individualQuestions = student.marks.filter(isIndividualQuestionMark);
  const coTotalEntries = student.marks.filter(m => isCoTotalMark(m.question_key));

  // 2. Build or populate co_marks if not already fully defined
  const currentCoMarks: Record<string, { obtained: number; max_mark: number; percentage: number }> = {
    ...(student.co_marks || {}),
  };

  Object.entries(coDist).forEach(([co, maxM]) => {
    if (!currentCoMarks[co] || currentCoMarks[co].obtained === undefined) {
      const match = coTotalEntries.find(m =>
        m.target_co === co || m.question_key.toUpperCase().includes(co)
      );
      if (match) {
        const obt = Number(match.final_mark) || Number(match.system_read) || 0;
        const pct = maxM > 0 ? Math.round((obt / maxM) * 1000) / 10 : 0;
        currentCoMarks[co] = { obtained: obt, max_mark: maxM, percentage: pct };
      }
    }
  });

  // 3. Calculate true questions sum
  const trueQuestionSum = individualQuestions.reduce((sum, m) => sum + (Number(m.final_mark) || 0), 0);

  // 4. Resolve final_total_mark:
  let resolvedTotal = student.final_total_mark;
  if (student.total_selection_option === 'KEEP_PAPER_TOTAL' && student.paper_total_entered !== undefined && student.paper_total_entered !== null) {
    resolvedTotal = student.paper_total_entered;
  } else if (student.total_selection_option === 'CUSTOM_OVERRIDE') {
    resolvedTotal = student.final_total_mark;
  } else {
    resolvedTotal = Math.round(trueQuestionSum * 100) / 100;
  }

  // 5. Check mismatch flag based on true question sum vs paper_total_entered
  const paperEntered = student.paper_total_entered;
  const mismatch = paperEntered !== undefined && paperEntered !== null && Math.abs(trueQuestionSum - paperEntered) > 0.01;

  return {
    ...student,
    marks: individualQuestions,
    co_marks: Object.keys(currentCoMarks).length > 0 ? currentCoMarks : student.co_marks,
    final_total_mark: resolvedTotal,
    total_mismatch_flag: mismatch,
  };
};

export default function ExtractedViewTab({ ciaTestId, instanceId, onGoToExtraction, onRefreshCiaTests }: ExtractedViewTabProps) {
  const [results, setResults] = useState<LatestExtractionResults | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Filter Tabs
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'FLAGGED' | 'PENDING' | 'CONFIRMED' | 'UNMAPPED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<StudentMarks | null>(null);

  // Image Viewer State
  const [zoomLevel, setZoomLevel] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [fitMode, setFitMode] = useState<'width' | 'page'>('width');
  const [activePage, setActivePage] = useState(1);
  const marksTableContainerRef = useRef<HTMLDivElement>(null);
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const studentRailRef = useRef<HTMLDivElement>(null);

  // Total Mismatch Option
  const [mismatchDecision, setMismatchDecision] = useState<'calculated' | 'paper' | 'custom'>('calculated');
  const [isCustomTotalEditing, setIsCustomTotalEditing] = useState(false);
  const [customTotalValue, setCustomTotalValue] = useState<string>('');

  // Assign Student Modal State (for Unmapped Students)
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [enrolledStudents, setEnrolledStudents] = useState<any[]>([]);
  const [isLoadingEnrolled, setIsLoadingEnrolled] = useState(false);
  const [assignSearch, setAssignSearch] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);

  // Job History & Multi-Job Selection
  const [availableJobs, setAvailableJobs] = useState<CIATestJobItem[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);

  // In-Progress Job Cancelling State
  const [isCancelling, setIsCancelling] = useState(false);

  // Unlocking State
  const [isUnlocking, setIsUnlocking] = useState(false);

  // Pagination for Student Cards
  const [studentPageIndex, setStudentPageIndex] = useState(0);
  const STUDENTS_PER_PAGE = 10;

  // Delete Job Modal & 5-Second Undo State
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeletingJob, setIsDeletingJob] = useState(false);
  const [pendingDeleteJobId, setPendingDeleteJobId] = useState<number | null>(null);
  const [undoSecondsRemaining, setUndoSecondsRemaining] = useState<number>(5);
  const deleteTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const deleteCountdownRef = useRef<NodeJS.Timeout | null>(null);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (deleteTimeoutRef.current) clearTimeout(deleteTimeoutRef.current);
      if (deleteCountdownRef.current) clearInterval(deleteCountdownRef.current);
    };
  }, []);

  // Fetch enrolled students for mapping
  useEffect(() => {
    if (!instanceId) return;
    setIsLoadingEnrolled(true);
    instance()
      .get(`course-enrollments/?course_instance_id=${instanceId}`)
      .then((res: any) => {
        const list = Array.isArray(res.data) ? res.data : (res.data?.results ?? res.data?.data ?? []);
        setEnrolledStudents(list);
      })
      .catch((err) => console.error("Failed to load enrolled students", err))
      .finally(() => setIsLoadingEnrolled(false));
  }, [instanceId]);

  // Reset scroll when selected student changes
  useEffect(() => {
    marksTableContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    imageContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    setIsCustomTotalEditing(false);
  }, [selectedStudent?.student_marks_id]);

  // Fetch available extraction jobs for this CIA test
  const fetchJobs = useCallback(async () => {
    if (!ciaTestId || isNaN(Number(ciaTestId))) return;
    try {
      const jobs = await MarkExtractionService.getCiaJobs(ciaTestId);
      setAvailableJobs(jobs);
    } catch (err) {
      console.error("Failed to fetch CIA extraction jobs", err);
    }
  }, [ciaTestId]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  // Cancel running extraction job
  const handleCancelJob = async (jobId: number) => {
    setIsCancelling(true);
    try {
      await MarkExtractionService.cancelExtractionJob(jobId);
      Success("Extraction job cancelled successfully.");
      await fetchJobs();
      await fetchResults(jobId);
      if (onRefreshCiaTests) onRefreshCiaTests();
    } catch (err: any) {
      console.error("Failed to cancel job", err);
      Failure(err?.response?.data?.detail || "Failed to cancel extraction job.");
    } finally {
      setIsCancelling(false);
    }
  };

  // Poll progress when current job is in PROCESSING or PENDING
  useEffect(() => {
    if (!results || (results.job_status !== 'PROCESSING' && results.job_status !== 'PENDING')) return;

    const interval = setInterval(async () => {
      try {
        const data = await MarkExtractionService.getLatestExtractionResults(ciaTestId, selectedJobId ?? undefined);
        if (data) {
          const coDistribution = data.template_co_distribution || { CO1: 42, CO2: 42, CO3: 16 };
          const normalizedStudents = (data.students || []).map((s: StudentMarks) => normalizeStudentMarks(s, coDistribution));
          const normalizedData = { ...data, students: normalizedStudents };
          setResults(normalizedData);
          if (data.job_status !== 'PROCESSING' && data.job_status !== 'PENDING') {
            await fetchJobs();
            if (onRefreshCiaTests) onRefreshCiaTests();
          }
        }
      } catch (err) {
        console.error("Polling error for in-progress job", err);
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [results?.job_status, ciaTestId, selectedJobId, fetchJobs, onRefreshCiaTests]);

  useEffect(() => {
    if (!ciaTestId || isNaN(Number(ciaTestId))) {
      setLoadError("NOT_EXTRACTED_YET");
      return;
    }
    fetchResults();
  }, [ciaTestId]);

  const fetchResults = async (jobIdToFetch?: number) => {
    if (!ciaTestId || isNaN(Number(ciaTestId))) {
      setLoadError("NOT_EXTRACTED_YET");
      return;
    }
    setIsLoading(true);
    setLoadError(null);
    try {
      const targetJob = jobIdToFetch !== undefined ? jobIdToFetch : (selectedJobId ?? undefined);
      const data = await MarkExtractionService.getLatestExtractionResults(ciaTestId, targetJob);
      if (!data) {
        setResults(null);
        setSelectedStudent(null);
        setLoadError("NOT_EXTRACTED_YET");
        return;
      }
      const coDistribution = data.template_co_distribution || { CO1: 42, CO2: 42, CO3: 16 };
      const normalizedStudents = (data.students || []).map((s: StudentMarks) => normalizeStudentMarks(s, coDistribution));
      const normalizedData = { ...data, students: normalizedStudents };
      setResults(normalizedData);
      if (normalizedData.job_id && selectedJobId !== normalizedData.job_id) {
        setSelectedJobId(normalizedData.job_id);
      }
      if (normalizedData.students && normalizedData.students.length > 0) {
        if (selectedStudent) {
          const current = normalizedData.students.find((s: StudentMarks) => s.student_marks_id === selectedStudent.student_marks_id);
          if (current) {
            setSelectedStudent(current);
            return;
          }
        }
        // Auto-select first student
        const firstMatch = normalizedData.students.find((s: StudentMarks) => s.mapping_status === 'AUTO_MAPPED') || normalizedData.students[0];
        setSelectedStudent(firstMatch);
        if (firstMatch && firstMatch.source_pages && firstMatch.source_pages.length > 0) {
          setActivePage(firstMatch.source_pages[0]);
        }
      } else {
        setSelectedStudent(null);
      }
    } catch (error: any) {
      console.error("Failed to fetch extraction results", error);
      setResults(null);
      setSelectedStudent(null);
      setLoadError(
        error?.response?.data?.detail ||
        error?.message ||
        "Unable to load extraction results. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleMarkChange = (questionKey: string, newValue: number) => {
    if (!selectedStudent) return;

    const validVal = isNaN(newValue) ? 0 : newValue;
    const updatedMarks = selectedStudent.marks.map(m =>
      m.question_key === questionKey ? { ...m, final_mark: validVal, status: 'VERIFIED' } : m
    );

    // Auto-recalculate total sum (excluding CO summary totals)
    const newTotal = updatedMarks
      .filter(isIndividualQuestionMark)
      .reduce((sum, m) => sum + (Number(m.final_mark) || 0), 0);
    const paperEntered = selectedStudent.paper_total_entered;
    const mismatch = paperEntered !== undefined && paperEntered !== null && Math.abs(newTotal - paperEntered) > 0.01;

    setSelectedStudent({
      ...selectedStudent,
      marks: updatedMarks,
      final_total_mark: Math.round(newTotal * 100) / 100,
      total_mismatch_flag: mismatch,
      total_selection_option: 'USE_CALCULATED_TOTAL',
    });
    setMismatchDecision('calculated');
    setHasUnsavedChanges(true);
  };

  const handleDecisionChange = (decision: 'calculated' | 'paper') => {
    if (!selectedStudent) return;
    setMismatchDecision(decision);
    setIsCustomTotalEditing(false);

    let chosenTotal = selectedStudent.final_total_mark;
    if (decision === 'paper' && selectedStudent.paper_total_entered !== undefined) {
      chosenTotal = selectedStudent.paper_total_entered;
    } else if (decision === 'calculated') {
      chosenTotal = selectedStudent.marks
        .filter(isIndividualQuestionMark)
        .reduce((sum, m) => sum + (Number(m.final_mark) || 0), 0);
    }

    setSelectedStudent({
      ...selectedStudent,
      final_total_mark: chosenTotal,
      total_selection_option: decision === 'paper' ? 'KEEP_PAPER_TOTAL' : 'USE_CALCULATED_TOTAL',
    });
    setHasUnsavedChanges(true);
  };

  const handleCustomTotalSave = () => {
    if (!selectedStudent) return;
    const val = parseFloat(customTotalValue);
    if (isNaN(val) || val < 0) {
      Failure("Please enter a valid positive number for total mark.");
      return;
    }
    setSelectedStudent({
      ...selectedStudent,
      final_total_mark: val,
      total_selection_option: 'CUSTOM_OVERRIDE',
    });
    setMismatchDecision('custom');
    setIsCustomTotalEditing(false);
    setHasUnsavedChanges(true);
  };

  // ── Action 1: Save changes (save marks, CO auto-computed server-side) ────────
  const handleUpdateMarks = async () => {
    if (!selectedStudent || isUpdating || isVerifying) return;
    setIsUpdating(true);
    try {
      // Build CO marks from live calculation (derived, not user-editable)
      const computedCoMarks: Record<string, { obtained: number; max_mark: number; percentage: number }> = {};
      Object.entries(coDist).forEach(([co, maxM]) => {
        const obt = (selectedStudent.marks || [])
          .filter(isIndividualQuestionMark)
          .filter(m => (m.target_co || '').toUpperCase() === co.toUpperCase())
          .reduce((s, m) => s + (Number(m.final_mark) || 0), 0);
        const pct = maxM > 0 ? Math.round((obt / maxM) * 1000) / 10 : 0;
        computedCoMarks[co] = { obtained: Math.round(obt * 100) / 100, max_mark: maxM, percentage: pct };
      });

      await MarkExtractionService.updateStudentMarks(selectedStudent.student_marks_id, {
        actual_reg_number: selectedStudent.actual_reg_number,
        student_reg_number: selectedStudent.actual_reg_number,
        final_total_mark: selectedStudent.final_total_mark,
        total_selection_option: selectedStudent.total_selection_option,
        marks: selectedStudent.marks,
        co_marks: computedCoMarks,
      });

      Success("Student marks saved successfully!");
      setHasUnsavedChanges(false);
      await fetchResults();
    } catch (error: any) {
      console.error("Failed to update marks", error);
      Failure(error?.response?.data?.detail || "Failed to save student marks.");
    } finally {
      setIsUpdating(false);
    }
  };

  // ── Action 2: Confirm & lock student marks (saves + locks in one action) ─────
  const handleVerifyAndLock = async () => {
    if (!selectedStudent || isVerifying || isUpdating) return;
    setIsVerifying(true);
    try {
      // Auto-set all individual marks to VERIFIED status
      const verifiedMarks = (selectedStudent.marks || []).map(m => ({
        ...m,
        status: 'VERIFIED',
      }));

      // Build CO marks from live calculation (derived, never user-editable)
      const computedCoMarks: Record<string, { obtained: number; max_mark: number; percentage: number }> = {};
      Object.entries(coDist).forEach(([co, maxM]) => {
        const obt = verifiedMarks
          .filter(isIndividualQuestionMark)
          .filter(m => (m.target_co || '').toUpperCase() === co.toUpperCase())
          .reduce((s, m) => s + (Number(m.final_mark) || 0), 0);
        const pct = maxM > 0 ? Math.round((obt / maxM) * 1000) / 10 : 0;
        computedCoMarks[co] = { obtained: Math.round(obt * 100) / 100, max_mark: maxM, percentage: pct };
      });

      // 1. Save marks + computed CO
      await MarkExtractionService.updateStudentMarks(selectedStudent.student_marks_id, {
        actual_reg_number: selectedStudent.actual_reg_number,
        student_reg_number: selectedStudent.actual_reg_number,
        final_total_mark: selectedStudent.final_total_mark,
        total_selection_option: selectedStudent.total_selection_option,
        marks: verifiedMarks,
        co_marks: computedCoMarks,
      });

      // 2. Lock the student marks
      await MarkExtractionService.verifyAndLockStudentMarks(selectedStudent.student_marks_id);

      setHasUnsavedChanges(false);
      Success("Student marks confirmed and locked successfully!");
      await fetchResults();
    } catch (error: any) {
      console.error("Failed to confirm and lock marks", error);
      Failure(error?.response?.data?.detail || "Failed to confirm & lock student marks.");
    } finally {
      setIsVerifying(false);
    }
  };

  // ── Action 3: Assign / Reassign student to sheet ──────────────────────────────
  const handleAssignStudent = async (student: any) => {
    if (!selectedStudent || isAssigning) return;
    setIsAssigning(true);
    try {
      const regNo = student.register_number || student.reg_no || '';
      const sId = student.student_id || student.id;
      const sName = student.student_name || student.name || `${student.first_name || ''} ${student.last_name || ''}`.trim() || regNo;

      await MarkExtractionService.updateStudentMarks(selectedStudent.student_marks_id, {
        student_id: sId,
        actual_reg_number: regNo,
        student_reg_number: regNo,
      });

      setSelectedStudent(prev => prev ? {
        ...prev,
        student_id: sId,
        student_name: sName,
        actual_reg_number: regNo,
        mapping_status: 'MANUALLY_MAPPED',
      } : null);

      Success(`Assigned answer sheet to ${sName} successfully!`);
      setIsAssignModalOpen(false);
      setAssignSearch('');
      await fetchResults(selectedJobId ?? undefined);
    } catch (err: any) {
      console.error("Failed to assign student", err);
      Failure(err?.response?.data?.detail || "Failed to assign student.");
    } finally {
      setIsAssigning(false);
    }
  };

  const handleAssignByRegNumber = async (regNoToAssign: string) => {
    if (!selectedStudent || isAssigning || !regNoToAssign.trim()) return;
    setIsAssigning(true);
    try {
      const cleanReg = regNoToAssign.trim().toUpperCase();
      await MarkExtractionService.updateStudentMarks(selectedStudent.student_marks_id, {
        actual_reg_number: cleanReg,
        student_reg_number: cleanReg,
      });

      setSelectedStudent(prev => prev ? {
        ...prev,
        actual_reg_number: cleanReg,
        student_name: cleanReg,
        mapping_status: 'MANUALLY_MAPPED',
      } : null);

      Success(`Assigned answer sheet to Reg No ${cleanReg}!`);
      setIsAssignModalOpen(false);
      setAssignSearch('');
      await fetchResults(selectedJobId ?? undefined);
    } catch (err: any) {
      console.error("Failed to assign register number", err);
      Failure(err?.response?.data?.detail || "Failed to update register number.");
    } finally {
      setIsAssigning(false);
    }
  };

  // ── Action 4: Unlock Student Marks (Allows editing & removes from published result) ──
  const handleUnlockStudent = async () => {
    if (!selectedStudent || isUnlocking) return;
    setIsUnlocking(true);
    try {
      await MarkExtractionService.unlockStudentMarks(selectedStudent.student_marks_id);
      Success(`Student ${selectedStudent.student_name || selectedStudent.actual_reg_number} unlocked. You can now edit question marks.`);
      await fetchResults(selectedJobId ?? undefined);
      if (onRefreshCiaTests) onRefreshCiaTests();
    } catch (err: any) {
      console.error("Unlock student error", err);
      Failure(err?.response?.data?.detail || "Failed to unlock student marks.");
    } finally {
      setIsUnlocking(false);
    }
  };

  // ── Action 5: Delete extraction job with 5-Second Undo Grace Period ──────────
  const handleScheduleDeleteJob = () => {
    const targetJobId = results?.job_id || selectedJobId;
    if (!targetJobId) return;

    setShowDeleteModal(false);
    setPendingDeleteJobId(targetJobId);
    setUndoSecondsRemaining(5);

    deleteCountdownRef.current = setInterval(() => {
      setUndoSecondsRemaining((prev) => {
        if (prev <= 1) {
          if (deleteCountdownRef.current) clearInterval(deleteCountdownRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    deleteTimeoutRef.current = setTimeout(async () => {
      await executeDeleteJob(targetJobId);
    }, 5000);
  };

  const handleCancelUndoDelete = () => {
    if (deleteTimeoutRef.current) clearTimeout(deleteTimeoutRef.current);
    if (deleteCountdownRef.current) clearInterval(deleteCountdownRef.current);
    setPendingDeleteJobId(null);
    Success("Extraction job deletion cancelled.");
  };

  const executeDeleteJob = async (id: number) => {
    setIsDeletingJob(true);
    try {
      await MarkExtractionService.deleteExtractionJob(id);
      Success("Extraction job and all associated files deleted successfully!");
      setResults(null);
      setSelectedStudent(null);
      await fetchJobs();
      if (onRefreshCiaTests) {
        await onRefreshCiaTests();
      }
      if (onGoToExtraction) {
        onGoToExtraction();
      } else {
        await fetchResults();
      }
    } catch (err: any) {
      console.error("Failed to delete job", err);
      Failure(err?.response?.data?.detail || "Failed to delete extraction job.");
    } finally {
      setIsDeletingJob(false);
      setPendingDeleteJobId(null);
    }
  };

  const handleShareTask = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      Success("Verification task link copied to clipboard!");
    }
  };

  const scrollRail = (direction: 'left' | 'right') => {
    if (studentRailRef.current) {
      studentRailRef.current.scrollBy({
        left: direction === 'left' ? -320 : 320,
        behavior: 'smooth'
      });
    }
  };

  // Helper: check if sum of all subsection marks != total mark detected in the paper
  // Mark the extracted paper in yellow ONLY if Part A + Part B + ... + Part N != total paper mark detected!
  const hasPaperTotalMismatch = useCallback((student: StudentMarks): boolean => {
    if (!student.marks || student.marks.length === 0) return false;
    const paperEntered = student.paper_total_entered;
    if (paperEntered === undefined || paperEntered === null) return false;

    // Sum of all individual question marks across all sections (Part A, Part B, Part C...)
    const sumAllSections = student.marks
      .filter(isIndividualQuestionMark)
      .reduce((sum, m) => sum + (Number(m.final_mark) || 0), 0);

    return Math.abs(sumAllSections - paperEntered) > 0.01;
  }, []);

  // Counts for Metric Cards & Filter Tabs
  const filterCounts = useMemo(() => {
    const students = results?.students || [];
    const confirmed = students.filter(s => s.is_locked || s.verification_status === 'VERIFIED').length;
    const unmapped = students.filter(s => s.mapping_status === 'UNMAPPED' || s.mapping_status === 'NO_STUDENT_FOUND' || s.mapping_status === 'UNDETECTED_STUDENT_MARK' || !s.student_id).length;
    // FLAGGED: ONLY if the extracted paper has subsection sum != paper total
    const flagged = students.filter(s => !s.is_locked && s.verification_status !== 'VERIFIED' && hasPaperTotalMismatch(s)).length;
    // PENDING: Otherwise, pending category
    const pending = students.filter(s => !s.is_locked && s.verification_status !== 'VERIFIED' && !hasPaperTotalMismatch(s) && s.mapping_status !== 'UNMAPPED' && s.mapping_status !== 'NO_STUDENT_FOUND' && s.mapping_status !== 'UNDETECTED_STUDENT_MARK' && !!s.student_id).length;

    return {
      ALL: students.length,
      FLAGGED: flagged,
      PENDING: pending,
      CONFIRMED: confirmed,
      UNMAPPED: unmapped,
      REMAINING: students.length - confirmed,
    };
  }, [results?.students, hasPaperTotalMismatch]);

  // Filter students for the horizontal rail
  const filteredStudents = useMemo(() => {
    if (!results?.students) return [];
    return results.students.filter(s => {
      const isConfirmed = s.is_locked || s.verification_status === 'VERIFIED';
      const isUnmapped = s.mapping_status === 'UNMAPPED' || s.mapping_status === 'NO_STUDENT_FOUND' || s.mapping_status === 'UNDETECTED_STUDENT_MARK' || !s.student_id;
      const isFlagged = !isConfirmed && hasPaperTotalMismatch(s);
      const isPending = !isConfirmed && !isFlagged && !isUnmapped;

      if (activeFilter === 'FLAGGED' && !isFlagged) return false;
      if (activeFilter === 'PENDING' && !isPending) return false;
      if (activeFilter === 'CONFIRMED' && !isConfirmed) return false;
      if (activeFilter === 'UNMAPPED' && !isUnmapped) return false;

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const nameMatch = (s.student_name || '').toLowerCase().includes(query);
        const regMatch = (s.actual_reg_number || s.register_number || '').toLowerCase().includes(query);
        return nameMatch || regMatch;
      }
      return true;
    });
  }, [results?.students, activeFilter, searchQuery, hasPaperTotalMismatch]);

  // Filter enrolled students for the assign modal
  const filteredEnrolledStudents = useMemo(() => {
    if (!assignSearch.trim()) return enrolledStudents;
    const q = assignSearch.toLowerCase().trim();
    return enrolledStudents.filter(s =>
      `${s.student_name || s.name || s.first_name || ''} ${s.last_name || ''} ${s.register_number || s.reg_no || ''}`.toLowerCase().includes(q)
    );
  }, [enrolledStudents, assignSearch]);

  // Paginated students for horizontal rail
  const totalStudentPages = Math.ceil(filteredStudents.length / STUDENTS_PER_PAGE) || 1;
  const paginatedStudents = useMemo(() => {
    const start = studentPageIndex * STUDENTS_PER_PAGE;
    return filteredStudents.slice(start, start + STUDENTS_PER_PAGE);
  }, [filteredStudents, studentPageIndex]);

  // Current student index in filtered students
  const currentStudentIndex = useMemo(() => {
    if (!selectedStudent) return -1;
    return filteredStudents.findIndex(s => s.student_marks_id === selectedStudent.student_marks_id);
  }, [filteredStudents, selectedStudent]);

  const handleGoToNextStudent = () => {
    if (currentStudentIndex >= 0 && currentStudentIndex < filteredStudents.length - 1) {
      const next = filteredStudents[currentStudentIndex + 1];
      setSelectedStudent(next);
      if (next.source_pages && next.source_pages.length > 0) {
        setActivePage(next.source_pages[0]);
      }
    }
  };

  const handleGoToPrevStudent = () => {
    if (currentStudentIndex > 0) {
      const prev = filteredStudents[currentStudentIndex - 1];
      setSelectedStudent(prev);
      if (prev.source_pages && prev.source_pages.length > 0) {
        setActivePage(prev.source_pages[0]);
      }
    }
  };

  // Subsection totals computation
  const subsectionTotals = useMemo(() => {
    if (!selectedStudent?.marks || selectedStudent.marks.length === 0) return [];
    const map: Record<string, { section: string; obtained: number; max: number; count: number }> = {};
    selectedStudent.marks.filter(isIndividualQuestionMark).forEach(m => {
      const qNum = parseInt(m.question_key.replace(/\D/g, '') || '0', 10);
      const sec = m.section_name || (qNum <= 10 ? 'Part A' : 'Part B');
      if (!map[sec]) {
        map[sec] = { section: sec, obtained: 0, max: 0, count: 0 };
      }
      map[sec].obtained += Number(m.final_mark) || 0;
      map[sec].max += Number(m.max_marks_assigned) || 0;
      map[sec].count += 1;
    });
    return Object.values(map);
  }, [selectedStudent?.marks]);

  // Course Outcome (CO) Distribution from Template
  const coDist = useMemo<Record<string, number>>(() => {
    return results?.template_co_distribution || { CO1: 42, CO2: 42, CO3: 16 };
  }, [results?.template_co_distribution]);

  // Course Outcome (CO) Marks — AUTO-CALCULATED from individual question marks grouped by target_co.
  // CO is strictly read-only and automatically computed from question marks.
  const liveCoMarks = useMemo(() => {
    if (!selectedStudent) return {};
    const res: Record<string, { obtained: number; max_mark: number; percentage: number }> = {};

    Object.entries(coDist).forEach(([co, maxM]) => {
      const obt = (selectedStudent.marks || [])
        .filter(isIndividualQuestionMark)
        .filter(m => (m.target_co || '').toUpperCase() === co.toUpperCase())
        .reduce((s, m) => s + (Number(m.final_mark) || 0), 0);
      const pct = maxM > 0 ? Math.round((obt / maxM) * 1000) / 10 : 0;
      res[co] = { obtained: Math.round(obt * 100) / 100, max_mark: maxM, percentage: pct };
    });
    return res;
  }, [selectedStudent, coDist]);

  // Set of question keys where AI vision confidence is low (< 0.70) AND NOT YET verified by teacher
  // Once the teacher clicks verified (status === 'VERIFIED') or locks student, return to normal (no yellow highlight)
  const lowConfidenceQuestionKeys = useMemo((): Set<string> => {
    if (!selectedStudent?.marks || selectedStudent.is_locked) return new Set();
    const flags = new Set<string>();
    selectedStudent.marks.filter(isIndividualQuestionMark).forEach(m => {
      // Only highlight in yellow if confidence is low AND teacher has not verified this question yet
      const isVerified = m.status === 'VERIFIED';
      if (!isVerified && m.confidence !== undefined && m.confidence !== null && m.confidence < 0.7) {
        flags.add(m.question_key);
      }
    });
    return flags;
  }, [selectedStudent?.marks, selectedStudent?.is_locked]);

  // Loading state
  if (isLoading && !results) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 text-gray-500 bg-white dark:bg-gray-800 h-full">
        <Loader2 className="h-10 w-10 animate-spin text-violet-600 mb-3" />
        <h3 className="text-base font-semibold text-gray-900 dark:text-white">Loading extraction results...</h3>
        <p className="text-xs text-gray-400 mt-1">Retrieving student marks and answer scripts</p>
      </div>
    );
  }

  // 1. In-Progress Job Card (when job is PROCESSING or PENDING)
  if (results && (results.job_status === 'PROCESSING' || results.job_status === 'PENDING')) {
    const totalP = results.total_pages || 1;
    const procP = results.processed_pages || 0;
    const pct = Math.min(100, Math.max(5, Math.round((procP / totalP) * 100)));
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-gray-50/70 dark:bg-gray-900 h-full overflow-y-auto">
        <div className="w-full max-w-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-3xl p-8 shadow-xl text-center space-y-6 animate-in fade-in duration-200">
          <div className="w-16 h-16 rounded-2xl bg-violet-100 dark:bg-violet-950/80 text-violet-600 dark:text-violet-400 flex items-center justify-center mx-auto shadow-inner">
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>

          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border border-blue-200 dark:border-blue-800 mb-3">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              Extraction in Progress
            </span>
            <h3 className="text-xl font-bold text-gray-900 dark:text-white">
              AI Mark Extraction is Running
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5">
              Job #{results.job_id} • Processing answer sheets with high-precision OCR &amp; Vision models
            </p>
          </div>

          {/* Progress Bar & Counter: extraction of 30 out 2 done */}
          <div className="space-y-2 bg-gray-50 dark:bg-gray-750 p-4 rounded-2xl border border-gray-100 dark:border-gray-700">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-gray-700 dark:text-gray-300">
                Extraction of {totalP} out {procP} done
              </span>
              <span className="text-violet-600 dark:text-violet-400 font-mono">
                {pct}%
              </span>
            </div>
            <div className="w-full h-3 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-violet-500 to-indigo-600 rounded-full transition-all duration-500 ease-out"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-[11px] text-gray-400 text-left pt-1">
              Currently processing pages. Results update automatically.
            </p>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            {results.job_id && (
              <button
                type="button"
                onClick={() => handleCancelJob(results.job_id!)}
                disabled={isCancelling}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-bold border border-red-200 dark:border-red-800/80 bg-red-50 hover:bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300 transition cursor-pointer disabled:opacity-50"
              >
                {isCancelling ? "Cancelling..." : "Cancel Running Job"}
              </button>
            )}

            <button
              type="button"
              onClick={() => fetchResults(selectedJobId ?? undefined)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Check Now</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Failed Job Card (when job is FAILED and 0 students were extracted)
  if (results && results.job_status === 'FAILED' && (!results.students || results.students.length === 0)) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-gray-50/70 dark:bg-gray-900 h-full overflow-y-auto">
        <div className="w-full max-w-lg bg-white dark:bg-gray-800 border border-red-200 dark:border-red-900/60 rounded-3xl p-8 shadow-xl text-center space-y-6 animate-in fade-in duration-200">
          <div className="w-16 h-16 rounded-2xl bg-red-50 dark:bg-red-950/80 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto border border-red-200 dark:border-red-800">
            <AlertCircle className="w-8 h-8" />
          </div>

          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 border border-red-200 dark:border-red-800 mb-3">
              Extraction Failed
            </span>
            <h3 className="text-xl font-bold text-gray-900 dark:text-white">
              Extraction Job #{results.job_id} Failed
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1.5">
              Pages attempted: {results.processed_pages || 0} of {results.total_pages || 0}
            </p>
          </div>

          <div className="p-4 bg-red-50/60 dark:bg-red-950/30 rounded-2xl border border-red-200 dark:border-red-900/60 text-left">
            <span className="text-[11px] font-bold uppercase tracking-wider text-red-700 dark:text-red-300 block mb-1">
              Error Diagnostic
            </span>
            <p className="text-xs font-mono text-red-800 dark:text-red-300 break-words leading-relaxed">
              {results.error_message || "The AI worker encountered an unrecoverable failure during answer sheet extraction."}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            {results.job_id && (
              <button
                type="button"
                onClick={() => {
                  setPendingDeleteJobId(results.job_id!);
                  setShowDeleteModal(true);
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 !text-white transition shadow-xs cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 text-white" />
                <span className="!text-white">Delete Failed Job</span>
              </button>
            )}

            {onGoToExtraction && (
              <button
                type="button"
                onClick={onGoToExtraction}
                className="ui-btn-secondary w-full sm:w-auto"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Upload New Batch</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 3. Graceful Empty State (when no extraction exists yet or 404)
  if (loadError === "NOT_EXTRACTED_YET" || (!isLoading && !loadError && (!results || (!results.students || results.students.length === 0)))) {
    return (
      <div className="ui-empty-state flex-1 h-full !border-0">
        <div className="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center mb-4 text-[#003d8e] dark:text-indigo-400">
          <Sparkles className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
          No Extraction Results Available
        </h3>
        <p className="text-sm text-slate-500 dark:text-gray-400 max-w-md mb-6">
          This CIA test does not have any completed mark extractions yet. Upload student answer sheets in the Extraction tab to run AI extraction.
        </p>
        <div className="flex items-center gap-3">
          {onGoToExtraction && (
            <button
              onClick={onGoToExtraction}
              className="ui-btn-primary"
            >
              <FileText className="w-4 h-4" />
              <span>Go to Extraction Tab</span>
            </button>
          )}
          <button
            onClick={() => fetchResults()}
            className="ui-btn-secondary"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Refresh</span>
          </button>
        </div>
      </div>
    );
  }

  // 4. Error State
  if (loadError && !results) {
    return (
      <div className="ui-empty-state flex-1 h-full !border-0">
        <div className="w-16 h-16 rounded-2xl bg-red-50 dark:bg-red-950/60 flex items-center justify-center mb-4 text-red-600 dark:text-red-400">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
          Unable to Load Extraction Results
        </h3>
        <p className="text-sm text-red-600 dark:text-red-400 max-w-md mb-6 font-mono text-xs bg-red-50 dark:bg-red-950/40 p-3 rounded-lg border border-red-200 dark:border-red-900/60">
          {loadError}
        </p>
        <div className="flex items-center gap-3">
          <button
            onClick={() => fetchResults()}
            className="ui-btn-primary"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Try Again</span>
          </button>
          {onGoToExtraction && (
            <button
              onClick={onGoToExtraction}
              className="ui-btn-secondary"
            >
              <span>Go to Extraction Tab</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  const isSelectedUnmapped = !selectedStudent?.student_id || selectedStudent.mapping_status === 'UNMAPPED' || selectedStudent.mapping_status === 'NO_STUDENT_FOUND' || selectedStudent.mapping_status === 'UNDETECTED_STUDENT_MARK';
  const calculatedSum = selectedStudent?.marks ? selectedStudent.marks.filter(isIndividualQuestionMark).reduce((sum, m) => sum + (Number(m.final_mark) || 0), 0) : 0;
  const systemReadSum = selectedStudent?.marks ? selectedStudent.marks.filter(isIndividualQuestionMark).reduce((sum, m) => sum + (Number(m.system_read) || 0), 0) : 0;
  const maxMarkSum = selectedStudent?.actual_max_mark || (selectedStudent?.marks ? selectedStudent.marks.filter(isIndividualQuestionMark).reduce((sum, m) => sum + (Number(m.max_marks_assigned) || 0), 0) : 50);

  const handleMarkStatusToggle = (questionKey: string) => {
    if (!selectedStudent || selectedStudent.is_locked) return;
    const updatedMarks = selectedStudent.marks.map(m =>
      m.question_key === questionKey
        ? { ...m, status: m.status === 'VERIFIED' ? 'NEEDS_REVIEW' : 'VERIFIED' }
        : m
    );
    setSelectedStudent({ ...selectedStudent, marks: updatedMarks });
    setHasUnsavedChanges(true);
  };

  return (
    <div className="flex flex-col bg-[#f8f9ff]/60 dark:bg-gray-900 p-2 xl:p-2.5 space-y-1.5">

      {/* Partial Extraction Warning Banner */}
      {(results?.job_status === 'PARTIAL' || (results?.job_status === 'FAILED' && (results?.students?.length || 0) > 0)) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs shadow-2xs">
          <div className="flex items-start sm:items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <span className="font-bold">Partial Extraction (Job #{results?.job_id}):</span>{' '}
              {results?.processed_pages || results?.students?.length || 0} of {results?.total_pages || '?'} pages were successfully extracted before processing stopped.
              The successfully extracted student answer sheets and marks are shown below for verification.
            </div>
          </div>
          {results?.job_id && (
            <button
              type="button"
              onClick={() => {
                setPendingDeleteJobId(results.job_id!);
                setShowDeleteModal(true);
              }}
              className="inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto px-3.5 py-1.5 rounded-xl font-bold bg-amber-200 dark:bg-amber-800 hover:bg-amber-300 dark:hover:bg-amber-700 text-amber-950 dark:text-white transition shadow-2xs cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Job</span>
            </button>
          )}
        </div>
      )}

      {/* ── 0. Job Selector Bar (Switch between multiple extraction jobs) ── */}
      {availableJobs.length > 0 && (
        <div className="ui-card-compact !py-1 !px-2.5 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Layers className="w-3.5 h-3.5 text-[#003d8e] dark:text-indigo-400 shrink-0" />
            <span className="ui-label !text-[10px] uppercase">Extraction Job:</span>
            <StyledSelect
              value={String(selectedJobId ?? results?.job_id ?? '')}
              onChange={(e) => {
                const newJobId = Number(e.target.value);
                setSelectedJobId(newJobId);
                fetchResults(newJobId);
              }}
              className="ui-select cursor-pointer !h-7 !py-0.5 !text-xs !pr-3 min-w-[220px]"
            >
              {availableJobs.map((j, idx) => {
                const dateStr = j.created_at ? new Date(j.created_at).toLocaleString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                  hour12: true,
                }) : 'Unknown date';
                const effectiveStatus = (j.status === 'FAILED' && j.student_count > 0) ? 'PARTIAL' : j.status;
                return (
                  <option key={j.id} value={j.id}>
                    Job #{j.id} — {dateStr} ({j.student_count} students, {effectiveStatus}) {idx === 0 ? '★ Latest' : ''}
                  </option>
                );
              })}
            </StyledSelect>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="ui-badge-pill !py-0.5 !px-2 font-mono text-[10px]">
              {availableJobs.length} {availableJobs.length === 1 ? 'batch job' : 'batch jobs'} recorded
            </span>
            <button
              type="button"
              onClick={() => {
                fetchJobs();
                fetchResults(selectedJobId ?? undefined);
              }}
              className="ui-btn-secondary-sm !h-7 !px-2 cursor-pointer"
              title="Refresh job list & results"
            >
              <RefreshCw className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}

      {/* ── 1. Filter Bar & Share Task Action (ui-card-compact) ──────────────── */}
      <div className="ui-card-compact !py-1 !px-2.5 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
        <div className="ui-tab-bar-in !p-0.5 !flex-nowrap max-w-full overflow-x-auto scrollbar-thin">
          {/* All */}
          <button
            type="button"
            onClick={() => setActiveFilter('ALL')}
            className={`ui-tab-pill !px-2.5 !py-1 !text-[11px] cursor-pointer ${activeFilter === 'ALL' ? 'ui-tab-pill-active' : 'ui-tab-pill-idle'
              }`}
          >
            <span>All</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${activeFilter === 'ALL'
                  ? 'bg-white/20 !text-white'
                  : 'bg-[#E8EBFE] !text-[#281EFC]'
                }`}
            >
              {filterCounts.ALL}
            </span>
          </button>

          {/* Flagged / Mismatch — only when subsection marks sum != paper total */}
          {filterCounts.FLAGGED > 0 && (
            <button
              type="button"
              onClick={() => setActiveFilter('FLAGGED')}
              className={`ui-tab-pill !px-3 !py-1.5 cursor-pointer ${activeFilter === 'FLAGGED' ? '!bg-amber-500 !text-white shadow-sm' : 'ui-tab-pill-idle'
                }`}
              title="Students where sum of subsection marks does not equal total paper mark"
            >
              <AlertTriangle className={`w-3.5 h-3.5 ${activeFilter === 'FLAGGED' ? 'text-white' : 'text-amber-500'}`} />
              <span>Flagged</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${activeFilter === 'FLAGGED'
                    ? 'bg-white/20 !text-white'
                    : 'bg-amber-100 !text-amber-800'
                  }`}
              >
                {filterCounts.FLAGGED}
              </span>
            </button>
          )}

          {/* Pending */}
          <button
            type="button"
            onClick={() => setActiveFilter('PENDING')}
            className={`ui-tab-pill !px-3 !py-1.5 cursor-pointer ${activeFilter === 'PENDING' ? 'ui-tab-pill-active' : 'ui-tab-pill-idle'
              }`}
            title="Mapped students awaiting review"
          >
            <span>Pending</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${activeFilter === 'PENDING'
                  ? 'bg-white/20 !text-white'
                  : 'bg-[#E8EBFE] !text-[#281EFC]'
                }`}
            >
              {filterCounts.PENDING}
            </span>
          </button>

          {/* Confirmed */}
          <button
            type="button"
            onClick={() => setActiveFilter('CONFIRMED')}
            className={`ui-tab-pill !px-3 !py-1.5 cursor-pointer ${activeFilter === 'CONFIRMED' ? '!bg-emerald-600 !text-white shadow-sm' : 'ui-tab-pill-idle'
              }`}
          >
            <span>Confirmed</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${activeFilter === 'CONFIRMED'
                  ? 'bg-white/20 !text-white'
                  : 'bg-emerald-100 !text-emerald-700'
                }`}
            >
              {filterCounts.CONFIRMED}
            </span>
          </button>

          {/* Unmapped (if any) */}
          {filterCounts.UNMAPPED > 0 && (
            <button
              type="button"
              onClick={() => setActiveFilter('UNMAPPED')}
              className={`ui-tab-pill !px-3 !py-1.5 cursor-pointer ${activeFilter === 'UNMAPPED' ? 'ui-tab-pill-active' : 'ui-tab-pill-idle'
                }`}
            >
              <span>Unmapped</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${activeFilter === 'UNMAPPED'
                    ? 'bg-white/20 !text-white'
                    : 'bg-[#E8EBFE] !text-[#281EFC]'
                  }`}
              >
                {filterCounts.UNMAPPED}
              </span>
            </button>
          )}
        </div>

        {/* Share Button, Delete Job & Search */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="ui-search-wrap w-48">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search student or reg no..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="ui-search-input !h-7 !text-[11px] !pl-8"
            />
          </div>

          <button
            type="button"
            onClick={handleShareTask}
            className="ui-btn-secondary-sm !h-7 !px-2.5 !text-[11px] cursor-pointer"
          >
            <Share2 className="h-3 w-3" />
            <span>Share</span>
          </button>

          {results?.job_id && (
            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-xl text-[11px] font-semibold border border-rose-200 dark:border-rose-900/60 bg-rose-50/80 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition shadow-2xs cursor-pointer"
              title="Delete this extraction job and all associated files"
            >
              <Trash2 className="h-3 w-3 text-rose-500" />
              <span>Delete Job</span>
            </button>
          )}
        </div>
      </div>

      {/* ── 2. Compact Horizontal Student Cards Rail ────────────────────── */}
      <div className="relative flex items-center flex-shrink-0 group">
        {/* Left Scroll Button */}
        <button
          type="button"
          onClick={() => scrollRail('left')}
          title="Scroll Left"
          className="absolute -left-1.5 z-10 p-1 rounded-full bg-white dark:bg-gray-800 border border-[#eceffb] dark:border-gray-700 shadow-sm text-slate-500 hover:text-[#003d8e] hover:border-indigo-300 transition cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        {/* Horizontal Scroll Area */}
        <div
          ref={studentRailRef}
          className="w-full flex items-center space-x-2 overflow-x-auto py-0.5 px-1 scroll-smooth no-scrollbar"
          style={{ scrollbarWidth: 'none' }}
        >
          {filteredStudents.length === 0 ? (
            <div className="ui-subcard w-full py-2 text-center text-xs text-slate-400">
              No students match the selected filter.
            </div>
          ) : (
            paginatedStudents.map(student => {
              const isSelected = selectedStudent?.student_marks_id === student.student_marks_id;
              const isConfirmed = student.is_locked || student.verification_status === 'VERIFIED';
              const isUnmapped = !student.student_id || student.mapping_status === 'UNMAPPED' || student.mapping_status === 'NO_STUDENT_FOUND' || student.mapping_status === 'UNDETECTED_STUDENT_MARK';
              // Mark the extracted paper in yellow ONLY if Part A + Part B + ... + Part N != total paper mark detected!
              const isPaperMismatch = !isConfirmed && hasPaperTotalMismatch(student);

              return (
                <button
                  type="button"
                  key={student.student_marks_id}
                  onClick={() => {
                    setSelectedStudent(student);
                    setHasUnsavedChanges(false);
                    if (student.source_pages && student.source_pages.length > 0) {
                      setActivePage(student.source_pages[0]);
                    }
                  }}
                  className={`ui-subcard w-44 shrink-0 !px-2.5 !py-1.5 !rounded-lg cursor-pointer text-left transition-all duration-150 relative ${isSelected
                    ? '!border-[#003d8e] !bg-indigo-50/40 dark:!bg-indigo-950/30 ring-1 ring-[#003d8e]/25 shadow-sm'
                    : isPaperMismatch
                      ? '!border-amber-400 !bg-amber-50/70 dark:!bg-amber-950/30 hover:!border-amber-500'
                      : isUnmapped
                        ? '!border-indigo-200 !bg-indigo-50/20 dark:!bg-indigo-950/15 hover:!border-indigo-300'
                        : 'hover:!border-indigo-300 dark:hover:!border-indigo-700'
                    }`}
                >
                  {/* Line 1: Student Name + Marks */}
                  <div className="flex items-center justify-between gap-1.5">
                    <span className={`font-bold text-[11px] truncate ${isUnmapped ? 'text-indigo-900 dark:text-indigo-200' : 'text-slate-900 dark:text-white'}`}>
                      {student.student_name || (isUnmapped ? 'Unmapped Sheet' : 'Unknown Student')}
                    </span>
                    <span className={`text-[11px] font-black font-mono shrink-0 ${isSelected ? 'text-[#003d8e] dark:text-indigo-300' : 'text-slate-900 dark:text-white'}`}>
                      {student.final_total_mark !== undefined ? student.final_total_mark : '-'}/{student.actual_max_mark || 50}
                    </span>
                  </div>

                  {/* Line 2: Register Number + Status Pill */}
                  <div className="flex items-center justify-between gap-1 mt-0.5">
                    <span className="text-[10px] text-slate-400 font-mono truncate">
                      {student.actual_reg_number || student.register_number || 'No reg no'}
                    </span>

                    {isConfirmed ? (
                      <span className="ui-badge-success !text-[9px] !py-0 !px-1.5 shrink-0">
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        Confirmed
                      </span>
                    ) : isUnmapped ? (
                      <span className="ui-badge-purple !text-[9px] !py-0 !px-1.5 shrink-0">
                        <UserPlus className="h-2.5 w-2.5" />
                        Unmapped
                      </span>
                    ) : isPaperMismatch ? (
                      <span className="ui-badge-warning !text-[9px] !py-0 !px-1.5 shrink-0">
                        <AlertTriangle className="h-2.5 w-2.5" />
                        Mismatch
                      </span>
                    ) : (
                      <span className="ui-badge-code !text-[9px] !py-0 !px-1.5 !text-slate-600 !bg-slate-100 !border-slate-200 shrink-0">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                        Pending
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right Scroll Button */}
        <button
          type="button"
          onClick={() => scrollRail('right')}
          title="Scroll Right"
          className="absolute -right-1.5 z-10 p-1 rounded-full bg-white dark:bg-gray-800 border border-[#eceffb] dark:border-gray-700 shadow-sm text-slate-500 hover:text-[#003d8e] hover:border-indigo-300 transition cursor-pointer"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Student Cards Rail Pagination Controls */}
      {filteredStudents.length > STUDENTS_PER_PAGE && (
        <div className="flex items-center justify-between px-2 text-xs text-slate-500 flex-shrink-0">
          <span className="text-[11px] font-medium">
            Showing {studentPageIndex * STUDENTS_PER_PAGE + 1}–
            {Math.min((studentPageIndex + 1) * STUDENTS_PER_PAGE, filteredStudents.length)} of {filteredStudents.length} students
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={studentPageIndex === 0}
              onClick={() => setStudentPageIndex(p => Math.max(0, p - 1))}
              className="ui-btn-secondary-sm disabled:opacity-40"
            >
              Prev
            </button>
            <span className="font-mono text-[11px] px-2 text-slate-500">
              Page {studentPageIndex + 1} of {totalStudentPages}
            </span>
            <button
              type="button"
              disabled={studentPageIndex >= totalStudentPages - 1}
              onClick={() => setStudentPageIndex(p => Math.min(totalStudentPages - 1, p + 1))}
              className="ui-btn-secondary-sm disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* ── 3. Main Workspace Layout (2 Columns: Left = Document, Right = Verification, tall viewport-filling height) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 h-[calc(100vh-96px)] min-h-[680px]">

        {/* ── Left Column: Physical Answer Script Viewer (Dark Canvas) ─────── */}
        <div className="lg:col-span-6 xl:col-span-6 bg-gray-950 rounded-xl border border-gray-800 shadow-sm flex flex-col overflow-hidden h-full min-h-0">

          {/* Canvas Top Bar */}
          <div className="px-3 py-1.5 bg-gray-900/90 backdrop-blur-md border-b border-gray-800 flex items-center justify-between text-xs text-gray-300 flex-shrink-0">
            {/* File info */}
            <div className="flex items-center space-x-2 truncate">
              <FileText className="h-4 w-4 text-violet-400 flex-shrink-0" />
              <span className="font-mono text-[11px] text-gray-200 truncate max-w-[200px]">
                {selectedStudent?.actual_reg_number ? `Ans_${selectedStudent.actual_reg_number}.pdf` : 'Physical Answer Script'}
              </span>
            </div>

            {/* Page switcher (Center) */}
            {selectedStudent && selectedStudent.source_pages && selectedStudent.source_pages.length > 0 && (
              <div className="flex items-center space-x-2 bg-gray-800 px-2 py-0.5 rounded-lg border border-gray-700 text-[11px]">
                <button
                  type="button"
                  disabled={selectedStudent.source_pages.indexOf(activePage) <= 0}
                  onClick={() => {
                    const idx = selectedStudent.source_pages.indexOf(activePage);
                    if (idx > 0) setActivePage(selectedStudent.source_pages[idx - 1]);
                  }}
                  className="hover:text-white disabled:opacity-30 disabled:hover:text-gray-300 cursor-pointer"
                >
                  <ChevronLeft className="h-3 w-3" />
                </button>
                <span>
                  Page {selectedStudent.source_pages.indexOf(activePage) >= 0 ? selectedStudent.source_pages.indexOf(activePage) + 1 : 1} of {selectedStudent.source_pages.length} (Sheet p.{activePage})
                </span>
                <button
                  type="button"
                  disabled={selectedStudent.source_pages.indexOf(activePage) >= selectedStudent.source_pages.length - 1}
                  onClick={() => {
                    const idx = selectedStudent.source_pages.indexOf(activePage);
                    if (idx >= 0 && idx < selectedStudent.source_pages.length - 1) setActivePage(selectedStudent.source_pages[idx + 1]);
                  }}
                  className="hover:text-white disabled:opacity-30 disabled:hover:text-gray-300 cursor-pointer"
                >
                  <ChevronRight className="h-3 w-3" />
                </button>
              </div>
            )}

            {/* View Controls (Right) */}
            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                onClick={() => setFitMode(m => m === 'width' ? 'page' : 'width')}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition ${fitMode === 'width' ? 'bg-violet-600 text-white' : 'text-gray-400 hover:text-white'
                  }`}
                title={fitMode === 'width' ? "Switch to Fit Page" : "Switch to Fit Width"}
              >
                {fitMode === 'width' ? 'Fit Width' : 'Fit Box'}
              </button>

              <button
                type="button"
                onClick={() => setZoomLevel(z => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
                className="p-1 hover:text-white text-gray-400 transition"
                title="Zoom Out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => { setZoomLevel(1); setFitMode('width'); setRotation(0); }}
                className="font-mono text-[11px] hover:text-white text-gray-300 px-1"
                title="Reset to 100%"
              >
                {Math.round(zoomLevel * 100)}%
              </button>

              <button
                type="button"
                onClick={() => setZoomLevel(z => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
                className="p-1 hover:text-white text-gray-400 transition"
                title="Zoom In"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setRotation(r => (r + 90) % 360)}
                className="p-1 hover:text-white text-gray-400 transition"
                title="Rotate 90°"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Canvas Scrollable Image Area */}
          <div
            ref={imageContainerRef}
            className="flex-1 overflow-y-auto overflow-x-auto bg-gray-950 p-4 relative"
            style={{ scrollBehavior: 'smooth' }}
          >
            {selectedStudent && results?.image_base_url ? (
              <div className="min-w-full flex flex-col items-center justify-start py-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={MarkExtractionService.resolvePageImageUrl(results.image_base_url, activePage)}
                  alt="Scanned Answer Script"
                  style={{
                    width: fitMode === 'width' ? `${Math.round(zoomLevel * 100)}%` : 'auto',
                    maxWidth: fitMode === 'width' ? (zoomLevel <= 1 ? '920px' : 'none') : 'none',
                    maxHeight: fitMode === 'page' ? '100%' : 'none',
                    transform: rotation ? `rotate(${rotation}deg)` : undefined,
                    transformOrigin: 'top center',
                  }}
                  className="h-auto object-contain bg-white rounded-lg shadow-2xl border border-gray-800 transition-all duration-100 mb-16"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/images/placeholder-document.svg';
                  }}
                />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-gray-500 py-24 h-full">
                <FileText className="h-12 w-12 mb-3 text-violet-400/30" />
                <p className="text-sm font-medium">Select a student card above to inspect answer script</p>
                <p className="text-xs text-gray-500 mt-1">Answer scripts are streamed directly from object storage</p>
              </div>
            )}
          </div>
        </div>

        {/* ── Right Column: Marks Verification & Student Details ──────────── */}
        <div className="lg:col-span-6 xl:col-span-6 ui-subcard !p-3 xl:!p-4 flex flex-col h-full min-h-0 overflow-hidden">
          {selectedStudent ? (
            <div className="flex-1 flex flex-col h-full min-h-0 overflow-hidden">

              {/* Student Header */}
              <div className="flex items-start justify-between pb-2.5 border-b border-slate-100 dark:border-gray-700/60 flex-shrink-0">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                      {selectedStudent.student_name || (isSelectedUnmapped ? 'Unmapped Answer Sheet' : 'Unknown Student')}
                    </h2>
                    {isSelectedUnmapped && (
                      <button
                        type="button"
                        onClick={() => setIsAssignModalOpen(true)}
                        className="ui-btn-primary-sm"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        <span>Assign Student</span>
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                    <span className="ui-badge-code">
                      {selectedStudent.actual_reg_number || 'No Register Number Mapped'}
                    </span>
                    {selectedStudent.is_locked ? (
                      <div className="flex items-center gap-1.5">
                        <span className="ui-badge-success !text-[10px]">
                          <Lock className="h-2.5 w-2.5" /> Verified &amp; Locked
                        </span>
                        <button
                          type="button"
                          onClick={handleUnlockStudent}
                          disabled={isUnlocking}
                          className="ui-badge-warning !text-[10px] hover:brightness-95 transition cursor-pointer"
                          title="Unlock marks to edit questions. Removes from final result until re-verified."
                        >
                          <Unlock className="w-2.5 h-2.5" />
                          <span>{isUnlocking ? "Unlocking..." : "Unlock to Edit"}</span>
                        </button>
                      </div>
                    ) : (
                      <span className="ui-badge-info !text-[10px]">
                        Editable Draft
                      </span>
                    )}
                  </div>
                </div>

                {/* Final Total Display */}
                <div className="text-right">
                  <div className="text-xl font-black text-slate-900 dark:text-white font-mono">
                    <span className="text-[#003d8e] dark:text-indigo-400">{selectedStudent.final_total_mark}</span>
                    <span className="text-slate-400 text-sm font-bold"> / {selectedStudent.actual_max_mark || 50}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 font-medium">
                    Final Total Mark
                  </div>
                </div>
              </div>

              {/* Scrollable Verification Body */}
              <div ref={marksTableContainerRef} className="flex-1 overflow-y-auto py-3 space-y-4 pr-1">

                {/* Unmapped Student Notice Banner */}
                {isSelectedUnmapped && (
                  <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/60 flex items-center justify-between gap-3">
                    <div className="flex items-center space-x-2.5">
                      <span className="ui-icon-badge ui-icon-badge-indigo !h-8 !w-8 !rounded-lg shrink-0">
                        <UserPlus className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="text-xs font-bold text-indigo-950 dark:text-indigo-200">
                          Student Not Identified Yet
                        </div>
                        <div className="text-[11px] text-indigo-700 dark:text-indigo-300">
                          This evaluated answer sheet could not be automatically matched to an enrolled student.
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsAssignModalOpen(true)}
                      className="ui-btn-primary-sm shrink-0"
                    >
                      Assign Student
                    </button>
                  </div>
                )}

                {/* ── Total Needs Review / Mismatch Alert Box ──────────────── */}
                {selectedStudent.total_mismatch_flag && (
                  <div className="p-4 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 space-y-3">
                    <div className="flex items-start space-x-2.5">
                      <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-wider text-amber-800 dark:text-amber-300">
                          TOTAL NEEDS REVIEW
                        </h4>
                        <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5">
                          The total written on the paper is <strong>{selectedStudent.paper_total_entered}</strong>, but the question marks add up to <strong>{calculatedSum}</strong>.
                        </p>
                      </div>
                    </div>

                    {/* Radio Options */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {selectedStudent.paper_total_entered !== undefined && (
                        <button
                          type="button"
                          onClick={() => handleDecisionChange('paper')}
                          className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${mismatchDecision === 'paper'
                            ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                            : 'bg-white dark:bg-gray-800 text-amber-800 dark:text-amber-300 border-amber-300 hover:bg-amber-100'
                            }`}
                        >
                          <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${mismatchDecision === 'paper' ? 'border-white' : 'border-amber-500'}`}>
                            {mismatchDecision === 'paper' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </div>
                          <span className={mismatchDecision === 'paper' ? '!text-white' : '!text-amber-800 dark:!text-amber-300'}>
                            Keep Paper Total — {selectedStudent.paper_total_entered}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDecisionChange('calculated')}
                        className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${mismatchDecision === 'calculated'
                          ? 'bg-[#015fc6] text-white border-[#003d8e] shadow-xs'
                          : 'bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 border-gray-300 hover:bg-gray-50'
                          }`}
                      >
                        <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${mismatchDecision === 'calculated' ? 'border-white' : 'border-gray-400'}`}>
                          {mismatchDecision === 'calculated' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </div>
                        <span className={mismatchDecision === 'calculated' ? '!text-white' : '!text-slate-800 dark:!text-gray-200'}>
                          Use Question Total — {calculatedSum}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsCustomTotalEditing(true);
                          setCustomTotalValue(String(selectedStudent.final_total_mark));
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 transition"
                      >
                        Edit Final Total
                      </button>
                    </div>

                    {/* Inline Custom Total Input */}
                    {isCustomTotalEditing && (
                      <div className="flex items-center gap-2 pt-2 border-t border-amber-200/60">
                        <span className="text-xs text-amber-800 font-semibold">Custom Total:</span>
                        <input
                          type="number"
                          step="0.5"
                          value={customTotalValue}
                          onChange={(e) => setCustomTotalValue(e.target.value)}
                          className="w-20 px-2 py-1 text-xs font-bold rounded border border-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                        <button
                          type="button"
                          onClick={handleCustomTotalSave}
                          className="px-3 py-1 rounded bg-amber-600 text-white text-xs font-bold hover:bg-amber-700"
                        >
                          Apply
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsCustomTotalEditing(false)}
                          className="text-xs text-gray-500 hover:text-gray-800"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* ── Subsection Totals Banner (Part A, Part B, Grand Total) ── */}
                {subsectionTotals.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-[#fff] dark:bg-indigo-950/20 border border-[#eceffb] dark:border-indigo-900/40">
                    <div className="text-[11px] font-bold text-slate-700 dark:text-indigo-200 mr-1 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#003d8e] dark:text-indigo-400" />
                      <span>Subsections:</span>
                    </div>
                    {subsectionTotals.map((sec) => (
                      <div
                        key={sec.section}
                        className="ui-subcard !px-3 !py-1.5 flex items-center gap-1.5 text-xs"
                      >
                        <span className="font-semibold text-slate-600 dark:text-gray-300">{sec.section}:</span>
                        <span className="font-mono font-bold text-[#003d8e] dark:text-indigo-400">
                          {Math.round(sec.obtained * 100) / 100}
                        </span>
                        <span className="text-slate-400 text-[10px] font-mono">/ {sec.max}</span>
                      </div>
                    ))}
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#003d8e] to-[#6E33F9] !text-white text-xs font-bold shadow-sm ml-auto">
                      <span className="!text-white font-semibold">Grand Total:</span>
                      <span className="font-mono font-black !text-white">{selectedStudent.final_total_mark}</span>
                      <span className="!text-indigo-200 text-[10px] font-mono">/ {selectedStudent.actual_max_mark || 50}</span>
                    </div>
                  </div>
                )}

                {/* ── Course Outcome (CO) Attainment Banner — READ-ONLY, auto-calculated ── */}
                {Object.keys(liveCoMarks).length > 0 && (
                  <div className="ui-card !p-3.5 space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-800 dark:text-emerald-200 flex items-center gap-1.5">
                        <span className="ui-icon-badge !h-6 !w-6">
                          <Layers className="w-3.5 h-3.5 text-[#003d8e] dark:text-indigo-400" />
                        </span>
                        <span>Course Outcome (CO) Attainment</span>
                        <span className="ui-badge-success !text-[9px] !py-0.5 ml-1">
                          Auto-calculated
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                        Aligned with Template ({Object.entries(coDist).map(([k, v]) => `${k}=${v}`).join(', ')})
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {Object.entries(liveCoMarks).map(([co, data], idx) => {
                        const theme = CO_CARD_THEMES[idx % CO_CARD_THEMES.length];
                        const isHigh = data.percentage >= 60;
                        return (
                          <div
                            key={co}
                            className={`stat-card ${theme.cardClass} relative overflow-hidden !min-h-0 !flex-col !items-stretch !justify-between !gap-2 !p-3 shadow-xs transition hover:shadow-md`}
                          >
                            <div className="flex items-center justify-between">
                              <span className={`font-mono text-xs font-extrabold ${theme.accentText} dark:text-white`}>
                                {co}
                              </span>
                              <span
                                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border bg-white/95 font-mono shadow-2xs ${isHigh
                                    ? 'border-emerald-200 text-emerald-700 dark:bg-emerald-950/60 dark:border-emerald-800 dark:text-emerald-300'
                                    : 'border-amber-200 text-amber-700 dark:bg-amber-950/60 dark:border-amber-800 dark:text-amber-300'
                                  }`}
                              >
                                {data.percentage}%
                              </span>
                            </div>
                            {/* Progress bar */}
                            <div className="w-full h-2 bg-white/85 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{
                                  width: `${Math.min(100, data.percentage)}%`,
                                  backgroundColor: theme.progressColor,
                                }}
                              />
                            </div>
                            <div className="flex items-baseline justify-between font-mono text-xs pt-0.5">
                              <div>
                                <span className="text-sm font-black text-slate-900 dark:text-white">{data.obtained}</span>
                                <span className="text-slate-600 dark:text-slate-400 font-semibold"> / {data.max_mark}</span>
                              </div>
                              <span className="text-[10px] font-sans font-medium text-slate-500 dark:text-slate-400">
                                Marks
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* ── Marks Verification Table ─────────────────────────────── */}
                <div className="space-y-2">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <h4 className="section-ti !text-xs uppercase tracking-wider">
                        MARKS VERIFICATION
                      </h4>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        System Read = mark extracted from the evaluated answer sheet. Final Mark = mark confirmed by the instructor.
                      </p>
                    </div>
                  </div>

                  {/* Table Structure */}
                  <div className="ui-subcard !p-0 overflow-hidden">
                    <div className="overflow-x-auto scrollbar-thin">
                      <table className="ui-table !mt-0 min-w-[660px] text-left">
                        <thead>
                          <tr>
                            <th className="whitespace-nowrap">QUESTION</th>
                            <th className="whitespace-nowrap text-center">CO</th>
                            <th className="whitespace-nowrap text-center">MAX MARK</th>
                            <th className="whitespace-nowrap text-center">SYSTEM READ</th>
                            <th className="whitespace-nowrap text-center">FINAL MARK</th>
                            <th className="whitespace-nowrap text-center">CONF.</th>
                            <th className="whitespace-nowrap text-right">STATUS</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedStudent.marks && selectedStudent.marks.length > 0 ? (
                            selectedStudent.marks
                              .filter(isIndividualQuestionMark)
                              .map((mark) => {
                                const qNum = parseInt(mark.question_key.replace(/\D/g, '') || '0', 10);

                                const isMarkVerified = mark.status === 'VERIFIED';
                                const sectionLabel = mark.section_name || (qNum <= 10 ? 'Part A' : 'Part B');
                                const coBadge = mark.target_co || (qNum <= 5 || qNum === 11 || qNum === 12 ? 'CO1' : (qNum <= 10 || qNum === 13 || qNum === 14 ? 'CO2' : 'CO3'));
                                const isLowConfidence = lowConfidenceQuestionKeys.has(mark.question_key);
                                const confidenceVal = mark.confidence ?? null;
                                const confidencePct = confidenceVal !== null ? Math.round(confidenceVal * 100) : null;

                                return (
                                  <tr
                                    key={mark.question_key}
                                    className={`transition ${isLowConfidence
                                      ? 'bg-yellow-50/90 dark:bg-yellow-950/30 border-l-2 border-yellow-400'
                                      : 'hover:bg-gray-50/60 dark:hover:bg-gray-750/50'
                                      }`}
                                  >
                                    <td className="py-2 px-3 font-bold text-gray-900 dark:text-white">
                                      <div className="flex items-center gap-1.5">
                                        {isLowConfidence && (
                                          <span title="AI confidence is low (< 70%) — please review mark carefully">
                                            <AlertTriangle className="w-3.5 h-3.5 text-yellow-500 shrink-0" />
                                          </span>
                                        )}
                                        {mark.question_key} <span className="font-normal text-gray-400 text-[11px]">({sectionLabel})</span>
                                      </div>
                                    </td>
                                    <td className="py-2 px-2 text-center">
                                      <span className="px-2 py-0.5 text-[10px] font-bold rounded-md bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 font-mono">
                                        {coBadge}
                                      </span>
                                    </td>
                                    <td className="py-2 px-3 text-center font-medium text-gray-500 dark:text-gray-400">
                                      {mark.max_marks_assigned}
                                    </td>
                                    <td className="py-2 px-3 text-center font-bold text-gray-700 dark:text-gray-300">
                                      {mark.system_read ?? '-'}
                                    </td>
                                    <td className="py-2 px-3 text-center">
                                      <input
                                        type="number"
                                        min={0}
                                        max={mark.max_marks_assigned}
                                        step={0.5}
                                        value={mark.final_mark ?? ''}
                                        onChange={(e) => handleMarkChange(mark.question_key, parseFloat(e.target.value))}
                                        disabled={selectedStudent.is_locked}
                                        className={`w-16 h-7 text-center font-bold text-xs rounded-lg border focus:ring-2 focus:ring-violet-500 focus:outline-none transition shadow-2xs ${isLowConfidence
                                          ? 'border-yellow-400 bg-yellow-50 dark:bg-yellow-950/40 text-yellow-900 dark:text-yellow-200'
                                          : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white'
                                          }`}
                                      />
                                    </td>
                                    <td className="py-2 px-2 text-center">
                                      {confidencePct !== null ? (
                                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded font-mono ${confidencePct >= 85
                                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                                          : confidencePct >= 70
                                            ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300'
                                            : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
                                          }`}>
                                          {confidencePct}%
                                        </span>
                                      ) : (
                                        <span className="text-gray-300 text-[10px]">—</span>
                                      )}
                                    </td>
                                    <td className="py-2 px-3 text-right">
                                      <button
                                        type="button"
                                        title={selectedStudent.is_locked ? 'Locked — cannot change status' : (isMarkVerified ? 'Click to mark as Needs Review' : 'Click to mark as Verified')}
                                        disabled={selectedStudent.is_locked}
                                        onClick={() => handleMarkStatusToggle(mark.question_key)}
                                        className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border transition cursor-pointer select-none ${isMarkVerified
                                          ? 'text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                                          : 'text-amber-700 bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 hover:bg-amber-100'
                                          } disabled:cursor-default disabled:opacity-60`}
                                      >
                                        {isMarkVerified ? (
                                          <><Check className="h-2.5 w-2.5 stroke-[2.5]" /> Verified</>
                                        ) : (
                                          <>Needs Review</>
                                        )}
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })
                          ) : (
                            <tr>
                              <td colSpan={7} className="py-6 text-center text-gray-400 text-xs">
                                No question marks found.
                              </td>
                            </tr>
                          )}
                        </tbody>
                        {/* Total Footer Row */}
                        <tfoot className="bg-[#d3f4ff]/70 dark:bg-gray-750 font-bold border-t border-indigo-100 dark:border-gray-700">
                          <tr>
                            <td className="py-2.5 px-3 text-slate-900 dark:text-white">Total</td>
                            <td className="py-2.5 px-2 text-center text-slate-400 text-[10px]">—</td>
                            <td className="py-2.5 px-3 text-center text-slate-500 font-mono">{maxMarkSum}</td>
                            <td className="py-2.5 px-3 text-center text-slate-700 dark:text-gray-300 font-mono">{systemReadSum}</td>
                            <td className="py-2.5 px-3 text-center text-[#003d8e] dark:text-indigo-400 font-black text-sm font-mono">
                              {selectedStudent.final_total_mark}
                            </td>
                            <td className="py-2.5 px-2 text-center text-slate-400 text-[10px]">—</td>
                            <td className="py-2.5 px-3 text-right text-slate-900 dark:text-white font-mono">
                              {selectedStudent.final_total_mark} / {selectedStudent.actual_max_mark || 50}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Anomaly / Confidence Summary Banner */}
                {lowConfidenceQuestionKeys.size > 0 ? (
                  <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-yellow-950/30 border border-amber-200 dark:border-yellow-800/60 flex items-start gap-2.5 text-xs text-amber-900 dark:text-yellow-300">
                    <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-yellow-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">{lowConfidenceQuestionKeys.size} mark section{lowConfidenceQuestionKeys.size > 1 ? 's' : ''} highlighted in yellow.</span>
                      {' '}The AI returned low confidence (&lt; 70%) on these questions. Please verify against the physical answer script before confirming.
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/40 flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>All extracted marks have high AI confidence (&ge; 70%).</span>
                  </div>
                )}
              </div>

              {/* ── Footer: Action Buttons ─────────────────────────────────── */}
              <div className="pt-3 border-t border-slate-100 dark:border-gray-700/80 flex items-center justify-between gap-3 flex-shrink-0 flex-wrap">
                <div className="flex items-center">
                  {hasUnsavedChanges && (
                    <span className="ui-badge-warning !px-3 !py-1.5 !rounded-lg animate-pulse">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      Unsaved edits — save first to enable Confirm &amp; Lock.
                    </span>
                  )}
                  {selectedStudent.is_locked && (
                    <span className="ui-badge-success !px-3 !py-1.5 !rounded-lg">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      Marks confirmed and locked.
                    </span>
                  )}
                  {!hasUnsavedChanges && !selectedStudent.is_locked && lowConfidenceQuestionKeys.size > 0 && (
                    <span className="ui-badge-warning !px-3 !py-1.5 !rounded-lg">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      {lowConfidenceQuestionKeys.size} question{lowConfidenceQuestionKeys.size > 1 ? 's' : ''} have low confidence (&lt; 70%).
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {selectedStudent.is_locked ? (
                    <button
                      type="button"
                      onClick={handleUnlockStudent}
                      disabled={isUnlocking}
                      className="ui-btn-warning cursor-pointer"
                    >
                      {isUnlocking ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Unlock className="h-3.5 w-3.5" />
                      )}
                      <span>{isUnlocking ? "Unlocking..." : "Unlock to Edit Marks"}</span>
                    </button>
                  ) : (
                    <>
                      {/* Save Changes */}
                      <button
                        type="button"
                        onClick={handleUpdateMarks}
                        disabled={isUpdating || isVerifying || !hasUnsavedChanges}
                        className="ui-btn-secondary disabled:opacity-40 disabled:cursor-not-allowed"
                        title={!hasUnsavedChanges ? 'No unsaved changes' : 'Save current mark edits'}
                      >
                        {isUpdating ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#003d8e]" />
                        ) : (
                          <Save className="h-3.5 w-3.5 text-[#003d8e]" />
                        )}
                        <span>{isUpdating ? "Saving..." : "Save Changes"}</span>
                      </button>

                      {/* Confirm & Lock */}
                      <button
                        type="button"
                        onClick={handleVerifyAndLock}
                        disabled={isUpdating || isVerifying || hasUnsavedChanges}
                        title={
                          hasUnsavedChanges
                            ? "Save changes first before confirming"
                            : "Confirm and lock student marks"
                        }
                        className="ui-btn-success disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isVerifying ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                        ) : (
                          <ShieldCheck className="h-3.5 w-3.5 text-white" />
                        )}
                        <span>{isVerifying ? "Confirming..." : "Confirm & Lock"}</span>
                      </button>
                    </>
                  )}

                  {/* Next / Previous student quick navigation */}
                  <div className="flex items-center gap-1.5 border-l border-[#DDE3FA] dark:border-slate-700 pl-3">
                    <button
                      type="button"
                      onClick={handleGoToPrevStudent}
                      disabled={currentStudentIndex <= 0}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#DDE3FA] bg-white text-slate-600 shadow-2xs transition hover:bg-[#d3f4ff] hover:text-[#003d8e] disabled:opacity-40 disabled:cursor-not-allowed dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
                      title="Previous Student"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="ui-badge-neutral !rounded-full !px-2.5 !py-1 font-mono text-[11px] font-bold">
                      {currentStudentIndex + 1} / {filteredStudents.length}
                    </span>
                    <button
                      type="button"
                      onClick={handleGoToNextStudent}
                      disabled={currentStudentIndex < 0 || currentStudentIndex >= filteredStudents.length - 1}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#DDE3FA] bg-white text-slate-600 shadow-2xs transition hover:bg-[#d3f4ff] hover:text-[#003d8e] disabled:opacity-40 disabled:cursor-not-allowed dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
                      title="Next Student"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="ui-empty-state h-full">
              <User className="h-12 w-12 mb-3 text-slate-300" />
              <p className="text-sm font-semibold text-slate-600">No Student Selected</p>
              <p className="text-xs text-slate-400 mt-1">Select a student card above to inspect and verify marks.</p>
            </div>
          )}
        </div>
      </div>

      {/* ── 4. Assign Student Modal (For Unmapped Answer Sheets) ─────────────── */}
      {isAssignModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 max-w-lg w-full p-5 shadow-2xl space-y-4">

            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-700">
              <div className="flex items-center space-x-2">
                <UserPlus className="h-5 w-5 text-violet-600" />
                <h3 className="text-base font-bold text-gray-900 dark:text-white">
                  Assign Student to Answer Sheet
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAssignModalOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded-lg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-gray-500">
              Match this scanned physical answer sheet to an enrolled student from the class roster.
            </p>

            {/* Search Box */}
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search by student name or register number..."
                value={assignSearch}
                onChange={(e) => setAssignSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-750 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            {/* Students List */}
            <div className="max-h-60 overflow-y-auto space-y-1.5 divide-y divide-gray-100 dark:divide-gray-700 border border-gray-100 dark:border-gray-700 rounded-xl p-1">
              {isLoadingEnrolled ? (
                <div className="py-8 text-center text-xs text-gray-400 flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-violet-600" />
                  <span>Loading enrolled students...</span>
                </div>
              ) : filteredEnrolledStudents.length === 0 ? (
                <div className="py-8 text-center text-xs text-gray-400">
                  No enrolled students match your search.
                </div>
              ) : (
                filteredEnrolledStudents.map((st: any) => (
                  <button
                    key={st.student_id || st.id || st.register_number}
                    type="button"
                    onClick={() => handleAssignStudent(st)}
                    disabled={isAssigning}
                    className="w-full p-2.5 rounded-lg flex items-center justify-between text-left hover:bg-violet-50/60 dark:hover:bg-violet-950/30 transition group"
                  >
                    <div>
                      <div className="text-xs font-bold text-gray-900 dark:text-white group-hover:text-violet-700">
                        {st.student_name || st.name}
                      </div>
                      <div className="text-[11px] font-mono text-gray-400 mt-0.5">
                        {st.register_number || st.reg_no}
                      </div>
                    </div>
                    <span className="text-xs font-bold text-violet-600 opacity-0 group-hover:opacity-100 transition">
                      Assign →
                    </span>
                  </button>
                ))
              )}
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAssignModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-100 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Job Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-gray-800 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 dark:border-gray-700 animate-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 text-red-600 dark:text-red-400 mb-4">
              <div className="p-3 bg-red-100 dark:bg-red-950/60 rounded-2xl">
                <Trash2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900 dark:text-white">Delete Extraction Job</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">Permanently delete job data & files</p>
              </div>
            </div>

            <p className="text-xs text-gray-600 dark:text-gray-300 mb-4 leading-relaxed">
              Are you sure you want to delete this extraction job? This action will permanently remove:
            </p>
            <ul className="text-xs text-gray-500 dark:text-gray-400 space-y-1.5 mb-6 list-disc list-inside bg-gray-50 dark:bg-gray-900/50 p-3.5 rounded-xl border border-gray-100 dark:border-gray-800">
              <li>All extracted student marks and confirmed marks for this job</li>
              <li>Uploaded answer sheet PDF files</li>
              <li>Rendered page images in cloud storage</li>
              <li>Extraction batch logs and audit records</li>
            </ul>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                disabled={isDeletingJob}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleScheduleDeleteJob}
                disabled={isDeletingJob}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 !text-white transition shadow-sm cursor-pointer"
              >
                {isDeletingJob ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                    <span className="!text-white">Deleting Job...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5 text-white" />
                    <span className="!text-white">Delete All Data & Files</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── 5-SECOND UNDO DELETION FLOATING TOAST ─────────────────────────── */}
      {pendingDeleteJobId && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-4 px-5 py-3.5 rounded-2xl bg-gray-900/95 dark:bg-black/95 !text-white shadow-2xl border border-gray-700 backdrop-blur-md animate-in slide-in-from-bottom-5">
          <div className="w-8 h-8 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold flex items-center gap-1.5">
              <span className="!text-white">Job #{pendingDeleteJobId} scheduled for deletion</span>
              <span className="!text-amber-400 font-mono">({undoSecondsRemaining}s)</span>
            </div>
            <p className="text-[11px] !text-gray-300">All student marks & answer sheets will be deleted.</p>
          </div>
          <button
            type="button"
            onClick={handleCancelUndoDelete}
            className="ui-btn-primary-sm ml-2"
          >
            UNDO
          </button>
        </div>
      )}
    </div>
  );
}
