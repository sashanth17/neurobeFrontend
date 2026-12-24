import { useEffect, useState, useMemo } from "react";
import { useDispatch } from "react-redux";
import { useRouter } from "next/router";
import {
  Sparkles,
  Search,
  BookOpen,
  Layers,
  Plus,
  Lock,
  Check,
  Calendar,
  X,
  Key,
} from "lucide-react";
import Flatpickr from "react-flatpickr";
import "flatpickr/dist/flatpickr.css";
import { setPageTitle } from "@/store/themeConfigSlice";
import { Success, Failure, getAuthUser, useSetState } from "@/utils/function.utils";
import PrivateRouter from "@/hook/privateRouter";
import StatTabCard from "@/components/academic-setup/StatTabCard";
import StyledSelect from "@/components/academic-admin/StyledSelect";
import MCQTestExecutionCard, {
  MCQTestExecutionItem,
} from "@/components/academic-setup/MCQTestExecutionCard";
import PreviewQuestionsModal from "@/components/academic-setup/PreviewQuestionsModal";
import EditTestScheduleModal from "@/components/academic-setup/EditTestScheduleModal";
import Models from "@/imports/models.import";

interface QuestionSetItem {
  id: string;
  name: string;
  unit_number?: number;
  course_id?: string;
  total_questions?: number;
  questions?: any[];
  question_ids?: string[];
  created_at?: string;
}

interface CourseUnitItem {
  id?: number | string;
  unit_number?: number;
  unit_title?: string;
  title?: string;
  name?: string;
  topics?: any[];
}

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All Statuses" },
  { value: "live", label: "Live Assessments" },
  { value: "upcoming", label: "Upcoming Tests" },
  { value: "setup_required", label: "Needs Access Setup" },
  { value: "completed", label: "Completed Sessions" },
];

const DURATION_OPTIONS = [
  { value: "15 Minutes", label: "15 Minutes" },
  { value: "30 Minutes", label: "30 Minutes" },
  { value: "45 Minutes", label: "45 Minutes" },
  { value: "60 Minutes", label: "60 Minutes" },
  { value: "90 Minutes", label: "90 Minutes" },
  { value: "120 Minutes", label: "120 Minutes" },
];

interface MCQTestExecutionProps {
  courseId?: string | number;
  instanceId?: string | number;
}

const MCQTestExecution = ({ courseId: propCourseId, instanceId: propInstanceId }: MCQTestExecutionProps = {}) => {
  const dispatch = useDispatch();
  const router = useRouter();

  const effectiveCourseId = propCourseId || (router.isReady ? (router.query.courseId || router.query.course_id) : undefined);
  const effectiveInstanceId = propInstanceId || (router.isReady ? (router.query.instanceId || router.query.instance_id) : undefined);
  const isFixedInstance = Boolean(effectiveInstanceId);

  const [state, setState] = useSetState({
    courses: [] as any[],
    selectedCourse: null as any,
    selectedCourseOption: null as any,
    courseOptions: [] as { value: string; label: string }[],
    courseUnits: [] as CourseUnitItem[],
    unitOptions: [] as { value: string; label: string }[],
    loadingCourses: true,
    loadingTests: false,
    tests: [] as MCQTestExecutionItem[],
    questionSets: [] as QuestionSetItem[],
    questionPool: [] as any[],
    enrolledStudents: [] as any[],
    courseInstances: [] as any[],
    search: "",
    statusFilter: "all",
    unitFilter: "all",
    activeTab: "all",
  });

  // Modal states
  const [previewModal, setPreviewModal] = useState<{
    open: boolean;
    title: string;
    testCode: string;
    unitLabel: string;
    questionSetName?: string;
    questions: any[];
  }>({
    open: false,
    title: "",
    testCode: "",
    unitLabel: "",
    questionSetName: "",
    questions: [],
  });

  const [editModal, setEditModal] = useState<{
    open: boolean;
    data: MCQTestExecutionItem | null;
  }>({ open: false, data: null });

  const [createModal, setCreateModal] = useState<{
    open: boolean;
    submitting: boolean;
    courseInstanceId: string;
    testCode: string;
    title: string;
    unitLabel: string;
    topics: string;
    questionSetId: string;
    questionsCount: number;
    duration: string;
    testDate: string;
    startTime: string;
    endTime: string;
    secureCode: string;
    maxTabSwitches: number;
    randomizeQuestions: boolean;
    randomizeOptions: boolean;
    haveViva: boolean;
    vivaThreshold: number;
  }>({
    open: false,
    submitting: false,
    courseInstanceId: "",
    testCode: "",
    title: "",
    unitLabel: "Unit 1",
    topics: "",
    questionSetId: "",
    questionsCount: 10,
    duration: "30 Minutes",
    testDate: new Date().toLocaleDateString("en-GB"),
    startTime: "10:00 AM",
    endTime: "11:00 AM",
    secureCode: "",
    maxTabSwitches: 3,
    randomizeQuestions: false,
    randomizeOptions: false,
    haveViva: false,
    vivaThreshold: 50,
  });

  useEffect(() => {
    dispatch(setPageTitle("MCQ Test Execution"));
  }, [dispatch]);

  const fixedInstanceObj = useMemo(() => {
    if (!effectiveInstanceId) return null;
    return (
      (state.courseInstances || []).find((ci: any) => String(ci.id) === String(effectiveInstanceId)) ||
      null
    );
  }, [effectiveInstanceId, state.courseInstances]);

  // 1. Fetch assigned courses for current user
  useEffect(() => {
    fetchCourses();
  }, [effectiveCourseId, effectiveInstanceId]);

  const fetchCourses = async () => {
    try {
      setState({ loadingCourses: true });
      const authUser = getAuthUser();
      const userId = authUser?.id || 1;
      const res: any = await Models.course.faculty_dashboard_overview({
        faculty_id: userId,
        coordinator_id: userId,
      }).catch(() => null);

      const rawCourses = res?.courses || res?.data || res || [];
      const courseList = Array.isArray(rawCourses) ? rawCourses : [];

      const formattedOptions = courseList.map((c: any) => ({
        value: String(c.id),
        label: `${c.course_code || c.code} — ${c.course_title || c.title}`,
      }));

      let selected = null;
      let selectedOpt = null;

      if (courseList.length > 0) {
        const queryCourseId = effectiveCourseId;
        if (queryCourseId) {
          selected = courseList.find(
            (c: any) =>
              String(c.id) === String(queryCourseId) ||
              String(c.course_id) === String(queryCourseId) ||
              String(c.course_code || c.code).toLowerCase() === String(queryCourseId).toLowerCase()
          );
        }
        if (!selected && effectiveInstanceId) {
          try {
            const instData: any = await Models.course_instance.get(effectiveInstanceId);
            if (instData?.course_id) {
              selected = courseList.find(
                (c: any) =>
                  String(c.id) === String(instData.course_id) ||
                  String(c.course_id) === String(instData.course_id)
              );
              if (!selected) {
                selected = {
                  id: instData.course_id,
                  course_code: instData.course_code || `COURSE-${instData.course_id}`,
                  course_title: instData.course_title || "Course",
                };
                courseList.unshift(selected);
                formattedOptions.unshift({
                  value: String(selected.id),
                  label: `${selected.course_code} — ${selected.course_title}`,
                });
              }
            }
          } catch (e) {
            console.warn("Instance fetch fallback failed:", e);
          }
        }
        if (!selected) {
          selected = courseList[0];
        }
        selectedOpt = formattedOptions.find((o) => o.value === String(selected.id)) || {
          value: String(selected.id),
          label: `${selected.course_code || selected.code} — ${selected.course_title || selected.title}`,
        };
      }

      setState({
        courses: courseList,
        courseOptions: formattedOptions,
        selectedCourse: selected,
        selectedCourseOption: selectedOpt,
        loadingCourses: false,
      });

      if (selected) {
        loadCourseTestData(selected);
      }
    } catch (err) {
      console.error("Error fetching courses:", err);
      setState({ loadingCourses: false });
    }
  };

  // 2. Fetch Question Sets, Syllabus Units, and Questions for selected course
  const loadCourseTestData = async (courseObj: any) => {
    if (!courseObj) return;
    try {
      setState({ loadingTests: true });
      const courseId = courseObj.id;
      const courseKey = courseObj.id || courseObj.course_code || courseObj.code;

      // 2a. Fetch Course Units from syllabus
      const unitsRes: any = await Models.syllabus.get_units(courseId, { topic_status: "approved" }).catch(() => null);
      let rawUnits: CourseUnitItem[] = [];
      if (unitsRes) {
        if (Array.isArray(unitsRes)) rawUnits = unitsRes;
        else if (unitsRes.units && Array.isArray(unitsRes.units)) rawUnits = unitsRes.units;
        else if (unitsRes.data && Array.isArray(unitsRes.data)) rawUnits = unitsRes.data;
      }

      const formattedUnitOptions = [
        { value: "all", label: "All Units" },
        ...(rawUnits.length > 0
          ? rawUnits.map((u, idx) => {
            const uNum = u.unit_number || idx + 1;
            const uTitle = u.unit_title || u.title || u.name || `Unit ${uNum}`;
            return {
              value: `Unit ${uNum}`,
              label: `Unit ${uNum}: ${uTitle}`,
            };
          })
          : [1, 2, 3, 4, 5].map((u) => ({
            value: `Unit ${u}`,
            label: `Unit ${u}`,
          }))),
      ];

      const courseCode = courseObj.course_code || courseObj.code;

      // Helper function to safely parse response arrays
      const parseResponseArray = (res: any, keys: string[] = ['items', 'sets', 'questions', 'data']) => {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        for (const key of keys) {
          if (res[key] && Array.isArray(res[key])) return res[key];
        }
        if (res.data) {
          if (Array.isArray(res.data)) return res.data;
          for (const key of keys) {
            if (res.data[key] && Array.isArray(res.data[key])) return res.data[key];
          }
        }
        return [];
      };

      // 2b. Fetch Question Sets from backend
      let setsRes: any = await Models.mcq.list_sets({ course_id: courseKey }).catch(() => []);
      let setsList: QuestionSetItem[] = parseResponseArray(setsRes, ['items', 'sets']);

      if (setsList.length === 0 && courseCode && String(courseKey) !== String(courseCode)) {
        const fallbackSetsRes: any = await Models.mcq.list_sets({ course_id: courseCode }).catch(() => []);
        setsList = parseResponseArray(fallbackSetsRes, ['items', 'sets']);
      }

      // 2c. Fetch History Questions for this course
      let qRes: any = await Models.mcq.history_questions({ course_id: courseKey }).catch(() => []);
      let rawQuestions: any[] = parseResponseArray(qRes, ['items', 'questions']);

      if (rawQuestions.length === 0 && courseCode && String(courseKey) !== String(courseCode)) {
        const fallbackQRes: any = await Models.mcq.history_questions({ course_id: courseCode }).catch(() => []);
        rawQuestions = parseResponseArray(fallbackQRes, ['items', 'questions']);
      }

      // 2d. Fetch tests from backend API
      const testFetchParams: any = { course_id: courseId };
      if (effectiveInstanceId) {
        testFetchParams.course_instance_id = effectiveInstanceId;
      }
      const testsRes: any = await Models.mcq.list_tests(testFetchParams).catch(() => null);
      let backendTests: MCQTestExecutionItem[] = [];

      if (testsRes && Array.isArray(testsRes) && testsRes.length > 0) {
        const courseCode = courseObj.course_code || courseObj.code || "MCQ";
        const parseUtcDate = (dateStr?: string | null): Date | null => {
          if (!dateStr) return null;
          let str = String(dateStr).trim();
          if (!str) return null;
          if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(str)) {
            str = str.replace(' ', 'T');
          }
          if (str.includes('T') && !str.endsWith('Z') && !/[+-]\d{2}:?\d{2}$/.test(str)) {
            str += 'Z';
          }
          const d = new Date(str);
          return isNaN(d.getTime()) ? null : d;
        };

        backendTests = testsRes.map((t: any) => {
          const startT = parseUtcDate(t.test_window_start);
          const endT = parseUtcDate(t.test_window_end);
          const now = new Date();
          let status: any = "upcoming";
          let statusLabel = "Upcoming Test";
          const s = (t.status || "").toLowerCase();
          if (s === "cancelled" || s === "canceled") {
            status = "cancelled";
            statusLabel = "Cancelled";
          } else if (s === "completed") {
            status = "completed";
            statusLabel = "Completed Session";
          } else if (s === "draft") {
            status = "setup_required";
            statusLabel = "Access Setup Required";
          } else if (startT && endT && now >= startT && now <= endT) {
            status = "live";
            statusLabel = "• Live Assessment";
          } else if (s === "live") {
            status = "live";
            statusLabel = "• Live Assessment";
          } else if (endT && now > endT) {
            status = "completed";
            statusLabel = "Completed Session";
          } else {
            status = "upcoming";
            statusLabel = "Upcoming Test";
          }

          const formatDateGB = (d: Date) => {
            const day = String(d.getDate()).padStart(2, "0");
            const month = String(d.getMonth() + 1).padStart(2, "0");
            const year = d.getFullYear();
            return `${day}/${month}/${year}`;
          };

          const rawDateStr = startT ? formatDateGB(startT) : undefined;
          const rawStartTimeStr = startT
            ? startT.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true })
            : undefined;
          const rawEndTimeStr = endT
            ? endT.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true })
            : undefined;

          return {
            id: t.test_id,
            testCode: t.test_code || `MCQ-${courseCode}-T`,
            title: t.title || `MCQ Test`,
            status,
            statusLabel,
            unitLabel: t.unit_name || "Unit 1",
            questionsCount: t.question_count || 10,
            duration: `${t.duration_minutes || 30} Minutes`,
            testWindow: startT && endT
              ? `${startT.toLocaleDateString()} ${startT.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} – ${endT.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
              : status === "setup_required" ? "Pending (Setup Required)" : "Not Scheduled",
            isPendingWindow: !startT,
            topics: Array.isArray(t.topics) ? t.topics.join("; ") : (t.topics || ""),
            secureCode: t.secure_code,
            questionSetId: t.question_set_id,
            questionSetName: undefined,
            maxTabSwitches: t.max_tab_switches,
            randomizeQuestions: t.randomize_questions,
            randomizeOptions: t.randomize_options,
            haveViva: t.have_viva,
            rawTestDate: rawDateStr,
            rawStartTime: rawStartTimeStr,
            rawEndTime: rawEndTimeStr,
            testWindowStart: t.test_window_start,
            testWindowEnd: t.test_window_end,
            course_instance_id: t.course_instance_id || t.instance_id,
          };
        });
      }

      // 2e. Fetch Enrolled Students (scoped to instance when fixed)
      const enrollParams: any = effectiveInstanceId
        ? { course_instance_id: Number(effectiveInstanceId) }
        : { course_id: courseId };
      const enrollRes: any = await Models.course_enrollment.list(enrollParams).catch(() => null);
      let enrolledList: any[] = [];
      if (enrollRes) {
        if (Array.isArray(enrollRes)) enrolledList = enrollRes;
        else if (enrollRes.data && Array.isArray(enrollRes.data)) enrolledList = enrollRes.data;
        else if (enrollRes.items && Array.isArray(enrollRes.items)) enrolledList = enrollRes.items;
      }

      // 2f. Fetch Classrooms for section-scoped test hosting
      const instRes: any = await Models.course_instance.list({ course_id: courseId }).catch(() => null);
      let instanceList: any[] = [];
      if (instRes) {
        if (Array.isArray(instRes)) instanceList = instRes;
        else if (instRes.data && Array.isArray(instRes.data)) instanceList = instRes.data;
        else if (instRes.results && Array.isArray(instRes.results)) instanceList = instRes.results;
      }

      if (effectiveInstanceId && !instanceList.some((ci: any) => String(ci.id) === String(effectiveInstanceId))) {
        try {
          const directInst: any = await Models.course_instance.get(effectiveInstanceId);
          if (directInst) {
            instanceList.unshift(directInst);
          }
        } catch (e) {
          console.warn("Direct instance get fallback failed:", e);
        }
      }

      setState({
        courseUnits: rawUnits,
        unitOptions: formattedUnitOptions,
        questionSets: setsList,
        questionPool: rawQuestions,
        enrolledStudents: enrolledList,
        courseInstances: instanceList,
        tests: backendTests,
        loadingTests: false,
      });
    } catch (err) {
      console.error("Error loading course test data:", err);
      setState({ loadingTests: false });
    }
  };


  // Helper to persist updated tests locally if needed
  const saveTestsState = (newTests: MCQTestExecutionItem[]) => {
    setState({ tests: newTests });
  };

  // 3. Open Create Test Modal
  const openCreateTest = () => {
    const courseCode = state.selectedCourse?.course_code || state.selectedCourse?.code || "MCQ";
    const prefix = courseCode.replace(/[^a-zA-Z]/g, "").slice(0, 2).toUpperCase() || "CN";
    const randCode = `${prefix}-${Math.floor(1000 + Math.random() * 9000).toString(36).toUpperCase().slice(0, 4)}`;
    const newTestNum = state.tests.length + 1;
    const defaultSet = state.questionSets[0];
    const initialUnit = defaultSet?.unit_number ? `Unit ${defaultSet.unit_number}` : "Unit 1";
    const initialTopics =
      defaultSet?.topics_included?.join(", ") ||
      state.courseUnits[0]?.topics?.map((t: any) => t.topic_name || t.title || t).slice(0, 3).join(", ") ||
      "";

    const now = new Date();
    const startMins = Math.ceil((now.getMinutes() + 2) / 5) * 5;
    const startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), startMins);
    const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);

    const formatTime12 = (d: Date) => {
      let hh = d.getHours();
      const mm = d.getMinutes().toString().padStart(2, "0");
      const period = hh >= 12 ? "PM" : "AM";
      hh = hh % 12;
      hh = hh ? hh : 12;
      return `${hh.toString().padStart(2, "0")}:${mm} ${period}`;
    };

    const defaultInstanceId = effectiveInstanceId
      ? String(effectiveInstanceId)
      : state.courseInstances?.[0]?.id
        ? String(state.courseInstances[0].id)
        : "";

    setCreateModal({
      open: true,
      submitting: false,
      courseInstanceId: defaultInstanceId,
      testCode: `MCQ-${courseCode}-T${newTestNum}`,
      title: `${courseCode} — ${initialUnit} Assessment`,
      unitLabel: initialUnit,
      topics: initialTopics,
      questionSetId: defaultSet?.id || "",
      questionsCount: defaultSet?.total_count || defaultSet?.total_questions || defaultSet?.questions?.length || 10,
      duration: "30 Minutes",
      testDate: startDate.toLocaleDateString("en-GB"),
      startTime: formatTime12(startDate),
      endTime: formatTime12(endDate),
      secureCode: randCode,
      maxTabSwitches: 3,
      randomizeQuestions: false,
      randomizeOptions: false,
      haveViva: false,
      vivaThreshold: 50,
    });
  };

  const handleSaveNewTest = async () => {
    if (!createModal.title.trim()) {
      Failure("Please enter a valid assessment title.");
      return;
    }
    const targetInstanceId = effectiveInstanceId
      ? String(effectiveInstanceId)
      : createModal.courseInstanceId;

    if (!targetInstanceId) {
      Failure("Please select a Course Classroom / Section to host this assessment.");
      return;
    }
    if (!createModal.questionSetId) {
      Failure("Please select a Question Set from the pool.");
      return;
    }
    if (!createModal.secureCode.trim()) {
      Failure("Please enter or generate a secure test passcode.");
      return;
    }
    if (!state.selectedCourse?.id) {
      Failure("No course selected.");
      return;
    }

    // Parse date + times to ISO
    const parseDatetime = (dateStr: string, timeStr: string) => {
      try {
        const parts = dateStr.includes("/") ? dateStr.split("/").map(Number) : dateStr.split("-").map(Number);
        let day: number, month: number, year: number;
        if (parts[0] > 1000) {
          [year, month, day] = parts;
        } else {
          [day, month, year] = parts;
        }
        const [time, period] = (timeStr || "10:00 AM").trim().split(" ");
        const [hh, mm] = time.split(":").map(Number);
        const h24 =
          period?.toUpperCase() === "PM" ? (hh === 12 ? 12 : hh + 12) : hh === 12 ? 0 : hh;
        return new Date(year, month - 1, day, h24, mm, 0).toISOString();
      } catch {
        return undefined;
      }
    };

    const startISO = parseDatetime(createModal.testDate, createModal.startTime);
    const endISO = parseDatetime(createModal.testDate, createModal.endTime);

    if (!startISO || !endISO) {
      Failure("Please select a valid test date, start time, and end time.");
      return;
    }
    if (new Date(endISO) <= new Date(startISO)) {
      Failure("Test end time must be after start time.");
      return;
    }
    if (new Date(endISO).getTime() <= Date.now()) {
      Failure("Test window end time must be in the future. Please select a valid future date and time.");
      return;
    }

    const durationMins = parseInt(createModal.duration) || 30;
    const enrolledEmails = (state.enrolledStudents || [])
      .filter(
        (s: any) =>
          !s.course_instance_id ||
          String(s.course_instance_id) === String(targetInstanceId)
      )
      .map((s: any) => s.email)
      .filter(Boolean);

    const payload = {
      question_set_id: createModal.questionSetId,
      course_id: Number(state.selectedCourse.id),
      course_instance_id: Number(targetInstanceId),
      title: createModal.title.trim(),
      test_code: createModal.testCode.trim(),
      unit_name: createModal.unitLabel,
      topics: createModal.topics
        ? createModal.topics.split(/[,;]/).map((t: string) => t.trim()).filter(Boolean)
        : [],
      duration_minutes: durationMins,
      test_window_start: startISO,
      test_window_end: endISO,
      secure_code: createModal.secureCode.trim(),
      max_tab_switches: Number(createModal.maxTabSwitches) || 0,
      randomize_questions: Boolean(createModal.randomizeQuestions),
      randomize_options: Boolean(createModal.randomizeOptions),
      have_viva: Boolean(createModal.haveViva),
      viva_threshold: Number(createModal.vivaThreshold) || 50,
      students_associated: enrolledEmails,
    };

    try {
      setCreateModal((prev) => ({ ...prev, submitting: true }));
      await (Models.mcq as any).create_test_schedule(payload);
      Success(`MCQ Assessment "${createModal.title}" scheduled successfully!`);
      setCreateModal((prev) => ({ ...prev, open: false, submitting: false }));
      // Reload tests directly from backend API
      await loadCourseTestData(state.selectedCourse);
    } catch (err: any) {
      setCreateModal((prev) => ({ ...prev, submitting: false }));
      const rawDetail = err?.response?.data?.detail ?? err?.detail;
      const detailMsg = Array.isArray(rawDetail)
        ? rawDetail.map((d: any) => d?.msg || JSON.stringify(d)).join(", ")
        : rawDetail;
      const errorMsg =
        detailMsg ||
        err?.response?.data?.message ||
        err?.message ||
        (typeof err === "string" ? err : "Failed to create and schedule test.");
      Failure(errorMsg);
    }
  };

  // 4. Update existing schedule via real API
  const handleUpdateSchedule = async (updatedData: any) => {
    if (!editModal.data) return;
    const testId = editModal.data.id;

    const parseDatetime = (dateStr: string, timeStr: string) => {
      try {
        const parts = dateStr.includes("/") ? dateStr.split("/").map(Number) : dateStr.split("-").map(Number);
        let day: number, month: number, year: number;
        if (parts[0] > 1000) [year, month, day] = parts;
        else[day, month, year] = parts;
        const [time, period] = (timeStr || "10:00 AM").trim().split(" ");
        const [hh, mm] = time.split(":").map(Number);
        const h24 = period?.toUpperCase() === "PM" ? (hh === 12 ? 12 : hh + 12) : hh === 12 ? 0 : hh;
        return new Date(year, month - 1, day, h24, mm, 0).toISOString();
      } catch {
        return undefined;
      }
    };

    const startISO = updatedData.testDate && updatedData.startTime ? parseDatetime(updatedData.testDate, updatedData.startTime) : undefined;
    const endISO = updatedData.testDate && updatedData.endTime ? parseDatetime(updatedData.testDate, updatedData.endTime) : undefined;

    const payload: any = {};
    if (updatedData.secureCode) payload.secure_code = updatedData.secureCode.trim();
    if (startISO) payload.test_window_start = startISO;
    if (endISO) payload.test_window_end = endISO;

    try {
      await (Models.mcq as any).update_test_schedule(testId, payload);
      Success("Test schedule and access passcode updated successfully.");
      setEditModal({ open: false, data: null });
      await loadCourseTestData(state.selectedCourse);
    } catch (err: any) {
      const rawDetail = err?.response?.data?.detail ?? err?.detail;
      const detailMsg = Array.isArray(rawDetail)
        ? rawDetail.map((d: any) => d?.msg || JSON.stringify(d)).join(", ")
        : rawDetail;
      const errorMsg =
        detailMsg ||
        err?.response?.data?.message ||
        err?.message ||
        "Failed to update test schedule";
      Failure(errorMsg);
    }
  };

  // 5. Preview Questions Modal handler
  const handlePreviewQuestions = (testItem: MCQTestExecutionItem) => {
    let testQuestions = testItem.questions || [];
    if (testQuestions.length === 0 && testItem.questionSetId) {
      const foundSet = state.questionSets.find((s) => s.id === testItem.questionSetId);
      if (foundSet?.questions?.length) testQuestions = foundSet.questions;
    }
    if (testQuestions.length === 0) {
      const qNum = typeof testItem.questionsCount === "number" ? testItem.questionsCount : 5;
      testQuestions = state.questionPool.slice(0, qNum);
    }

    setPreviewModal({
      open: true,
      title: testItem.title,
      testCode: testItem.testCode,
      unitLabel: testItem.unitLabel,
      questionSetName: testItem.questionSetName,
      questions: testQuestions,
    });
  };

  // 6. Copy access code
  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    Success(`Passcode "${code}" copied to clipboard!`);
  };

  // 7. Navigate to live monitor
  const handleMonitorLive = (testItem: MCQTestExecutionItem) => {
    router.push(
      `/neurobe/ins-mcq-live-monitor?test_id=${testItem.id}&test_title=${encodeURIComponent(testItem.title)}&course_id=${state.selectedCourse?.id || ""}`
    );
  };

  // 8. Navigate to post-test report
  const handleViewReport = (testItem: MCQTestExecutionItem) => {
    router.push(
      `/neurobe/ins-mcq-report?test_id=${testItem.id}&test_title=${encodeURIComponent(testItem.title)}&course_id=${state.selectedCourse?.id || ""}`
    );
  };

  // 9. Cancel test
  const handleCancelTest = async (testItem: MCQTestExecutionItem) => {
    try {
      await (Models.mcq as any).cancel_test(testItem.id);
      const updated = state.tests.map((t) =>
        t.id === testItem.id ? { ...t, status: "cancelled" as any, statusLabel: "Cancelled" } : t
      );
      setState({ tests: updated });
      Success(`Test "${testItem.title}" cancelled successfully.`);
    } catch (e: any) {
      Failure(e?.message || "Failed to cancel test");
    }
  };

  // 9b. Complete test
  const handleCompleteTest = async (testItem: MCQTestExecutionItem) => {
    try {
      await (Models.mcq as any).complete_test(testItem.id);
      const updated = state.tests.map((t) =>
        t.id === testItem.id ? { ...t, status: "completed" as any, statusLabel: "Completed" } : t
      );
      setState({ tests: updated });
      Success(`Assessment "${testItem.title}" concluded and marked as Completed.`);
    } catch (e: any) {
      Failure(e?.message || "Failed to complete test");
    }
  };

  // 10. Delete test
  const handleDeleteTest = async (testItem: MCQTestExecutionItem) => {
    try {
      await (Models.mcq as any).delete_test(testItem.id);
      const updated = state.tests.filter((t) => t.id !== testItem.id);
      setState({ tests: updated });
      Success(`Test "${testItem.title}" deleted.`);
    } catch (e: any) {
      Failure(e?.message || "Failed to delete test");
    }
  };

  // Derived filtered tests
  const filteredTests = useMemo(() => {
    return state.tests.filter((t) => {
      // Tab / Status Filter
      if (state.activeTab !== "all" && t.status !== state.activeTab) {
        return false;
      }
      if (state.statusFilter !== "all" && t.status !== state.statusFilter) {
        return false;
      }
      // Unit filter
      if (state.unitFilter !== "all" && !t.unitLabel?.toLowerCase().includes(state.unitFilter.toLowerCase())) {
        return false;
      }
      // Search filter
      if (state.search.trim()) {
        const s = state.search.toLowerCase().trim();
        const matchesCode = t.testCode.toLowerCase().includes(s);
        const matchesTitle = t.title.toLowerCase().includes(s);
        const matchesTopics = (t.topics || "").toLowerCase().includes(s);
        const matchesUnit = (t.unitLabel || "").toLowerCase().includes(s);
        const matchesSet = (t.questionSetName || "").toLowerCase().includes(s);
        if (!matchesCode && !matchesTitle && !matchesTopics && !matchesUnit && !matchesSet) {
          return false;
        }
      }
      // Instance Scope filter
      if (effectiveInstanceId && t.course_instance_id && String(t.course_instance_id) !== String(effectiveInstanceId)) {
        return false;
      }
      return true;
    });
  }, [state.tests, state.activeTab, state.statusFilter, state.unitFilter, state.search, effectiveInstanceId]);

  // Tab counts
  const tabCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: state.tests.length,
      setup_required: 0,
      upcoming: 0,
      live: 0,
      completed: 0,
    };
    state.tests.forEach((t) => {
      if (counts[t.status] !== undefined) {
        counts[t.status]++;
      }
    });
    return counts;
  }, [state.tests]);

  const dynamicTabs = STATUS_FILTER_OPTIONS.map((tab) => ({
    key: tab.value,
    label: tab.label,
    count: tabCounts[tab.value] ?? 0,
  }));

  const activeCourse = state.selectedCourse;
  const courseCode = activeCourse?.course_code || activeCourse?.code || "COURSE";
  const courseTitle = activeCourse?.course_title || activeCourse?.title || "Academic Course";
  const studentCount = activeCourse?.students_count ?? activeCourse?.student_count ?? 0;

  return (
    <div className="space-y-4 pb-16">
      {/* 3. Summary Stats Banner - Compact Horizontal Pastel StatTabCards */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <StatTabCard
          compact
          icon={<Calendar className="h-4 w-4 shrink-0 text-color2 dark:text-indigo-400" />}
          label="Total Assessments"
          count={state.tests.length}
          colorTheme="indigo"
        />
        <StatTabCard
          compact
          icon={<Sparkles className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />}
          label="Live Assessments"
          count={tabCounts.live}
          colorTheme="emerald"
        />
        <StatTabCard
          compact
          icon={<Layers className="h-4 w-4 shrink-0 text-purple-600 dark:text-purple-400" />}
          label="MCQ Question Sets"
          count={`${state.questionSets.length} ${state.questionSets.length === 1 ? "Set" : "Sets"}`}
          colorTheme="purple"
        />
        <StatTabCard
          compact
          icon={<BookOpen className="h-4 w-4 shrink-0 text-amber-500 dark:text-amber-400" />}
          label="MCQ Pool Questions"
          count={state.questionPool.length || activeCourse?.questions_count || 0}
          colorTheme="amber"
        />
      </div>

      {/* 4. Unified Control Card: Search, Dropdowns, Status Pills & Create Button */}
      <div className="ui-card-bg space-y-4">
        <div className="ui-card-compact space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Search */}
            <div className="ui-search-wrap w-full min-w-[240px] max-w-sm flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={state.search}
                onChange={(e) => setState({ search: e.target.value })}
                placeholder="Search test code, title, topics, sets..."
                className="ui-search-input !h-9"
              />
              {state.search && (
                <button
                  type="button"
                  onClick={() => setState({ search: "" })}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Dropdown Filters & Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              <StyledSelect
                value={state.unitFilter}
                onChange={(e) => setState({ unitFilter: String(e.target.value || "all") })}
                className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5 min-w-[155px]"
              >
                {state.unitOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </StyledSelect>

              <StyledSelect
                value={state.statusFilter}
                onChange={(e) => setState({ statusFilter: String(e.target.value || "all") })}
                className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5 min-w-[150px]"
              >
                {STATUS_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </StyledSelect>

              <button
                type="button"
                onClick={openCreateTest}
                className="ui-btn-primary !h-9 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Create Test</span>
              </button>
            </div>
          </div>

          {/* Status Filter Pills Row (.ui-tab-bar-in + .ui-tab-pill) */}
          <div className="border-t border-slate-100 pt-2.5 dark:border-slate-800">
            <div className="ui-tab-bar-in !flex-nowrap max-w-full overflow-x-auto scrollbar-thin">
              {dynamicTabs.map((tab) => {
                const active = state.activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() =>
                      setState({ activeTab: tab.key as string, statusFilter: tab.key as string })
                    }
                    className={`ui-tab-pill !px-3 !py-1.5 cursor-pointer ${active ? "ui-tab-pill-active" : "ui-tab-pill-idle"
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
          </div>
        </div>

        {/* 6. Test Cards List inside ui-card */}
        <div className="ui-card space-y-4">
          <div className="ui-card-header">
            <div className="flex items-center gap-2.5">
              <div className="ui-icon-badge">
                <BookOpen className="h-4 w-4" />
              </div>
              <div>
                <h3 className="section-ti">
                  MCQ Test Schedules &amp; Proctoring Sessions
                </h3>
                <p className="section-mini-cap">
                  Monitor live sessions, preview randomized question pools, and view student results.
                </p>
              </div>
            </div>

            <span className="ui-badge-code">
              {filteredTests.length} {filteredTests.length === 1 ? "Assessment" : "Assessments"}
            </span>
          </div>

          {state.loadingTests ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="ui-subcard h-40 animate-pulse"
                />
              ))}
            </div>
          ) : filteredTests.length === 0 ? (
            <div className="ui-empty-state">
              <BookOpen className="h-10 w-10 text-slate-300 dark:text-slate-600" />
              <h4 className="section-ti mt-3">
                No MCQ Tests Found
              </h4>
              <p className="section-mini-cap mt-1 max-w-sm">
                {state.search
                  ? `No tests match "${state.search}". Try clearing the search query.`
                  : "No assessments scheduled for this filter. Create and schedule a new test to get started."}
              </p>
              <button
                type="button"
                onClick={openCreateTest}
                className="ui-btn-primary mt-4 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Create New Test</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredTests.map((testItem) => (
                <MCQTestExecutionCard
                  key={testItem.id}
                  test={testItem}
                  onPreviewQuestions={handlePreviewQuestions}
                  onEditSettings={(t) => setEditModal({ open: true, data: t })}
                  onConfigureTest={(t) => setEditModal({ open: true, data: t })}
                  onViewResults={handleViewReport}
                  onCopyCode={handleCopyCode}
                  onMonitorLive={handleMonitorLive}
                  onViewReport={handleViewReport}
                  onCancelTest={handleCancelTest}
                  onCompleteTest={handleCompleteTest}
                  onDeleteTest={handleDeleteTest}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 7. Preview Questions Modal */}
      <PreviewQuestionsModal
        open={previewModal.open}
        onClose={() => setPreviewModal((prev) => ({ ...prev, open: false }))}
        testTitle={previewModal.title}
        testCode={previewModal.testCode}
        unitLabel={previewModal.unitLabel}
        questionSetName={previewModal.questionSetName}
        questions={previewModal.questions}
      />

      {/* 8. Edit Test Schedule Modal */}
      <EditTestScheduleModal
        open={editModal.open}
        onClose={() => setEditModal({ open: false, data: null })}
        testData={
          editModal.data
            ? {
              testCode: editModal.data.testCode,
              courseCodeTitle: `${courseCode} — ${courseTitle}`,
              testName: editModal.data.title,
              unitLabel: editModal.data.unitLabel,
              topics: editModal.data.topics,
              questionsCount: editModal.data.questionsCount,
              duration: editModal.data.duration,
              testDate: editModal.data.rawTestDate || new Date().toLocaleDateString("en-GB"),
              startTime: editModal.data.rawStartTime || "10:00 AM",
              endTime: editModal.data.rawEndTime || "11:00 AM",
              secureCode: editModal.data.secureCode || "",
              maxTabSwitches: editModal.data.maxTabSwitches,
              haveViva: editModal.data.haveViva,
            }
            : null
        }
        onSave={handleUpdateSchedule}
      />

      {/* 9. Create Test Modal with Question Set Assignment */}
      {createModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 animate-fadeIn">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
            onClick={() => setCreateModal((prev) => ({ ...prev, open: false }))}
          />
          <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden rounded-2xl border border-[#DDE3FA] bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-slideUp">
            {/* Header */}
            <div className="ui-modal-header !mb-0 !gap-4 shrink-0 border-b border-[#DDE3FA] bg-[#fff] px-6 py-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="ui-icon-badge !h-10 !w-10 shrink-0 rounded-xl bg-[#d0eff4] text-[#003d8e] dark:bg-indigo-950/50 dark:text-indigo-400">
                  <Calendar className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="section-ti !text-base">
                      Create & Schedule MCQ Assessment
                    </h3>
                    <span className="ui-table-code">
                      {createModal.testCode}
                    </span>
                  </div>
                  <p className="ui-muted-text !text-xs truncate">
                    Assign a Question Set, configure test window, and generate student passcode.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreateModal((prev) => ({ ...prev, open: false }))}
                aria-label="Close modal"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#DDE3FA] bg-white text-slate-400 transition hover:bg-[#d3f4ff] hover:text-[#003d8e] dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Form Body */}
            <div className="flex-1 overflow-y-auto bg-[#F8F9FD] p-6 space-y-4 text-xs dark:bg-slate-950/50">
              <div className="ui-card !p-4 space-y-4">
                {/* Test Title */}
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Assessment Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={createModal.title}
                    onChange={(e) => setCreateModal((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Unit 1 Physical Layer Quiz"
                    className="ui-input !h-10 !text-xs !font-semibold"
                  />
                </div>

                {/* Course Instance / Section Selector (Fixed or Dropdown) */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Course Classroom / Section <span className="text-rose-500">*</span>
                    </label>
                    {isFixedInstance && (
                      <span className="ui-badge-code !inline-flex !items-center !gap-1 !rounded-full !text-[10px]">
                        <Lock className="h-2.5 w-2.5" />
                        <span>Fixed to Classroom</span>
                      </span>
                    )}
                  </div>

                  {isFixedInstance ? (
                    <div className="ui-subcard flex items-center justify-between !border-[#DDE3FA] !bg-[#d3f4ff]/60 !p-3 text-xs dark:!border-indigo-900/50 dark:!bg-indigo-950/30">
                      <div className="flex items-center gap-2.5">
                        <div className="ui-icon-badge !h-8 !w-8 shrink-0 rounded-lg bg-[#d0eff4] text-[#003d8e] dark:bg-indigo-900 dark:text-indigo-200">
                          <Layers className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white text-xs">
                            {fixedInstanceObj?.course_instance_name ||
                              fixedInstanceObj?.name ||
                              `Classroom #${effectiveInstanceId}`}
                          </p>
                          <p className="text-[11px] text-[#003d8e] dark:text-indigo-300">
                            {fixedInstanceObj?.course_code ? `${fixedInstanceObj.course_code} • ` : ""}
                            {fixedInstanceObj?.semester
                              ? `Semester ${fixedInstanceObj.semester}`
                              : `Instance ID: ${effectiveInstanceId}`}
                          </p>
                        </div>
                      </div>
                      <span className="ui-badge-neutral !rounded-full">
                        Target Section
                      </span>
                    </div>
                  ) : (
                    <StyledSelect
                      value={createModal.courseInstanceId}
                      onChange={(e) => setCreateModal((p) => ({ ...p, courseInstanceId: e.target.value }))}
                      className="ui-select cursor-pointer !h-10 !py-2 !pr-4 w-full"
                    >
                      <option value="">-- Select Course Instance / Section --</option>
                      {(state.courseInstances || []).map((ci: any) => (
                        <option key={ci.id} value={ci.id}>
                          {ci.course_instance_name || ci.name || `Section #${ci.id}`} {ci.semester ? `(Semester ${ci.semester})` : ""}
                        </option>
                      ))}
                    </StyledSelect>
                  )}
                  {!isFixedInstance && state.courseInstances && state.courseInstances.length === 0 && (
                    <p className="mt-1.5 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                      ⚠️ No Classrooms found for this course. Please create an Classroom first.
                    </p>
                  )}
                </div>
              </div>

              {/* Question Set Assignment Selector */}
              <div className="ui-card !p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    <Layers className="h-4 w-4 text-[#003d8e]" />
                    <span>Assign Question Set <span className="text-rose-500">*</span></span>
                  </label>
                  <span className="ui-badge-code !rounded-full !text-[10px]">
                    {state.questionSets.length} sets available
                  </span>
                </div>
                <p className="ui-muted-text !text-[11px]">
                  Select an approved Question Set from the course pool to link to this test.
                </p>

                <StyledSelect
                  value={createModal.questionSetId}
                  onChange={(e) => {
                    const setId = e.target.value;
                    const matchedSet = state.questionSets.find((s) => s.id === setId);
                    setCreateModal((p) => ({
                      ...p,
                      questionSetId: setId,
                      questionsCount: matchedSet?.total_questions || p.questionsCount,
                      unitLabel: matchedSet?.unit_number ? `Unit ${matchedSet.unit_number}` : p.unitLabel,
                    }));
                  }}
                  className="ui-select cursor-pointer !h-10 !py-2 !pr-4 w-full"
                >
                  <option value="">-- Select Question Set from Course Pool --</option>
                  {state.questionSets.map((qs) => (
                    <option key={qs.id} value={qs.id}>
                      {qs.name} ({qs.total_count || qs.total_questions || qs.questions?.length || 0} Questions • Unit {qs.unit_number || 1})
                    </option>
                  ))}
                </StyledSelect>

                {state.questionSets.length === 0 && (
                  <p className="mt-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
                    ⚠️ No Question Sets found for this course. Please create a Question Set in MCQ Question Bank first.
                  </p>
                )}
              </div>

              {/* Schedule Date & Time + Passcode */}
              <div className="ui-card !p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Test Date
                    </label>
                    <Flatpickr
                      value={createModal.testDate}
                      options={{ dateFormat: "d/m/Y" }}
                      className="ui-input !h-10 !text-xs !font-semibold cursor-pointer"
                      onChange={(_, dateStr) =>
                        setCreateModal((p) => ({ ...p, testDate: dateStr }))
                      }
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Start Time
                    </label>
                    <Flatpickr
                      value={createModal.startTime}
                      options={{ noCalendar: true, enableTime: true, dateFormat: "h:i K" }}
                      className="ui-input !h-10 !text-xs !font-semibold cursor-pointer"
                      onChange={(_, timeStr) =>
                        setCreateModal((p) => ({ ...p, startTime: timeStr }))
                      }
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      End Time
                    </label>
                    <Flatpickr
                      value={createModal.endTime}
                      options={{ noCalendar: true, enableTime: true, dateFormat: "h:i K" }}
                      className="ui-input !h-10 !text-xs !font-semibold cursor-pointer"
                      onChange={(_, timeStr) =>
                        setCreateModal((p) => ({ ...p, endTime: timeStr }))
                      }
                    />
                  </div>
                </div>

                {/* Passcode & Enrolled Students */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Secure Test Passcode <span className="text-rose-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const prefix = courseCode.slice(0, 2).toUpperCase() || "CN";
                        const rand = `${prefix}-${Math.floor(1000 + Math.random() * 9000).toString(36).toUpperCase().slice(0, 4)}`;
                        setCreateModal((p) => ({ ...p, secureCode: rand }));
                      }}
                      className="text-[11px] font-bold text-[#003d8e] hover:underline cursor-pointer"
                    >
                      Generate New Code
                    </button>
                  </div>
                  <div className="relative">
                    <Key className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={createModal.secureCode}
                      onChange={(e) =>
                        setCreateModal((p) => ({ ...p, secureCode: e.target.value.toUpperCase() }))
                      }
                      placeholder="e.g. CN-9J2R"
                      className="ui-input !h-10 !pl-10 font-mono !text-xs !font-bold text-[#003d8e] dark:text-indigo-300"
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Students enter this passcode to join the proctored test environment.</span>
                    <span className="ui-badge-info !text-[10px]">
                      👥 {state.enrolledStudents.length} Students Enrolled
                    </span>
                  </div>
                </div>
              </div>

              {/* Proctoring Settings */}
              <div className="ui-card !p-4 !border-emerald-200/80 dark:!border-emerald-900/40 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                    <Lock className="h-4 w-4 text-emerald-600" />
                    <span>Strict Proctoring Controls</span>
                  </label>
                  <span className="ui-badge-success !rounded-full !text-[10px]">Active Monitoring</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="mb-1.5 block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      Max Tab Switches (0 = unltd)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={createModal.maxTabSwitches}
                      onChange={(e) => setCreateModal((p) => ({ ...p, maxTabSwitches: Math.max(0, parseInt(e.target.value) || 0) }))}
                      className="ui-input !h-9 !text-xs !font-semibold"
                    />
                  </div>

                  <label htmlFor="randomize_q" className="ui-subcard flex items-center gap-2 !bg-[#fff] !px-3 !py-2 cursor-pointer">
                    <input
                      type="checkbox"
                      id="randomize_q"
                      checked={createModal.randomizeQuestions}
                      onChange={(e) => setCreateModal((p) => ({ ...p, randomizeQuestions: e.target.checked }))}
                      className="h-4 w-4 rounded text-[#003d8e] focus:ring-[#003d8e] cursor-pointer"
                    />
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Shuffle Questions
                    </span>
                  </label>

                  <label htmlFor="randomize_opt" className="ui-subcard flex items-center gap-2 !bg-[#fff] !px-3 !py-2 cursor-pointer">
                    <input
                      type="checkbox"
                      id="randomize_opt"
                      checked={createModal.randomizeOptions}
                      onChange={(e) => setCreateModal((p) => ({ ...p, randomizeOptions: e.target.checked }))}
                      className="h-4 w-4 rounded text-[#003d8e] focus:ring-[#003d8e] cursor-pointer"
                    />
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Shuffle Options
                    </span>
                  </label>
                </div>
              </div>

              {/* Viva Settings */}
              <div className="ui-card !p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    <Sparkles className="h-4 w-4 text-[#003d8e]" />
                    <span>AI Viva Voce Integration</span>
                  </label>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createModal.haveViva}
                      onChange={(e) => setCreateModal((p) => ({ ...p, haveViva: e.target.checked }))}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#015fc6]"></div>
                  </label>
                </div>

                {createModal.haveViva && (
                  <div className="ui-subcard flex items-center gap-3 !bg-[#d3f4ff]/50 !p-3">
                    <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Viva Score Threshold (% to trigger viva):
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={createModal.vivaThreshold}
                      onChange={(e) => setCreateModal((p) => ({ ...p, vivaThreshold: Number(e.target.value) || 50 }))}
                      className="ui-input !h-8 !w-20 text-center font-bold text-[#003d8e]"
                    />
                    <span className="ui-muted-text !text-xs">% minimum</span>
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="ui-modal-footer !mt-0 !justify-between shrink-0 bg-[#fff] px-6 py-4 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setCreateModal((prev) => ({ ...prev, open: false }))}
                className="ui-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={createModal.submitting}
                onClick={handleSaveNewTest}
                className="ui-btn-primary disabled:opacity-50"
              >
                {createModal.submitting ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                <span>{createModal.submitting ? "Scheduling Assessment..." : "Save & Schedule Assessment"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PrivateRouter(MCQTestExecution);
