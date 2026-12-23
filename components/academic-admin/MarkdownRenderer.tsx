import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  ClipboardCheck,
  Copy,
  GraduationCap,
  Lightbulb,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Zap,
} from "lucide-react";

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

interface CardMetadata {
  title: string;
  type: "pedagogy" | "alert" | "remedy" | "exam" | "action" | "insight";
  priority?: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  impact?: string;
  tag?: string;
  scope?: string;
  alternatePedagogy?: string;
}

const stripUiEmojis = (text: string): string =>
  text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();

const CARD_STYLES: Record<
  string,
  {
    border: string;
    bg: string;
    headerBg: string;
    headerBorder: string;
    text: string;
    badgeBg: string;
    iconBg: string;
    Icon: React.ComponentType<{ className?: string }>;
    defaultTag: string;
  }
> = {
  pedagogy: {
    border: "border-[#c7d2fe] dark:border-blue-800/70",
    bg: "bg-[#f8faff] dark:bg-blue-950/20",
    headerBg: "bg-gradient-to-r from-[#d3f4ff] to-[#e0e7ff] dark:from-blue-900/40 dark:to-indigo-900/40",
    headerBorder: "border-[#dbe4ff] dark:border-blue-800/60",
    text: "text-[#003d8e] dark:text-blue-300",
    badgeBg: "bg-white/95 text-[#003d8e] border border-[#c7d2fe] dark:bg-blue-900 dark:text-blue-200 dark:border-blue-700",
    iconBg: "bg-white border border-[#dbe4ff] dark:bg-slate-800 dark:border-blue-800",
    defaultTag: "Pedagogical Tip",
    Icon: BookOpen,
  },
  alert: {
    border: "border-[#fbcfe8] dark:border-rose-800/70",
    bg: "bg-[#fff9fc] dark:bg-rose-950/20",
    headerBg: "bg-gradient-to-r from-[#fff0f6] to-[#ffe4ef] dark:from-rose-900/40 dark:to-pink-900/40",
    headerBorder: "border-[#fce7f3] dark:border-rose-800/60",
    text: "text-rose-600 dark:text-rose-300",
    badgeBg: "bg-white/95 text-rose-700 border border-[#fbcfe8] dark:bg-rose-900 dark:text-rose-200 dark:border-rose-700",
    iconBg: "bg-white border border-[#fbcfe8] dark:bg-slate-800 dark:border-rose-800",
    defaultTag: "Performance Alert",
    Icon: AlertTriangle,
  },
  remedy: {
    border: "border-[#bbf7d0] dark:border-emerald-800/70",
    bg: "bg-[#f6fef9] dark:bg-emerald-950/20",
    headerBg: "bg-gradient-to-r from-[#ecfdf3] to-[#d1fae5] dark:from-emerald-900/40 dark:to-teal-900/40",
    headerBorder: "border-[#d1fae5] dark:border-emerald-800/60",
    text: "text-emerald-600 dark:text-emerald-300",
    badgeBg: "bg-white/95 text-emerald-700 border border-[#a7f3d0] dark:bg-emerald-900 dark:text-emerald-200 dark:border-emerald-700",
    iconBg: "bg-white border border-[#bbf7d0] dark:bg-slate-800 dark:border-emerald-800",
    defaultTag: "Remedial Intervention",
    Icon: ShieldCheck,
  },
  exam: {
    border: "border-[#ddd6fe] dark:border-purple-800/70",
    bg: "bg-[#faf8ff] dark:bg-purple-950/20",
    headerBg: "bg-gradient-to-r from-[#f5f3ff] to-[#ede9fe] dark:from-purple-900/40 dark:to-violet-900/40",
    headerBorder: "border-[#e9d5ff] dark:border-purple-800/60",
    text: "text-[#6E33F9] dark:text-purple-300",
    badgeBg: "bg-white/95 text-[#6E33F9] border border-[#ddd6fe] dark:bg-purple-900 dark:text-purple-200 dark:border-purple-700",
    iconBg: "bg-white border border-[#ddd6fe] dark:bg-slate-800 dark:border-purple-800",
    defaultTag: "Exam & Assessment Tip",
    Icon: ClipboardCheck,
  },
  action: {
    border: "border-[#bae6fd] dark:border-sky-800/70",
    bg: "bg-[#f6fbff] dark:bg-sky-950/20",
    headerBg: "bg-gradient-to-r from-[#ecfeff] to-[#e0f2fe] dark:from-sky-900/40 dark:to-cyan-900/40",
    headerBorder: "border-[#cffafe] dark:border-sky-800/60",
    text: "text-sky-600 dark:text-sky-300",
    badgeBg: "bg-white/95 text-sky-700 border border-[#bae6fd] dark:bg-sky-900 dark:text-sky-200 dark:border-sky-700",
    iconBg: "bg-white border border-[#bae6fd] dark:bg-slate-800 dark:border-sky-800",
    defaultTag: "Action Plan",
    Icon: TrendingUp,
  },
  insight: {
    border: "border-[#fed7aa] dark:border-amber-800/70",
    bg: "bg-[#fffaf6] dark:bg-amber-950/20",
    headerBg: "bg-gradient-to-r from-[#fff7ed] to-[#ffedd5] dark:from-amber-900/40 dark:to-orange-900/40",
    headerBorder: "border-[#ffedd5] dark:border-amber-800/60",
    text: "text-amber-600 dark:text-amber-300",
    badgeBg: "bg-white/95 text-amber-800 border border-[#fed7aa] dark:bg-amber-900 dark:text-amber-200 dark:border-amber-700",
    iconBg: "bg-white border border-[#fed7aa] dark:bg-slate-800 dark:border-amber-800",
    defaultTag: "Strategic Insight",
    Icon: Lightbulb,
  },
};

// Safe clipboard helper that works in both secure (HTTPS) and non-secure (HTTP IP) contexts
const safeCopyToClipboard = async (text: string): Promise<boolean> => {
  if (typeof window === "undefined") return false;

  if (navigator?.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy fallback
    }
  }

  try {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.top = "0";
    textArea.style.left = "0";
    textArea.style.position = "fixed";
    textArea.style.opacity = "0";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    const successful = document.execCommand("copy");
    document.body.removeChild(textArea);
    return successful;
  } catch (err) {
    console.warn("Clipboard copy not supported in this browser context:", err);
    return false;
  }
};

const CardBlock: React.FC<{
  metadata: CardMetadata;
  bodyLines: string[];
}> = ({ metadata, bodyLines }) => {
  const [copied, setCopied] = useState(false);
  const typeKey = (metadata.type || "insight").toLowerCase();
  const style = CARD_STYLES[typeKey] || CARD_STYLES.insight;
  const CardIcon = style.Icon;

  const handleCopy = async () => {
    const textToCopy = `${stripUiEmojis(metadata.title)}\n\n${bodyLines.map(stripUiEmojis).join("\n")}`;
    const ok = await safeCopyToClipboard(textToCopy);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const priorityColor =
    metadata.priority === "CRITICAL"
      ? "bg-rose-600 !text-white"
      : metadata.priority === "HIGH"
        ? "bg-amber-500 !text-white"
        : metadata.priority === "MEDIUM"
          ? "bg-[#015fc6] !text-white"
          : "bg-slate-500 !text-white";

  return (
    <div
      className={`my-2.5 rounded-2xl border ${style.border} ${style.bg} overflow-hidden shadow-2xs transition hover:shadow-sm`}
    >
      {/* Card Header */}
      <div className={`px-4 py-3 ${style.headerBg} flex flex-wrap items-start justify-between gap-2.5 border-b ${style.headerBorder}`}>
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div className={`w-8 h-8 rounded-xl ${style.iconBg} flex items-center justify-center shadow-2xs shrink-0 mt-0.5`}>
            <CardIcon className={`w-4 h-4 ${style.text}`} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              {metadata.alternatePedagogy && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full leading-none bg-indigo-100/90 dark:bg-indigo-950/70 text-[#003d8e] dark:text-indigo-300 border border-[#c7d2fe] dark:border-indigo-800">
                  <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                  <span>Alternate Pedagogy: {stripUiEmojis(metadata.alternatePedagogy)}</span>
                </span>
              )}
              {metadata.impact && (
                <span className="inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full leading-none bg-emerald-100/90 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  <span>{stripUiEmojis(metadata.impact)}</span>
                </span>
              )}
              <span className={`inline-flex items-center text-xs font-bold uppercase tracking-wide px-3 py-1 rounded-full leading-none ${style.badgeBg}`}>
                {stripUiEmojis(metadata.tag || style.defaultTag)}
              </span>
              {metadata.priority && (
                <span className={`inline-flex items-center text-xs font-bold uppercase tracking-wide px-3 py-1 rounded-full leading-none ${priorityColor}`}>
                  {metadata.priority}
                </span>
              )}
            </div>
            <h4 className="!text-[15px] sm:!text-base !font-bold text-slate-900 dark:text-white mt-2 leading-snug">
              {stripUiEmojis(metadata.title || "AI Improvement Recommendation")}
            </h4>
          </div>
        </div>

        <div className="flex items-center gap-2 ml-auto shrink-0">
          {metadata.scope && (
            <span className="inline-flex items-center text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 px-3 py-1.5 rounded-lg leading-none">
              {stripUiEmojis(metadata.scope)}
            </span>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="p-1.5 rounded-lg bg-white/80 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-white transition text-xs font-bold inline-flex items-center gap-1"
            title="Copy suggestion"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-600 dark:text-emerald-400 text-xs font-bold leading-none">Copied</span>
              </>
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Card Content */}
      <div className="p-4 space-y-2.5 !text-sm leading-relaxed text-slate-700 dark:text-slate-200">
        {bodyLines.map((bLine, idx) => {
          const trimmed = stripUiEmojis(bLine);
          if (!trimmed) return null;

          // Highlighted Alternate Pedagogy Box
          const isAlternatePedagogy =
            trimmed.toLowerCase().startsWith("- **alternate pedagogy") ||
            trimmed.toLowerCase().startsWith("**alternate pedagogy") ||
            trimmed.toLowerCase().includes("alternate pedagogy:");

          if (isAlternatePedagogy) {
            return (
              <div
                key={idx}
                className="my-1.5 px-3.5 py-2.5 rounded-xl border border-[#c7d2fe] dark:border-indigo-800 bg-white/95 dark:bg-indigo-950/40 text-slate-800 dark:text-indigo-200 flex items-start gap-2.5 shadow-2xs"
              >
                <div className="w-6 h-6 rounded-lg bg-[#d3f4ff] dark:bg-indigo-900/60 flex items-center justify-center shrink-0 mt-0.5">
                  <GraduationCap className="w-4 h-4 text-[#003d8e] dark:text-indigo-300" />
                </div>
                <div className="flex-1 !text-sm !font-normal leading-relaxed text-slate-700 dark:text-indigo-100">
                  {parseInlineFormatting(trimmed.replace(/^[-*]\s*/, ""))}
                </div>
              </div>
            );
          }

          // Bullet point
          if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
            return (
              <div key={idx} className="flex items-start gap-2 pl-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#6E33F9] mt-2 shrink-0" />
                <div className="flex-1 !text-sm !font-normal leading-relaxed text-slate-700 dark:text-slate-200">
                  {parseInlineFormatting(trimmed.slice(2))}
                </div>
              </div>
            );
          }

          // Numbered point
          const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
          if (numMatch) {
            return (
              <div key={idx} className="flex items-start gap-2 pl-0.5">
                <span className="font-bold text-[#003d8e] !text-xs min-w-[16px] mt-1">{numMatch[1]}.</span>
                <div className="flex-1 !text-sm !font-normal leading-relaxed text-slate-700 dark:text-slate-200">
                  {parseInlineFormatting(numMatch[2])}
                </div>
              </div>
            );
          }

          return (
            <p key={idx} className="!text-sm !font-normal leading-relaxed text-slate-700 dark:text-slate-200">
              {parseInlineFormatting(trimmed)}
            </p>
          );
        })}
      </div>
    </div>
  );
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, className = "" }) => {
  const renderedElements = useMemo(() => {
    if (!content) return null;

    const lines = content.split("\n");
    const elements: React.ReactNode[] = [];

    let inCodeBlock = false;
    let codeBlockContent: string[] = [];
    let codeLanguage = "";

    let inCardBlock = false;
    let cardMetadata: CardMetadata = { title: "", type: "insight" };
    let cardBodyLines: string[] = [];

    let inList = false;
    let listItems: React.ReactNode[] = [];
    let isNumberedList = false;

    let inTable = false;
    let tableRows: string[][] = [];

    const flushList = () => {
      if (inList && listItems.length > 0) {
        if (isNumberedList) {
          elements.push(
            <ol key={`ol-${elements.length}`} className="list-decimal pl-5 space-y-1.5 my-2.5 !text-sm text-slate-700 dark:text-slate-300">
              {listItems}
            </ol>
          );
        } else {
          elements.push(
            <ul key={`ul-${elements.length}`} className="list-disc pl-5 space-y-1.5 my-2.5 !text-sm text-slate-700 dark:text-slate-300 marker:text-[#6E33F9]">
              {listItems}
            </ul>
          );
        }
        listItems = [];
        inList = false;
      }
    };

    const flushTable = () => {
      if (inTable && tableRows.length > 0) {
        const header = tableRows[0];
        const bodyRows = tableRows.slice(1).filter((r) => !r.every((cell) => cell.trim().startsWith("---")));

        elements.push(
          <div
            key={`table-${elements.length}`}
            className="my-3 overflow-x-auto rounded-xl border border-[#eceffb] bg-white dark:border-slate-700 dark:bg-slate-900/40"
          >
            <table className="w-full text-left text-[13px] border-collapse">
              <thead className="bg-[#d3f4ff] dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold uppercase text-xs tracking-wider">
                <tr>
                  {header.map((col, idx) => (
                    <th key={idx} className="py-3 px-3.5 border-b border-indigo-200/80 dark:border-slate-700">
                      {parseInlineFormatting(stripUiEmojis(col))}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eceffb] dark:divide-slate-800 font-normal">
                {bodyRows.map((row, rIdx) => (
                  <tr key={rIdx} className="bg-[#fff] hover:bg-[#d3f4ff]/60 dark:bg-slate-900/40 dark:hover:bg-indigo-950/20">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="py-2.5 px-3.5 text-slate-800 dark:text-slate-200">
                        {parseInlineFormatting(stripUiEmojis(cell))}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        tableRows = [];
        inTable = false;
      }
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmedLine = line.trim();

      // Card block fence check
      if (trimmedLine.startsWith("```card") || trimmedLine.startsWith("```suggestion")) {
        flushList();
        flushTable();
        inCardBlock = true;
        cardMetadata = { title: "", type: "insight" };
        cardBodyLines = [];
        continue;
      }

      if (inCardBlock) {
        if (trimmedLine.startsWith("```")) {
          // End of card block
          elements.push(
            <CardBlock
              key={`card-${elements.length}`}
              metadata={cardMetadata}
              bodyLines={cardBodyLines}
            />
          );
          inCardBlock = false;
          continue;
        }

        // Parse key-value headers in card
        const colonIdx = line.indexOf(":");
        if (
          colonIdx > 0 &&
          cardBodyLines.length === 0 &&
          /^(title|type|priority|impact|tag|badge|scope|alternate_pedagogy|alternatepedagogy)$/i.test(line.slice(0, colonIdx).trim())
        ) {
          const key = line.slice(0, colonIdx).trim().toLowerCase();
          const val = line.slice(colonIdx + 1).trim();
          if (key === "title") cardMetadata.title = val;
          else if (key === "type") cardMetadata.type = val as any;
          else if (key === "priority") cardMetadata.priority = val.toUpperCase() as any;
          else if (key === "impact") cardMetadata.impact = val;
          else if (key === "tag" || key === "badge") cardMetadata.tag = val;
          else if (key === "scope") cardMetadata.scope = val;
          else if (key === "alternate_pedagogy" || key === "alternatepedagogy") cardMetadata.alternatePedagogy = val;
        } else {
          cardBodyLines.push(line);
        }
        continue;
      }

      // Standard Code Block Boundary
      if (trimmedLine.startsWith("```")) {
        if (inCodeBlock) {
          // End of code block
          elements.push(
            <div
              key={`code-${elements.length}`}
              className="my-3 rounded-xl bg-gray-900 text-gray-100 p-3.5 text-xs font-mono overflow-x-auto shadow-inner"
            >
              {codeLanguage && (
                <div className="text-[10px] text-gray-400 uppercase font-black tracking-wider pb-1.5 border-b border-gray-800 mb-2">
                  {codeLanguage}
                </div>
              )}
              <pre className="whitespace-pre-wrap">{codeBlockContent.join("\n")}</pre>
            </div>
          );
          inCodeBlock = false;
          codeBlockContent = [];
          codeLanguage = "";
        } else {
          flushList();
          flushTable();
          inCodeBlock = true;
          codeLanguage = trimmedLine.slice(3).trim();
        }
        continue;
      }

      if (inCodeBlock) {
        codeBlockContent.push(line);
        continue;
      }

      // Markdown Table Row
      if (trimmedLine.startsWith("|") && trimmedLine.endsWith("|")) {
        flushList();
        inTable = true;
        const cells = trimmedLine
          .slice(1, -1)
          .split("|")
          .map((c) => c.trim());
        tableRows.push(cells);
        continue;
      } else if (inTable) {
        flushTable();
      }

      // Horizontal Rule
      if (/^(\*\*\*|---|___)$/.test(trimmedLine)) {
        flushList();
        elements.push(<hr key={`hr-${elements.length}`} className="my-4 border-gray-200 dark:border-gray-700" />);
        continue;
      }

      // Headers
      if (line.startsWith("# ")) {
        flushList();
        elements.push(
          <h1 key={`h1-${elements.length}`} className="!text-lg sm:!text-xl !font-bold text-slate-900 dark:text-white mt-3 mb-1.5 flex items-center gap-2 leading-snug">
            {parseInlineFormatting(stripUiEmojis(line.slice(2)))}
          </h1>
        );
        continue;
      }
      if (line.startsWith("## ")) {
        flushList();
        elements.push(
          <h2 key={`h2-${elements.length}`} className="!text-base sm:!text-lg !font-bold text-slate-900 dark:text-white mt-2.5 mb-1.5 flex items-center gap-2 leading-snug">
            {parseInlineFormatting(stripUiEmojis(line.slice(3)))}
          </h2>
        );
        continue;
      }
      if (line.startsWith("### ")) {
        flushList();
        elements.push(
          <h3 key={`h3-${elements.length}`} className="!text-[15px] sm:!text-base !font-bold text-[#003d8e] dark:text-violet-400 mt-1 mb-1.5 flex items-center gap-2 leading-snug">
            <span className="w-6 h-6 rounded-lg bg-[#d3f4ff] dark:bg-indigo-950/60 flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5 text-[#003d8e] dark:text-violet-400" />
            </span>
            <span>{parseInlineFormatting(stripUiEmojis(line.slice(4)))}</span>
          </h3>
        );
        continue;
      }
      if (line.startsWith("#### ")) {
        flushList();
        elements.push(
          <h4 key={`h4-${elements.length}`} className="!text-[13px] !font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mt-2.5 mb-1 leading-snug">
            {parseInlineFormatting(stripUiEmojis(line.slice(5)))}
          </h4>
        );
        continue;
      }

      // Blockquotes
      if (line.startsWith("> ")) {
        flushList();
        elements.push(
          <blockquote key={`bq-${elements.length}`} className="my-2.5 border-l-4 border-[#6E33F9] bg-[#fff] dark:bg-violet-950/30 p-3 rounded-r-xl !text-sm text-slate-700 dark:text-slate-300 italic font-normal leading-relaxed">
            {parseInlineFormatting(stripUiEmojis(line.slice(2)))}
          </blockquote>
        );
        continue;
      }

      // Bullet List
      const bulletMatch = line.match(/^(\s*)[-*+]\s+(.*)$/);
      if (bulletMatch) {
        if (!inList || isNumberedList) {
          flushList();
          inList = true;
          isNumberedList = false;
        }
        listItems.push(
          <li key={`li-${listItems.length}`} className="!text-sm !font-normal leading-relaxed text-slate-700 dark:text-slate-300">
            {parseInlineFormatting(stripUiEmojis(bulletMatch[2]))}
          </li>
        );
        continue;
      }

      // Numbered List
      const numberedMatch = line.match(/^(\s*)\d+\.\s+(.*)$/);
      if (numberedMatch) {
        if (!inList || !isNumberedList) {
          flushList();
          inList = true;
          isNumberedList = true;
        }
        listItems.push(
          <li key={`li-${listItems.length}`} className="!text-sm !font-normal leading-relaxed text-slate-700 dark:text-slate-300">
            {parseInlineFormatting(stripUiEmojis(numberedMatch[2]))}
          </li>
        );
        continue;
      }

      // Empty line
      if (!trimmedLine) {
        flushList();
        continue;
      }

      // Regular Paragraph
      flushList();
      elements.push(
        <p key={`p-${elements.length}`} className="!text-sm !font-normal leading-relaxed text-slate-700 dark:text-slate-200 my-1.5">
          {parseInlineFormatting(stripUiEmojis(line))}
        </p>
      );
    }

    flushList();
    flushTable();

    // If card block was open at EOF
    if (inCardBlock && cardBodyLines.length > 0) {
      elements.push(
        <CardBlock
          key={`card-${elements.length}`}
          metadata={cardMetadata}
          bodyLines={cardBodyLines}
        />
      );
    }

    return elements;
  }, [content]);

  return <div className={`space-y-1.5 ${className}`}>{renderedElements}</div>;
};

/**
 * Parses inline formatting: **bold**, *italic*, `code`, ~~strike~~, and bare URLs
 */
function parseInlineFormatting(text: string): React.ReactNode[] {
  if (!text) return [];

  // Regex to tokenize bold, code, italic, links
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|~~[^~]+~~|https?:\/\/[^\s]+)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, index) => {
    if (!part) return null;

    // Bold: **text**
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return (
        <strong key={index} className="font-bold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }

    // Inline Code: `code`
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code key={index} className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-primary dark:text-violet-300 font-mono text-[11px] font-bold">
          {part.slice(1, -1)}
        </code>
      );
    }

    // Italic: *text*
    if (part.startsWith("*") && part.endsWith("*") && part.length >= 2) {
      return (
        <em key={index} className="italic text-gray-800 dark:text-gray-200">
          {part.slice(1, -1)}
        </em>
      );
    }

    // Strikethrough: ~~text~~
    if (part.startsWith("~~") && part.endsWith("~~") && part.length >= 4) {
      return (
        <del key={index} className="line-through text-gray-400">
          {part.slice(2, -2)}
        </del>
      );
    }

    // Bare URL
    if (part.startsWith("http://") || part.startsWith("https://")) {
      return (
        <a key={index} href={part} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline font-bold">
          {part}
        </a>
      );
    }

    return part;
  });
}

export default MarkdownRenderer;
