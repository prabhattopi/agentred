"use client";

import { Activity, History, ShieldAlert, Sparkles } from "lucide-react";
import type { ActiveProvider } from "@/lib/env";

interface NavbarProps {
  providers: ActiveProvider[];
  isRunning: boolean;
  historyCount: number;
  onOpenHistory: () => void;
}

export function Navbar({
  providers,
  isRunning,
  historyCount,
  onOpenHistory,
}: NavbarProps) {
  const primaryProvider = providers[0] ?? "deterministic";
  const isLiveAi = primaryProvider !== "deterministic";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#07090e]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1520px] items-center justify-between px-4 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-rose-500/40 bg-gradient-to-br from-rose-500/20 to-rose-950/30 text-rose-400 shadow-[0_0_20px_-4px_rgba(244,63,94,0.45)]">
            <ShieldAlert className="h-5 w-5" />
            {isRunning && (
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 animate-ping rounded-full bg-rose-400" />
            )}
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-white">
                Agent<span className="text-rose-400">Red</span>
              </span>
              <span className="hidden rounded border border-slate-700/80 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-300 sm:inline-block">
                Multi-Agent Gym
              </span>
            </div>
            <p className="hidden text-[11px] text-slate-400 sm:block">
              Red attacks · Blue patches · Verifier proves the fix
            </p>
          </div>
        </div>

        {/* Status pills */}
        <div className="flex items-center gap-2.5">
          <div
            className="hidden items-center gap-2 rounded-full border border-slate-800 bg-slate-950/80 px-3 py-1.5 text-xs font-mono text-slate-300 md:flex"
            title={`Fallback chain: ${providers.join(" → ")}`}
          >
            <Activity
              className={
                isRunning
                  ? "h-3.5 w-3.5 animate-pulse text-rose-400"
                  : isLiveAi
                    ? "h-3.5 w-3.5 text-emerald-400"
                    : "h-3.5 w-3.5 text-amber-400"
              }
            />
            <span className="text-slate-400">AI Chain:</span>
            <span className={isLiveAi ? "text-emerald-300" : "text-amber-300"}>
              {providers.join(" → ")}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/90 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-500/50 hover:text-white"
          >
            <History className="h-3.5 w-3.5 text-cyan-400" />
            <span className="hidden sm:inline">History</span>
            {historyCount > 0 && (
              <span className="rounded-full bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300">
                {historyCount}
              </span>
            )}
          </button>

          <span className="hidden items-center gap-1.5 rounded-full border border-rose-500/25 bg-rose-500/10 px-3 py-1 text-[11px] font-medium text-rose-200 sm:inline-flex">
            <Sparkles className="h-3 w-3 text-rose-400" />
            ForgeHacks &apos;26
          </span>
        </div>
      </div>
    </header>
  );
}
