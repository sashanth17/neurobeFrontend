import React from "react";
import { BarChart3, CheckCircle2, Archive, Clock, FileCheck2 } from "lucide-react";
import { MCQQuestion } from "./types";
import StatTabCard from "@/components/academic-setup/StatTabCard";

interface MCQStatsBannerProps {
  questions: MCQQuestion[];
  selectedFilter: "recent" | "all" | "approved" | "archived" | "review" | "drafted";
  onSelectFilter: (filter: "recent" | "all" | "approved" | "archived" | "review" | "drafted") => void;
}

export const MCQStatsBanner: React.FC<MCQStatsBannerProps> = ({
  questions,
  selectedFilter,
  onSelectFilter,
}: MCQStatsBannerProps) => {
  const approvedCount = questions.filter((q) => (q.status || "").toLowerCase() === "approved").length;
  const reviewCount = questions.filter(
    (q) => (q.status || "").toLowerCase() === "need review" || (q.status || "").toLowerCase() === "review"
  ).length;
  const draftedCount = questions.filter(
    (q) => (q.status || "").toLowerCase() === "drafted" || (q.status || "").toLowerCase() === "draft"
  ).length;
  const archivedCount = questions.filter((q) => (q.status || "").toLowerCase() === "archived").length;

  const scrollToQuestions = () => {
    document.getElementById("questions-section")?.scrollIntoView({ behavior: "smooth" });
  };

  const stats = [
    {
      id: "all" as const,
      label: "Total Questions",
      count: questions.length,
      colorTheme: "indigo" as const,
      icon: <BarChart3 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />,
    },
    {
      id: "approved" as const,
      label: "Approved",
      count: approvedCount,
      colorTheme: "emerald" as const,
      icon: <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />,
    },
    {
      id: "archived" as const,
      label: "Archived",
      count: archivedCount,
      colorTheme: "purple" as const,
      icon: <Archive className="h-4 w-4 text-purple-600 dark:text-purple-400" />,
    },
    {
      id: "review" as const,
      label: "Need Review",
      count: reviewCount,
      colorTheme: "amber" as const,
      icon: <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />,
    },
    {
      id: "drafted" as const,
      label: "Drafted",
      count: draftedCount,
      colorTheme: "cyan" as const,
      icon: <FileCheck2 className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
      {stats.map((stat) => {
        const isSelected = selectedFilter === stat.id;
        return (
          <StatTabCard
            key={stat.id}
            compact
            icon={stat.icon}
            label={stat.label}
            count={stat.count}
            colorTheme={stat.colorTheme}
            active={isSelected}
            onClick={() => {
              onSelectFilter(isSelected && stat.id !== "all" ? "all" : stat.id);
              scrollToQuestions();
            }}
          />
        );
      })}
    </div>
  );
};

export default MCQStatsBanner;
