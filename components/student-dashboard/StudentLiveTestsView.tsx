import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { ArrowLeft, Calendar, Clock, Loader2, Play, Zap } from "lucide-react";
import Models from "@/imports/models.import";
import { StudentMcqTestItem, StudentProfile } from "@/models/student.model";

interface StudentLiveTestsViewProps {
  onBack: () => void;
}

export default function StudentLiveTestsView({ onBack }: StudentLiveTestsViewProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [tests, setTests] = useState<StudentMcqTestItem[]>([]);
  const [student, setStudent] = useState<StudentProfile | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Models.student
      .getLiveTests()
      .then((res) => {
        if (cancelled) return;
        setTests(res?.live_tests || []);
        setStudent(res?.student || null);
      })
      .catch((err) => {
        console.error("Failed to fetch live tests", err);
        if (!cancelled) setTests([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleStartTest = (test: StudentMcqTestItem) => {
    const codeQuery = test.secure_code ? `&code=${encodeURIComponent(test.secure_code)}` : "";
    const emailQuery = student?.email ? `&email=${encodeURIComponent(student.email)}` : "";
    router.push(
      `/neurobe/student-mcq-test?test_id=${test.raw_id}${codeQuery}&student_id=${student?.id || ""}${emailQuery}`
    );
  };

  return (
    <div className="space-y-4">
      <div className="ui-card !py-2 !px-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-emerald-600" />
            <h2 className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
              Live Assessments ({tests.length})
            </h2>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-14">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
        </div>
      ) : tests.length === 0 ? (
        <div className="ui-card !p-10 text-center space-y-2">
          <Zap className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
            No Live Assessments Right Now
          </p>
          <p className="text-xs text-slate-400">
            You have no pending live MCQ assessments at the moment.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {tests.map((test) => (
            <div
              key={test.id}
              className="ui-card !p-4 border-l-4 border-l-emerald-500 flex flex-col justify-between space-y-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="ui-badge-code !text-[10px] !py-0.5 !px-1.5 mb-1 inline-block">
                      {test.course_code || "ASSESSMENT"}
                    </span>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                      {test.title}
                    </h3>
                    <p className="text-[11px] text-slate-500 truncate">{test.course_name}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex-shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                    Live
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-300 pt-1">
                  {test.test_date && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      {test.test_date}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3 text-slate-400" />
                    {test.duration_minutes} mins
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleStartTest(test)}
                className="ui-btn-primary-sm w-full justify-center !bg-emerald-600 hover:!bg-emerald-700"
              >
                <Play className="w-3.5 h-3.5" />
                Start Assessment
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
