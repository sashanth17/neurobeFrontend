import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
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

  // Viva Voce State (Aligned with sashanth17/McqEvaluvator)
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
  const [isMicOn, setIsMicOn] = useState(true);
  const [activeResponseTab, setActiveResponseTab] = useState<"type" | "speak">("type");
  const [isRecordingSpeech, setIsRecordingSpeech] = useState(false);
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
  const stopCalledRef = useRef<boolean>(false);
  // Tracks how many times we auto-retried START_INTERVIEW while context was preparing
  const vivaContextRetryCountRef = useRef<number>(0);
  const vivaContextRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ─────────────────────────────────────────────────────────────────────────
  // Setup & Theme Styling
  // ─────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    dispatch(setPageTitle("Proctored Assessment & AI Viva — Neurobe"));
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
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.rate = 0.95;
      utterance.pitch = 1.0;
      utterance.onstart = () => setIsPlayingAudio(true);
      utterance.onend = () => setIsPlayingAudio(false);
      utterance.onerror = () => setIsPlayingAudio(false);
      window.speechSynthesis.speak(utterance);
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

  const initSpeechRecognition = useCallback(() => {
    if (typeof window === "undefined") return null;
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return null;

    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";

    rec.onresult = (event: any) => {
      let finalTranscript = "";
      let interimTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        } else {
          interimTranscript += event.results[i][0].transcript;
        }
      }

      setVivaInput((prev) => {
        const base = prev.trim();
        const addition = (finalTranscript || interimTranscript).trim();
        return addition ? (base ? `${base} ${addition}` : addition) : prev;
      });
    };

    rec.onerror = (e: any) => {
      console.warn("Speech recognition notice:", e.error);
      setIsRecordingSpeech(false);
    };

    rec.onend = () => {
      setIsRecordingSpeech(false);
    };

    return rec;
  }, []);

  const toggleSpeechRecording = () => {
    if (!recognitionRef.current) {
      recognitionRef.current = initSpeechRecognition();
    }

    if (!recognitionRef.current) {
      alert("Speech recognition is not natively supported in this browser. Please use Chrome or Edge, or type your response.");
      return;
    }

    if (isRecordingSpeech) {
      try {
        recognitionRef.current.stop();
      } catch { }
      setIsRecordingSpeech(false);
    } else {
      try {
        recognitionRef.current.start();
        setIsRecordingSpeech(true);
      } catch (err) {
        console.warn("Could not start speech recognition:", err);
      }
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
        Success(data.message || "MCQ submitted! Transitioning to live AI Viva Voce session.");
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
        ? `student_${router.query.student_id}@neurobe.edu`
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
  // 5. Viva Voce WebSocket Lifecycle
  // ─────────────────────────────────────────────────────────────────────────
  const transitionToViva = () => {
    setShowSubmitModal(false);
    setSubmittingAssessment(false);
    setSubmissionSuccess(false);
    setPhase("viva_active");
    setVivaConnected(true);
    appendVivaMsg(
      "system",
      "MCQ examination completed and qualification threshold met! AI Viva Voce is ready. Click 'Begin Interview' to start."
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

    if (isRecordingSpeech && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch { }
      setIsRecordingSpeech(false);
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
          <title>Enter Assessment Code — Neurobe</title>
        </Head>

        {/* Standard PageHeader */}
        <PageHeader
          title="Secure Test Portal"
          subtitle="Enter your unique access passcode to join the proctored examination"
          icon={<Lock className="h-6 w-6 text-[#2E24F6]" />}
          records="Passcode Required"
          actionBtn1={{
            label: "Dashboard",
            icon: <ChevronLeft className="h-4 w-4" />,
            onClick: () => router.push("/neurobe/student-dashboard"),
            outline: true,
          }}
        />

        <div className="flex items-center justify-center py-6">
          <div className="w-full max-w-md space-y-4 sm:space-y-5 rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-7 shadow-xl">
            {/* Header */}
            <div className="text-center space-y-2">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#1D0EFF] to-[#6E33F9] text-white shadow-lg shadow-indigo-500/25">
                <Lock className="h-7 w-7" />
              </div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">Secure Test Portal</h1>
              <p className="text-xs text-slate-500">
                Enter the unique access passcode issued by your course instructor to join the examination.
              </p>
            </div>

            {/* Form */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Passcode / Secure Key
                </label>
                <input
                  type="text"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === "Enter" && handleVerifyCode()}
                  placeholder="e.g. CS-5HZ or MCQ-XXXX"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-center font-mono text-base font-bold tracking-widest text-[#1D0EFF] placeholder-slate-400 outline-none focus:border-[#1D0EFF] focus:bg-white focus:ring-4 focus:ring-indigo-100 uppercase transition-all"
                  autoFocus
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 sm:p-3 text-xs text-slate-600 flex items-center gap-2.5">
                <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span className="truncate">
                  Attending as: <strong className="text-slate-800">{studentEmail}</strong>
                </span>
              </div>

              <button
                type="button"
                disabled={verifying || !passcode.trim()}
                onClick={() => handleVerifyCode()}
                className="ui-btn-primary w-full py-3 text-xs sm:text-sm font-semibold rounded-xl flex items-center justify-center gap-2 shadow-md shadow-indigo-500/20 disabled:opacity-50 transition-all cursor-pointer"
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
                onClick={() => router.push("/neurobe/student-dashboard")}
                className="text-xs text-slate-500 hover:text-[#1D0EFF] transition-colors font-medium cursor-pointer"
              >
                ← Return to Student Dashboard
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
          <title>Assessment Scheduled — Neurobe</title>
        </Head>

        {/* Standard PageHeader */}
        <PageHeader
          title={testDetails?.title || "Assessment Scheduled"}
          subtitle={`${testDetails?.unit_name || "Academic Assessment"} • Starts in: ${timeFormatted}`}
          icon={<Clock className="h-6 w-6 text-[#2E24F6]" />}
          records={testDetails?.test_code || testDetails?.secure_code || passcode}
          record2="Scheduled"
          actionBtn1={{
            label: "Dashboard",
            icon: <ChevronLeft className="h-4 w-4" />,
            onClick: () => router.push("/neurobe/student-dashboard"),
            outline: true,
          }}
        />

        <div className="flex items-center justify-center py-6">
          <div className="w-full max-w-md space-y-4 sm:space-y-5 rounded-2xl border border-amber-200 bg-white p-5 sm:p-7 shadow-xl text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 shadow-sm">
              <Clock className="h-7 w-7 animate-pulse" />
            </div>

            <div className="space-y-1.5">
              <h1 className="text-lg font-bold text-slate-900">Assessment Opening Soon</h1>
              <p className="text-xs text-slate-500 leading-relaxed">
                {preWindowMsg || "The scheduled window for this assessment has not started yet. Please wait until the start time."}
              </p>
            </div>

            <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-4 space-y-1">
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
                className="ui-btn-primary w-full py-3 text-xs sm:text-sm font-semibold rounded-xl flex items-center justify-center gap-2 shadow-md shadow-indigo-500/20 disabled:opacity-50 transition-all cursor-pointer"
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
                className="text-xs text-slate-500 hover:text-[#1D0EFF] transition-colors font-medium cursor-pointer"
              >
                ← Back to Code Entry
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
          title={testDetails.title}
          subtitle={`${testDetails.unit_name || "Academic Assessment"} • Duration: ${testDetails.duration_minutes} Mins`}
          icon={<ShieldAlert className="h-6 w-6 text-[#2E24F6]" />}
          records={testDetails.test_code || testDetails.secure_code}
          record2="Passcode Verified"
          actionBtn1={{
            label: "Dashboard",
            icon: <ChevronLeft className="h-4 w-4" />,
            onClick: () => router.push("/neurobe/student-dashboard"),
          }}
        />

        {/* Test Meta Cards - Standard Horizontal Pastel StatTabCards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatTabCard
            icon={<Timer className="h-8 w-8 shrink-0 text-indigo-600 dark:text-indigo-400" />}
            label="Duration"
            subLabel="Allotted Time"
            count={`${testDetails.duration_minutes} Mins`}
            colorTheme="indigo"
            active={false}
          />
          <StatTabCard
            icon={<ShieldAlert className="h-8 w-8 shrink-0 text-amber-600 dark:text-amber-400" />}
            label="Tab Limit"
            subLabel="Security Violations"
            count={`${testDetails.max_tab_switches || 3} Max`}
            colorTheme="amber"
            active={false}
          />
          <StatTabCard
            icon={<HelpCircle className="h-8 w-8 shrink-0 text-emerald-600 dark:text-emerald-400" />}
            label="Questions"
            subLabel="Question Pool"
            count="Randomized"
            colorTheme="emerald"
            active={false}
          />
          <StatTabCard
            icon={<Brain className="h-8 w-8 shrink-0 text-purple-600 dark:text-purple-400" />}
            label="AI Viva Voce"
            subLabel="Oral Session"
            count={testDetails.have_viva ? "Included" : "None"}
            colorTheme="purple"
            active={false}
          />
        </div>

        {/* Strict Proctoring Rules Card */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm space-y-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-5 space-y-3 dark:border-amber-900/50 dark:bg-amber-950/20">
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
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
            <button
              type="button"
              onClick={() => setPhase("enter_code")}
              className="ui-btn-secondary w-full sm:w-auto px-6 py-2.5 text-xs font-semibold rounded-xl text-center cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleStartExam}
              className="ui-btn-primary w-full sm:w-auto px-8 py-3 text-sm font-semibold rounded-xl flex items-center justify-center gap-2 shadow-md shadow-indigo-500/20 cursor-pointer"
            >
              <span>Begin Assessment</span>
              <ArrowRight className="h-4 w-4" />
            </button>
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

    const renderQuestionPalette = (isMobileModal: boolean = false) => (
      <div className={`rounded-2xl border border-slate-200/90 bg-white p-4 flex flex-col justify-between shadow-xs ${isMobileModal ? "" : "flex-1"}`}>
        <div>
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">Question Palette</h4>
            <span className="font-mono text-xs text-[#1D0EFF] font-bold">
              {Math.round((answeredCount / Math.max(totalQuestions, 1)) * 100)}%
            </span>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-1 mb-3 text-[11px] font-semibold border-b border-slate-100 pb-2">
            <button
              type="button"
              onClick={() => setMcqPaletteFilter("all")}
              className={`rounded-lg px-2.5 py-1 transition-colors ${
                mcqPaletteFilter === "all" ? "bg-[#1D0EFF] text-white shadow-xs font-bold" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              All ({totalQuestions})
            </button>
            <button
              type="button"
              onClick={() => setMcqPaletteFilter("answered")}
              className={`rounded-lg px-2.5 py-1 transition-colors ${
                mcqPaletteFilter === "answered"
                  ? "bg-emerald-600 text-white shadow-xs font-bold"
                  : "text-slate-600 hover:bg-emerald-50"
              }`}
            >
              Done ({answeredCount})
            </button>
            <button
              type="button"
              onClick={() => setMcqPaletteFilter("flagged")}
              className={`rounded-lg px-2.5 py-1 transition-colors ${
                mcqPaletteFilter === "flagged"
                  ? "bg-amber-500 text-white shadow-xs font-bold"
                  : "text-slate-600 hover:bg-amber-50"
              }`}
            >
              Flagged ({flaggedQuestions.size})
            </button>
          </div>

          {/* Questions Grid */}
          <div className={`grid ${isMobileModal ? "grid-cols-5 sm:grid-cols-6" : "grid-cols-5"} gap-2 max-h-64 overflow-y-auto pr-1 custom-scrollbar`}>
            {questions.map((q, idx) => {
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
                  className={`h-9 w-9 rounded-xl text-xs font-bold transition-all cursor-pointer relative ${
                    isCurrent
                      ? "ring-2 ring-indigo-500 ring-offset-2 bg-[#1D0EFF] text-white shadow-md shadow-indigo-500/25"
                      : isFlg
                        ? "bg-amber-50 border border-amber-300 text-amber-800 hover:bg-amber-100"
                        : isAnswered
                          ? "bg-emerald-50 border border-emerald-300 text-emerald-800 hover:bg-emerald-100"
                          : "bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100 hover:border-slate-300"
                  }`}
                >
                  {idx + 1}
                  {isFlg && <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-amber-500 ring-1 ring-white" />}
                </button>
              );
            })}
          </div>

          {/* Legend */}
          <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-[11px] text-slate-600">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-md bg-emerald-100 border border-emerald-400" />
              <span>Answered ({answeredCount})</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-md bg-amber-100 border border-amber-400" />
              <span>Flagged for Review ({flaggedQuestions.size})</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-md bg-slate-100 border border-slate-300" />
              <span>Unanswered ({totalQuestions - answeredCount})</span>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-3 mt-4 text-[11px] text-slate-500">
          <span className="font-semibold text-slate-700">Proctor Integrity:</span> All actions are streamed to the supervisor.
        </div>
      </div>
    );

    return (
      <div className="space-y-4 pb-8 select-none">
        <Head>
          <title>{testDetails.title} — Active Assessment</title>
        </Head>

        {/* Top Header Card - Standard PageHeader */}
        <PageHeader
          title={testDetails.title}
          subtitle={`${testDetails.unit_name || "Academic Assessment"} • Duration: ${testDetails.duration_minutes} Mins • Total Questions: ${totalQuestions}`}
          icon={<Brain className="h-6 w-6 text-[#2E24F6]" />}
          records={testDetails.test_code || testDetails.secure_code}
          record2="Live Assessment"
          actionBtn1={{
            label: "Finish & Submit →",
            icon: <ArrowRight className="h-4 w-4" />,
            onClick: () => handleFinishMcq(false),
          }}
        />

        {/* Live Proctoring Status Strip Card */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs">
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <span className="flex items-center gap-1.5 rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-1.5 text-xs font-bold text-[#1D0EFF]">
              <Target className="h-3.5 w-3.5" />
              <span>Question {currentQIndex + 1} of {totalQuestions}</span>
            </span>
            <span className="text-xs font-semibold text-slate-500">
              {answeredCount} of {totalQuestions} Answered
            </span>
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping shrink-0" />
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Tab switch tracker */}
            <div className="flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>
                <span className="hidden sm:inline">Switches: </span>{tabSwitchCount}/{testDetails.max_tab_switches || 3}
              </span>
            </div>

            {/* Live Timer */}
            <div
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-mono font-bold border shadow-xs ${
                secondsRemaining < 300
                  ? "bg-red-50 text-red-600 border-red-200 animate-pulse"
                  : secondsRemaining < 600
                    ? "bg-amber-50 text-amber-700 border-amber-200"
                    : "bg-indigo-50 text-[#1D0EFF] border-indigo-200"
              }`}
            >
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>{formatTime(secondsRemaining)}</span>
            </div>

            {/* WS Connectivity Badge */}
            <span
              className={`flex items-center gap-1 text-xs font-semibold ${
                wsConnected ? "text-emerald-600" : "text-red-500"
              }`}
            >
              {wsConnected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              <span className="hidden md:inline">{wsConnected ? "Live" : "Offline"}</span>
            </span>

            {/* Mobile Palette Button */}
            <button
              type="button"
              onClick={() => setMobilePaletteOpen(true)}
              className="lg:hidden p-1.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
              title="Question Palette"
            >
              <Target className="h-4 w-4 text-[#1D0EFF]" />
            </button>
          </div>
        </div>

        {/* Main Split Pane */}
        <div className="flex flex-col lg:flex-row w-full gap-4 items-start">
          {/* Left: Question Box */}
          <main className="flex-1 w-full">
            {totalQuestions === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white p-12 space-y-3 shadow-xs">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent" />
                <p className="text-xs text-slate-500">Loading questions from proctoring session...</p>
              </div>
            ) : (
              <div className="w-full bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-8 shadow-xs flex flex-col justify-between min-h-[460px]">
                <div>
                  {/* Question Top Header */}
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3 sm:pb-4 mb-4 sm:mb-6 gap-2">
                    <div className="flex items-center gap-2 sm:gap-3">
                      <button
                        type="button"
                        onClick={() => setMobilePaletteOpen(true)}
                        className="lg:hidden flex items-center gap-1.5 rounded-xl bg-indigo-50 border border-indigo-200 px-2.5 py-1 font-bold text-xs text-[#1D0EFF] hover:bg-indigo-100 transition-colors cursor-pointer"
                        title="Open Question Palette"
                      >
                        <Target className="h-3 w-3" />
                        <span>Q {currentQIndex + 1}/{totalQuestions}</span>
                      </button>
                      <span className="hidden lg:inline-flex rounded-xl bg-indigo-50 border border-indigo-200 px-3 py-1 font-bold text-xs text-[#1D0EFF]">
                        Question {currentQIndex + 1} of {totalQuestions}
                      </span>
                      {isSaving && <span className="text-[11px] text-amber-600 font-medium">Saving...</span>}
                      {isSaved && <span className="text-[11px] text-emerald-600 font-semibold">✓ Saved</span>}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleFlagQuestion(currentQIndex)}
                        className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border transition-all cursor-pointer ${
                          isFlagged
                            ? "bg-amber-50 border-amber-300 text-amber-800"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        <Flag className="h-3.5 w-3.5 text-amber-600" />
                        <span>{isFlagged ? "Flagged" : "Flag for Review"}</span>
                      </button>

                      {selectedOption && (
                        <button
                          type="button"
                          onClick={() => handleClearOption(currentQId)}
                          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-red-600 hover:border-red-200 transition-colors cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Question Statement */}
                  <div className="text-base sm:text-lg md:text-xl font-semibold text-slate-900 leading-relaxed mb-6 sm:mb-8 break-words rich-text-content katex-rendered">
                    <div
                      dangerouslySetInnerHTML={{
                        __html: renderMathInHtml(currentQ?.question_string || "Question statement..."),
                      }}
                    />
                  </div>

                  {/* Options List */}
                  <div className="space-y-3 mb-6 sm:mb-8">
                    {(currentQ?.options || []).map((opt, oIdx) => {
                      const optionLetter = String.fromCharCode(65 + oIdx);
                      const isSelected = selectedOption === opt;

                      return (
                        <div
                          key={oIdx}
                          onClick={() => handleSelectOption(currentQId, opt)}
                          className={`group flex items-center justify-between rounded-xl sm:rounded-2xl border p-3.5 sm:p-4 transition-all duration-150 cursor-pointer ${
                            isSelected
                              ? "border-2 border-[#1D0EFF] bg-indigo-50/70 shadow-sm"
                              : "border-slate-200/90 bg-slate-50/60 hover:bg-white hover:border-indigo-300 hover:shadow-xs"
                          }`}
                        >
                          <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0 mr-2">
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold transition-all ${
                                isSelected
                                  ? "bg-[#1D0EFF] text-white shadow-xs"
                                  : "bg-white border border-slate-200 text-slate-700 group-hover:border-slate-300"
                              }`}
                            >
                              {optionLetter}
                            </span>
                            <div
                              className={`text-xs sm:text-sm md:text-base leading-relaxed break-words flex-1 min-w-0 rich-text-content katex-rendered ${
                                isSelected ? "font-semibold text-slate-900" : "text-slate-700"
                              }`}
                              dangerouslySetInnerHTML={{
                                __html: renderMathInHtml(opt || ""),
                              }}
                            />
                          </div>

                          <div
                            className={`h-5 w-5 shrink-0 rounded-full border flex items-center justify-center transition-all ${
                              isSelected
                                ? "border-[#1D0EFF] bg-[#1D0EFF] text-white"
                                : "border-slate-300 bg-white"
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
                <div className="border-t border-slate-100 pt-4 sm:pt-6 mt-6 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={currentQIndex === 0}
                    onClick={() => setCurrentQIndex((prev) => Math.max(0, prev - 1))}
                    className="ui-btn-secondary px-4 sm:px-5 py-2 sm:py-2.5 text-xs font-semibold rounded-xl flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Previous</span>
                  </button>

                  <div className="text-xs text-slate-500 font-mono text-center">
                    <span className="hidden sm:inline">{answeredCount} of {totalQuestions} answered</span>
                    <span className="sm:hidden">{answeredCount}/{totalQuestions}</span>
                  </div>

                  {currentQIndex < totalQuestions - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentQIndex((prev) => Math.min(totalQuestions - 1, prev + 1))}
                      className="ui-btn-primary px-5 sm:px-6 py-2 sm:py-2.5 text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <span>Next</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleFinishMcq(false)}
                      className="ui-btn-primary px-5 sm:px-6 py-2 sm:py-2.5 text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow-sm cursor-pointer"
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

        {/* Mobile Question Palette Drawer Modal (< lg screens) */}
        {mobilePaletteOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4 animate-fadeIn lg:hidden">
            <div className="w-full sm:max-w-md max-h-[85vh] rounded-t-3xl sm:rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl flex flex-col overflow-hidden text-slate-800">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-[#1D0EFF]" />
                  <h3 className="text-sm font-bold text-slate-900">Question Palette</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setMobilePaletteOpen(false)}
                  className="p-1.5 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="overflow-y-auto custom-scrollbar flex-1">
                {renderQuestionPalette(true)}
              </div>
            </div>
          </div>
        )}

        {/* Proctor Warning Modal */}
        {warningModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs animate-fadeIn">
            <div className="w-full max-w-md rounded-2xl sm:rounded-3xl border border-red-200 bg-white p-6 shadow-2xl text-center space-y-4 text-slate-800">
              <div className="mx-auto flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-red-50 border border-red-200 text-red-600">
                <AlertTriangle className="h-6 w-6 sm:h-7 sm:w-7" />
              </div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900">Proctor Alert!</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{warningMessage}</p>
              <button
                type="button"
                onClick={() => setWarningModalOpen(false)}
                className="ui-btn-primary w-full py-3 text-xs font-semibold rounded-xl sm:rounded-2xl cursor-pointer"
              >
                I Understand & Return to Exam
              </button>
            </div>
          </div>
        )}

        {/* Test Submission Summary & Confirmation Modal */}
        {showSubmitModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs animate-fadeIn overflow-y-auto">
            {submissionSuccess ? (
              <div className="w-full max-w-md rounded-2xl sm:rounded-3xl border border-emerald-200 bg-white p-5 sm:p-8 shadow-2xl text-center space-y-4 sm:space-y-5 my-auto text-slate-800">
                <div className="flex h-14 w-14 sm:h-16 sm:w-16 mx-auto items-center justify-center rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200 shadow-md">
                  <CheckCircle2 className="h-8 w-8 sm:h-10 sm:w-10 animate-bounce" />
                </div>
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900">Assessment Submitted Successfully!</h3>
                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                    All your responses have been recorded and evaluated. Below is your performance summary:
                  </p>
                </div>

                {/* Score & Correct Answer Stats Box */}
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3 rounded-2xl bg-slate-50 p-3.5 sm:p-4 border border-slate-200 text-left text-xs">
                  <div>
                    <span className="block text-[10px] uppercase font-semibold text-slate-500 mb-0.5">Correct Answers</span>
                    <span className="font-mono text-base font-bold text-emerald-600">
                      {correctCount} <span className="text-slate-400 font-normal">/ {questions.length}</span>
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase font-semibold text-slate-500 mb-0.5">Questions Answered</span>
                    <span className="font-mono text-base font-bold text-slate-800">
                      {Object.keys(answers).length} <span className="text-slate-400 font-normal">/ {questions.length}</span>
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase font-semibold text-slate-500 mb-0.5">Time Elapsed</span>
                    <span className="font-mono text-xs sm:text-sm font-bold text-slate-800">
                      {Math.floor(Math.max(0, (testDetails?.duration_minutes || 30) * 60 - secondsRemaining) / 60)}m {Math.max(0, (testDetails?.duration_minutes || 30) * 60 - secondsRemaining) % 60}s
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase font-semibold text-slate-500 mb-0.5">Score Percentage</span>
                    <span className="font-mono text-xs sm:text-sm font-bold text-[#1D0EFF]">
                      {questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0}%
                    </span>
                  </div>
                </div>

                {testDetails?.have_viva && studentReviewData?.viva_eligible === false && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 text-left flex items-start gap-2.5">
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
                    onClick={() => router.push(`/neurobe/student-report?test_id=${testDetails?.test_id}&student_email=${encodeURIComponent(studentEmail)}`)}
                    className="ui-btn-primary w-full py-3 text-xs font-semibold rounded-xl sm:rounded-2xl flex items-center justify-center gap-2 shadow-md shadow-indigo-500/20 cursor-pointer"
                  >
                    <BookOpen className="h-4 w-4" />
                    <span>View Detailed Student Report →</span>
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
                        pathname: "/neurobe/student-dashboard",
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
                        window.location.href = `/neurobe/student-dashboard?submitted=true&title=${encodeURIComponent(testDetails?.title || "Assessment")}&answered=${answeredCount}&correct=${authorativeCorrect}&total=${totalCount}&time=${encodeURIComponent(timeFormatted)}&switches=${tabSwitchCount}`;
                      });
                    }}
                    className="ui-btn-secondary w-full py-2.5 text-xs font-semibold rounded-xl sm:rounded-2xl transition-all cursor-pointer"
                  >
                    Return to Dashboard
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full max-w-lg rounded-2xl sm:rounded-3xl border border-slate-200 bg-white p-5 sm:p-8 shadow-2xl text-left space-y-4 sm:space-y-6 my-auto text-slate-800">
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-[#1D0EFF] border border-indigo-200">
                    <CheckCircle2 className="h-5 w-5 sm:h-6 sm:w-6" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-lg sm:text-xl font-bold text-slate-900">Submit Assessment?</h3>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">{testDetails.title}</p>
                  </div>
                </div>

                {/* Stats Breakdown Grid */}
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3 rounded-2xl bg-slate-50 p-3.5 sm:p-4 border border-slate-200 text-xs">
                  <div>
                    <span className="block text-[10px] uppercase font-semibold text-slate-500 mb-0.5">Questions Answered</span>
                    <span className="font-mono text-base font-bold text-emerald-600">
                      {answeredCount} <span className="text-slate-400 font-normal">/ {totalQuestions}</span>
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase font-semibold text-slate-500 mb-0.5">Unanswered</span>
                    <span className={`font-mono text-base font-bold ${totalQuestions - answeredCount > 0 ? "text-amber-600" : "text-slate-400"}`}>
                      {totalQuestions - answeredCount}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase font-semibold text-slate-500 mb-0.5">Time Elapsed</span>
                    <span className="font-mono text-xs sm:text-sm font-bold text-slate-800">
                      {formatTime((testDetails.duration_minutes || 30) * 60 - secondsRemaining)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase font-semibold text-slate-500 mb-0.5">Tab Switches</span>
                    <span className="font-mono text-xs sm:text-sm font-bold text-slate-800">
                      {tabSwitchCount} / {testDetails.max_tab_switches || 3}
                    </span>
                  </div>
                </div>

                {totalQuestions - answeredCount > 0 && (
                  <div className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                    <span>
                      You have {totalQuestions - answeredCount} unanswered question{totalQuestions - answeredCount > 1 ? "s" : ""}. You can return to review them before finalizing.
                    </span>
                  </div>
                )}

                {testDetails.have_viva ? (
                  <div className="flex items-center gap-2 rounded-xl bg-purple-50 border border-purple-200 p-3 text-xs text-purple-800">
                    <Sparkles className="h-4 w-4 shrink-0 text-purple-600" />
                    <span>
                      This assessment includes an AI Viva Voce session. Upon submitting MCQs, your oral interview will commence.
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Upon confirmation, your assessment responses will be submitted to the examination server and the test will be marked as Completed.
                  </p>
                )}

                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 pt-2">
                  <button
                    type="button"
                    disabled={submittingAssessment}
                    onClick={() => setShowSubmitModal(false)}
                    className="ui-btn-secondary w-full sm:w-auto px-5 py-2.5 text-xs font-semibold rounded-xl disabled:opacity-40 transition-colors cursor-pointer text-center"
                  >
                    Review Answers
                  </button>
                  <button
                    type="button"
                    disabled={submittingAssessment}
                    onClick={confirmAndSubmitTest}
                    className="ui-btn-primary w-full sm:w-auto px-6 py-2.5 text-xs font-semibold rounded-xl flex items-center justify-center gap-2 shadow-md shadow-indigo-500/20 disabled:opacity-50 cursor-pointer"
                  >
                    {submittingAssessment ? (
                      <>
                        <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      <>
                        <span>{testDetails.have_viva ? "Submit & Start Viva →" : "Confirm & Submit Assessment"}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────────
  // RENDER: PHASE 4 — AI Conversational Viva Voce Session
  // (Full Architecture & UX Aligned with sashanth17/McqEvaluvator InterviewScreen.jsx)
  // ─────────────────────────────────────────────────────────────────────────────
  if (phase === "viva_active" && testDetails) {
    const progressPercent = Math.min((vivaStats.asked / 5) * 100, 100);

    return (
      <div className="space-y-4 pb-8 select-none">
        <Head>
          <title>AI Viva Voce Session — {testDetails.title}</title>
        </Head>

        {/* Top Header Card - Standard PageHeader */}
        <PageHeader
          title={testDetails.title}
          subtitle={`AI Viva Voce Session • ${testDetails.topics?.length ? (vivaTopic || testDetails.topics[0]) : "Oral Examination"}`}
          icon={<Brain className="h-6 w-6 text-[#2E24F6]" />}
          records={testDetails.test_code || testDetails.secure_code}
          record2="Viva Voce Active"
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

        {/* Viva Session Progress Strip Card */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs">
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <span className="flex items-center gap-1.5 rounded-xl bg-purple-50 border border-purple-200 px-3 py-1.5 text-xs font-bold text-purple-700">
              <Brain className="h-3.5 w-3.5" />
              <span>Question {vivaStats.asked} of 5</span>
            </span>
            <span className="text-xs font-semibold text-slate-500">
              {testDetails.topics?.length ? `Topic: ${vivaTopic || testDetails.topics[0]}` : "Oral Session"}
            </span>
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping shrink-0" />
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Global Timer Badge */}
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold border shadow-xs ${
                globalSecondsLeft < 120
                  ? "bg-red-50 text-red-600 border-red-200 animate-pulse"
                  : "bg-indigo-50 text-[#1D0EFF] border-indigo-200"
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-[#1D0EFF] shrink-0" />
              <span>Global: {formatGlobalTime(globalSecondsLeft)}</span>
            </div>

            {/* Question Timer Badge */}
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold border shadow-xs ${
                questionSecondsLeft < 10
                  ? "bg-amber-50 text-amber-700 border-amber-200 animate-pulse"
                  : "bg-slate-50 text-slate-700 border-slate-200"
              }`}
            >
              <Timer className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Q Timer: {formatQuestionTime(questionSecondsLeft)}</span>
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="w-full max-w-5xl mx-auto flex flex-col relative">
          {/* Welcome Card / Context Status Area — shown before interview starts */}
          {!vivaInterviewStarted && (
            <div className="mb-4 sm:mb-6">
              {/* ── CASE 1: Hard unrecoverable context error ───────────────── */}
              {vivaContextError && !vivaContextPreparing ? (
                <div className="rounded-2xl sm:rounded-3xl border border-rose-500/40 bg-gradient-to-r from-rose-950/50 to-red-950/40 p-4 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 shadow-xl">
                  <div className="flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-500/20 border border-rose-500/40">
                    <span className="text-xl sm:text-2xl">⚠️</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-xs sm:text-sm font-bold text-rose-300">Context Preparation Error</h3>
                    <p className="mt-1 text-xs text-rose-400/80 leading-relaxed">{vivaContextError}</p>
                  </div>
                  <button
                    type="button"
                    disabled={!vivaConnected}
                    onClick={() => {
                      setVivaContextError(null);
                      vivaContextRetryCountRef.current = 0;
                      handleStartVivaInterview();
                    }}
                    className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl sm:rounded-2xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-40 transition-all cursor-pointer shrink-0"
                  >
                    <span>Retry</span>
                  </button>
                </div>
              ) : vivaContextPreparing ? (
                /* ── CASE 2: Context job is running on ai-worker — show spinner ── */
                <div className="rounded-2xl sm:rounded-3xl border border-indigo-500/30 bg-gradient-to-r from-indigo-950/60 to-purple-950/50 p-4 sm:p-6 flex flex-col sm:flex-row items-center gap-4 sm:gap-5 shadow-xl">
                  <div className="relative flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center">
                    <div className="absolute inset-0 rounded-full border-4 border-indigo-500/20" />
                    <div className="absolute inset-0 rounded-full border-4 border-t-indigo-400 border-r-transparent border-b-transparent border-l-transparent animate-spin" />
                    <span className="text-base sm:text-lg">🧠</span>
                  </div>
                  <div className="flex-1 text-center sm:text-left min-w-0">
                    <h3 className="text-xs sm:text-sm font-bold text-indigo-300 animate-pulse">Preparing Your Interview Context…</h3>
                    <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                      The AI is analysing your MCQ performance and building a personalised viva context.
                      This usually takes under a minute. Retrying automatically…
                    </p>
                    <div className="mt-2 w-full max-w-xs mx-auto sm:mx-0 bg-slate-800 rounded-full h-1 overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full animate-pulse" style={{ width: `${Math.min(100, (vivaContextRetryCountRef.current / 8) * 100)}%` }} />
                    </div>
                    <p className="mt-1 text-[10px] text-slate-500 font-mono">
                      Attempt {vivaContextRetryCountRef.current} of 8 — do not refresh
                    </p>
                  </div>
                </div>
              ) : (
                /* ── CASE 3: Ready — Informational status card ─────── */
                <div className="rounded-2xl sm:rounded-3xl border border-indigo-500/30 bg-gradient-to-r from-indigo-950/40 to-purple-950/40 p-4 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 shadow-xl">
                  <div className="text-center sm:text-left">
                    <div className="flex items-center justify-center sm:justify-start gap-2">
                      <Sparkles className="h-4 w-4 sm:h-5 sm:w-5 text-indigo-400" />
                      <h3 className="text-sm sm:text-base font-bold text-white">AI Viva Voce Examiner Online</h3>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      Audio and speech synthesis are connected. Click <strong className="text-indigo-300">Begin Oral Interview</strong> below to initiate the evaluation.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl sm:rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold shrink-0">
                    <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Examiner Ready</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── InterviewerTile (Aligned with InterviewerTile.jsx) ────────────────── */}
          <div
            className={`w-full min-h-[220px] sm:min-h-[320px] md:min-h-[380px] bg-[#111625] rounded-2xl sm:rounded-3xl border border-slate-800 relative overflow-hidden flex flex-col justify-end p-4 sm:p-8 transition-all duration-500 shadow-2xl ${isTransitioning ? "opacity-60 scale-[0.99]" : "opacity-100 scale-100"
              }`}
          >
            {/* Abstract Animated Concentric Rings Avatar */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center opacity-40 pointer-events-none scale-75 sm:scale-100">
              <div
                className={`w-48 h-48 rounded-full border border-indigo-500/20 absolute ${isPlayingAudio ? "animate-ping" : ""
                  }`}
                style={{ animationDuration: "3s" }}
              />
              <div
                className={`w-32 h-32 rounded-full border border-indigo-500/40 absolute ${isPlayingAudio ? "animate-ping" : ""
                  }`}
                style={{ animationDuration: "2.5s", animationDelay: "0.5s" }}
              />
              <div
                className={`w-20 h-20 rounded-full border border-indigo-500/60 absolute ${isPlayingAudio ? "animate-ping" : ""
                  }`}
                style={{ animationDuration: "2s", animationDelay: "1s" }}
              />
              <div
                className={`w-10 h-10 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-500 shadow-[0_0_20px_rgba(99,102,241,0.6)] ${isPlayingAudio ? "shadow-[0_0_40px_rgba(99,102,241,0.9)] scale-110" : ""
                  } transition-all duration-300`}
              />
            </div>

            {/* Audio Controls Overlay */}
            {!isTransitioning && currentQuestionText && (
              <div className="absolute top-3 right-3 sm:top-5 sm:right-5 z-20 flex items-center gap-1.5 sm:gap-2 bg-[#0B0F19]/80 backdrop-blur-md p-1 sm:p-1.5 rounded-full border border-slate-800 shadow-lg">
                <button
                  type="button"
                  onClick={toggleAudio}
                  className="p-1.5 sm:p-2 rounded-full hover:bg-slate-800 text-slate-300 hover:text-indigo-400 transition-colors cursor-pointer"
                  title={isPlayingAudio ? "Pause Audio" : "Play Question Audio"}
                >
                  {isPlayingAudio ? <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 ml-0.5" />}
                </button>
                <div className="w-px h-3.5 sm:h-4 bg-slate-800" />
                <button
                  type="button"
                  onClick={replayAudio}
                  className="p-1.5 sm:p-2 rounded-full hover:bg-slate-800 text-slate-300 hover:text-indigo-400 transition-colors cursor-pointer"
                  title="Replay Question Audio"
                >
                  <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              </div>
            )}

            {/* Question Text or Loader */}
            <div className="relative z-10 max-w-3xl flex h-full">
              {isTransitioning ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 sm:gap-4 text-slate-100 py-8 sm:py-12">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                  <span className="text-sm sm:text-base font-medium opacity-80 animate-pulse text-center">
                    Synthesizing Next Follow-up Question...
                  </span>
                </div>
              ) : (
                <div className="mt-auto w-full max-h-full overflow-y-auto pr-2 custom-scrollbar">
                  <h2 className="font-serif text-lg sm:text-2xl md:text-3xl text-slate-100 leading-snug drop-shadow-md break-words">
                    {currentQuestionText ||
                      "Welcome to your AI Viva Voce evaluation. Click below to begin your personalized oral assessment."}
                  </h2>
                  {!vivaInterviewStarted && (
                    <div className="mt-4 sm:mt-6">
                      <button
                        type="button"
                        disabled={!vivaConnected || vivaContextPreparing}
                        onClick={handleStartVivaInterview}
                        className="inline-flex items-center gap-2.5 sm:gap-3 px-6 sm:px-8 py-3 sm:py-3.5 rounded-xl sm:rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:opacity-40 text-white text-xs sm:text-base font-bold shadow-xl shadow-indigo-600/30 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-white" />
                        <span>Begin Oral Interview</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ── CallControls (Aligned with CallControls.jsx) ──────────────────────── */}
          <div className="flex items-center justify-between w-full max-w-xl px-4 sm:px-6 py-2.5 sm:py-3.5 bg-[#111625] backdrop-blur-md rounded-xl sm:rounded-2xl border border-slate-800 mx-auto mt-4 sm:mt-5 shadow-xl">
            <div className="flex items-center gap-2 sm:gap-2.5">
              <div className={`w-2.5 h-2.5 rounded-full ${vivaInterviewStarted ? "bg-red-500 animate-pulse" : "bg-indigo-400"}`} />
              <span className="font-mono text-[11px] sm:text-xs font-bold tracking-wider text-slate-300">
                {vivaInterviewStarted ? "LIVE VIVA" : "VIVA READY"}
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              {!vivaInterviewStarted ? (
                <span className="text-[11px] sm:text-xs font-mono text-slate-400 bg-slate-800/60 border border-slate-700/50 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl">
                  Awaiting Start
                </span>
              ) : (
                <button
                  type="button"
                  disabled={concludingViva}
                  onClick={handleStopVivaInterview}
                  className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-300 text-[11px] sm:text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                  title="Conclude Viva Session and generate final report"
                >
                  {concludingViva ? (
                    <>
                      <div className="w-3 h-3 border-2 border-red-400 border-t-transparent rounded-full animate-spin" />
                      <span>Concluding...</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      <span>Conclude</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsMicOn(!isMicOn)}
                className={`p-2.5 sm:p-3 rounded-full transition-all focus:outline-none cursor-pointer ${isMicOn
                  ? "bg-slate-800 text-slate-100 hover:bg-slate-700"
                  : "bg-red-500/20 text-red-400 hover:bg-red-500/30"
                  }`}
                title={isMicOn ? "Microphone On" : "Microphone Muted"}
              >
                {isMicOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setShowHistoryDrawer(!showHistoryDrawer)}
                className={`p-2.5 sm:p-3 rounded-full transition-all focus:outline-none cursor-pointer ${showHistoryDrawer
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                title="Toggle Q&A History"
              >
                <MessageSquare className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* ── ResponsePanel (Aligned with ResponsePanel.jsx) ───────────────────── */}
          <div className="w-full max-w-3xl mx-auto mt-4 sm:mt-6 bg-[#111625] rounded-2xl sm:rounded-3xl border border-slate-800 p-4 sm:p-6 shadow-2xl">
            {/* Tabs: Type vs Speak */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setActiveResponseTab("type")}
                  className={`rounded-xl px-3 sm:px-4 py-1.5 text-xs font-bold transition-all cursor-pointer ${activeResponseTab === "type"
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                    : "text-slate-400 hover:text-slate-200"
                    }`}
                >
                  Type Response
                </button>
                <button
                  type="button"
                  onClick={() => setActiveResponseTab("speak")}
                  className={`rounded-xl px-3 sm:px-4 py-1.5 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${activeResponseTab === "speak"
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                    : "text-slate-400 hover:text-slate-200"
                    }`}
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span>Speak Response</span>
                </button>
              </div>

              <span className="text-[10px] sm:text-[11px] text-slate-500 font-mono">
                {vivaInput.length} chars
              </span>
            </div>

            {/* Response Input Body */}
            {activeResponseTab === "speak" ? (
              <div className="flex flex-col items-center justify-center p-4 sm:p-6 space-y-3 sm:space-y-4 rounded-xl sm:rounded-2xl bg-[#0B0F19] border border-slate-800/80">
                <button
                  type="button"
                  onClick={toggleSpeechRecording}
                  className={`relative flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full transition-all cursor-pointer ${isRecordingSpeech
                    ? "bg-red-500 text-white shadow-[0_0_30px_rgba(239,68,68,0.6)] animate-pulse"
                    : "bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30"
                    }`}
                >
                  <Mic className="h-6 w-6 sm:h-8 sm:w-8" />
                  {isRecordingSpeech && (
                    <div className="absolute inset-0 rounded-full border-2 border-red-400 animate-ping" />
                  )}
                </button>

                <p className="text-xs text-slate-300 font-medium text-center">
                  {isRecordingSpeech
                    ? "Listening... Speak your answer now. Click mic again to stop."
                    : "Click the microphone to start speaking your answer."}
                </p>

                {vivaInput && (
                  <div className="w-full rounded-xl bg-[#111625] p-3 sm:p-4 border border-slate-800 text-xs text-slate-200 leading-relaxed text-left max-h-32 overflow-y-auto">
                    {vivaInput}
                  </div>
                )}
              </div>
            ) : (
              <textarea
                value={vivaInput}
                onChange={(e) => setVivaInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                    handleSendVivaAnswer();
                  }
                }}
                disabled={isSubmitting || !vivaInterviewStarted}
                placeholder="Type your structured answer to the question above (Press Ctrl+Enter or click Send)..."
                className="w-full min-h-[90px] sm:min-h-[110px] rounded-xl sm:rounded-2xl border border-slate-800 bg-[#0B0F19] p-3 sm:p-4 text-xs md:text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-indigo-500 transition-all custom-scrollbar resize-none"
              />
            )}

            {/* Bottom Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 mt-4">
              <span className="text-[10px] sm:text-[11px] text-slate-400">
                {activeResponseTab === "type" ? "Tip: Press Ctrl+Enter to submit response" : "Voice transcription active"}
              </span>

              <div className="flex items-center justify-end gap-2.5 sm:gap-3">
                {vivaInput && (
                  <button
                    type="button"
                    onClick={() => setVivaInput("")}
                    className="text-xs text-slate-400 hover:text-red-400 transition-colors cursor-pointer px-2 py-1"
                  >
                    Clear
                  </button>
                )}

                <button
                  type="button"
                  disabled={!vivaInput.trim() || isSubmitting || !vivaInterviewStarted}
                  onClick={() => handleSendVivaAnswer()}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl sm:rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 sm:px-6 py-2.5 text-xs font-bold text-white shadow-lg shadow-indigo-600/30 hover:opacity-95 active:scale-[0.99] disabled:opacity-40 transition-all cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      <span>Evaluating...</span>
                    </>
                  ) : (
                    <>
                      <span>Submit Answer</span>
                      <Send className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Collapsible Transcript History Drawer */}
          {showHistoryDrawer && (
            <div className="w-full max-w-3xl mx-auto mt-4 sm:mt-6 rounded-2xl sm:rounded-3xl border border-slate-800 bg-[#111625] p-4 sm:p-6 shadow-2xl animate-fadeIn">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <Brain className="h-4 w-4 text-purple-400" />
                  <h4 className="text-xs sm:text-sm font-bold text-white">Interview Transcript & Live Evaluations</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setShowHistoryDrawer(false)}
                  className="text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  Close
                </button>
              </div>

              <div ref={chatScrollRef} className="max-h-72 overflow-y-auto space-y-3 pr-2 custom-scrollbar">
                {vivaMessages.map((msg) => {
                  const isAi = msg.sender === "ai";
                  if (msg.sender === "system") {
                    return (
                      <div key={msg.id} className="text-center text-[11px] text-slate-500 py-1">
                        {msg.text}
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className={`rounded-2xl p-3 sm:p-3.5 text-xs leading-relaxed ${isAi
                        ? "bg-[#0B0F19] border border-slate-800 text-slate-200"
                        : "bg-indigo-950/40 border border-indigo-800/40 text-indigo-200 ml-4 sm:ml-6"
                        }`}
                    >
                      <div className="flex items-center justify-between mb-1 text-[10px] font-bold opacity-70">
                        <span>{isAi ? "AI Examiner" : "Your Answer"}</span>
                        <span>{msg.timestamp}</span>
                      </div>
                      <p>{msg.text}</p>

                      {msg.evaluation && typeof msg.evaluation.accuracy === "number" && (
                        <div
                          className={`mt-2 rounded-xl p-2 text-[10px] border ${msg.evaluation.accuracy >= 0.6
                            ? "bg-emerald-950/40 border-emerald-500/30 text-emerald-300"
                            : "bg-amber-950/40 border-amber-500/30 text-amber-300"
                            }`}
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

        {/* Fullscreen Overlay when Concluding Viva & Generating Report */}
        {concludingViva && (
          <div className="fixed inset-0 z-50 bg-[#0B0F19]/90 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-300">
            <div className="w-12 h-12 sm:w-14 sm:h-14 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-5 shadow-lg shadow-indigo-500/20" />
            <h3 className="font-serif text-xl sm:text-3xl text-white font-medium mb-3">
              Concluding Viva Examination
            </h3>
            <p className="text-slate-400 text-xs sm:text-sm max-w-md mx-auto leading-relaxed animate-pulse">
              Synthesizing your assessment report and compiling topic-wise analysis. Please wait...
            </p>
          </div>
        )}
      </div>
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
          title={testDetails?.title || "Assessment Complete"}
          subtitle={`Examination Concluded &bull; <span class="font-semibold text-slate-700">${studentEmail}</span>`}
          icon={<CheckCircle2 className="h-6 w-6 text-[#2E24F6]" />}
          records={testDetails?.test_code || testDetails?.secure_code || passcode || "N/A"}
          record2="Completed"
          actionBtn1={{
            label: "Dashboard",
            icon: <ChevronLeft className="h-4 w-4" />,
            onClick: () => router.push("/neurobe/student-dashboard"),
            outline: true,
          }}
        />

        <div className="w-full max-w-3xl mx-auto space-y-6 sm:space-y-8 py-2 sm:py-4">
          <div className="rounded-2xl sm:rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-8 shadow-xl text-center space-y-5 sm:space-y-6">
            <div className="flex h-16 w-16 sm:h-20 sm:w-20 mx-auto items-center justify-center rounded-2xl sm:rounded-3xl bg-emerald-50 text-emerald-600 border border-emerald-200 shadow-sm">
              <CheckCircle2 className="h-8 w-8 sm:h-10 sm:w-10" />
            </div>

            <div>
              <span className="font-mono text-emerald-600 text-xs tracking-widest uppercase font-semibold">
                Examination Concluded
              </span>
              <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-slate-900 mt-1">
                {testDetails?.title || "MCQ Assessment"}
              </h1>
              <p className="text-xs text-slate-500 mt-2">
                Candidate: <strong className="text-slate-800">{studentEmail}</strong> • Code:{" "}
                <span className="font-mono text-[#1D0EFF] font-semibold">{testDetails?.secure_code || passcode || "N/A"}</span>
              </p>
            </div>

            {testDetails?.have_viva && studentReviewData?.viva_eligible === false && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 sm:p-4 text-xs text-amber-800 text-left flex items-start gap-3 max-w-lg mx-auto">
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
                <div>
                  <p className="font-bold">Viva Voce Requirement Notice</p>
                  <p className="mt-0.5 text-amber-900/90 leading-relaxed text-[11px] sm:text-xs">
                    This test included an oral viva requiring a minimum score of {testDetails.viva_threshold ?? 50}%.
                    Your score ({scorePctCalc}%) did not meet this threshold, so the oral interview was not activated.
                  </p>
                </div>
              </div>
            )}

            {/* Score Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto text-left">
              <div className="stat-card stat-card-indigo">
                <div className="min-w-0">
                  <span className="stat-label text-slate-500 text-[11px] font-medium block">Score</span>
                  <p className="stat-value text-indigo-950 font-bold text-lg sm:text-xl">{scorePctCalc}%</p>
                </div>
              </div>
              <div className="stat-card stat-card-emerald">
                <div className="min-w-0">
                  <span className="stat-label text-slate-500 text-[11px] font-medium block">Correct</span>
                  <p className="stat-value text-emerald-950 font-bold text-lg sm:text-xl">
                    {studentReviewData?.score_summary?.correct ?? correctCount}
                  </p>
                </div>
              </div>
              <div className="stat-card stat-card-amber">
                <div className="min-w-0">
                  <span className="stat-label text-slate-500 text-[11px] font-medium block">Answered</span>
                  <p className="stat-value text-amber-950 font-bold text-lg sm:text-xl">
                    {Object.keys(answers).length} / {questions.length}
                  </p>
                </div>
              </div>
              <div className="stat-card stat-card-purple">
                <div className="min-w-0">
                  <span className="stat-label text-slate-500 text-[11px] font-medium block">Result</span>
                  <p className={`stat-value font-bold text-xs sm:text-sm ${isPass ? "text-emerald-700" : "text-amber-700"}`}>
                    {isPass ? "PASSED" : "NEEDS REVIEW"}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 pt-4 max-w-md mx-auto">
              <button
                type="button"
                onClick={() =>
                  router.push(
                    `/neurobe/student-report?test_id=${testDetails?.test_id}&student_email=${encodeURIComponent(
                      studentEmail
                    )}`
                  )
                }
                className="ui-btn-primary w-full py-3 sm:py-3.5 px-6 text-xs font-semibold rounded-xl sm:rounded-2xl flex items-center justify-center gap-2 shadow-md shadow-indigo-500/20 cursor-pointer"
              >
                <BookOpen className="h-4 w-4" />
                <span>View Full Student Report</span>
              </button>
              <button
                type="button"
                onClick={() => router.push("/neurobe/student-dashboard")}
                className="ui-btn-secondary w-full py-3 sm:py-3.5 px-6 text-xs font-semibold rounded-xl sm:rounded-2xl flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Dashboard</span>
              </button>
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

  return (
    <div className="space-y-4 pb-12">
      <Head>
        <title>Assessment Report — {testDetails?.title || "Evaluation"}</title>
      </Head>

      {/* Standard PageHeader */}
      <PageHeader
        title={testDetails?.title || "Assessment Report"}
        subtitle={`Assessment & AI Viva Voce Report &bull; <span class="font-semibold text-slate-700">${studentEmail}</span>`}
        icon={<Award className="h-6 w-6 text-[#2E24F6]" />}
        records={testDetails?.test_code || testDetails?.secure_code || passcode || "N/A"}
        record2="Evaluated"
        actionBtn1={{
          label: "Dashboard",
          icon: <ChevronLeft className="h-4 w-4" />,
          onClick: () => router.push("/neurobe/student-dashboard"),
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
          icon={<CheckCircle className="h-8 w-8 shrink-0 text-emerald-600" />}
          label="MCQ Accuracy"
          subLabel={`${studentReviewData?.score_summary?.correct ?? correctCount} of ${questions.length} questions`}
          count={studentReviewData?.score_summary?.correct ?? correctCount}
          colorTheme="emerald"
        />
        <StatTabCard
          icon={<Sparkles className="h-8 w-8 shrink-0 text-amber-500" />}
          label="AI Viva Voce"
          subLabel="Oral Viva Voce"
          count={
            vivaScoreVal !== undefined && vivaScoreVal !== null
              ? `${vivaScoreVal}%`
              : (normalizedReport?.assessment_summary?.overall_understanding?.replace(/_/g, " ") || "Evaluated")
          }
          colorTheme="amber"
        />
        <StatTabCard
          icon={<Target className="h-8 w-8 shrink-0 text-purple-600" />}
          label="Overall Result"
          subLabel="Integrity Verified"
          count={isPassResult ? "PASSED" : "NEEDS REVIEW"}
          colorTheme="purple"
        />
      </div>

      {/* Mode Toggle: Viva Voce vs Question Breakdown */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200 w-fit">
          <button
            type="button"
            onClick={() => setResultActiveTab("viva")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              resultActiveTab === "viva"
                ? "btn-bg text-white shadow-2xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            <span>AI Viva Voce Report</span>
          </button>
          <button
            type="button"
            onClick={() => setResultActiveTab("mcq")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              resultActiveTab === "mcq"
                ? "btn-bg text-white shadow-2xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>MCQ Question Breakdown</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            router.push(
              `/neurobe/student-report?test_id=${testDetails?.test_id}&student_email=${encodeURIComponent(
                studentEmail
              )}`
            )
          }
          className="ui-btn-secondary px-3.5 py-1.5 text-xs font-semibold rounded-xl flex items-center gap-2 cursor-pointer"
        >
          <BookOpen className="h-3.5 w-3.5 text-[#1D0EFF]" />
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
          onBackToDashboard={() => router.push("/neurobe/student-dashboard")}
          detailedReviewSlot={
            <div className="space-y-4 mt-6">
              <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center justify-between">
                <span>Detailed Question Review & Answer Key</span>
                <HelpCircle className="h-5 w-5 text-[#1D0EFF]" />
              </h3>

              {loadingStudentReview ? (
                <div className="rounded-2xl border border-slate-200/90 bg-white p-8 text-center space-y-3 shadow-xs">
                  <div className="mx-auto h-7 w-7 animate-spin rounded-full border-3 border-indigo-500 border-t-transparent" />
                  <p className="text-xs text-slate-500">Loading answer evaluation...</p>
                </div>
              ) : studentReviewData?.can_view_detailed_answers === false ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 shadow-sm text-center space-y-3">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                    <Lock className="h-6 w-6" />
                  </div>
                  <h4 className="text-base font-bold text-amber-900">Question Answer Key Locked</h4>
                  <p className="text-xs text-amber-800/90 max-w-lg mx-auto leading-relaxed">
                    {studentReviewData.message ||
                      "Detailed question-by-question review with correct options will unlock automatically after the test window ends for all candidates."}
                  </p>
                </div>
              ) : studentReviewData?.questions && studentReviewData.questions.length > 0 ? (
                <div className="space-y-4">
                  {studentReviewData.questions.map((q: any) => {
                    return (
                      <div
                        key={q.question_id}
                        className={`rounded-2xl border p-5 space-y-3 transition-colors bg-white shadow-xs ${
                          q.is_correct
                            ? "border-emerald-200 ring-1 ring-emerald-50"
                            : q.selected_option
                            ? "border-rose-200 ring-1 ring-rose-50"
                            : "border-slate-200/90"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="text-sm font-bold text-slate-900 leading-snug rich-text-content katex-rendered flex-1 min-w-0">
                            <span className="text-[#1D0EFF] mr-2 font-mono">Q{q.question_index}.</span>
                            <span
                              dangerouslySetInnerHTML={{
                                __html: renderMathInHtml(q.question_string || ""),
                              }}
                            />
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                              q.is_correct
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : q.selected_option
                                ? "bg-rose-50 text-rose-700 border border-rose-200"
                                : "bg-slate-100 text-slate-600 border border-slate-200"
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

                            let optStyle = "border-slate-200 bg-slate-50 text-slate-700";
                            if (isCorrectOpt) {
                              optStyle = "border-emerald-300 bg-emerald-50 text-emerald-900 font-semibold";
                            } else if (isSelected && !isCorrectOpt) {
                              optStyle = "border-rose-300 bg-rose-50 text-rose-900";
                            }

                            return (
                              <div
                                key={oIdx}
                                className={`flex items-center justify-between rounded-xl border p-3 text-xs ${optStyle}`}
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
                                  <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200 shrink-0 ml-2">
                                    Correct Answer
                                  </span>
                                )}
                                {isSelected && !isCorrectOpt && (
                                  <span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800 border border-rose-200 shrink-0 ml-2">
                                    Your Choice
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {q.explanation && (
                          <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-xs text-indigo-950">
                            <span className="font-bold text-[#1D0EFF] mr-1">Explanation:</span>
                            <div
                              className="rich-text-content katex-rendered mt-1 text-slate-700"
                              dangerouslySetInnerHTML={{
                                __html: renderMathInHtml(q.explanation || ""),
                              }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 shadow-xs">
                  Question evaluation summary will appear here once finalized.
                </div>
              )}
            </div>
          }
        />
      ) : (
        <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                <span>Detailed Question Review & Answer Key</span>
                {studentReviewData?.can_view_detailed_answers ? (
                  <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    Answer Key Unlocked
                  </span>
                ) : (
                  <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-700 flex items-center gap-1">
                    <Lock className="h-3 w-3" /> Locked
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Inspect questions, submitted responses, and official rationale.
              </p>
            </div>
          </div>

          {loadingStudentReview ? (
            <div className="rounded-2xl border border-slate-200/90 bg-white p-8 text-center space-y-3 shadow-xs">
              <div className="mx-auto h-7 w-7 animate-spin rounded-full border-3 border-indigo-500 border-t-transparent" />
              <p className="text-xs text-slate-500">Loading answer evaluation...</p>
            </div>
          ) : studentReviewData?.can_view_detailed_answers === false ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 shadow-sm text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                <Lock className="h-6 w-6" />
              </div>
              <h4 className="text-base font-bold text-amber-900">Question Answer Key Locked</h4>
              <p className="text-xs text-amber-800/90 max-w-lg mx-auto leading-relaxed">
                {studentReviewData.message ||
                  "Detailed question-by-question review with correct options will unlock automatically after the test window ends for all candidates."}
              </p>
            </div>
          ) : studentReviewData?.questions && studentReviewData.questions.length > 0 ? (
            <div className="space-y-4">
              {studentReviewData.questions.map((q: any) => {
                return (
                  <div
                    key={q.question_id}
                    className={`rounded-2xl border p-5 space-y-3 transition-colors bg-white shadow-xs ${
                      q.is_correct
                        ? "border-emerald-200 ring-1 ring-emerald-50"
                        : q.selected_option
                        ? "border-rose-200 ring-1 ring-rose-50"
                        : "border-slate-200/90"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="text-sm font-bold text-slate-900 leading-snug rich-text-content katex-rendered flex-1 min-w-0">
                        <span className="text-[#1D0EFF] mr-2 font-mono">Q{q.question_index}.</span>
                        <span
                          dangerouslySetInnerHTML={{
                            __html: renderMathInHtml(q.question_string || ""),
                          }}
                        />
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                          q.is_correct
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : q.selected_option
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : "bg-slate-100 text-slate-600 border border-slate-200"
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

                        let optStyle = "border-slate-200 bg-slate-50 text-slate-700";
                        if (isCorrectOpt) {
                          optStyle = "border-emerald-300 bg-emerald-50 text-emerald-900 font-semibold";
                        } else if (isSelected && !isCorrectOpt) {
                          optStyle = "border-rose-300 bg-rose-50 text-rose-900";
                        }

                        return (
                          <div
                            key={oIdx}
                            className={`flex items-center justify-between rounded-xl border p-3 text-xs ${optStyle}`}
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
                              <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-200 shrink-0 ml-2">
                                Correct Answer
                              </span>
                            )}
                            {isSelected && !isCorrectOpt && (
                              <span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800 border border-rose-200 shrink-0 ml-2">
                                Your Choice
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {q.explanation && (
                      <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 text-xs text-indigo-950">
                        <span className="font-bold text-[#1D0EFF] mr-1">Explanation:</span>
                        <div
                          className="rich-text-content katex-rendered mt-1 text-slate-700"
                          dangerouslySetInnerHTML={{
                            __html: renderMathInHtml(q.explanation || ""),
                          }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 shadow-xs">
              Question evaluation summary will appear here once finalized.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
