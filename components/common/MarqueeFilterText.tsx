import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface MarqueeFilterTextProps {
  text: string;
  tooltip?: string;
  maxWidth?: number;
  className?: string;
}

/**
 * Displays a constrained filter label that runs smoothly right-to-left (then resets)
 * when not hovered, and pauses + shows the full elaborated text in a floating tooltip on hover.
 */
export const MarqueeFilterText: React.FC<MarqueeFilterTextProps> = ({
  text,
  tooltip,
  maxWidth = 150,
  className = "",
}) => {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const trackRef = useRef<HTMLSpanElement | null>(null);
  const [shiftPx, setShiftPx] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [tooltipPos, setTooltipPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    const measure = () => {
      const container = containerRef.current;
      const track = trackRef.current;
      if (!container || !track) return;
      const overflow = track.scrollWidth - container.clientWidth;
      setShiftPx(overflow > 2 ? overflow + 8 : 0);
    };

    measure();
    if (typeof ResizeObserver !== "undefined" && containerRef.current) {
      const ro = new ResizeObserver(measure);
      ro.observe(containerRef.current);
      return () => ro.disconnect();
    }
  }, [text, maxWidth]);

  useEffect(() => {
    const target = containerRef.current?.closest(".neurobe-filter-choice") || containerRef.current;
    if (!target) return;

    const onEnter = () => {
      setHovered(true);
      const rect = target.getBoundingClientRect();
      setTooltipPos({
        top: rect.top - 8,
        left: Math.min(Math.max(12, rect.left + rect.width / 2), window.innerWidth - 12),
      });
    };
    const onLeave = () => {
      setHovered(false);
      setTooltipPos(null);
    };

    target.addEventListener("mouseenter", onEnter);
    target.addEventListener("mouseleave", onLeave);
    return () => {
      target.removeEventListener("mouseenter", onEnter);
      target.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  const isRunning = shiftPx > 0;
  const durationSec = Math.max(4, Math.min(14, 3 + shiftPx / 25));
  const elaboratedText = tooltip || text;
  const showTooltip = hovered && tooltipPos && (isRunning || (tooltip && tooltip !== text));

  return (
    <>
      <span
        ref={containerRef}
        style={{ maxWidth: `${maxWidth}px` }}
        className={`relative inline-block overflow-hidden whitespace-nowrap align-middle ${className}`}
      >
        <span
          ref={trackRef}
          style={
            isRunning
              ? ({
                  "--marquee-shift": `-${shiftPx}px`,
                  "--marquee-duration": `${durationSec.toFixed(2)}s`,
                } as React.CSSProperties)
              : undefined
          }
          className={`neurobe-filter-marquee-track ${isRunning ? "is-running" : ""}`}
        >
          {text}
        </span>
      </span>

      {showTooltip &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            style={{
              top: `${tooltipPos.top}px`,
              left: `${tooltipPos.left}px`,
              transform: "translate(-50%, -100%)",
            }}
            className="pointer-events-none fixed z-[9999] max-w-[320px] rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium leading-snug text-white shadow-xl break-words dark:border-slate-600 dark:bg-slate-800"
          >
            {elaboratedText}
          </div>,
          document.body
        )}
    </>
  );
};

export default MarqueeFilterText;
