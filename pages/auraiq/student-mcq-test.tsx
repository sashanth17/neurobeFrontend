import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { APP_NAME } from "@/utils/constant.utils";
import { useRouter } from "next/router";
import { useDispatch } from "react-redux";
import Head from "next/head";
import {
  Clock,
  Timer,
  ShieldAlert,
  AlertTriangle,
  CheckCircle,
  CheckCircle2,
  Send,
  ChevronRight,
  ChevronLeft,
  Wifi,
  WifiOff,
  Sparkles,
  Award,
  RotateCcw,
  XCircle,
  Lock,
  ArrowRight,
  Brain,
  MessageSquare,
  HelpCircle,
  Mic,
  MicOff,
  Play,
  Pause,
  Download,
  RefreshCw,
  Target,
  Flag,
  FileText,
  Check,
  X,
  Printer,
  Volume2,
  VolumeX,
  BookOpen,
} from "lucide-react";
import { setPageTitle } from "@/store/themeConfigSlice";
import { Success, Failure, getAuthUser } from "@/utils/function.utils";
import Models from "@/imports/models.import";
import PageHeader from "@/components/common-components/PageHeader";
import StatTabCard from "@/components/academic-setup/StatTabCard";
import VivaResultComponent from "@/components/viva_result_component";
import { loadKatex, renderMathInHtml } from "@/components/common-components/katexLoader";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface Question {
  question_id: string;
  question_string: string;
  options: string[];
  metadata?: Record<string, any>;
}

interface TestDetails {
  test_id: string;
  test_code?: string;
  title: string;
  unit_name?: string;
  topics?: string[];
  duration_minutes: number;
  max_tab_switches: number;
  randomize_questions?: boolean;
  randomize_options?: boolean;
  have_viva?: boolean;
  viva_threshold?: number;
  secure_code: string;
  status_label?: string;
}

interface VivaEvaluation {
  accuracy?: number;
  reasoning?: string;
}

interface VivaMessage {
  id: string;
  sender: "ai" | "user" | "system";
  text: string;
  timestamp: string;
  evaluation?: VivaEvaluation;
  timeTaken?: number;
}

interface TopicAnalysisItem {
  topic: string;
  understanding_level: "strong" | "moderate" | "weak" | string;
  depth: string;
  mcq_interview_consistency: string;
  feedback: string;
  knowledge_gaps: string[];
  misconceptions: string[];
  mcq_questions_asked?: number;
  mcq_questions_correct?: number;
}

interface ParsedVivaReport {
  session_metrics?: {
    total_questions_asked?: number;
    total_answered_correctly?: number;
    total_topics?: number;
    mcq_score_pct?: number;
  };
  assessment_summary?: {
    overall_understanding: "strong" | "moderate" | "weak" | string;
    summary: string;
    communication_skills?: {
      articulation?: string;
      confidence?: string;
    };
  };
  reasoning_profile?: {
    reasoning_depth?: string;
    summary?: string;
  };
  key_strengths?: string[];
  priority_improvement_areas?: string[];
  final_summary?: string;
  topic_analysis?: TopicAnalysisItem[];
}

type TestPhase = "enter_code" | "waiting_for_window" | "instructions" | "mcq_active" | "viva_active" | "completed";

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────

export default function StudentMCQTestPage() {
  const router = useRouter();
  const dispatch = useDispatch();

  // Test Lifecycle State
  const [phase, setPhase] = useState<TestPhase>("enter_code");
  const [passcode, setPasscode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [testDetails, setTestDetails] = useState<TestDetails | null>(null);
  const [studentEmail, setStudentEmail] = useState("");
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submittingAssessment, setSubmittingAssessment] = useState(false);
  const [submissionSuccess, setSubmissionSuccess] = useState(false);
  const [preWindowMsg, setPreWindowMsg] = useState("");
  const [preWindowSeconds, setPreWindowSeconds] = useState<number>(0);

  // Resolves the true student email synchronously from query, auth, or localStorage
  const getEffectiveEmail = useCallback(() => {
    if (typeof window === "undefined") return "";
    const qEmail = (router.query.email as string) || (router.query.student_email as string);
    if (qEmail && qEmail.trim()) return qEmail.trim().toLowerCase();
    const auth = getAuthUser();
    if (auth?.email && auth.email.trim()) return auth.email.trim().toLowerCase();
    try {
      const uStr = localStorage.getItem("user");
      if (uStr) {
        const u = JSON.parse(uStr);
        if (u?.email && String(u.email).trim()) return String(u.email).trim().toLowerCase();
      }
    } catch { }
    return "";
  }, [router.query]);

  // MCQ State
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Set<number>>(new Set());
  const [answerStatus, setAnswerStatus] = useState<Record<string, "saving" | "saved" | "cleared">>({});
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [warningModalOpen, setWarningModalOpen] = useState(false);
  const [warningMessage, setWarningMessage] = useState("");
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(1800); // 30 mins default
  const [wsConnected, setWsConnected] = useState(false);
  const [mcqPaletteFilter, setMcqPaletteFilter] = useState<"all" | "answered" | "unanswered" | "flagged">("all");

  // Viva Voice State (Aligned with sashanth17/McqEvaluvator)
  const [vivaConnected, setVivaConnected] = useState(false);
  const [vivaMessages, setVivaMessages] = useState<VivaMessage[]>([]);
  const [vivaInput, setVivaInput] = useState("");
  const [vivaTopic, setVivaTopic] = useState("");
  const [vivaStats, setVivaStats] = useState({ asked: 0, correct: 0 });
  const [vivaReport, setVivaReport] = useState<any>(null);
  const [vivaInterviewStarted, setVivaInterviewStarted] = useState(false);
  const [concludingViva, setConcludingViva] = useState(false);
  const [vivaContextPreparing, setVivaContextPreparing] = useState(false); // context job still running on ai-worker
  const [vivaContextError, setVivaContextError] = useState<string | null>(null); // hard/unrecoverable context error
  const [currentQuestionText, setCurrentQuestionText] = useState("");
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const [isMicOn, setIsMicOn] = useState(true);
  const [activeResponseTab, setActiveResponseTab] = useState<"type" | "speak">("speak");
  const [isRecordingSpeech, setIsRecordingSpeech] = useState(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);

  // Student Review & Post-Test Answer Key State
  const [studentReviewData, setStudentReviewData] = useState<any>(null);
  const [loadingStudentReview, setLoadingStudentReview] = useState(false);
  const [resultActiveTab, setResultActiveTab] = useState<"viva" | "mcq">("viva");

  const fetchStudentReview = useCallback(async () => {
    if (!testDetails?.test_id) return;
    const email = getEffectiveEmail();
    if (!email) return;

    setLoadingStudentReview(true);
    try {
      const data: any = await Models.mcq.get_student_test_review(testDetails.test_id, email);
      setStudentReviewData(data);
    } catch (err) {
      console.error("Failed to load student review:", err);
    } finally {
      setLoadingStudentReview(false);
    }
  }, [testDetails?.test_id, getEffectiveEmail]);

  useEffect(() => {
    loadKatex();
  }, []);

  useEffect(() => {
    if (phase === "completed" && testDetails?.test_id) {
      fetchStudentReview();
    }
  }, [phase, testDetails?.test_id, fetchStudentReview]);

  const correctCount = useMemo(() => {
    if (studentReviewData?.score_summary?.correct_count !== undefined) {
      return studentReviewData.score_summary.correct_count;
    }
    let count = 0;
    questions.forEach((q: any) => {
      const userAns = answers[q.question_id];
      const correctOpt = q.correct_answer || q.metadata?.correct_answer || q.metadata?.correct_option || q.metadata?.answer;
      if (userAns && correctOpt && String(userAns).trim().toLowerCase() === String(correctOpt).trim().toLowerCase()) {
        count++;
      }
    });
    return count;
  }, [questions, answers, studentReviewData]);

  // Timers State (Aligned with InterviewScreen.jsx)
  const [globalSecondsLeft, setGlobalSecondsLeft] = useState<number>(15 * 60); // 15 mins default
  const [questionSecondsLeft, setQuestionSecondsLeft] = useState<number>(45); // 45s per question
  const [autoSubmitSignal, setAutoSubmitSignal] = useState(0);



  // Sockets & Refs
  const mcqWsRef = useRef<WebSocket | null>(null);
  const vivaWsRef = useRef<WebSocket | null>(null);
  const vivaQuestionStartTimeRef = useRef<number | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const wantsRecordingRef = useRef<boolean>(false);
  const speechFinalRef = useRef<string>("");
  const stopCalledRef = useRef<boolean>(false);
  // Tracks how many times we auto-retried START_INTERVIEW while context was preparing
  const vivaContextRetryCountRef = useRef<number>(0);
  const vivaContextRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ─────────────────────────────────────────────────────────────────────────
  // Setup & Theme Styling
  // ─────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    dispatch(setPageTitle(`Proctored Assessment & AI Viva — ${APP_NAME}`));
    const resolvedEmail = getEffectiveEmail();
    if (resolvedEmail) {
      setStudentEmail(resolvedEmail);
    }

    // Ensure standard light theme styling for the test portal matching reference design
    const wasDark = document.body.classList.contains("dark");
    document.body.classList.remove("dark");
    document.documentElement.classList.remove("dark");

    return () => {
      if (wasDark) {
        document.body.classList.add("dark");
      }
    };
  }, [dispatch, getEffectiveEmail]);

  // Read code or test_id from URL query params
  useEffect(() => {
    if (router.isReady) {
      const codeFromUrl = router.query.code as string;
      const testIdFromUrl = router.query.test_id as string;
      const targetCode = codeFromUrl || testIdFromUrl;

      const emailNow = getEffectiveEmail();
      if (emailNow && emailNow !== studentEmail) {
        setStudentEmail(emailNow);
      }

      if (targetCode && phase === "enter_code") {
        setPasscode(targetCode);
        handleVerifyCode(targetCode, emailNow);
      }
    }
  }, [router.isReady, router.query, getEffectiveEmail]);

  // Auto-scroll chat
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [vivaMessages]);



  // ─────────────────────────────────────────────────────────────────────────
  // Strict Tab Switching & Focus Enforcement
  // ─────────────────────────────────────────────────────────────────────────
  const reportTabSwitch = useCallback(() => {
    if (phase !== "mcq_active" && phase !== "viva_active") return;
    if (mcqWsRef.current && mcqWsRef.current.readyState === WebSocket.OPEN) {
      mcqWsRef.current.send(
        JSON.stringify({
          action: "TAB_SWITCH",
          payload: { timestamp: new Date().toISOString() },
        })
      );
    }
  }, [phase]);

  useEffect(() => {
    if (phase !== "mcq_active") return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        reportTabSwitch();
        setWarningMessage("Warning: Navigating away from the assessment tab is strictly logged!");
        setWarningModalOpen(true);
      }
    };

    const handleWindowBlur = () => {
      reportTabSwitch();
      setWarningMessage("Application lost focus! Please keep this window active during the examination.");
      setWarningModalOpen(true);
    };

    const preventCopyPaste = (e: ClipboardEvent) => {
      e.preventDefault();
      Failure("Copy, paste, and cut operations are disabled during this assessment.");
    };

    const preventContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("copy", preventCopyPaste);
    document.addEventListener("cut", preventCopyPaste);
    document.addEventListener("paste", preventCopyPaste);
    document.addEventListener("contextmenu", preventContextMenu);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("copy", preventCopyPaste);
      document.removeEventListener("cut", preventCopyPaste);
      document.removeEventListener("paste", preventCopyPaste);
      document.removeEventListener("contextmenu", preventContextMenu);
    };
  }, [phase, reportTabSwitch]);

  // ─────────────────────────────────────────────────────────────────────────
  // Pre-Test Window Countdown Timer
  // ─────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (phase === "waiting_for_window" && preWindowSeconds > 0) {
      const timer = setInterval(() => {
        setPreWindowSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            handleVerifyCode();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [phase, preWindowSeconds]);

  // ─────────────────────────────────────────────────────────────────────────
  // MCQ Timer
  // ─────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (phase === "mcq_active" && secondsRemaining > 0) {
      const timer = setInterval(() => {
        setSecondsRemaining((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            handleFinishMcq(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [phase, secondsRemaining]);

  // ─────────────────────────────────────────────────────────────────────────
  // Viva Timers (Aligned with McqEvaluvator InterviewScreen.jsx)
  // ─────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "viva_active" || !vivaInterviewStarted) return;

    const timer = setInterval(() => {
      setGlobalSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          if (!stopCalledRef.current) {
            stopCalledRef.current = true;
            handleStopVivaInterview();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [phase, vivaInterviewStarted]);

  useEffect(() => {
    if (phase !== "viva_active" || !vivaInterviewStarted) return;

    const timer = setInterval(() => {
      setQuestionSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          if (!isSubmitting && !isTransitioning) {
            setAutoSubmitSignal((s) => s + 1);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [phase, vivaInterviewStarted, isSubmitting, isTransitioning]);

  useEffect(() => {
    if (autoSubmitSignal > 0 && phase === "viva_active" && vivaInterviewStarted) {
      const answerToSend = vivaInput.trim() || "No response provided within question time limit.";
      handleSendVivaAnswer(answerToSend);
    }
  }, [autoSubmitSignal]);

  // ─────────────────────────────────────────────────────────────────────────
  // Audio Speech Synthesis (TTS) & Recognition (STT)
  // ─────────────────────────────────────────────────────────────────────────
  const speakQuestion = useCallback((textToSpeak: string) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window && textToSpeak) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.rate = 0.95;
      utterance.pitch = 1.0;
      utteranceRef.current = utterance;
      utterance.onstart = () => {
        if (utteranceRef.current === utterance) setIsPlayingAudio(true);
      };
      utterance.onend = () => {
        if (utteranceRef.current === utterance) setIsPlayingAudio(false);
      };
      utterance.onerror = () => {
        if (utteranceRef.current === utterance) setIsPlayingAudio(false);
      };
      setIsPlayingAudio(true);
      setTimeout(() => {
        if (utteranceRef.current === utterance) {
          window.speechSynthesis.speak(utterance);
        }
      }, 40);
    }
  }, []);

  const toggleAudio = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      if (isPlayingAudio) {
        window.speechSynthesis.pause();
        setIsPlayingAudio(false);
      } else {
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
          setIsPlayingAudio(true);
        } else if (currentQuestionText) {
          speakQuestion(currentQuestionText);
        }
      }
    }
  };

  const replayAudio = () => {
    if (currentQuestionText) {
      speakQuestion(currentQuestionText);
    }
  };

  const stopSpeechRecording = useCallback(() => {
    wantsRecordingRef.current = false;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        try {
          recognitionRef.current.abort();
        } catch { }
      }
      recognitionRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }
    setIsRecordingSpeech(false);
  }, []);

  useEffect(() => {
    return () => {
      stopSpeechRecording();
    };
  }, [stopSpeechRecording]);

  const startMicStreamFallback = useCallback(async (noticeMsg: string) => {
    try {
      if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!wantsRecordingRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        micStreamRef.current = stream;
        setSpeechNotice(noticeMsg);
        setIsRecordingSpeech(true);
        return;
      }
    } catch (err: any) {
      wantsRecordingRef.current = false;
      setIsRecordingSpeech(false);
      Failure(
        err?.name === "NotAllowedError"
          ? "Microphone permission denied. Please allow mic access or use Type Response."
          : "No microphone detected. Please check your device or use Type Response."
      );
      return;
    }
    wantsRecordingRef.current = false;
    setIsRecordingSpeech(false);
    Failure("Voice input is unavailable in this browser. Please use Type Response.");
  }, []);

  const initSpeechRecognition = useCallback(() => {
    if (typeof window === "undefined") return null;
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return null;

    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";

    rec.onstart = () => {
      if (wantsRecordingRef.current) {
        setIsRecordingSpeech(true);
      }
    };

    rec.onresult = (event: any) => {
      let newlyFinalized = "";
      let interimTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const chunk = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) {
          newlyFinalized += ` ${chunk}`;
        } else {
          interimTranscript += ` ${chunk}`;
        }
      }

      if (newlyFinalized.trim()) {
        speechFinalRef.current = [speechFinalRef.current, newlyFinalized.trim()]
          .filter(Boolean)
          .join(" ");
      }

      const combined = [speechFinalRef.current, interimTranscript.trim()]
        .filter(Boolean)
        .join(" ");
      if (combined) {
        setVivaInput(combined);
      }
    };

    rec.onerror = (e: any) => {
      console.warn("Speech recognition notice:", e.error);
      if (!wantsRecordingRef.current) return;

      if (e.error === "no-speech") {
        // Keep listening continuously until student taps stop
        return;
      }
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        stopSpeechRecording();
        Failure("Microphone access denied. Please allow mic permission or use Type Response.");
        return;
      }
      if (e.error === "audio-capture") {
        stopSpeechRecording();
        Failure("No microphone detected. Please connect a mic or use Type Response.");
        return;
      }
      if (e.error === "network") {
        recognitionRef.current = null;
        startMicStreamFallback(
          "Microphone active, but live speech-to-text requires Chrome/Edge speech service. Switch to Type Response if text does not appear."
        );
        return;
      }
      stopSpeechRecording();
    };

    rec.onend = () => {
      if (wantsRecordingRef.current && recognitionRef.current === rec) {
        setTimeout(() => {
          if (!wantsRecordingRef.current) return;
          try {
            rec.start();
          } catch {
            stopSpeechRecording();
          }
        }, 120);
        return;
      }
      if (!micStreamRef.current) {
        setIsRecordingSpeech(false);
      }
    };

    return rec;
  }, [startMicStreamFallback, stopSpeechRecording]);

  const toggleSpeechRecording = () => {
    if (isRecordingSpeech || wantsRecordingRef.current) {
      stopSpeechRecording();
      return;
    }

    setSpeechNotice(null);
    setIsMicOn(true);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setIsPlayingAudio(false);
    }

    wantsRecordingRef.current = true;
    speechFinalRef.current = vivaInput.trim();

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch { }
      recognitionRef.current = null;
    }

    const rec = initSpeechRecognition();
    if (!rec) {
      startMicStreamFallback(
        "Microphone active, but live transcription is supported in Chrome or Edge. Use Type Response if needed."
      );
      return;
    }

    recognitionRef.current = rec;
    try {
      rec.start();
      setIsRecordingSpeech(true);
    } catch (err) {
      console.warn("Could not start speech recognition:", err);
      recognitionRef.current = null;
      startMicStreamFallback(
        "Microphone active; live voice-to-text could not initialize in this browser."
      );
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // 1. Verify Passcode
  // ─────────────────────────────────────────────────────────────────────────
  const handleVerifyCode = async (codeToVerify?: string, emailOverride?: string) => {
    const code = (codeToVerify || passcode).trim().toUpperCase();
    if (!code) {
      Failure("Please enter the test access passcode.");
      return;
    }

    const emailToUse = (emailOverride || studentEmail || getEffectiveEmail() || "").trim().toLowerCase();
    if (emailToUse && emailToUse !== studentEmail) {
      setStudentEmail(emailToUse);
    }

    try {
      setVerifying(true);
      const res: any = await (Models.mcq as any).verify_test_code({
        code,
        student_email: emailToUse || undefined,
        student_id: String(router.query.student_id || getAuthUser()?.id || ""),
      });

      if (res && res.status === "valid") {
        setTestDetails(res);
        setSecondsRemaining((res.duration_minutes || 30) * 60);
        setPhase("instructions");
        Success(`Test verified: ${res.title}`);
      }
    } catch (err: any) {
      const errStr = typeof err === "string" ? err : err?.message || err?.detail || JSON.stringify(err);
      if (errStr.includes("Assessment window has not started yet") || errStr.includes("Seconds remaining:")) {
        const matchSec = errStr.match(/Seconds remaining:\s*(\d+)/i);
        const secsLeft = matchSec ? parseInt(matchSec[1], 10) : 300;
        setPreWindowSeconds(secsLeft);
        setPreWindowMsg(errStr);
        setPhase("waiting_for_window");
      } else {
        Failure(err || "Invalid or expired passcode. Please verify with your instructor.");
      }
    } finally {
      setVerifying(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // 2. Start Assessment
  // ─────────────────────────────────────────────────────────────────────────
  const handleStartExam = async () => {
    setPhase("mcq_active");
    connectMcqWebSocket();
  };

  // ─────────────────────────────────────────────────────────────────────────
  // 3. MCQ WebSocket Connection with Automatic Gateway Fallback
  // ─────────────────────────────────────────────────────────────────────────
  const connectMcqWebSocket = () => {
    if (!testDetails) return;

    const codeQuery = encodeURIComponent(testDetails.secure_code || passcode);
    const emailQuery = encodeURIComponent(studentEmail);

    const candidateUrls = [
      `${process.env.NEXT_PUBLIC_SOCKET_URL}ws/test/connect?code=${codeQuery}&token=${emailQuery}`
    ];

    tryConnectMcqWs(0, candidateUrls);
  };

  const tryConnectMcqWs = (index: number, urls: string[]) => {
    if (index >= urls.length) {
      Failure("Unable to connect to assessment server. Please check your internet or contact your instructor.");
      setWsConnected(false);
      return;
    }

    const currentUrl = urls[index];
    try {
      if (mcqWsRef.current) {
        mcqWsRef.current.close();
      }

      const ws = new WebSocket(currentUrl);
      mcqWsRef.current = ws;

      let opened = false;

      ws.onopen = () => {
        opened = true;
        setWsConnected(true);
        console.log(`Connected to MCQ socket via ${currentUrl}`);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          handleMcqMessage(data);
        } catch (e) {
          console.error("Error parsing WS message:", e);
        }
      };

      ws.onerror = () => {
        if (!opened) {
          tryConnectMcqWs(index + 1, urls);
        }
      };

      ws.onclose = (e) => {
        if (!opened && (e.code === 1006 || e.code === 1005)) {
          tryConnectMcqWs(index + 1, urls);
        } else {
          setWsConnected(false);
        }
      };
    } catch {
      tryConnectMcqWs(index + 1, urls);
    }
  };

  const handleMcqMessage = (data: any) => {
    switch (data.type) {
      case "INITIAL_DATA":
        if (data.questions && Array.isArray(data.questions)) {
          setQuestions(data.questions);
        }
        break;

      case "ACK_ANSWER":
        setAnswerStatus((prev) => ({ ...prev, [data.question_id]: "saved" }));
        break;

      case "ACK_CLEAR":
        setAnswerStatus((prev) => ({ ...prev, [data.question_id]: "cleared" }));
        break;

      case "TAB_SWITCH_ACK":
        setTabSwitchCount(data.switch_count);
        setWarningMessage(
          `Tab switch detected (${data.switch_count} of ${data.max_allowed} allowed). You have ${data.remaining} warning(s) remaining!`
        );
        setWarningModalOpen(true);
        break;

      case "FORCE_SUBMITTED":
        setWarningMessage(
          data.reason || "Maximum allowed tab switches exceeded! Your examination has been automatically submitted."
        );
        setWarningModalOpen(true);
        handleFinishMcq(true);
        break;

      case "TEST_TERMINATED":
        Failure(`Test has been terminated by the instructor: ${data.message || ""}`);
        handleFinishMcq(true);
        break;

      case "START_VIVA":
        Success(data.message || "MCQ submitted! Transitioning to live AI Viva Voice session.");
        transitionToViva();
        break;

      case "VIVA_READY":
      case "VIVA_QUESTION":
      case "VIVA_COMPLETE":
      case "VIVA_ERROR":
      case "VIVA_RECONNECTED":
      case "VIVA_INELIGIBLE":
        handleVivaMessage(data);
        break;

      case "TEST_COMPLETED":
        if (data.viva_eligible === false) {
          Failure(data.message || "MCQ completed. Viva qualification threshold not met.");
          appendVivaMsg("system", `⚠️ ${data.message || "Viva round locked — threshold not met."}`);
        } else {
          console.log("[student-mcq-test] Assessment completed successfully on websocket.");
        }
        break;

      default:
        break;
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // 4. Submit & Clear Options
  // ─────────────────────────────────────────────────────────────────────────
  const handleSelectOption = (questionId: string, option: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: option }));
    setAnswerStatus((prev) => ({ ...prev, [questionId]: "saving" }));

    if (mcqWsRef.current && mcqWsRef.current.readyState === WebSocket.OPEN) {
      mcqWsRef.current.send(
        JSON.stringify({
          action: "SUBMIT_ANSWER",
          payload: {
            question_id: String(questionId),
            selected_option: option,
            metadata: {
              client_timestamp: new Date().toISOString(),
              student_email: studentEmail,
            },
          },
        })
      );
    }
  };

  const handleClearOption = (questionId: string) => {
    setAnswers((prev) => {
      const copy = { ...prev };
      delete copy[questionId];
      return copy;
    });

    if (mcqWsRef.current && mcqWsRef.current.readyState === WebSocket.OPEN) {
      mcqWsRef.current.send(
        JSON.stringify({
          action: "CLEAR_ANSWER",
          payload: { question_id: String(questionId) },
        })
      );
    }
  };

  const toggleFlagQuestion = (index: number) => {
    setFlaggedQuestions((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  // 4b. Test Submission Handler (Closes lifecycle and saves responses)
  // Returns full submission response from backend for score summary & viva eligibility
  const submitCompletedTest = async (finalVivaReport?: any): Promise<any> => {
    const testIdToUse =
      testDetails?.test_id ||
      (testDetails as any)?.id ||
      (testDetails as any)?.raw_id ||
      (router.query.test_id as string);
    if (!testIdToUse) return null;

    let emailToUse = (studentEmail || getEffectiveEmail() || "").trim().toLowerCase();
    if (!emailToUse) {
      emailToUse = router.query.student_id
        ? `student_${router.query.student_id}@auraiq.edu`
        : "student@example.com";
    }

    try {
      const resp: any = await (Models.mcq as any).submit_test(testIdToUse, {
        student_email: emailToUse,
        answers,
        tab_switch_count: tabSwitchCount,
        time_taken_seconds: Math.max(0, (testDetails?.duration_minutes || 30) * 60 - secondsRemaining),
        auto_submitted: false,
        viva_report: finalVivaReport || vivaReport,
        viva_score: vivaStats.correct ? Math.round((vivaStats.correct / Math.max(vivaStats.asked || 1, 1)) * 100) : undefined,
      });
      Success("Assessment successfully submitted and recorded!");
      // Return the full submission payload containing score_summary, have_viva, viva_eligible, etc.
      return resp || null;
    } catch (err) {
      console.warn("Test submission sync note:", err);
      return null;
    }
  };

  const getActiveVivaSocket = () => {
    if (mcqWsRef.current && mcqWsRef.current.readyState === WebSocket.OPEN) {
      return mcqWsRef.current;
    }
    return vivaWsRef.current;
  };

  const confirmAndSubmitTest = async () => {
    setShowSubmitModal(true);
    setSubmittingAssessment(true);

    try {
      // 1. Notify WebSocket server of test conclusion
      if (mcqWsRef.current && mcqWsRef.current.readyState === WebSocket.OPEN) {
        try {
          mcqWsRef.current.send(JSON.stringify({ action: "FINISH_TEST" }));
        } catch { }
      }

      // 2. Submit test responses to backend to capture score summary & viva eligibility
      const submitRes = await submitCompletedTest();
      const scoreSummary = submitRes?.score_summary || (submitRes?.total_questions ? submitRes : null);
      const haveViva = Boolean(testDetails?.have_viva ?? submitRes?.have_viva);
      const threshold = Number(testDetails?.viva_threshold ?? submitRes?.viva_threshold ?? 50);
      const vivaEligible = submitRes?.viva_eligible;

      const scorePct = Number(
        scoreSummary?.score_pct ??
        (questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0)
      );

      const qualifiesForViva = Boolean(
        haveViva && (vivaEligible !== undefined ? vivaEligible : scorePct >= threshold)
      );

      if (scoreSummary) {
        setStudentReviewData((prev: any) => ({
          ...(prev || {}),
          score_summary: scoreSummary,
          viva_eligible: vivaEligible !== undefined ? vivaEligible : qualifiesForViva,
        }));
      }

      if (qualifiesForViva) {
        setShowSubmitModal(false);
        setSubmittingAssessment(false);
        transitionToViva();
        return;
      }

      // If viva is disabled OR student did not pass the viva threshold:
      setSubmissionSuccess(true);

      if (mcqWsRef.current) {
        try {
          mcqWsRef.current.close();
        } catch { }
      }

      setPhase("completed");
    } catch (err: any) {
      console.error("Submission error:", err);
      setSubmissionSuccess(true);
      setPhase("completed");
    } finally {
      setSubmittingAssessment(false);
    }
  };

  const handleFinishMcq = async (forced: boolean = false) => {
    if (forced) {
      setShowSubmitModal(true);
      await confirmAndSubmitTest();
      return;
    }
    setShowSubmitModal(true);
  };

  // ─────────────────────────────────────────────────────────────────────────
  // 5. Viva Voice WebSocket Lifecycle
  // ─────────────────────────────────────────────────────────────────────────
  const transitionToViva = () => {
    setShowSubmitModal(false);
    setSubmittingAssessment(false);
    setSubmissionSuccess(false);
    setPhase("viva_active");
    setVivaConnected(true);
    appendVivaMsg(
      "system",
      "MCQ examination completed and qualification threshold met! AI Viva Voice is ready. Click 'Begin Interview' to start."
    );

    // If unified socket is not open, establish fallback viva connection
    if (!mcqWsRef.current || mcqWsRef.current.readyState !== WebSocket.OPEN) {
      connectVivaWebSocket();
    }
  };

  const connectVivaWebSocket = () => {
    if (!testDetails) return;
    const testId = testDetails.test_id;
    const emailQuery = encodeURIComponent(studentEmail);

    const vivaUrls = [
      `${process.env.NEXT_PUBLIC_SOCKET_URL}ws/test/viva/connect?test_id=${testId}&token=${emailQuery}`
    ];

    tryConnectVivaWs(0, vivaUrls);
  };

  const tryConnectVivaWs = (index: number, urls: string[]) => {
    if (index >= urls.length) {
      Failure("Could not connect to AI Viva session.");
      setVivaConnected(false);
      return;
    }

    const currentUrl = urls[index];
    try {
      if (vivaWsRef.current) {
        vivaWsRef.current.close();
      }

      const ws = new WebSocket(currentUrl);
      vivaWsRef.current = ws;

      let opened = false;

      ws.onopen = () => {
        opened = true;
        setVivaConnected(true);
        console.log(`Connected to Viva socket via ${currentUrl}`);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          handleVivaMessage(data);
        } catch {
          appendVivaMsg("ai", event.data);
        }
      };

      ws.onerror = () => {
        if (!opened) {
          tryConnectVivaWs(index + 1, urls);
        }
      };

      ws.onclose = (e) => {
        if (!opened && (e.code === 1006 || e.code === 1005)) {
          tryConnectVivaWs(index + 1, urls);
        } else {
          setVivaConnected(false);
        }
      };
    } catch {
      tryConnectVivaWs(index + 1, urls);
    }
  };

  const handleVivaMessage = async (data: any) => {
    switch (data.type) {
      case "VIVA_READY":
        appendVivaMsg("system", `${data.message || "Viva session ready."} Click "Begin Interview" to start.`);
        break;

      case "VIVA_QUESTION":
      case "VIVA_RECONNECTED": {
        setIsTransitioning(false);
        setIsSubmitting(false);
        vivaQuestionStartTimeRef.current = Date.now();
        setVivaInterviewStarted(true);
        setVivaContextPreparing(false);   // ← context is ready, clear loading state
        setVivaContextError(null);         // ← clear any previous error
        vivaContextRetryCountRef.current = 0; // ← reset retry counter for future sessions
        if (vivaContextRetryTimerRef.current) {
          clearTimeout(vivaContextRetryTimerRef.current);
          vivaContextRetryTimerRef.current = null;
        }
        setQuestionSecondsLeft(45); // Reset per question

        if (data.topic) setVivaTopic(data.topic);

        setVivaStats({
          asked: data.total_questions_asked || data.question_count || 1,
          correct: data.total_answered_correctly || 0,
        });

        let qText = "";
        if (typeof data.question === "object") {
          qText = data.question?.question || data.question?.text || JSON.stringify(data.question);
        } else {
          qText = String(data.question || "");
        }

        setCurrentQuestionText(qText);
        appendVivaMsg("ai", qText, data.evaluation);
        speakQuestion(qText);
        break;
      }

      case "VIVA_COMPLETE": {
        setIsTransitioning(false);
        setIsSubmitting(false);
        setConcludingViva(false);
        // Update vivaStats with authoritative final totals from backend
        const finalAsked = data.total_questions_asked || 0;
        const finalCorrect = data.total_answered_correctly || 0;
        setVivaStats({ asked: finalAsked, correct: finalCorrect });
        appendVivaMsg(
          "system",
          `🎉 ${data.message || "Viva interview concluded!"} Reason: ${data.stop_reason || "Completed"}`
        );
        const reportObj = data.report || data;
        setVivaReport(reportObj);
        setVivaInterviewStarted(false);
        await submitCompletedTest(reportObj);
        setPhase("completed");
        break;
      }

      case "VIVA_INELIGIBLE":
        setIsTransitioning(false);
        setIsSubmitting(false);
        setConcludingViva(false);
        Failure(data.message || "MCQ score did not meet passing threshold for viva interview.");
        appendVivaMsg("system", `⚠️ ${data.message || "Viva round locked — threshold not met."}`);
        setPhase("completed");
        break;

      case "VIVA_CONTEXT_PREPARING": {
        // Context job is still running on ai-worker — show loading state and auto-retry
        setIsTransitioning(false);
        setIsSubmitting(false);
        setVivaInterviewStarted(false); // Allow "Begin Interview" button to show again
        setVivaContextPreparing(true);
        setVivaContextError(null);

        const MAX_RETRIES = 8; // max auto-retry attempts (~40s total)
        const retryDelay = data.retry_after_ms || 5000;
        const currentRetry = vivaContextRetryCountRef.current;

        if (currentRetry < MAX_RETRIES) {
          vivaContextRetryCountRef.current = currentRetry + 1;
          appendVivaMsg(
            "system",
            `⏳ AI context preparation in progress (attempt ${currentRetry + 1}/${MAX_RETRIES})... Retrying in ${retryDelay / 1000}s.`
          );
          // Clear existing retry timer if any
          if (vivaContextRetryTimerRef.current) {
            clearTimeout(vivaContextRetryTimerRef.current);
          }
          vivaContextRetryTimerRef.current = setTimeout(() => {
            const ws = getActiveVivaSocket();
            if (ws && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ action: "START_INTERVIEW" }));
            } else {
              setVivaContextPreparing(false);
              setVivaContextError("Connection lost while waiting for context. Please click 'Begin Interview' to try again.");
            }
          }, retryDelay);
        } else {
          // Exhausted retries
          vivaContextRetryCountRef.current = 0;
          setVivaContextPreparing(false);
          setVivaContextError(
            "Context preparation is taking longer than expected. Please wait a few minutes and click 'Begin Interview' to try again, or contact your instructor."
          );
          appendVivaMsg("system", "⚠️ Context preparation timed out after multiple retries. Please try again manually.");
        }
        break;
      }

      case "VIVA_CONTEXT_ERROR": {
        // Hard unrecoverable error — context building itself failed
        setIsTransitioning(false);
        setIsSubmitting(false);
        setVivaInterviewStarted(false);
        setVivaContextPreparing(false);
        vivaContextRetryCountRef.current = 0;
        if (vivaContextRetryTimerRef.current) {
          clearTimeout(vivaContextRetryTimerRef.current);
          vivaContextRetryTimerRef.current = null;
        }
        const errMsg = data.message || "A critical error occurred while building your interview context.";
        setVivaContextError(errMsg);
        appendVivaMsg("system", `❌ ${errMsg}`);
        Failure(errMsg);
        break;
      }

      case "VIVA_ERROR":
        setIsTransitioning(false);
        setIsSubmitting(false);
        setConcludingViva(false);
        setVivaInterviewStarted(false); // ← KEY FIX: reset so Begin Interview shows again
        Failure(data.message || "An error occurred during viva session.");
        appendVivaMsg("system", `⚠️ ${data.message || "An error occurred. Please try again."}`);
        break;

      default:
        break;
    }
  };

  const handleStartVivaInterview = () => {
    const ws = getActiveVivaSocket();
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      Failure("Viva connection not ready. Reconnecting...");
      connectVivaWebSocket();
      return;
    }

    // Clear any previous context errors before attempting
    setVivaContextError(null);
    setVivaContextPreparing(false);
    setIsTransitioning(true);
    ws.send(JSON.stringify({ action: "START_INTERVIEW" }));
    // NOTE: We do NOT set vivaInterviewStarted=true here.
    // It is set only when we receive VIVA_QUESTION (interview actually launched).
  };

  const handleSendVivaAnswer = (customAnswer?: string) => {
    const answer = (customAnswer !== undefined ? customAnswer : vivaInput).trim();
    if (!answer) return;

    const ws = getActiveVivaSocket();
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      Failure("Viva session disconnected. Reconnecting...");
      connectVivaWebSocket();
      return;
    }

    if (isRecordingSpeech || wantsRecordingRef.current) {
      stopSpeechRecording();
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setIsPlayingAudio(false);
    }

    const timeTaken = vivaQuestionStartTimeRef.current
      ? Math.round((Date.now() - vivaQuestionStartTimeRef.current) / 1000)
      : 30;

    setIsSubmitting(true);
    setIsTransitioning(true);

    appendVivaMsg("user", answer, undefined, timeTaken);

    ws.send(
      JSON.stringify({
        action: "SUBMIT_ANSWER",
        payload: {
          answer,
          time_taken: timeTaken,
        },
      })
    );

    setVivaInput("");
  };

  const handleStopVivaInterview = () => {
    setConcludingViva(true);
    const ws = getActiveVivaSocket();
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ action: "STOP_INTERVIEW" }));
    }
  };

  const appendVivaMsg = (
    sender: "ai" | "user" | "system",
    text: string,
    evaluation?: VivaEvaluation,
    timeTaken?: number
  ) => {
    setVivaMessages((prev) => [
      ...prev,
      {
        id: `viva_${Date.now()}_${Math.random()}`,
        sender,
        text,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        evaluation,
        timeTaken,
      },
    ]);
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Formatters & Utilities
  // ─────────────────────────────────────────────────────────────────────────
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const formatGlobalTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const formatQuestionTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  };

  // Normalized Viva Report Extractor (Guarantees zero crashes & rich structured display)
  const normalizedReport: ParsedVivaReport = useMemo(() => {
    const base: ParsedVivaReport = {
      session_metrics: {
        total_questions_asked: vivaStats.asked || 0,
        // Use actual viva correct count — never fall back to MCQ answer count as that is meaningless here
        total_answered_correctly: vivaStats.correct || 0,
        total_topics: (testDetails?.topics || []).length || 1,
        // Viva score = correct viva answers / total viva questions asked (not MCQ)
        mcq_score_pct: vivaStats.asked > 0
          ? Math.round((vivaStats.correct / vivaStats.asked) * 100)
          : 0,
      },
      assessment_summary: {
        overall_understanding: "moderate",
        summary: "Assessment completed. You demonstrated good fundamental reasoning across evaluated topics.",
        communication_skills: {
          articulation: "Clear thought progression with structured technical vocabulary.",
          confidence: "Engaged actively with prompt questions.",
        },
      },
      reasoning_profile: {
        reasoning_depth: "Intermediate",
        summary: "Analytical breakdown of core topics with structured conceptual understanding.",
      },
      key_strengths: [
        "Consistent conceptual foundations",
        "Active response to analytical queries",
        "Demonstrated understanding of core subject mechanics",
      ],
      priority_improvement_areas: [
        "Deepen precision in edge-case problem formulation",
        "Practice concise time-constrained oral articulation",
      ],
      final_summary: "The candidate demonstrated solid capability with commendable academic engagement.",
      topic_analysis: (testDetails?.topics || ["Core Curriculum"]).map((t) => ({
        topic: t,
        understanding_level: "moderate",
        depth: "Substantial",
        mcq_interview_consistency: "High",
        feedback: "Consistent demonstration of core principles with clear reasoning.",
        knowledge_gaps: [],
        misconceptions: [],
      })),
    };

    if (!vivaReport) return base;

    const raw = typeof vivaReport === "object" ? (vivaReport.report || vivaReport) : {};

    if (raw.assessment_summary) base.assessment_summary = raw.assessment_summary;
    if (raw.session_metrics) base.session_metrics = { ...base.session_metrics, ...raw.session_metrics };
    if (raw.reasoning_profile) base.reasoning_profile = raw.reasoning_profile;
    if (Array.isArray(raw.key_strengths) && raw.key_strengths.length) base.key_strengths = raw.key_strengths;
    if (Array.isArray(raw.priority_improvement_areas) && raw.priority_improvement_areas.length) {
      base.priority_improvement_areas = raw.priority_improvement_areas;
    }
    if (raw.final_summary) base.final_summary = raw.final_summary;
    if (Array.isArray(raw.topic_analysis) && raw.topic_analysis.length) base.topic_analysis = raw.topic_analysis;

    return base;
  }, [vivaReport, vivaStats, questions.length, answers, testDetails?.topics]);

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER: PHASE 1 — Passcode Verification
  // ─────────────────────────────────────────────────────────────────────────────
  if (phase === "enter_code") {
    return (
      <div className="space-y-4 pb-8">
        <Head>
          <title>Enter Assessment Code — {APP_NAME}</title>
        </Head>

        {/* Standard PageHeader */}
        <PageHeader
          className="ui-hero-card-curve-bottom !mb-0"
          title="Secure Test Portal"
          subtitle="Enter your unique access passcode to join the proctored examination"
          icon={<Lock className="h-6 w-6 text-[#003d8e]" />}
          records="Passcode Required"
          actionBtn1={{
            label: "Dashboard",
            icon: <ChevronLeft className="h-4 w-4" />,
            onClick: () => router.push("/auraiq/student-dashboard"),
            outline: true,
          }}
        />

        <div className="ui-card-bg flex items-center justify-center py-8 sm:py-10">
          <div className="ui-card w-full max-w-md space-y-4 sm:space-y-5 !p-6 sm:!p-7">
            {/* Header */}
            <div className="text-center space-y-2">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#003d8e] to-[#6E33F9] text-white shadow-lg shadow-indigo-500/25">
                <Lock className="h-7 w-7" />
              </div>
              <h1 className="section-ti !text-xl">Secure Test Portal</h1>
              <p className="ui-muted-text">
                Enter the unique access passcode issued by your course instructor to join the examination.
              </p>
            </div>

            {/* Form */}
            <div className="space-y-3">
              <div>
                <label className="ui-label block uppercase tracking-wider mb-1.5">
                  Passcode / Secure Key
                </label>
                <input
                  type="text"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === "Enter" && handleVerifyCode()}
                  placeholder="e.g. CS-5HZ or MCQ-XXXX"
                  className="ui-input !mt-0 !rounded-xl !border-[#DDE3FA] !bg-white px-4 py-3 text-center font-mono !text-base font-bold tracking-widest !text-[#003d8e] placeholder-slate-400 focus:!border-[#003d8e] focus:ring-4 focus:ring-indigo-100 uppercase transition-all"
                  autoFocus
                />
              </div>

              <div className="ui-subcard flex items-center gap-2.5 !px-3 !py-2.5 text-xs text-slate-600">
                <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span className="truncate">
                  Attending as: <strong className="text-slate-800">{studentEmail}</strong>
                </span>
              </div>

              <button
                type="button"
                disabled={verifying || !passcode.trim()}
                onClick={() => handleVerifyCode()}
                className="ui-btn-primary w-full !py-3 text-xs sm:text-sm cursor-pointer"
              >
                {verifying ? (
                  <>
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    <span>Verifying Passcode...</span>
                  </>
                ) : (
                  <>
                    <span>Verify & Proceed</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>

            <div className="border-t border-slate-200/80 pt-3 text-center">
              <button
                type="button"
                onClick={() => router.push("/auraiq/student-dashboard")}
                className="ui-btn-secondary-sm w-full !py-2 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Return to Student Dashboard</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER: PHASE 1B — Pre-Test Window Countdown Screen
  // ─────────────────────────────────────────────────────────────────────────────
  if (phase === "waiting_for_window") {
    const hours = Math.floor(preWindowSeconds / 3600);
    const mins = Math.floor((preWindowSeconds % 3600) / 60);
    const secs = preWindowSeconds % 60;
    const timeFormatted = `${hours > 0 ? `${hours}h ` : ""}${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

    return (
      <div className="space-y-4 pb-8">
        <Head>
          <title>Assessment Scheduled — {APP_NAME}</title>
        </Head>

        {/* Standard PageHeader */}
        <PageHeader
          className="ui-hero-card-curve-bottom !mb-0"
          title={testDetails?.title || "Assessment Scheduled"}
          subtitle={`${testDetails?.unit_name || "Academic Assessment"} • Starts in: ${timeFormatted}`}
          icon={<Clock className="h-6 w-6 text-[#003d8e]" />}
          records={testDetails?.test_code || testDetails?.secure_code || passcode}
          record2="Scheduled"
          actionBtn1={{
            label: "Dashboard",
            icon: <ChevronLeft className="h-4 w-4" />,
            onClick: () => router.push("/auraiq/student-dashboard"),
            outline: true,
          }}
        />

        <div className="ui-card-bg flex items-center justify-center py-8 sm:py-10">
          <div className="ui-card w-full max-w-md space-y-4 sm:space-y-5 !border-amber-200 !p-6 sm:!p-7 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 shadow-sm">
              <Clock className="h-7 w-7 animate-pulse" />
            </div>

            <div className="space-y-1.5">
              <h1 className="section-ti !text-lg">Assessment Opening Soon</h1>
              <p className="ui-muted-text leading-relaxed">
                {preWindowMsg || "The scheduled window for this assessment has not started yet. Please wait until the start time."}
              </p>
            </div>

            <div className="ui-subcard !border-amber-200/80 !bg-amber-50/40 p-4 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Test Window Starts In</span>
              <p className="text-2xl sm:text-3xl font-black font-mono text-amber-600 tracking-wider">
                {timeFormatted}
              </p>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                disabled={verifying || preWindowSeconds > 0}
                onClick={() => handleVerifyCode()}
                className="ui-btn-primary w-full !py-3 text-xs sm:text-sm cursor-pointer"
              >
                {preWindowSeconds > 0 ? (
                  <span>Auto-opening when timer reaches zero...</span>
                ) : (
                  <span>Window Open — Click to Start Test</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setPhase("enter_code");
                  setPreWindowSeconds(0);
                }}
                className="ui-btn-secondary-sm w-full !py-2 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Back to Code Entry</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER: PHASE 2 — Instructions & Proctoring Agreement
  // ─────────────────────────────────────────────────────────────────────────────
  if (phase === "instructions" && testDetails) {
    return (
      <div className="space-y-4 pb-8">
        <Head>
          <title>{testDetails.title} — Proctoring Instructions</title>
        </Head>

        {/* Top Header Card - Standard PageHeader */}
        <PageHeader
          className="ui-hero-card-curve-bottom !mb-0"
          title={testDetails.title}
          subtitle={`${testDetails.unit_name || "Academic Assessment"} • Duration: ${testDetails.duration_minutes} Mins`}
          icon={<ShieldAlert className="h-6 w-6 text-[#003d8e]" />}
          records={testDetails.test_code || testDetails.secure_code}
          record2="Passcode Verified"
          actionBtn1={{
            label: "Dashboard",
            icon: <ChevronLeft className="h-4 w-4" />,
            onClick: () => router.push("/auraiq/student-dashboard"),
            outline: true,
          }}
        />

        {/* Test Meta Cards - Standard Horizontal Pastel StatTabCards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatTabCard
            icon={<Timer className="h-8 w-8 shrink-0 text-[#003d8e] dark:text-indigo-400" />}
            label="Duration"
            subLabel="Allotted Time"
            count={`${testDetails.duration_minutes} Mins`}
            valueClassName="!text-[15px] sm:!text-[17px] !leading-6"
            colorTheme="indigo"
            active={false}
          />
          <StatTabCard
            icon={<ShieldAlert className="h-8 w-8 shrink-0 text-amber-600 dark:text-amber-400" />}
            label="Tab Limit"
            subLabel="Security Violations"
            count={`${testDetails.max_tab_switches || 3} Max`}
            valueClassName="!text-[15px] sm:!text-[17px] !leading-6"
            colorTheme="amber"
            active={false}
          />
          <StatTabCard
            icon={<HelpCircle className="h-8 w-8 shrink-0 text-[#ba3de7] dark:text-[#ba3de7] dark:text-emerald-400" />}
            label="Questions"
            subLabel="Question Pool"
            count="Randomized"
            valueClassName="!text-[15px] sm:!text-[17px] !leading-6"
            colorTheme="emerald"
            active={false}
          />
          <StatTabCard
            icon={<Brain className="h-8 w-8 shrink-0 text-[#ea9e33] dark:text-purple-400" />}
            label="AI Viva Voice"
            subLabel="Oral Session"
            count={testDetails.have_viva ? "Included" : "None"}
            valueClassName="!text-[15px] sm:!text-[17px] !leading-6"
            colorTheme="purple"
            active={false}
          />
        </div>

        {/* Strict Proctoring Rules Card */}
        <div className="ui-card-bg">
          <div className="ui-card space-y-5">
            <div className="ui-subcard !border-amber-200 !bg-amber-50/70 p-4 sm:p-5 space-y-3 dark:!border-amber-900/50 dark:!bg-amber-950/20">
              <div className="flex items-center gap-2.5 text-amber-800 dark:text-amber-300 font-bold text-sm">
                <ShieldAlert className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>Strict Proctoring Rules & Automated Integrity System</span>
              </div>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 list-disc list-inside">
                <li>
                  <strong className="text-slate-900 dark:text-white">Tab Switching / App Blur:</strong> Navigating away from this tab or switching applications is strictly recorded.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Automatic Force-Submission:</strong> Exceeding{" "}
                  <span className="text-amber-800 dark:text-amber-300 font-bold">{testDetails.max_tab_switches || 3} tab switches</span> locks
                  your test and submits it immediately.
                </li>
                <li>
                  <strong className="text-slate-900 dark:text-white">Copy-Paste Disabled:</strong> Right-clicking, copying questions, and pasting are disabled.
                </li>
                {testDetails.have_viva && (
                  <li>
                    <strong className="text-slate-900 dark:text-white">Interactive AI Viva:</strong> Upon submitting your MCQ test, an interactive conversational
                    viva evaluation will begin immediately.
                  </li>
                )}
              </ul>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => setPhase("enter_code")}
                className="ui-btn-secondary w-full sm:w-auto !px-6 !py-2.5 cursor-pointer"
              >
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={handleStartExam}
                className="ui-btn-primary w-full sm:w-auto !px-8 !py-3 text-sm cursor-pointer"
              >
                <span>Begin Assessment</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER: PHASE 3 — Active Strict Proctored MCQ Assessment
  // Unified, seamless full-width layout with matching sidebar color & 0px white space!
  // ─────────────────────────────────────────────────────────────────────────────
  if (phase === "mcq_active" && testDetails) {
    const currentQ = questions[currentQIndex];
    const totalQuestions = questions.length;
    const answeredCount = Object.keys(answers).length;
    const currentQId = currentQ?.question_id || String(currentQIndex);
    const selectedOption = answers[currentQId] || "";
    const isSaved = answerStatus[currentQId] === "saved";
    const isSaving = answerStatus[currentQId] === "saving";
    const isFlagged = flaggedQuestions.has(currentQIndex);

    const renderQuestionPalette = (isMobileModal: boolean = false) => {
      const visiblePaletteItems = questions
        .map((q, idx) => ({ q, idx }))
        .filter(({ q, idx }) => {
          const qId = q.question_id || String(idx);
          const isAnswered = Boolean(answers[qId]);
          const isFlg = flaggedQuestions.has(idx);
          if (mcqPaletteFilter === "answered") return isAnswered;
          if (mcqPaletteFilter === "flagged") return isFlg;
          return true;
        });

      return (
        <div className={`ui-card flex flex-col justify-between ${isMobileModal ? "!border-0 !bg-transparent !p-0 !shadow-none" : "w-full"}`}>
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="ui-icon-badge !h-7 !w-7 rounded-lg bg-indigo-50 text-[#003d8e]">
                  <Target className="h-3.5 w-3.5" />
                </span>
                <h4 className="section-ti-sec uppercase tracking-wider !text-xs">Question Palette</h4>
              </div>
              <span className="ui-badge-code font-mono">
                {Math.round((answeredCount / Math.max(totalQuestions, 1)) * 100)}%
              </span>
            </div>

            {/* Filters (.ui-tab-bar-in + .ui-tab-pill) */}
            <div className="ui-tab-bar-in !w-full !flex-nowrap justify-between mb-3">
              {[
                { key: "all" as const, label: "All", count: totalQuestions },
                { key: "answered" as const, label: "Done", count: answeredCount },
                { key: "flagged" as const, label: "Flagged", count: flaggedQuestions.size },
              ].map((tab) => {
                const active = mcqPaletteFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setMcqPaletteFilter(tab.key)}
                    className={`ui-tab-pill flex-1 justify-center !px-2 !py-1.5 !text-[11px] cursor-pointer ${active ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                      }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${active
                        ? "bg-white/20 !text-white"
                        : "bg-[#E8EBFE] !text-[#281EFC] dark:bg-indigo-950/60 dark:!text-indigo-300"
                        }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Questions Grid */}
            <div className="ui-subcard !p-3">
              {visiblePaletteItems.length === 0 ? (
                <div className="py-6 text-center text-xs font-medium text-slate-500">
                  {mcqPaletteFilter === "answered"
                    ? "No questions answered yet."
                    : "No questions flagged for review."}
                </div>
              ) : (
                <div className={`grid ${isMobileModal ? "grid-cols-5 sm:grid-cols-6" : "grid-cols-5"} gap-2 max-h-64 overflow-y-auto p-1 custom-scrollbar`}>
                  {visiblePaletteItems.map(({ q, idx }) => {
                    const qId = q.question_id || String(idx);
                    const isAnswered = Boolean(answers[qId]);
                    const isCurrent = idx === currentQIndex;
                    const isFlg = flaggedQuestions.has(idx);

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setCurrentQIndex(idx);
                          if (isMobileModal) setMobilePaletteOpen(false);
                        }}
                        className={`h-9 w-full rounded-xl text-xs font-bold transition-all cursor-pointer relative ${isCurrent
                          ? "ring-2 ring-[#003d8e]/40 ring-offset-1 bg-[#015fc6] text-white shadow-sm"
                          : isFlg
                            ? "bg-amber-50 border border-amber-300 text-amber-800 hover:bg-amber-100"
                            : isAnswered
                              ? "bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100"
                              : "bg-[#fff] border border-[#DDE3FA] text-slate-700 hover:bg-indigo-50/70 hover:border-indigo-300"
                          }`}
                      >
                        {idx + 1}
                        {isFlg && <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Legend */}
            <div className="ui-subcard mt-3 !p-3 space-y-2 text-[11px] font-medium text-slate-600">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-md bg-emerald-100 border border-emerald-400" />
                  <span>Answered</span>
                </span>
                <span className="font-mono font-bold text-slate-800">{answeredCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-md bg-amber-100 border border-amber-400" />
                  <span>Flagged for Review</span>
                </span>
                <span className="font-mono font-bold text-slate-800">{flaggedQuestions.size}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-md bg-[#fff] border border-[#DDE3FA]" />
                  <span>Unanswered</span>
                </span>
                <span className="font-mono font-bold text-slate-800">{totalQuestions - answeredCount}</span>
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#E0E6F4] bg-white/90 px-3 py-2 text-[11px] text-slate-500">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#003d8e]" />
            <span>
              <strong className="text-slate-700">Proctor Integrity:</strong> Actions streamed live.
            </span>
          </div>
        </div>
      );
    };

    return (
      <div className="space-y-4 pb-8 select-none">
        <Head>
          <title>{testDetails.title} — Active Assessment</title>
        </Head>

        {/* Top Header Card - Standard PageHeader */}
        <PageHeader
          className="ui-hero-card-curve-bottom !mb-0"
          title={testDetails.title}
          subtitle={`${testDetails.unit_name || "Academic Assessment"} • Duration: ${testDetails.duration_minutes} Mins • Total Questions: ${totalQuestions}`}
          icon={<Brain className="h-6 w-6 text-[#003d8e]" />}
          records={testDetails.test_code || testDetails.secure_code}
          record2="Live Assessment"
          actionBtn1={{
            label: "Finish & Submit",
            icon: <ArrowRight className="h-4 w-4" />,
            onClick: () => handleFinishMcq(false),
          }}
        />

        <div className="ui-card-bg space-y-4">
          {/* Live Proctoring Status Strip Card */}
          <div className="ui-card-compact flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <span className="ui-badge-code !rounded-full !px-3 !py-1">
                <Target className="h-3.5 w-3.5 mr-1" />
                <span>Question {currentQIndex + 1} of {totalQuestions}</span>
              </span>
              <span className="ui-badge-pill !py-1 !px-3">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>{answeredCount} of {totalQuestions} Answered</span>
              </span>
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping shrink-0" />
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
              {/* Tab switch tracker */}
              <div className="ui-badge-warning !rounded-xl !px-3 !py-1.5 !text-xs">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  <span className="hidden sm:inline">Switches: </span>{tabSwitchCount}/{testDetails.max_tab_switches || 3}
                </span>
              </div>

              {/* Live Timer */}
              <div
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-mono font-bold border shadow-xs ${secondsRemaining < 300
                  ? "bg-rose-50 text-rose-600 border-rose-200 animate-pulse"
                  : secondsRemaining < 600
                    ? "bg-amber-50 text-amber-700 border-amber-200"
                    : "bg-[#d3f4ff] text-[#003d8e] border-[#DDE3FA]"
                  }`}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>{formatTime(secondsRemaining)}</span>
              </div>

              {/* WS Connectivity Badge */}
              <span className={wsConnected ? "ui-badge-success !px-2.5 !py-1" : "ui-badge-danger !px-2.5 !py-1"}>
                {wsConnected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                <span className="hidden md:inline">{wsConnected ? "Live" : "Offline"}</span>
              </span>

              {/* Mobile Palette Button */}
              <button
                type="button"
                onClick={() => setMobilePaletteOpen(true)}
                className="lg:hidden ui-btn-secondary-sm !p-2 cursor-pointer"
                title="Question Palette"
              >
                <Target className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Main Split Pane */}
          <div className="flex flex-col lg:flex-row w-full gap-4 items-start">
            {/* Left: Question Box */}
            <main className="flex-1 w-full min-w-0">
              {totalQuestions === 0 ? (
                <div className="ui-card flex flex-col items-center justify-center p-12 space-y-3">
                  <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#003d8e] border-t-transparent" />
                  <p className="ui-muted-text">Loading questions from proctoring session...</p>
                </div>
              ) : (
                <div className="ui-card w-full !p-5 sm:!p-6 flex flex-col justify-between min-h-[460px]">
                  <div>
                    {/* Question Top Header */}
                    <div className="ui-card-header !pb-3.5 mb-4 sm:mb-5">
                      <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setMobilePaletteOpen(true)}
                          className="lg:hidden ui-badge-code !rounded-full !px-3 !py-1 cursor-pointer"
                          title="Open Question Palette"
                        >
                          <Target className="h-3 w-3 mr-1" />
                          <span>Q {currentQIndex + 1}/{totalQuestions}</span>
                        </button>
                        <span className="hidden lg:inline-flex ui-badge-code !rounded-full !px-3 !py-1">
                          Question {currentQIndex + 1} of {totalQuestions}
                        </span>
                        {isSaving && <span className="ui-badge-warning">Saving...</span>}
                        {isSaved && <span className="ui-badge-success">✓ Saved</span>}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleFlagQuestion(currentQIndex)}
                          className={`cursor-pointer ${isFlagged
                            ? "ui-badge-warning !rounded-xl !px-3 !py-1.5 !text-xs shadow-xs"
                            : "ui-btn-secondary-sm"
                            }`}
                        >
                          <Flag className="h-3.5 w-3.5 !text-amber-600" />
                          <span>{isFlagged ? "Flagged" : "Flag for Review"}</span>
                        </button>

                        {selectedOption && (
                          <button
                            type="button"
                            onClick={() => handleClearOption(currentQId)}
                            className="ui-btn-secondary-sm hover:!border-rose-300 hover:!bg-rose-50 hover:!text-rose-600 cursor-pointer"
                          >
                            <span>Clear</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Question Statement Card */}
                    <div className="ui-subcard !p-4 sm:!p-5 mb-4 sm:mb-5">
                      <div className="text-base sm:text-lg font-semibold text-[#111044] dark:text-white leading-relaxed break-words rich-text-content katex-rendered">
                        <div
                          dangerouslySetInnerHTML={{
                            __html: renderMathInHtml(currentQ?.question_string || "Question statement..."),
                          }}
                        />
                      </div>
                    </div>

                    {/* Options List */}
                    <div className="space-y-2.5 mb-5">
                      {(currentQ?.options || []).map((opt, oIdx) => {
                        const optionLetter = String.fromCharCode(65 + oIdx);
                        const isSelected = selectedOption === opt;

                        return (
                          <div
                            key={oIdx}
                            onClick={() => handleSelectOption(currentQId, opt)}
                            className={`ui-subcard group flex items-center justify-between !p-3.5 sm:!p-4 transition-all duration-150 cursor-pointer ${isSelected
                              ? "!border-2 !border-[#003d8e] !bg-[#d3f4ff]/80 shadow-sm"
                              : "hover:!border-indigo-300 hover:!bg-[#fff]"
                              }`}
                          >
                            <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0 mr-2">
                              <span
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold transition-all ${isSelected
                                  ? "bg-[#015fc6] text-white shadow-xs"
                                  : "bg-[#f4f6ff] border border-[#DDE3FA] text-[#111044] group-hover:border-indigo-300"
                                  }`}
                              >
                                {optionLetter}
                              </span>
                              <div
                                className={`text-xs sm:text-sm md:text-[15px] leading-relaxed break-words flex-1 min-w-0 rich-text-content katex-rendered ${isSelected ? "font-semibold text-[#111044]" : "text-slate-700"
                                  }`}
                                dangerouslySetInnerHTML={{
                                  __html: renderMathInHtml(opt || ""),
                                }}
                              />
                            </div>

                            <div
                              className={`h-5 w-5 shrink-0 rounded-full border flex items-center justify-center transition-all ${isSelected
                                ? "border-[#003d8e] bg-[#015fc6] text-white"
                                : "border-slate-300 bg-white group-hover:border-indigo-400"
                                }`}
                            >
                              {isSelected && <Check className="h-3 w-3" />}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Bottom Question Navigation Controls */}
                  <div className="border-t border-slate-200/70 pt-4 mt-4 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={currentQIndex === 0}
                      onClick={() => setCurrentQIndex((prev) => Math.max(0, prev - 1))}
                      className="ui-btn-secondary !px-4 sm:!px-5 !py-2 sm:!py-2.5 cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      <span>Previous</span>
                    </button>

                    <div className="ui-badge-pill !py-1 !px-3 font-mono">
                      <span className="hidden sm:inline">{answeredCount} of {totalQuestions} answered</span>
                      <span className="sm:hidden">{answeredCount}/{totalQuestions}</span>
                    </div>

                    {currentQIndex < totalQuestions - 1 ? (
                      <button
                        type="button"
                        onClick={() => setCurrentQIndex((prev) => Math.min(totalQuestions - 1, prev + 1))}
                        className="ui-btn-primary !px-5 sm:!px-6 !py-2 sm:!py-2.5 cursor-pointer"
                      >
                        <span>Next</span>
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleFinishMcq(false)}
                        className="ui-btn-primary !px-5 sm:!px-6 !py-2 sm:!py-2.5 cursor-pointer"
                      >
                        <span>Submit</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </main>

            {/* Right: Question Palette on lg: screens */}
            <aside className="hidden lg:flex w-80 xl:w-96 flex-col shrink-0">
              {renderQuestionPalette(false)}
            </aside>
          </div>
        </div>

        {/* Mobile Question Palette Drawer Modal (< lg screens) */}
        {mobilePaletteOpen && (
          <div className="fixed inset-0 z-50 !m-0 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4 animate-fadeIn lg:hidden">
            <div className="w-full sm:max-w-md max-h-[85vh] rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl flex flex-col overflow-hidden text-slate-800">
              <div className="ui-modal-header">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-[#003d8e]" />
                  <h3 className="section-ti !text-sm">Question Palette</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setMobilePaletteOpen(false)}
                  className="ui-btn-icon !p-1.5 !rounded-full cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="overflow-y-auto custom-scrollbar flex-1 p-4 bg-[#fff]">
                {renderQuestionPalette(true)}
              </div>
            </div>
          </div>
        )}

        {/* Proctor Warning Modal */}
        {warningModalOpen && (
          <div className="ui-modal-backdrop animate-fadeIn">
            <div className="ui-modal !p-0 overflow-hidden text-center">
              <div className="ui-modal-header !justify-center">
                <div className="flex items-center gap-2 text-rose-600">
                  <AlertTriangle className="h-5 w-5" />
                  <h3 className="section-ti !text-base !text-rose-700">Proctor Alert!</h3>
                </div>
              </div>
              <div className="p-6 space-y-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 border border-rose-200 text-rose-600">
                  <AlertTriangle className="h-6 w-6" />
                </div>
                <p className="ui-body-text !text-xs text-slate-600 leading-relaxed">{warningMessage}</p>
                <button
                  type="button"
                  onClick={() => setWarningModalOpen(false)}
                  className="ui-btn-primary w-full !py-2.5 cursor-pointer"
                >
                  <span>I Understand & Return to Exam</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Test Submission Summary & Confirmation Modal */}
        {showSubmitModal && (
          <div className="ui-modal-backdrop animate-fadeIn overflow-y-auto">
            {submissionSuccess ? (
              <div className="ui-modal !p-0 overflow-hidden text-center my-auto">
                <div className="ui-modal-header !justify-center">
                  <h3 className="section-ti !text-base">Assessment Submitted Successfully!</h3>
                </div>
                <div className="p-5 sm:p-6 space-y-4">
                  <div className="flex h-14 w-14 mx-auto items-center justify-center rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200 shadow-sm">
                    <CheckCircle2 className="h-8 w-8 animate-bounce" />
                  </div>
                  <p className="ui-muted-text leading-relaxed">
                    All your responses have been recorded and evaluated. Below is your performance summary:
                  </p>

                  {/* Score & Correct Answer Stats Box */}
                  <div className="ui-card !p-3.5 grid grid-cols-2 gap-2.5 text-left text-xs">
                    <div className="ui-subcard !p-2.5">
                      <span className="block text-[10px] uppercase font-semibold text-slate-500 mb-0.5">Correct Answers</span>
                      <span className="font-mono text-base font-bold text-emerald-600">
                        {correctCount} <span className="text-slate-400 font-normal">/ {questions.length}</span>
                      </span>
                    </div>
                    <div className="ui-subcard !p-2.5">
                      <span className="block text-[10px] uppercase font-semibold text-slate-500 mb-0.5">Questions Answered</span>
                      <span className="font-mono text-base font-bold text-slate-800">
                        {Object.keys(answers).length} <span className="text-slate-400 font-normal">/ {questions.length}</span>
                      </span>
                    </div>
                    <div className="ui-subcard !p-2.5">
                      <span className="block text-[10px] uppercase font-semibold text-slate-500 mb-0.5">Time Elapsed</span>
                      <span className="font-mono text-xs sm:text-sm font-bold text-slate-800">
                        {Math.floor(Math.max(0, (testDetails?.duration_minutes || 30) * 60 - secondsRemaining) / 60)}m {Math.max(0, (testDetails?.duration_minutes || 30) * 60 - secondsRemaining) % 60}s
                      </span>
                    </div>
                    <div className="ui-subcard !p-2.5">
                      <span className="block text-[10px] uppercase font-semibold text-slate-500 mb-0.5">Score Percentage</span>
                      <span className="font-mono text-xs sm:text-sm font-bold text-[#003d8e]">
                        {questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0}%
                      </span>
                    </div>
                  </div>

                  {testDetails?.have_viva && studentReviewData?.viva_eligible === false && (
                    <div className="ui-subcard !border-amber-200 !bg-amber-50/80 p-3 text-xs text-amber-800 text-left flex items-start gap-2.5">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                      <div>
                        <span className="font-bold">Viva Round Locked</span>
                        <p className="mt-0.5 text-amber-700 text-[11px] leading-relaxed">
                          MCQ score ({questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0}%) did not meet the passing threshold ({testDetails.viva_threshold ?? 50}%) for viva interview.
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={() => router.push(`/auraiq/student-report?test_id=${testDetails?.test_id}&student_email=${encodeURIComponent(studentEmail)}`)}
                      className="ui-btn-primary w-full !py-2.5 cursor-pointer"
                    >
                      <BookOpen className="h-4 w-4" />
                      <span>View Detailed Student Report</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const timeTakenSec = Math.max(0, (testDetails?.duration_minutes || 30) * 60 - secondsRemaining);
                        const mins = Math.floor(timeTakenSec / 60);
                        const secs = timeTakenSec % 60;
                        const timeFormatted = `${mins}m ${secs}s`;
                        const clientAnsweredCount = Object.keys(answers).length;
                        const totalCount = questions.length;
                        const authorativeCorrect =
                          studentReviewData?.score_summary?.correct_count ??
                          studentReviewData?.score_summary?.correct ??
                          correctCount;
                        const authorativeUnanswered =
                          studentReviewData?.score_summary?.unanswered_count;
                        const answeredCount = authorativeUnanswered !== undefined
                          ? Math.max(0, totalCount - authorativeUnanswered)
                          : clientAnsweredCount;
                        router.replace({
                          pathname: "/auraiq/student-dashboard",
                          query: {
                            submitted: "true",
                            title: testDetails?.title || "Assessment",
                            answered: String(answeredCount),
                            correct: String(authorativeCorrect),
                            total: String(totalCount),
                            time: timeFormatted,
                            switches: String(tabSwitchCount),
                          },
                        }).catch(() => {
                          window.location.href = `/auraiq/student-dashboard?submitted=true&title=${encodeURIComponent(testDetails?.title || "Assessment")}&answered=${answeredCount}&correct=${authorativeCorrect}&total=${totalCount}&time=${encodeURIComponent(timeFormatted)}&switches=${tabSwitchCount}`;
                        });
                      }}
                      className="ui-btn-secondary w-full !py-2.5 cursor-pointer"
                    >
                      <span>Return to Dashboard</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="ui-modal-lg !p-0 overflow-hidden text-left my-auto">
                <div className="ui-modal-header">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-[#003d8e] border border-indigo-200">
                      <CheckCircle2 className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="section-ti !text-base">Submit Assessment?</h3>
                      <p className="ui-muted-text truncate">{testDetails.title}</p>
                    </div>
                  </div>
                </div>

                <div className="p-5 sm:p-6 space-y-4">
                  {/* Stats Breakdown Grid */}
                  <div className="ui-card !p-3.5 grid grid-cols-2 gap-2.5 text-xs">
                    <div className="ui-subcard !p-2.5">
                      <span className="block text-[10px] uppercase font-semibold text-slate-500 mb-0.5">Questions Answered</span>
                      <span className="font-mono text-base font-bold text-emerald-600">
                        {answeredCount} <span className="text-slate-400 font-normal">/ {totalQuestions}</span>
                      </span>
                    </div>
                    <div className="ui-subcard !p-2.5">
                      <span className="block text-[10px] uppercase font-semibold text-slate-500 mb-0.5">Unanswered</span>
                      <span className={`font-mono text-base font-bold ${totalQuestions - answeredCount > 0 ? "text-amber-600" : "text-slate-400"}`}>
                        {totalQuestions - answeredCount}
                      </span>
                    </div>
                    <div className="ui-subcard !p-2.5">
                      <span className="block text-[10px] uppercase font-semibold text-slate-500 mb-0.5">Time Elapsed</span>
                      <span className="font-mono text-xs sm:text-sm font-bold text-slate-800">
                        {formatTime((testDetails.duration_minutes || 30) * 60 - secondsRemaining)}
                      </span>
                    </div>
                    <div className="ui-subcard !p-2.5">
                      <span className="block text-[10px] uppercase font-semibold text-slate-500 mb-0.5">Tab Switches</span>
                      <span className="font-mono text-xs sm:text-sm font-bold text-slate-800">
                        {tabSwitchCount} / {testDetails.max_tab_switches || 3}
                      </span>
                    </div>
                  </div>

                  {totalQuestions - answeredCount > 0 && (
                    <div className="ui-subcard flex items-center gap-2 !border-amber-200 !bg-amber-50/80 p-3 text-xs text-amber-800">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                      <span>
                        You have {totalQuestions - answeredCount} unanswered question{totalQuestions - answeredCount > 1 ? "s" : ""}. You can return to review them before finalizing.
                      </span>
                    </div>
                  )}

                  {testDetails.have_viva ? (
                    <div className="ui-subcard flex items-center gap-2 !border-purple-200 !bg-purple-50/70 p-3 text-xs text-purple-800">
                      <Sparkles className="h-4 w-4 shrink-0 text-purple-600" />
                      <span>
                        This assessment includes an AI Viva Voice session. Upon submitting MCQs, your oral interview will commence.
                      </span>
                    </div>
                  ) : (
                    <p className="ui-muted-text leading-relaxed">
                      Upon confirmation, your assessment responses will be submitted to the examination server and the test will be marked as Completed.
                    </p>
                  )}

                  <div className="ui-modal-footer !mt-2 !flex-col-reverse sm:!flex-row">
                    <button
                      type="button"
                      disabled={submittingAssessment}
                      onClick={() => setShowSubmitModal(false)}
                      className="ui-btn-secondary w-full sm:w-auto cursor-pointer"
                    >
                      <span>Review Answers</span>
                    </button>
                    <button
                      type="button"
                      disabled={submittingAssessment}
                      onClick={confirmAndSubmitTest}
                      className="ui-btn-primary w-full sm:w-auto cursor-pointer"
                    >
                      {submittingAssessment ? (
                        <>
                          <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                          <span>Submitting...</span>
                        </>
                      ) : (
                        <>
                          <span>{testDetails.have_viva ? "Submit & Start Viva" : "Confirm & Submit Assessment"}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER: PHASE 4 — AI Conversational Viva Voice Session
  // (Full Architecture & UX Aligned with sashanth17/McqEvaluvator InterviewScreen.jsx)
  // ─────────────────────────────────────────────────────────────────────────────
  if (phase === "viva_active" && testDetails) {
    const MAX_VIVA_QUESTIONS = 10;
    const displayAsked = Math.min(vivaStats.asked, MAX_VIVA_QUESTIONS);
    const progressPercent = Math.min((displayAsked / MAX_VIVA_QUESTIONS) * 100, 100);

    return (
      <>
        <div className="space-y-4 pb-8 select-none">
          <Head>
            <title>AI Viva Voice Session — {testDetails.title}</title>
          </Head>

          {/* Top Header Card - Standard PageHeader */}
          <PageHeader
            className="ui-hero-card-curve-bottom !mb-0"
            title={testDetails.title}
            subtitle={`AI Viva Voice Session • ${testDetails.topics?.length ? (vivaTopic || testDetails.topics[0]) : "Oral Examination"}`}
            icon={<Brain className="h-6 w-6 text-[#003d8e]" />}
            records={testDetails.test_code || testDetails.secure_code}
            record2="Viva Voice Active"
            actionBtn1={
              vivaInterviewStarted
                ? {
                  label: concludingViva ? "Concluding..." : "End & View Report",
                  icon: <ArrowRight className="h-4 w-4" />,
                  onClick: handleStopVivaInterview,
                }
                : undefined
            }
          />

          <div className="ui-card-bg space-y-4">
            {/* Viva Session Progress Strip Card */}
            <div className="rounded-2xl border border-[#eceffb] bg-white px-5 py-3.5 shadow-sm flex flex-wrap items-center justify-between gap-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center gap-6 sm:gap-8">
                <div>
                  <span className="ui-muted-text block">Session progress</span>
                  <span className="section-ti block">
                    Question {vivaStats.asked} of 5
                  </span>
                </div>

                <div
                  className="flex items-center gap-1.5"
                  role="progressbar"
                  aria-label="Viva question progress"
                  aria-valuenow={vivaStats.asked}
                  aria-valuemin={0}
                  aria-valuemax={5}
                >
                  {[1, 2, 3, 4, 5].map((step) => {
                    const isCompleted = step < vivaStats.asked;
                    const isCurrent = step === vivaStats.asked;
                    return (
                      <span
                        key={step}
                        className={`h-2 w-7 sm:w-8 rounded-full transition-colors ${isCompleted
                          ? "bg-[#5563E6]"
                          : isCurrent
                            ? "bg-[#8B6CEB]"
                            : "bg-[#E8ECF4] dark:bg-slate-700"
                          }`}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                {/* Global Timer Pill */}
                <div
                  className={`rounded-2xl px-6 py-2 text-xs font-semibold flex flex-col items-start  tabular-nums ${globalSecondsLeft < 120
                    ? "bg-rose-50 text-rose-700 animate-pulse dark:bg-rose-950/40 dark:text-rose-300"
                    : "bg-[#d3f4ff] text-[#1D2D8A] dark:bg-indigo-950/60 dark:text-indigo-200"
                    }`}
                >
                  <span className="text-[14px] font-medium ">Global timer </span>
                  <span className="font-mono font-bold text-[#1D2D8A] dark:text-indigo-100">
                    {formatGlobalTime(globalSecondsLeft)}
                  </span>
                </div>

                {/* Question Timer Card */}
                <div
                  className={`rounded-xl px-6 py-2 min-w-[124px] flex flex-col justify-center ${questionSecondsLeft < 10
                    ? "bg-rose-50 border border-rose-200 animate-pulse dark:bg-rose-950/40 dark:border-rose-800"
                    : "bg-[#FDF3E3] dark:bg-amber-950/40"
                    }`}
                >
                  <span className="text-[14px] font-medium text-[#8C6A32] dark:text-amber-300 leading-tight">
                    Question timer
                  </span>
                  <span className="text-base font-bold font-mono text-[#7C5318] dark:text-amber-200 leading-tight mt-0.5 tabular-nums">
                    {formatQuestionTime(questionSecondsLeft)}
                  </span>
                </div>
              </div>
            </div>

            {/* Main Content Area */}
            <div className="w-full flex flex-col gap-4 relative">
              {/* Pre-Interview Context / Readiness Status */}
              {!vivaInterviewStarted && (
                <div>
                  {vivaContextError && !vivaContextPreparing ? (
                    <div className="ui-card border-rose-200 bg-rose-50/70 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white border border-rose-200 text-rose-600 shadow-xs">
                        <AlertTriangle className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="section-ti-sec text-rose-800">Context Preparation Error</h3>
                        <p className="mt-1 text-xs text-rose-700 leading-relaxed">{vivaContextError}</p>
                      </div>
                      <button
                        type="button"
                        disabled={!vivaConnected}
                        onClick={() => {
                          setVivaContextError(null);
                          vivaContextRetryCountRef.current = 0;
                          handleStartVivaInterview();
                        }}
                        className="ui-btn-primary w-full sm:w-auto cursor-pointer"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Retry</span>
                      </button>
                    </div>
                  ) : vivaContextPreparing ? (
                    <div className="ui-card border-indigo-200/90 flex flex-col sm:flex-row items-center gap-4">
                      <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white border border-[#DDE3FA] shadow-xs">
                        <div className="h-6 w-6 rounded-full border-3 border-indigo-200 border-t-[#003d8e] animate-spin" />
                      </div>
                      <div className="flex-1 text-center sm:text-left min-w-0">
                        <h3 className="section-ti-sec text-[#003d8e] animate-pulse">Preparing Your Interview Context…</h3>
                        <p className="ui-muted-text mt-1 leading-relaxed">
                          The AI is analysing your MCQ performance and building a personalised viva context.
                          This usually takes under a minute. Retrying automatically…
                        </p>
                        <div className="mt-2.5 w-full max-w-xs mx-auto sm:mx-0 bg-[#E8EBFE] rounded-full h-1.5 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#003d8e] to-[#6E33F9] rounded-full transition-all"
                            style={{ width: `${Math.min(100, (vivaContextRetryCountRef.current / 8) * 100)}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[10px] text-slate-500 font-mono">
                          Attempt {vivaContextRetryCountRef.current} of 8 — do not refresh
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="ui-card flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4">
                      <div className="flex items-start sm:items-center gap-3 text-center sm:text-left">
                        <div className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white border border-[#DDE3FA] text-[#003d8e] shadow-xs">
                          <Sparkles className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="flex items-center justify-center sm:justify-start gap-2">
                            <Sparkles className="h-4 w-4 text-[#003d8e] sm:hidden" />
                            <h3 className="section-ti">AI Viva Voice Examiner Online</h3>
                          </div>
                          <p className="ui-muted-text mt-0.5">
                            Audio and speech synthesis are connected. Click{" "}
                            <strong className="text-[#003d8e]">Begin Oral Interview</strong> to initiate the evaluation.
                          </p>
                        </div>
                      </div>
                      <span className="ui-badge-success shrink-0">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span>Examiner Ready</span>
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* ── Two-Column Viva Workspace: Left (AI Examiner) | Right (Your Response) ── */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                {/* LEFT COLUMN: AI Examiner */}
                <div
                  className={`ui-card rounded-2xl border border-[#eceffb] bg-white p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-5 transition-all duration-300 dark:border-slate-800 dark:bg-slate-900 ${isTransitioning ? "opacity-75" : "opacity-100"
                    }`}
                >
                  {/* Header */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#6E33F9] shrink-0" />
                      <h3 className="section-ti">AI Examiner</h3>
                    </div>

                    {!isTransitioning && currentQuestionText && (
                      <button
                        type="button"
                        onClick={toggleAudio}
                        className="ui-btn-icon"
                        title={isPlayingAudio ? "Pause Audio" : "Play Question Audio"}
                      >
                        {isPlayingAudio ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                      </button>
                    )}
                  </div>

                  {/* Center AI Orb Visual & Status */}
                  <div className="flex flex-col items-center justify-center py-2">
                    <div className="relative flex items-center justify-center">
                      {isPlayingAudio && (
                        <>
                          <span className="pointer-events-none absolute h-28 w-28 md:h-40 md:w-40 rounded-full border-2 border-indigo-400/50 animate-ai-wave" />
                          <span className="pointer-events-none absolute h-24 w-24 md:h-36 md:w-36 rounded-full bg-indigo-400/15 animate-pulse" />
                        </>
                      )}
                      <img
                        src="/assets/images/auraiq-new/ai-speak.webp"
                        alt="AI Examiner"
                        className={`relative z-10 h-36 w-auto md:h-52 object-contain ${isPlayingAudio ? "animate-ai-speak" : "transition-transform duration-300"
                          }`}
                      />
                    </div>
                    <p className={`mt-2 text-sm font-semibold text-center ${isPlayingAudio || isTransitioning ? "text-[#6E33F9] animate-pulse" : "text-[#6E33F9]"
                      }`}>
                      {isTransitioning
                        ? "Synthesizing next question..."
                        : isPlayingAudio
                          ? "AI is speaking..."
                          : !vivaInterviewStarted
                            ? "Examiner ready to begin"
                            : "Awaiting your response..."}
                    </p>
                  </div>

                  {/* Current Question Prompt Box */}
                  <div className="rounded-xl border border-indigo-300/90 bg-[#d3f4ff]/70 p-4 dark:border-indigo-700 dark:bg-indigo-950/30">
                    {isTransitioning ? (
                      <div className="flex items-center gap-3 py-4 justify-center">
                        <div className="w-5 h-5 border-2 border-[#003d8e] border-t-transparent rounded-full animate-spin" />
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          Synthesizing Next Follow-up Question...
                        </span>
                      </div>
                    ) : (
                      <>
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-[#6E33F9]">
                          {vivaInterviewStarted ? "CURRENT QUESTION" : "EXAMINER PROMPT"}
                        </span>
                        <p className="mt-1.5 text-sm sm:text-[15px] font-medium text-[#0F172A] dark:text-slate-100 leading-relaxed break-words max-h-40 overflow-y-auto custom-scrollbar">
                          {currentQuestionText ||
                            "Welcome to your AI Viva Voice evaluation. Click below to begin your personalized oral assessment."}
                        </p>

                        {!vivaInterviewStarted ? (
                          <div className="mt-4">
                            <button
                              type="button"
                              disabled={!vivaConnected || vivaContextPreparing}
                              onClick={handleStartVivaInterview}
                              className="ui-btn-primary cursor-pointer"
                            >
                              <Play className="w-4 h-4 fill-white" />
                              <span>Begin Oral Interview</span>
                            </button>
                          </div>
                        ) : (
                          currentQuestionText && (
                            <div className="mt-3 flex flex-wrap items-center gap-4">
                              <button
                                type="button"
                                onClick={replayAudio}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5E52E5] hover:text-[#003d8e] transition-colors cursor-pointer"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>Replay question</span>
                              </button>
                            </div>
                          )
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* RIGHT COLUMN: Your Response */}
                <div className="ui-card rounded-2xl border border-[#eceffb] bg-white p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="space-y-4">
                    {/* Header */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shrink-0" />
                        <h3 className="section-ti">Your Response</h3>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setIsMicOn(!isMicOn)}
                          className={isMicOn ? "ui-btn-icon cursor-pointer" : "ui-btn-icon-danger cursor-pointer"}
                          title={isMicOn ? "Microphone On" : "Microphone Muted"}
                        >
                          {isMicOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowHistoryDrawer(!showHistoryDrawer)}
                          className={showHistoryDrawer ? "ui-btn-primary-sm cursor-pointer" : "ui-btn-icon cursor-pointer"}
                          title="Toggle Q&A History"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Full-width Segmented Tab Switch: Speak Response | Type Response */}
                    <div className="flex items-center gap-1 rounded-xl bg-[#F4F7FA] p-1 dark:bg-slate-800">
                      <button
                        type="button"
                        onClick={() => setActiveResponseTab("speak")}
                        className={`ui-tab-pill-2 flex-1 justify-center cursor-pointer ${activeResponseTab === "speak" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                          }`}
                      >
                        <span>Speak Response</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveResponseTab("type")}
                        className={`ui-tab-pill-2 flex-1 justify-center cursor-pointer ${activeResponseTab === "type" ? "ui-tab-pill-2-active" : "ui-tab-pill-2-idle"
                          }`}
                      >
                        <span>Type Response</span>
                      </button>
                    </div>
                  </div>

                  {/* Body: Speak Response vs Type Response */}
                  {activeResponseTab === "speak" ? (
                    <>
                      {/* Centered Mic Image Button */}
                      <div className="flex flex-col items-center justify-center py-6">
                        <button
                          type="button"
                          onClick={toggleSpeechRecording}
                          className={`relative flex h-32 w-32 sm:h-44 sm:w-44 items-center justify-center rounded-full cursor-pointer focus:outline-none ${isRecordingSpeech
                            ? "animate-mic-glow"
                            : "transition-all duration-200 hover:scale-105 hover:shadow-[0_0_16px_rgba(99,102,241,0.22)] active:scale-95"
                            }`}
                          title={isRecordingSpeech ? "Tap to stop speaking" : "Tap to start speaking"}
                        >
                          {isRecordingSpeech && (
                            <>
                              <span className="pointer-events-none absolute inset-0 rounded-full border-2 border-indigo-400/70 bg-indigo-400/10 animate-mic-wave-1" />
                              <span className="pointer-events-none absolute inset-0 rounded-full border-2 border-sky-400/60 bg-sky-400/5 animate-mic-wave-2" />
                              <span className="pointer-events-none absolute inset-0 rounded-full border-2 border-purple-400/50 animate-mic-wave-3" />
                            </>
                          )}
                          <img
                            src="/assets/images/auraiq-new/mike-img.webp"
                            alt="Tap to speak"
                            className="relative z-10 h-full w-full rounded-full "
                          />
                        </button>

                        {isRecordingSpeech ? (
                          <div className="mt-4 flex items-center justify-center gap-2 text-center">
                            <span className="inline-flex h-4 items-center gap-0.5" aria-hidden="true">
                              {[0, 0.15, 0.3, 0.15, 0].map((delay, idx) => (
                                <span
                                  key={idx}
                                  className="h-3.5 w-1 rounded-full bg-gradient-to-t from-[#003d8e] to-[#38BDF8] animate-mic-bar"
                                  style={{ animationDelay: `${delay}s` }}
                                />
                              ))}
                            </span>
                            <p className="text-xs font-semibold text-[#6E33F9]">
                              Listening... Tap to stop speaking
                            </p>
                          </div>
                        ) : (
                          <p className="ui-muted-text mt-3 text-center">
                            Tap to start speaking
                          </p>
                        )}
                      </div>

                      {/* Live Transcription Box */}
                      <div className="rounded-xl border border-[#DDE3FA]/70 bg-[#d3f4ff]/65 p-4 flex flex-col justify-between min-h-[112px] dark:border-slate-700 dark:bg-slate-800/70">
                        <div>
                          <div className="section-ti-sec">Live transcription</div>
                          <div className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200 max-h-24 overflow-y-auto custom-scrollbar">
                            {vivaInput ? (
                              vivaInput
                            ) : speechNotice ? (
                              <span className="text-amber-700 dark:text-amber-300">{speechNotice}</span>
                            ) : (
                              <span className="text-slate-400">Your spoken answer will appear here...</span>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                          {vivaInput ? (
                            <button
                              type="button"
                              onClick={() => {
                                speechFinalRef.current = "";
                                setVivaInput("");
                              }}
                              className="text-rose-500 hover:underline font-semibold cursor-pointer"
                            >
                              Clear
                            </button>
                          ) : (
                            <span />
                          )}
                          <span className="font-mono text-[11px] text-slate-400">
                            {vivaInput.length} characters
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="flex-1 flex flex-col justify-between gap-3">
                      <textarea
                        value={vivaInput}
                        onChange={(e) => setVivaInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                            handleSendVivaAnswer();
                          }
                        }}
                        disabled={isSubmitting || !vivaInterviewStarted}
                        placeholder="Type your structured answer to the question (Press Ctrl+Enter or click Submit Answer)..."
                        className="ui-input mt-0 flex-1 min-h-[220px] custom-scrollbar resize-none"
                      />
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>Tip: Press Ctrl+Enter to submit response</span>
                        <div className="flex items-center gap-3">
                          {vivaInput && (
                            <button
                              type="button"
                              onClick={() => {
                                speechFinalRef.current = "";
                                setVivaInput("");
                              }}
                              className="text-rose-500 hover:underline font-semibold cursor-pointer"
                            >
                              Clear
                            </button>
                          )}
                          <span className="font-mono">{vivaInput.length} characters</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* ── Bottom Session Status & Submit Bar ──────────────────────── */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${vivaInterviewStarted ? "bg-emerald-500 animate-pulse" : "bg-indigo-500"}`} />
                    <span className="ui-muted-text">
                      {vivaInterviewStarted ? "Live viva session" : "Viva session ready"}
                    </span>
                  </div>

                  {vivaInterviewStarted && (
                    <button
                      type="button"
                      disabled={concludingViva}
                      onClick={handleStopVivaInterview}
                      className="ui-btn-secondary-sm border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                      title="Conclude Viva Session and generate final report"
                    >
                      {concludingViva ? (
                        <>
                          <div className="w-3 h-3 border-2 border-rose-500 border-t-transparent rounded-full animate-spin" />
                          <span>Concluding...</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5 text-rose-600" />
                          <span>Conclude</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!vivaInput.trim() || isSubmitting || !vivaInterviewStarted}
                  onClick={() => handleSendVivaAnswer()}
                  className="ui-btn-primary cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      <span>Evaluating...</span>
                    </>
                  ) : (
                    <>
                      <span>Submit Answer</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>

              {/* Collapsible Transcript History Drawer */}
              {showHistoryDrawer && (
                <div className="ui-card w-full animate-fadeIn">
                  <div className="ui-card-header !pb-3 mb-4">
                    <div className="flex items-center gap-2">
                      <span className="ui-icon-badge !h-7 !w-7">
                        <Brain className="h-4 w-4" />
                      </span>
                      <h4 className="section-ti !text-sm">Interview Transcript & Live Evaluations</h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowHistoryDrawer(false)}
                      className="ui-btn-secondary-sm cursor-pointer"
                    >
                      <span>Close</span>
                    </button>
                  </div>

                  <div ref={chatScrollRef} className="max-h-72 overflow-y-auto space-y-3 pr-1 custom-scrollbar">
                    {vivaMessages.map((msg) => {
                      const isAi = msg.sender === "ai";
                      if (msg.sender === "system") {
                        return (
                          <div key={msg.id} className="text-center text-[11px] font-medium text-slate-500 py-1">
                            {msg.text}
                          </div>
                        );
                      }

                      return (
                        <div
                          key={msg.id}
                          className={`ui-subcard !p-3.5 text-xs leading-relaxed ${isAi
                            ? "!bg-white text-slate-700"
                            : "!bg-[#d3f4ff]/70 !border-indigo-200/80 text-[#111044] ml-4 sm:ml-6"
                            }`}
                        >
                          <div className="flex items-center justify-between mb-1 text-[10px] font-bold text-slate-500">
                            <span className={isAi ? "text-[#003d8e]" : "text-indigo-700"}>
                              {isAi ? "AI Examiner" : "Your Answer"}
                            </span>
                            <span>{msg.timestamp}</span>
                          </div>
                          <p>{msg.text}</p>

                          {msg.evaluation && typeof msg.evaluation.accuracy === "number" && (
                            <div
                              className={`mt-2 ${msg.evaluation.accuracy >= 0.6 ? "ui-badge-success" : "ui-badge-warning"
                                } !rounded-xl !px-2.5 !py-1.5 !text-[11px] flex w-full justify-start`}
                            >
                              Accuracy: {Math.round(msg.evaluation.accuracy * 100)}% — {msg.evaluation.reasoning}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Fullscreen Overlay when Concluding Viva & Generating Report */}
        {concludingViva && (
          <div className="ui-modal-backdrop z-[100] animate-fadeIn">
            <div className="ui-modal text-center !p-7 space-y-3">
              <div className="w-12 h-12 mx-auto border-4 border-[#003d8e] border-t-transparent rounded-full animate-spin" />
              <h3 className="section-ti !text-lg">Concluding Viva Examination</h3>
              <p className="ui-muted-text leading-relaxed animate-pulse">
                Synthesizing your assessment report and compiling topic-wise analysis. Please wait...
              </p>
            </div>
          </div>
        )}
      </>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER: PHASE 5 — Assessment Completion / Evaluation Report
  // If Viva was not conducted (MCQ-only test, or student did not pass viva threshold):
  // Render MCQ Results Alone as requested!
  // ─────────────────────────────────────────────────────────────────────────────
  if (!vivaReport) {
    const scorePctCalc =
      studentReviewData?.score_summary?.score_pct ??
      (questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0);
    const isPass = scorePctCalc >= 40;

    return (
      <div className="space-y-4 pb-8">
        <Head>
          <title>Assessment Complete — {testDetails?.title || "Evaluation"}</title>
        </Head>

        {/* Standard PageHeader */}
        <PageHeader
          className="ui-hero-card-curve-bottom !mb-0"
          title={testDetails?.title || "Assessment Complete"}
          subtitle={`Examination Concluded &bull; <span class="font-semibold text-slate-700">${studentEmail}</span>`}
          icon={<CheckCircle2 className="h-6 w-6 text-[#003d8e]" />}
          records={testDetails?.test_code || testDetails?.secure_code || passcode || "N/A"}
          record2="Completed"
          actionBtn1={{
            label: "Dashboard",
            icon: <ChevronLeft className="h-4 w-4" />,
            onClick: () => router.push("/auraiq/student-dashboard"),
            outline: true,
          }}
        />

        <div className="ui-card-bg flex justify-center py-4 sm:py-6">
          <div className="ui-card w-full max-w-3xl !p-6 sm:!p-8 text-center">
            <div className="max-w-2xl mx-auto w-full space-y-5 sm:space-y-6">
              <div className="flex h-16 w-16 mx-auto items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 shadow-sm">
                <CheckCircle2 className="h-8 w-8" />
              </div>

              <div className="space-y-2">
                <span className="ui-badge-success uppercase tracking-wider">
                  Examination Concluded
                </span>
                <h1 className="section-ti !text-xl sm:!text-2xl">
                  {testDetails?.title || "MCQ Assessment"}
                </h1>
                <p className="ui-muted-text">
                  Candidate: <strong className="text-slate-800">{studentEmail}</strong> &bull; Code:{" "}
                  <span className="font-mono text-[#003d8e] font-semibold">{testDetails?.secure_code || passcode || "N/A"}</span>
                </p>
              </div>

              {testDetails?.have_viva && studentReviewData?.viva_eligible === false && (
                <div className="ui-subcard w-full !border-amber-200 !bg-amber-50/70 !p-4 text-xs text-amber-800 text-left flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">Viva Voice Requirement Notice</p>
                    <p className="mt-0.5 text-amber-900/90 leading-relaxed text-[11px] sm:text-xs">
                      This test included an oral viva requiring a minimum score of {testDetails.viva_threshold ?? 50}%.
                      Your score ({scorePctCalc}%) did not meet this threshold, so the oral interview was not activated.
                    </p>
                  </div>
                </div>
              )}

              {/* Score Stats Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full text-left">
                <StatTabCard
                  label="Score"
                  count={`${scorePctCalc}%`}
                  colorTheme="indigo"
                />
                <StatTabCard
                  label="Correct"
                  count={studentReviewData?.score_summary?.correct ?? correctCount}
                  colorTheme="emerald"
                />
                <StatTabCard
                  label="Answered"
                  count={`${Object.keys(answers).length} / ${questions.length}`}
                  colorTheme="amber"
                />
                <StatTabCard
                  label="Result"
                  count={isPass ? "Passed" : "Needs Review"}
                  valueClassName={`!text-[15px] sm:!text-[16px] !leading-6 ${isPass ? "!text-emerald-700" : "!text-amber-700"}`}
                  colorTheme="purple"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full pt-1">
                <button
                  type="button"
                  onClick={() =>
                    router.push(
                      `/auraiq/student-report?test_id=${testDetails?.test_id}&student_email=${encodeURIComponent(
                        studentEmail
                      )}`
                    )
                  }
                  className="ui-btn-primary w-full min-w-0 !shrink !py-3 !px-5 cursor-pointer"
                >
                  <BookOpen className="h-4 w-4 shrink-0" />
                  <span>View Full Student Report</span>
                </button>
                <button
                  type="button"
                  onClick={() => router.push("/auraiq/student-dashboard")}
                  className="ui-btn-secondary w-full min-w-0 !shrink !py-3 !px-5 cursor-pointer"
                >
                  <span>Dashboard</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // If vivaReport exists, render the Comprehensive Assessment & Viva Evaluation Report
  const vivaScorePct =
    studentReviewData?.score_summary?.score_pct ??
    (questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0);
  const isPassResult = vivaScorePct >= 40;
  const vivaScoreVal =
    (normalizedReport?.session_metrics as any)?.viva_score ??
    studentReviewData?.viva_score;

  const renderMcqReviewContent = () => {
    if (loadingStudentReview) {
      return (
        <div className="ui-card p-8 text-center space-y-3">
          <div className="mx-auto h-7 w-7 animate-spin rounded-full border-3 border-[#003d8e] border-t-transparent" />
          <p className="ui-muted-text">Loading answer evaluation...</p>
        </div>
      );
    }

    if (studentReviewData?.can_view_detailed_answers === false) {
      return (
        <div className="ui-subcard !border-amber-200 !bg-amber-50/70 p-6 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <Lock className="h-6 w-6" />
          </div>
          <h4 className="section-ti !text-base !text-amber-900">Question Answer Key Locked</h4>
          <p className="text-xs text-amber-800/90 max-w-lg mx-auto leading-relaxed">
            {studentReviewData.message ||
              "Detailed question-by-question review with correct options will unlock automatically after the test window ends for all candidates."}
          </p>
        </div>
      );
    }

    if (studentReviewData?.questions && studentReviewData.questions.length > 0) {
      return (
        <div className="space-y-4">
          {studentReviewData.questions.map((q: any) => (
            <div
              key={q.question_id}
              className={`ui-card space-y-3 transition-colors ${q.is_correct
                ? "!border-emerald-200/90"
                : q.selected_option
                  ? "!border-rose-200/90"
                  : ""
                }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="text-sm font-bold text-[#111044] dark:text-white leading-snug rich-text-content katex-rendered flex-1 min-w-0">
                  <span className="text-[#003d8e] mr-2 font-mono">Q{q.question_index}.</span>
                  <span
                    dangerouslySetInnerHTML={{
                      __html: renderMathInHtml(q.question_string || ""),
                    }}
                  />
                </div>
                <span
                  className={`shrink-0 ${q.is_correct
                    ? "ui-badge-success"
                    : q.selected_option
                      ? "ui-badge-danger"
                      : "ui-badge-pill !py-0.5 !px-2.5 !text-[11px]"
                    }`}
                >
                  {q.is_correct ? (
                    <>
                      <CheckCircle className="h-3 w-3" /> Correct
                    </>
                  ) : q.selected_option ? (
                    <>
                      <XCircle className="h-3 w-3" /> Incorrect
                    </>
                  ) : (
                    "Unanswered"
                  )}
                </span>
              </div>

              {/* Options List */}
              <div className="space-y-2 pt-1">
                {q.options.map((optText: string, oIdx: number) => {
                  const isSelected =
                    String(q.selected_option).trim().toLowerCase() === String(optText).trim().toLowerCase();
                  const isCorrectOpt =
                    String(q.correct_option).trim().toLowerCase() === String(optText).trim().toLowerCase();

                  let optStyle = "";
                  if (isCorrectOpt) {
                    optStyle = "!border-emerald-300 !bg-emerald-50/80 text-emerald-900 font-semibold";
                  } else if (isSelected && !isCorrectOpt) {
                    optStyle = "!border-rose-300 !bg-rose-50/80 text-rose-900";
                  }

                  return (
                    <div
                      key={oIdx}
                      className={`ui-subcard flex items-center justify-between !p-3 text-xs ${optStyle}`}
                    >
                      <span className="flex items-center gap-2 flex-1 min-w-0">
                        <span className="font-mono text-slate-500 shrink-0">{String.fromCharCode(65 + oIdx)}.</span>
                        <span
                          className="rich-text-content katex-rendered flex-1 min-w-0"
                          dangerouslySetInnerHTML={{
                            __html: renderMathInHtml(optText || ""),
                          }}
                        />
                      </span>
                      {isCorrectOpt && (
                        <span className="ui-badge-success !text-[10px] shrink-0 ml-2">
                          Correct Answer
                        </span>
                      )}
                      {isSelected && !isCorrectOpt && (
                        <span className="ui-badge-danger !text-[10px] shrink-0 ml-2">
                          Your Choice
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {q.explanation && (
                <div className="ui-subcard !border-indigo-200/80 !bg-[#d3f4ff]/60 p-3 text-xs text-[#111044]">
                  <span className="font-bold text-[#003d8e] mr-1">Explanation:</span>
                  <div
                    className="rich-text-content katex-rendered mt-1 text-slate-700"
                    dangerouslySetInnerHTML={{
                      __html: renderMathInHtml(q.explanation || ""),
                    }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      );
    }

    return (
      <div className="ui-empty-state !py-8">
        <p className="ui-muted-text">Question evaluation summary will appear here once finalized.</p>
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-12">
      <Head>
        <title>Assessment Report — {testDetails?.title || "Evaluation"}</title>
      </Head>

      {/* Standard PageHeader */}
      <PageHeader
        className="ui-hero-card-curve-bottom !mb-0"
        title={testDetails?.title || "Assessment Report"}
        subtitle={`Assessment & AI Viva Voice Report &bull; <span class="font-semibold text-slate-700">${studentEmail}</span>`}
        icon={<Award className="h-6 w-6 text-[#003d8e]" />}
        records={testDetails?.test_code || testDetails?.secure_code || passcode || "N/A"}
        record2="Evaluated"
        actionBtn1={{
          label: "Dashboard",
          icon: <ChevronLeft className="h-4 w-4" />,
          onClick: () => router.push("/auraiq/student-dashboard"),
          outline: true,
        }}
      />

      {/* KPI Metric Cards - Standard Horizontal Pastel StatTabCards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTabCard
          icon={<Award className="h-8 w-8 shrink-0 text-color2" />}
          label="Evaluated Score"
          subLabel={isPassResult ? "Passed" : "Needs Review"}
          count={`${vivaScorePct}%`}
          colorTheme="indigo"
        />
        <StatTabCard
          icon={<CheckCircle className="h-8 w-8 shrink-0 text-[#ba3de7] dark:text-[#ba3de7]" />}
          label="MCQ Accuracy"
          subLabel={`${studentReviewData?.score_summary?.correct ?? correctCount} of ${questions.length} questions`}
          count={studentReviewData?.score_summary?.correct ?? correctCount}
          colorTheme="emerald"
        />
        <StatTabCard
          icon={<Sparkles className="h-8 w-8 shrink-0 text-amber-500" />}
          label="AI Viva Voice"
          subLabel="Oral Viva Voice"
          count={
            vivaScoreVal !== undefined && vivaScoreVal !== null
              ? `${vivaScoreVal}%`
              : (normalizedReport?.assessment_summary?.overall_understanding?.replace(/_/g, " ") || "Evaluated")
          }
          valueClassName={
            vivaScoreVal === undefined || vivaScoreVal === null
              ? "!text-[15px] sm:!text-[17px] !leading-6 capitalize"
              : undefined
          }
          colorTheme="amber"
        />
        <StatTabCard
          icon={<Target className="h-8 w-8 shrink-0 text-purple-600" />}
          label="Overall Result"
          subLabel="Integrity Verified"
          count={isPassResult ? "Passed" : "Needs Review"}
          valueClassName="!text-[15px] sm:!text-[17px] !leading-6"
          colorTheme="purple"
        />
      </div>

      {/* Mode Toggle + Report Section (.ui-card-bg + .ui-tab-bar-in + .ui-tab-pill) */}
      <div className="ui-card-bg space-y-4">
        <div className="ui-card-compact flex flex-wrap items-center justify-between gap-3">
          <div className="ui-tab-bar-in !flex-nowrap max-w-full overflow-x-auto scrollbar-thin">
            <button
              type="button"
              onClick={() => setResultActiveTab("viva")}
              className={`ui-tab-pill !px-3.5 !py-1.5 cursor-pointer ${resultActiveTab === "viva" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                }`}
            >
              <Sparkles className={`${resultActiveTab === "viva" ? "text-white" : "text-amber-500"} h-3.5 w-3.5`} />
              <span>AI Viva Voice Report</span>
            </button>
            <button
              type="button"
              onClick={() => setResultActiveTab("mcq")}
              className={`ui-tab-pill !px-3.5 !py-1.5 cursor-pointer ${resultActiveTab === "mcq" ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                }`}
            >
              <BookOpen className={`${resultActiveTab === "mcq" ? "text-white" : "text-tabicon"} h-3.5 w-3.5`} />
              <span>MCQ Question Breakdown</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              router.push(
                `/auraiq/student-report?test_id=${testDetails?.test_id}&student_email=${encodeURIComponent(
                  studentEmail
                )}`
              )
            }
            className="ui-btn-secondary-sm cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Open Full Student Report</span>
          </button>
        </div>

        {resultActiveTab === "viva" ? (
          <VivaResultComponent
            report={normalizedReport}
            testDetails={{
              title: testDetails?.title,
              secure_code: testDetails?.secure_code,
              passcode: passcode,
              test_id: testDetails?.test_id,
              topics: testDetails?.topics,
            }}
            studentEmail={studentEmail}
            dialogueMessages={vivaMessages}
            mode="adaptive"
            showHeaderCard={false}
            showFooterActions={true}
            onBackToDashboard={() => router.push("/auraiq/student-dashboard")}
            detailedReviewSlot={
              <div className="space-y-4 mt-6">
                <div className="ui-card-header">
                  <div className="flex items-center gap-2">
                    <span className="ui-icon-badge">
                      <HelpCircle className="h-4 w-4" />
                    </span>
                    <h3 className="section-ti">Detailed Question Review & Answer Key</h3>
                  </div>
                </div>
                {renderMcqReviewContent()}
              </div>
            }
          />
        ) : (
          <div className="ui-card space-y-4">
            <div className="ui-card-header">
              <div>
                <h2 className="section-ti flex items-center gap-2 flex-wrap">
                  <span>Detailed Question Review & Answer Key</span>
                  {studentReviewData?.can_view_detailed_answers ? (
                    <span className="ui-badge-success">Answer Key Unlocked</span>
                  ) : (
                    <span className="ui-badge-warning">
                      <Lock className="h-3 w-3" /> Locked
                    </span>
                  )}
                </h2>
                <p className="ui-muted-text mt-0.5">
                  Inspect questions, submitted responses, and official rationale.
                </p>
              </div>
            </div>
            {renderMcqReviewContent()}
          </div>
        )}
      </div>
    </div>
  );
}
