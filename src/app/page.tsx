import { ShieldAlert } from "lucide-react";
import { getAvailableProviders } from "@/lib/env";

export default function HomePage() {
  const providers = getAvailableProviders();

  return (
    <main className="bg-tactical-grid min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800/90 bg-[#0d111a]/90 p-8 shadow-2xl">
        <div className="flex items-center gap-3 mb-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              AgentRed
            </h1>
            <p className="text-xs uppercase tracking-widest text-rose-400/90 font-mono">
              Phase 1 Bootstrap Ready
            </p>
          </div>
        </div>

        <p className="text-slate-300 leading-relaxed mb-6">
          Multi-Agent Security Gym for vibe-coded apps. Foundation is initialized
          with Next.js, React, TypeScript strict mode, Tailwind CSS v4, Zod env
          validation, and shared domain contracts.
        </p>

        <div className="rounded-xl border border-slate-800 bg-[#07090e] p-4">
          <p className="text-xs font-mono uppercase tracking-wider text-slate-400 mb-3">
            Configured AI Fallback Chain (Server-Side)
          </p>
          <div className="flex flex-wrap gap-2">
            {providers.map((provider, idx) => (
              <span
                key={provider}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-mono text-emerald-300"
              >
                <span className="text-emerald-400/70">#{idx + 1}</span>
                {provider}
              </span>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
