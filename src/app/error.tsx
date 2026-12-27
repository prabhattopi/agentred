"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[AgentRed Error Boundary]", error);
  }, [error]);

  return (
    <main className="bg-tactical-grid flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-rose-500/35 bg-[#0c1019] p-6 text-center shadow-2xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-400">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-white">
          Something went wrong
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
          {error.message || "An unexpected client error occurred."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-500"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reload Arena
        </button>
      </div>
    </main>
  );
}
