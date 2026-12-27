"use client";

import { Clock, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ArenaResult } from "@/types/security";

interface HistoryDrawerProps {
  open: boolean;
  items: ArenaResult[];
  onClose: () => void;
  onRestore: (item: ArenaResult) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
}

export function HistoryDrawer({
  open,
  items,
  onClose,
  onRestore,
  onDelete,
  onClear,
}: HistoryDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close history drawer"
        onClick={onClose}
        className="absolute inset-0 bg-black/65 backdrop-blur-[2px]"
      />

      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-[#090d16] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-white">Audit History</h2>
            <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300">
              {items.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-[11px] text-slate-400 transition hover:border-rose-500/40 hover:text-rose-300"
              >
                <Trash2 className="h-3 w-3" />
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-400">
              No saved runs yet. Launch the Red vs Blue Arena to automatically record
              verified security battles locally in your browser.
            </div>
          ) : (
            items.map((item) => {
              const verified = item.verifier.verdict === "verified";
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    onRestore(item);
                    onClose();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onRestore(item);
                      onClose();
                    }
                  }}
                  title="Click to load this run into the arena"
                  className="group cursor-pointer rounded-xl border border-slate-800 bg-[#0d121d] p-3.5 transition hover:border-cyan-500/40 hover:bg-[#101726]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-100 group-hover:text-cyan-200">
                        {item.title}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                        {item.language} ·{" "}
                        {new Date(item.createdAt).toLocaleString()} ·{" "}
                        {(item.durationMs / 1000).toFixed(2)}s
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase",
                        verified
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                          : "border-amber-500/30 bg-amber-500/10 text-amber-300"
                      )}
                    >
                      {item.verifier.verdict.replace("_", " ")}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <div className="font-mono text-[11px]">
                      <span className="text-rose-300">
                        {item.scanBefore.securityGrade} ({item.scanBefore.riskScore})
                      </span>
                      <span className="mx-1.5 text-slate-600">→</span>
                      <span className="text-emerald-300">
                        {item.scanAfter.securityGrade} ({item.scanAfter.riskScore})
                      </span>
                    </div>

                    <button
                      type="button"
                      aria-label={`Delete ${item.title} from history`}
                      title="Delete this run"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(item.id);
                      }}
                      className="inline-flex items-center justify-center rounded-lg border border-slate-800 bg-slate-900/90 p-1.5 text-slate-400 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="border-t border-slate-800 px-5 py-3 text-[11px] text-slate-500">
          Click any run to load it into the arena · Stored locally in localStorage.
        </div>
      </aside>
    </div>
  );
}
