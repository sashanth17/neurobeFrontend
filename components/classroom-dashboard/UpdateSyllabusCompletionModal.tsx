import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  X,
  CheckCircle2,
  Clock,
  UserCheck,
  Lock,
  Loader2,
  BookOpen,
  Layers,
  Search,
  ChevronDown,
} from "lucide-react";
import Models from "@/imports/models.import";
import StyledSelect from "@/components/academic-admin/StyledSelect";
import { Success, Failure, getErrorMessage } from "@/utils/function.utils";

export interface SyllabusTopicItem {
  topic_id: number;
  topic_code: string;
  topic_name: string;
  knowledge_level?: string;
  learning_sequence: number;
  unit_id: number;
  unit_number: number;
  unit_title: string;
  theory_hours: number;
  is_completed: boolean;
  completed_time: number;
  completed_at?: string;
  marked_by_id?: number;
  marked_by_name?: string;
  notes?: string;
}

interface UpdateSyllabusCompletionModalProps {
  isOpen: boolean;
  onClose: () => void;
  instanceId: string | number;
  creatorId?: number | null;
  creatorName?: string;
  currentUser?: any;
  isCreator: boolean;
  onCompletionUpdated?: () => void;
}

const PRESET_MINUTES = [30, 45, 50, 60, 90];

export default function UpdateSyllabusCompletionModal({
  isOpen,
  onClose,
  instanceId,
  creatorId,
  creatorName,
  currentUser,
  isCreator,
  onCompletionUpdated,
}: UpdateSyllabusCompletionModalProps) {
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [topics, setTopics] = useState<SyllabusTopicItem[]>([]);
  const [selectedTopicId, setSelectedTopicId] = useState<number | "">("");
  const [completedMinutes, setCompletedMinutes] = useState<number | "">(50);
  const [notes, setNotes] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "COMPLETED" | "PENDING">("ALL");
  const formRef = useRef<HTMLFormElement | null>(null);

  // Fetch topics and their completion status
  const fetchTopics = async () => {
    if (!instanceId) return;
    setLoading(true);
    try {
      const res = await Models.course_instance.getSyllabusTopics(instanceId);
      if (res && res.topics) {
        setTopics(res.topics);
        // Pre-select first incomplete topic if available
        const firstPending = res.topics.find((t: SyllabusTopicItem) => !t.is_completed);
        if (firstPending) {
          setSelectedTopicId(firstPending.topic_id);
          setCompletedMinutes(firstPending.completed_time > 0 ? firstPending.completed_time : 50);
        } else if (res.topics.length > 0) {
          setSelectedTopicId(res.topics[0].topic_id);
          setCompletedMinutes(res.topics[0].completed_time > 0 ? res.topics[0].completed_time : 50);
        }
      }
    } catch (err) {
      console.error("Failed to load syllabus topics:", err);
      Failure(getErrorMessage(err, "Failed to load syllabus topics"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchTopics();
    }
  }, [isOpen, instanceId]);

  // Selected topic details
  const selectedTopic = useMemo(() => {
    return topics.find((t) => t.topic_id === selectedTopicId);
  }, [topics, selectedTopicId]);

  // When selected topic changes, set default minutes and scroll form into view if needed
  const handleTopicChange = (topicId: number, scrollToForm: boolean = false) => {
    setSelectedTopicId(topicId);
    const found = topics.find((t) => t.topic_id === topicId);
    if (found) {
      setCompletedMinutes(found.completed_time > 0 ? found.completed_time : 50);
      setNotes(found.notes || "");
    }
    if (scrollToForm && formRef.current) {
      formRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  };

  // Submit completion update
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCreator) {
      Failure(
        `Action Restricted: Strictly allowed only for the creator of this classroom (${creatorName || "Faculty"}).`
      );
      return;
    }

    if (!selectedTopicId) {
      Failure("Please select a syllabus topic.");
      return;
    }

    const minutesNum = Number(completedMinutes);
    if (isNaN(minutesNum) || minutesNum <= 0) {
      Failure("Please enter valid minutes taken to complete (greater than 0).");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        topic_id: Number(selectedTopicId),
        completed_time: minutesNum,
        is_completed: true,
        notes: notes.trim() || undefined,
      };

      await Models.course_instance.updateSyllabusCompletion(instanceId, payload);
      Success("Syllabus completion marked successfully!");
      await fetchTopics();
      if (onCompletionUpdated) {
        onCompletionUpdated();
      }
    } catch (err: any) {
      console.error("Failed to update syllabus completion:", err);
      Failure(getErrorMessage(err, "Failed to update syllabus completion"));
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered topics for the table
  const filteredTopics = useMemo(() => {
    return topics.filter((t) => {
      const matchSearch =
        !searchTerm ||
        t.topic_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.topic_code.toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.unit_title.toLowerCase().includes(searchTerm.toLowerCase());
      const matchStatus =
        statusFilter === "ALL" ||
        (statusFilter === "COMPLETED" && t.is_completed) ||
        (statusFilter === "PENDING" && !t.is_completed);
      return matchSearch && matchStatus;
    });
  }, [topics, searchTerm, statusFilter]);

  // Current logged in user full name
  const currentUserName = useMemo(() => {
    if (!currentUser) return "Faculty";
    const name = `${currentUser.first_name || ""} ${currentUser.last_name || ""}`.trim();
    return name || currentUser.username || currentUser.email || "Faculty";
  }, [currentUser]);

  if (!isOpen) return null;

  return (
    <div className="ui-modal-backdrop animate-fadeIn">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative w-full max-w-4xl rounded-2xl border border-[#DDE3FA] bg-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh] dark:border-slate-800 dark:bg-slate-900">
        {/* Modal Header (.ui-modal-header) */}
        <div className="ui-modal-header shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="ui-icon-badge !h-10 !w-10 rounded-xl bg-[#D9DDFF] text-[#2E24F6] shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="section-ti !text-base truncate">
                  Update Syllabus Completion Status
                </h2>
                <span className="ui-badge-code font-mono">Classroom #{instanceId}</span>
              </div>
              <p className="ui-muted-text mt-0.5 truncate">
                Mark topic coverage duration (minutes) and audit completion velocity
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#DDE3FA] bg-white text-slate-500 shadow-2xs transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Security / Creator Authorization Banner */}
        <div className="px-6 pt-4 shrink-0">
          {isCreator ? (
            <div className="ui-subcard flex items-center gap-2.5 !px-4 !py-2.5 !border-emerald-200 !bg-emerald-50/70 dark:!border-emerald-800/60 dark:!bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs">
              <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                <strong className="font-semibold">Creator Access Confirmed:</strong> You created this classroom instance and are authorized to update syllabus completion.
              </span>
            </div>
          ) : (
            <div className="ui-subcard flex items-start gap-2.5 !px-4 !py-3 !border-amber-200 !bg-amber-50/70 dark:!border-amber-800/60 dark:!bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs">
              <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <strong className="font-semibold">Strict Restriction Active:</strong> Marking syllabus completion is restricted exclusively to the classroom creator (
                <span className="font-semibold underline">{creatorName || `User #${creatorId}`}</span>
                ). You can view the logged progress below in read-only mode.
              </div>
            </div>
          )}
        </div>

        {/* Modal Body: Top Marking Form pinned, Topics Table scrollable */}
        <div className="flex-1 min-h-0 flex flex-col px-6 py-4 gap-4 overflow-hidden">
          {loading ? (
            <div className="ui-empty-state py-12">
              <Loader2 className="w-8 h-8 animate-spin text-[#1D0EFF] mb-3" />
              <p className="ui-muted-text !text-sm">Loading syllabus topics for classroom...</p>
            </div>
          ) : (
            <>
              {/* Pinned Top Form Section (.ui-card) */}
              <form
                ref={formRef}
                onSubmit={handleSubmit}
                className="ui-card space-y-3 shrink-0"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Topic Selector */}
                  <div className="space-y-1.5 min-w-0">
                    <label className="ui-label flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-[#2E24F6]" />
                      <span>Select Topic <span className="text-rose-500">*</span></span>
                    </label>
                    <div className="relative w-full">
                      <select
                        value={selectedTopicId}
                        onChange={(e) => handleTopicChange(Number(e.target.value))}
                        disabled={!isCreator || submitting}
                        className="ui-input !mt-0 !h-10 !pr-9 appearance-none font-medium cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <option value="" disabled>
                          -- Choose a topic from syllabus --
                        </option>
                        {topics.map((t) => (
                          <option key={t.topic_id} value={t.topic_id}>
                            {t.unit_number ? `Unit ${t.unit_number}: ` : ""}
                            {t.topic_code} - {t.topic_name} {t.is_completed ? `(✓ Done - ${t.completed_time}m)` : "(Pending)"}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#2563EB] dark:text-indigo-400" />
                    </div>
                    {selectedTopic && (
                      <p className="ui-muted-text !text-[11px] truncate">
                        Unit: {selectedTopic.unit_title} &bull; Bloom&apos;s Level:{" "}
                        <span className="font-bold text-[#2E24F6] dark:text-indigo-400">
                          {selectedTopic.knowledge_level || "K1/K2"}
                        </span>
                      </p>
                    )}
                  </div>

                  {/* Minutes Taken */}
                  <div className="space-y-1.5 min-w-0">
                    <label className="ui-label flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#2E24F6]" />
                        <span>Minutes Taken <span className="text-rose-500">*</span></span>
                      </span>
                      <span className="ui-muted-text !text-[11px] font-normal">
                        (e.g., 50 min lecture)
                      </span>
                    </label>
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        max="600"
                        value={completedMinutes}
                        onChange={(e) =>
                          setCompletedMinutes(e.target.value === "" ? "" : Number(e.target.value))
                        }
                        disabled={!isCreator || submitting}
                        placeholder="50"
                        className="ui-input !mt-0 !h-10 min-w-[80px] flex-1 font-mono font-bold text-[#111044] disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                      {/* Presets */}
                      <div className="ui-tab-bar-in !p-1 !flex-nowrap shrink-0">
                        {PRESET_MINUTES.map((m) => (
                          <button
                            type="button"
                            key={m}
                            disabled={!isCreator || submitting}
                            onClick={() => setCompletedMinutes(m)}
                            className={`ui-tab-pill !px-2.5 !py-1 !text-[11px] cursor-pointer disabled:opacity-50 ${
                              completedMinutes === m ? "ui-tab-pill-active" : "ui-tab-pill-idle"
                            }`}
                          >
                            <span>{m}m</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Optional Lecture Notes */}
                <div className="space-y-1.5">
                  <label className="ui-label block">
                    Topic Coverage Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    disabled={!isCreator || submitting}
                    placeholder="e.g., Covered theorems 1-3 with classroom examples and numerical exercise"
                    className="ui-input !mt-0 !h-10 disabled:opacity-60"
                  />
                </div>

                {/* Action Buttons & Marked By Status */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200/80 dark:border-slate-800">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="ui-label">Marked By:</span>
                    <span className="ui-badge-code !rounded-full !px-3 !py-1 gap-1.5">
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>{currentUserName} (Creator)</span>
                    </span>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="ui-btn-secondary cursor-pointer"
                    >
                      <span>Cancel</span>
                    </button>
                    <button
                      type="submit"
                      disabled={!isCreator || submitting || !selectedTopicId}
                      className="ui-btn-primary cursor-pointer"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Complete Topic</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>

              {/* Topics Completion Overview & Audit Table (.ui-card + .ui-table) */}
              <div className="ui-card flex-1 min-h-0 flex flex-col gap-3">
                <div className="ui-card-header !pb-3 shrink-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="ui-icon-badge !h-7 !w-7 rounded-lg bg-[#D9DDFF] text-[#2E24F6]">
                      <Layers className="w-3.5 h-3.5" />
                    </span>
                    <h3 className="section-ti-sec uppercase tracking-wider !text-xs">
                      Classroom Syllabus Topics
                    </h3>
                    <span className="ui-badge-success">
                      {topics.filter((t) => t.is_completed).length} / {topics.length} Completed
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="ui-search-wrap w-48">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search topic..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="ui-search-input !h-9"
                      />
                    </div>
                    <StyledSelect
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value as any)}
                      className="ui-select cursor-pointer !h-9 !py-1.5 !pr-3.5 min-w-[130px]"
                    >
                      <option value="ALL">All Status</option>
                      <option value="COMPLETED">Completed</option>
                      <option value="PENDING">Pending</option>
                    </StyledSelect>
                  </div>
                </div>

                <div className="ui-subcard !p-0 flex-1 min-h-0 overflow-hidden flex flex-col">
                  <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
                    <table className="ui-table !mt-0 text-left">
                      <thead className="sticky top-0 z-10 bg-[#f9faff] dark:bg-slate-900">
                        <tr>
                          <th>Topic</th>
                          <th className="text-center">Unit</th>
                          <th className="text-center">K-Level</th>
                          <th className="text-center">Time Spent</th>
                          <th className="text-center">Status</th>
                          <th className="text-center">Marked By</th>
                          {isCreator && <th className="text-right">Action</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {filteredTopics.length === 0 ? (
                          <tr>
                            <td colSpan={isCreator ? 7 : 6} className="ui-muted-text py-8 text-center">
                              No topics match your filter criteria.
                            </td>
                          </tr>
                        ) : (
                          filteredTopics.map((t) => (
                            <tr
                              key={t.topic_id}
                              className={
                                selectedTopicId === t.topic_id
                                  ? "!bg-[#EEF2FF]/70 dark:!bg-indigo-950/20"
                                  : ""
                              }
                            >
                              <td className="font-medium text-[#111044] dark:text-slate-200">
                                <span className="ui-table-code mr-2">{t.topic_code}</span>
                                <span>{t.topic_name}</span>
                              </td>
                              <td className="text-center whitespace-nowrap">
                                <span className="ui-badge-pill !py-0.5 !px-2.5 !text-[11px]">
                                  Unit {t.unit_number}
                                </span>
                              </td>
                              <td className="text-center whitespace-nowrap">
                                <span className="ui-badge-code font-mono !text-[11px]">
                                  {t.knowledge_level || "K1"}
                                </span>
                              </td>
                              <td className="text-center whitespace-nowrap font-semibold text-slate-800 dark:text-slate-200">
                                {t.is_completed ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                    <Clock className="w-3.5 h-3.5" />
                                    <span>{t.completed_time} mins</span>
                                  </span>
                                ) : (
                                  <span className="text-slate-400 font-normal">—</span>
                                )}
                              </td>
                              <td className="text-center whitespace-nowrap">
                                {t.is_completed ? (
                                  <span className="ui-badge-success">
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>Completed</span>
                                  </span>
                                ) : (
                                  <span className="ui-badge-warning">
                                    <span>Pending</span>
                                  </span>
                                )}
                              </td>
                              <td className="text-center whitespace-nowrap text-xs text-slate-600 dark:text-slate-400">
                                {t.marked_by_name || (t.is_completed ? "Faculty" : "—")}
                              </td>
                              {isCreator && (
                                <td className="text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => handleTopicChange(t.topic_id, true)}
                                    className="ui-btn-secondary-sm !py-1 !px-2.5 cursor-pointer"
                                  >
                                    <span>{t.is_completed ? "Update" : "Select"}</span>
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="ui-modal-footer !mt-0 !justify-between bg-[#f9faff] px-6 py-3.5 dark:bg-slate-900 shrink-0">
          <p className="ui-muted-text !text-[11px]">
            Topic completion durations directly inform classroom velocity and accreditation compliance.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="ui-btn-secondary cursor-pointer"
          >
            <span>Close</span>
          </button>
        </div>
      </div>
    </div>
  );
}
