"use client";

import {
  CheckCircle2,
  CircleDashed,
  Crosshair,
  Loader2,
  Radar,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { AgentRole } from "@/types/security";

export interface AgentStepState {
  role: AgentRole;
  title: string;
  status: "idle" | "running" | "done" | "error";
  detail: string;
  meta?: string;
}

const ROLE_META: Record<
  AgentRole,
  {
    icon: typeof Radar;
    accent: string;
    ring: string;
    bg: string;
  }
> = {
  scanner: {
    icon: Radar,
    accent: "text-amber-400",
    ring: "border-amber-500/40",
    bg: "bg-amber-500/10",
  },
  red: {
    icon: Crosshair,
    accent: "text-rose-400",
    ring: "border-rose-500/40",
    bg: "bg-rose-500/10",
  },
  blue: {
    icon: Wrench,
    accent: "text-cyan-400",
    ring: "border-cyan-500/40",
    bg: "bg-cyan-500/10",
  },
  verifier: {
    icon: ShieldCheck,
    accent: "text-emerald-400",
    ring: "border-emerald-500/40",
    bg: "bg-emerald-500/10",
  },
};

export function AgentFeed({ steps }: { steps: AgentStepState[] }) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {steps.map((step) => {
        const meta = ROLE_META[step.role];
        const Icon = meta.icon;

        return (
          <div
            key={step.role}
            className={cn(
              "rounded-xl border p-3 transition-all duration-300",
              step.status === "running"
                ? `${meta.ring} ${meta.bg}`
                : step.status === "done"
                  ? "border-slate-700/80 bg-[#0d121d]"
                  : step.status === "error"
                    ? "border-rose-500/50 bg-rose-950/20"
                    : "border-slate-800/70 bg-[#090c14]/70"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Icon className={cn("h-4 w-4", meta.accent)} />
                <span className="text-xs font-semibold text-slate-100">
                  {step.title}
                </span>
              </div>

              {step.status === "running" && (
                <Loader2 className={cn("h-3.5 w-3.5 animate-spin", meta.accent)} />
              )}
              {step.status === "done" && (
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              )}
              {step.status === "idle" && (
                <CircleDashed className="h-3.5 w-3.5 text-slate-600" />
              )}
            </div>

            <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
              {step.detail}
            </p>

            {step.meta && (
              <span className="mt-2 inline-block rounded border border-slate-700/70 bg-slate-900/90 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                {step.meta}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
