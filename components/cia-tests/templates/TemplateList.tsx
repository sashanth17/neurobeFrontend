import React, { useState } from "react";
import { Plus, Filter, FileCheck, HelpCircle } from "lucide-react";
import { QuestionPaperTemplate, CreateTemplatePayload } from "@/types/cia-test.types";
import TemplateCard from "./TemplateCard";
import CreateTemplateModal from "./CreateTemplateModal";
import StyledSelect from "@/components/academic-admin/StyledSelect";

interface TemplateListProps {
  courseCode: string;
  courseId?: string | number;
  availableCos?: string[];
  templates: QuestionPaperTemplate[];
  loading: boolean;
  actionLoadingId: number | null;
  statusFilter: string;
  onStatusFilterChange: (status: string) => void;
  onDeleteTemplate: (id: number) => void;
  onCreateTemplate: (payload: CreateTemplatePayload) => Promise<boolean>;
  onUpdateTemplate: (id: number, payload: any) => Promise<boolean>;
}

export const TemplateList: React.FC<TemplateListProps> = ({
  courseCode,
  courseId,
  availableCos,
  templates,
  loading,
  actionLoadingId,
  statusFilter,
  onStatusFilterChange,
  onDeleteTemplate,
  onCreateTemplate,
  onUpdateTemplate,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<QuestionPaperTemplate | null>(null);

  const handleOpenCreate = () => {
    setEditingTemplate(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (template: QuestionPaperTemplate) => {
    setEditingTemplate(template);
    setIsModalOpen(true);
  };

  const handleModalSubmit = async (payload: CreateTemplatePayload, editId?: number) => {
    if (editId) {
      return await onUpdateTemplate(editId, payload);
    } else {
      return await onCreateTemplate(payload);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="ui-card flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-2.5">
          <div className="ui-icon-badge mt-0.5 shrink-0">
            <FileCheck className="h-4 w-4" />
          </div>
          <div>
            <h3 className="section-ti">Course Blueprint Templates</h3>
            <p className="section-mini-cap mt-0.5">
              Configure marks distributions, sections, and question blueprints scoped to {courseCode}.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Status Filter */}
          <div className="flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 shrink-0 text-tabicon" />
            <StyledSelect
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              className="ui-select"
            >
              <option value="all">All Statuses</option>
              <option value="drafted">Drafted</option>
              <option value="build">Build</option>
              <option value="underreview">Under Review</option>
              <option value="verified">Verified</option>
            </StyledSelect>
          </div>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="ui-btn-primary"
          >
            <Plus className="h-4 w-4" />
            <span>Create Blueprint</span>
          </button>
        </div>
      </div>

      {/* Grid of Templates */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="ui-card animate-pulse space-y-3">
              <div className="flex justify-between">
                <div className="h-5 w-20 rounded bg-slate-200 dark:bg-slate-700" />
                <div className="h-5 w-16 rounded bg-slate-200 dark:bg-slate-700" />
              </div>
              <div className="h-5 w-3/4 rounded bg-slate-200 dark:bg-slate-700" />
              <div className="h-12 rounded-xl bg-white/80 dark:bg-slate-800" />
              <div className="h-9 rounded-xl bg-slate-200 dark:bg-slate-700" />
            </div>
          ))}
        </div>
      ) : templates.length === 0 ? (
        <div className="ui-empty-state">
          <div className="ui-icon-badge mb-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50">
            <FileCheck className="h-5 w-5" />
          </div>
          <h4 className="section-ti">No Blueprint Templates Found</h4>
          <p className="section-mini-cap mt-1 max-w-md">
            Create a custom question paper template defining sections and question allocations for continuous assessment exams.
          </p>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="ui-btn-primary mt-4"
          >
            <Plus className="h-4 w-4" />
            <span>Create First Blueprint</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {templates.map((tpl) => (
            <TemplateCard
              key={tpl.id}
              template={tpl}
              actionLoading={actionLoadingId === tpl.id}
              onEdit={handleOpenEdit}
              onDelete={onDeleteTemplate}
            />
          ))}
        </div>
      )}

      {/* Creation & Edit Modal */}
      <CreateTemplateModal
        isOpen={isModalOpen}
        courseCode={courseCode}
        courseId={courseId}
        availableCos={availableCos}
        initialData={editingTemplate}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTemplate(null);
        }}
        onSubmit={handleModalSubmit}
      />
    </div>
  );
};

export default TemplateList;
