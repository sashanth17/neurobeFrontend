import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface ParsedOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface StyledSelectProps {
  value: string | number;
  onChange: (e: { target: { value: string } }) => void;
  className?: string;
  title?: string;
  disabled?: boolean;
  children?: React.ReactNode;
}

function flattenOptions(children: React.ReactNode): ParsedOption[] {
  const result: ParsedOption[] = [];
  React.Children.forEach(children, (child) => {
    if (!child || !React.isValidElement(child)) return;
    if (child.type === React.Fragment) {
      result.push(...flattenOptions((child.props as any).children));
      return;
    }
    if (child.type === "option") {
      const props = child.props as any;
      const val = props.value !== undefined ? String(props.value) : "";
      const extractText = (node: React.ReactNode): string => {
        if (typeof node === "string" || typeof node === "number") return String(node);
        if (Array.isArray(node)) return node.map(extractText).join("");
        if (React.isValidElement(node)) return extractText((node.props as any).children);
        return "";
      };
      result.push({
        value: val,
        label: extractText(props.children) || val,
        disabled: Boolean(props.disabled),
      });
    }
  });
  return result;
}

export const StyledSelect: React.FC<StyledSelectProps> = ({
  value,
  onChange,
  className = "",
  title,
  disabled = false,
  children,
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; minWidth: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const options = useMemo(() => flattenOptions(children), [children]);
  const stringValue = String(value ?? "");
  const selectedOption = options.find((o) => o.value === stringValue) || options[0];

  const computeCoords = () => {
    if (!triggerRef.current) return null;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedMenuHeight = Math.min(options.length * 36 + 16, 260);
    const openUpward = spaceBelow < estimatedMenuHeight && rect.top > estimatedMenuHeight;
    return {
      top: openUpward ? Math.max(8, rect.top - estimatedMenuHeight - 6) : rect.bottom + 6,
      left: Math.min(rect.left, Math.max(8, window.innerWidth - Math.max(rect.width, 220) - 12)),
      minWidth: Math.max(rect.width, 150),
    };
  };

  const updatePosition = () => {
    const next = computeCoords();
    if (next) setCoords(next);
  };

  const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

  useIsomorphicLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;

    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    const handleScrollOrResize = () => updatePosition();

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [open, options.length]);

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (disabled) return;
    if (open) {
      setOpen(false);
      return;
    }
    const next = computeCoords();
    if (next) setCoords(next);
    setOpen(true);
  };

  const handleSelect = (opt: ParsedOption) => {
    if (opt.disabled) return;
    setOpen(false);
    onChange({ target: { value: opt.value } });
  };

  const needsFullWidth = /\b(w-full|ui-input)\b/.test(className);
  const needsFlex1 = /\bflex-1\b/.test(className);

  return (
    <div
      className={`relative items-center ${needsFullWidth ? "flex w-full" : "inline-flex"} ${
        needsFlex1 ? "flex-1 min-w-0" : ""
      }`}
    >
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        title={title}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
        className={`flex items-center justify-between gap-2 text-left ${
          needsFullWidth || needsFlex1 ? "w-full" : ""
        } ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"} ${className}`}
      >
        <span className="truncate !text-xs !leading-4 !font-bold !text-[#0F172A] dark:!text-slate-100">{selectedOption?.label ?? ""}</span>
        <svg
          className={`pointer-events-none h-4 w-4 shrink-0 text-[#2563EB] dark:text-indigo-400 transition-transform duration-150 ${open ? "rotate-180" : ""
            }`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              minWidth: coords.minWidth,
            }}
            className="z-[9999] max-h-64 max-w-[340px] overflow-y-auto rounded-2xl border border-[#bfdbfe] bg-[#ffffff] p-1.5 shadow-xl space-y-1 dark:border-slate-700 dark:bg-slate-900"
          >
            {options.map((opt) => {
              const isSelected = opt.value === stringValue;
              return (
                <button
                  key={`${opt.value}-${opt.label}`}
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => handleSelect(opt)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors ${isSelected
                    ? "bg-[#DED1FF] !text-black font-bold shadow-2xs"
                    : "bg-[#EEEAFC] !text-black  font-medium"
                    } ${opt.disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
                >
                  <span className="truncate !text-black">{opt.label}</span>
                  {isSelected && (
                    <svg className="h-3.5 w-3.5 shrink-0 !text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
};

export default StyledSelect;
