"use client";

import { cn } from "@/lib/utils";

interface ScoreGaugeProps {
  label: string;
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  findingsCount: number;
  variant: "before" | "after";
}

function getTone(score: number) {
  if (score <= 10) {
    return {
      stroke: "#10b981", // emerald-500
      text: "text-emerald-400",
      badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
      glow: "shadow-[0_0_24px_-12px_rgba(16,185,129,0.7)]",
    };
  }
  if (score <= 40) {
    return {
      stroke: "#f59e0b", // amber-500
      text: "text-amber-400",
      badge: "border-amber-500/30 bg-amber-500/10 text-amber-300",
      glow: "shadow-[0_0_24px_-12px_rgba(245,158,11,0.5)]",
    };
  }
  return {
    stroke: "#f43f5e", // rose-500
    text: "text-rose-400",
    badge: "border-rose-500/30 bg-rose-500/10 text-rose-300",
    glow: "shadow-[0_0_24px_-12px_rgba(244,63,94,0.65)]",
  };
}

export function ScoreGauge({
  label,
  score,
  grade,
  findingsCount,
  variant,
}: ScoreGaugeProps) {
  const tone = getTone(score);
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className={cn(
        "flex items-center gap-4 rounded-xl border border-slate-800/90 bg-[#0b0f18]/90 p-3.5 transition-all",
        tone.glow
      )}
    >
      <div className="relative flex h-[68px] w-[68px] shrink-0 items-center justify-center">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 68 68">
          <circle
            cx="34"
            cy="34"
            r={radius}
            fill="none"
            stroke="rgba(51,65,85,0.45)"
            strokeWidth="6"
          />
          <circle
            cx="34"
            cy="34"
            r={radius}
            fill="none"
            stroke={tone.stroke}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={cn("font-mono text-lg font-bold leading-none", tone.text)}>
            {score}
          </span>
          <span className="mt-0.5 text-[9px] uppercase tracking-wider text-slate-400">
            risk
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
            {label}
          </p>
          <span
            className={cn(
              "rounded-md border px-2 py-0.5 font-mono text-xs font-bold",
              tone.badge
            )}
          >
            Grade {grade}
          </span>
        </div>
        <p className="mt-1 text-sm font-medium text-slate-200">
          {findingsCount === 0
            ? variant === "after"
              ? "Zero vulnerabilities detected"
              : "Clean baseline scan"
            : `${findingsCount} issue${findingsCount === 1 ? "" : "s"} flagged`}
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500">
          {variant === "before"
            ? "Deterministic CWE/OWASP baseline"
            : "Post-patch re-scan verification"}
        </p>
      </div>
    </div>
  );
}
