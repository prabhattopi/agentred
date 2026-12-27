"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Play,
  Radar,
  RotateCcw,
  Terminal,
  Upload,
  Zap,
} from "lucide-react";
import { LAB_PRESETS } from "@/data/presets";
import type { ActiveProvider } from "@/lib/env";
import { cn } from "@/lib/utils";
import type {
  ArenaResult,
  ArenaStreamEvent,
  BlueAgentOutput,
  RedAgentOutput,
  ScanReport,
  VerifierOutput,
} from "@/types/security";
import { AgentFeed, type AgentStepState } from "@/components/AgentFeed";
import { HistoryDrawer } from "@/components/HistoryDrawer";
import { Navbar } from "@/components/Navbar";
import { ResultsTabs } from "@/components/ResultsTabs";
import { ScoreGauge } from "@/components/ScoreGauge";

const HISTORY_STORAGE_KEY = "agentred_history_v1";
const MAX_HISTORY_ITEMS = 15;

const INITIAL_STEPS: AgentStepState[] = [
  {
    role: "scanner",
    title: "Static Scanner",
    status: "idle",
    detail: "Awaiting source snippet for CWE/OWASP baseline.",
  },
  {
    role: "red",
    title: "Red Agent",
    status: "idle",
    detail: "Maps harmless PoC exploits & attack chain.",
  },
  {
    role: "blue",
    title: "Blue Agent",
    status: "idle",
    detail: "Synthesizes minimal surgical security patch.",
  },
  {
    role: "verifier",
    title: "Verifier Judge",
    status: "idle",
    detail: "Re-scans patch & validates syntax integrity.",
  },
];

interface ArenaWorkspaceProps {
  initialProviders: ActiveProvider[];
}

export function ArenaWorkspace({ initialProviders }: ArenaWorkspaceProps) {
  const defaultPreset = LAB_PRESETS[0];

  const [providers, setProviders] = useState<ActiveProvider[]>(initialProviders);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(defaultPreset.id);
  const [title, setTitle] = useState<string>(defaultPreset.name);
  const [code, setCode] = useState<string>(defaultPreset.code);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [steps, setSteps] = useState<AgentStepState[]>(INITIAL_STEPS);

  const [scanBefore, setScanBefore] = useState<ScanReport | null>(null);
  const [red, setRed] = useState<RedAgentOutput | null>(null);
  const [blue, setBlue] = useState<BlueAgentOutput | null>(null);
  const [scanAfter, setScanAfter] = useState<ScanReport | null>(null);
  const [verifier, setVerifier] = useState<VerifierOutput | null>(null);
  const [lastResult, setLastResult] = useState<ArenaResult | null>(null);
  const [history, setHistory] = useState<ArenaResult[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync live health endpoint and hydrate local audit history asynchronously.
  useEffect(() => {
    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { providers?: ActiveProvider[] } | null) => {
        if (data?.providers?.length) setProviders(data.providers);
      })
      .catch(() => {
        // Keep SSR-passed initial providers
      });

    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(HISTORY_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as ArenaResult[];
          if (Array.isArray(parsed)) setHistory(parsed.slice(0, MAX_HISTORY_ITEMS));
        }
      } catch {
        // Ignore malformed local storage data
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const persistHistory = (next: ArenaResult[]) => {
    setHistory(next);
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage quota full or disabled
    }
  };

  const appendHistory = (entry: ArenaResult) => {
    setHistory((prev) => {
      const next = [entry, ...prev].slice(0, MAX_HISTORY_ITEMS);
      try {
        window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Storage quota full or disabled
      }
      return next;
    });
  };

  const restoreHistoryItem = (item: ArenaResult) => {
    setSelectedPresetId("custom");
    setTitle(item.title);
    setCode(item.originalCode);
    setErrorMsg(null);
    setScanBefore(item.scanBefore);
    setRed(item.red);
    setBlue(item.blue);
    setScanAfter(item.scanAfter);
    setVerifier(item.verifier);
    setLastResult(item);
    setSteps([
      {
        role: "scanner",
        title: "Static Scanner",
        status: "done",
        detail: `${item.scanBefore.findings.length} finding(s) · Risk ${item.scanBefore.riskScore}/100`,
        meta: `Grade ${item.scanBefore.securityGrade}`,
      },
      {
        role: "red",
        title: "Red Agent",
        status: "done",
        detail: `${item.red.exploitPaths.length} exploit path(s) mapped`,
        meta: `${item.red.provider} · ${item.red.model}`,
      },
      {
        role: "blue",
        title: "Blue Agent",
        status: "done",
        detail: `${item.blue.changes.length} surgical patch(es) generated`,
        meta: `${item.blue.provider} · ${item.blue.model}`,
      },
      {
        role: "verifier",
        title: "Verifier Judge",
        status: "done",
        detail: `${item.verifier.verdict.toUpperCase()} · ${item.verifier.beforeScore} → ${item.verifier.afterScore}`,
        meta: `Syntax: ${item.verifier.syntaxCheckPassed ? "PASS" : "FAIL"}`,
      },
    ]);
  };

  const lineNumbers = useMemo(() => {
    const total = Math.max(1, code.split(/\r?\n/).length);
    return Array.from({ length: total }, (_, i) => i + 1);
  }, [code]);

  const updateStep = (
    role: AgentStepState["role"],
    patch: Partial<AgentStepState>
  ) => {
    setSteps((prev) =>
      prev.map((step) => (step.role === role ? { ...step, ...patch } : step))
    );
  };

  const resetOutputs = () => {
    setErrorMsg(null);
    setScanBefore(null);
    setRed(null);
    setBlue(null);
    setScanAfter(null);
    setVerifier(null);
    setLastResult(null);
    setSteps(INITIAL_STEPS);
  };

  const selectPreset = (presetId: string) => {
    const preset = LAB_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(preset.id);
    setTitle(preset.name);
    setCode(preset.code);
    resetOutputs();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      if (content) {
        setSelectedPresetId("custom");
        setTitle(file.name);
        setCode(content.slice(0, 48_000));
        resetOutputs();
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const runQuickScan = async () => {
    if (!code.trim()) {
      setErrorMsg("Please enter source code before scanning.");
      return;
    }
    resetOutputs();
    setIsRunning(true);
    updateStep("scanner", { status: "running", detail: "Scanning patterns..." });

    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Quick scan failed.");
      }
      const report = data as ScanReport;
      setScanBefore(report);
      updateStep("scanner", {
        status: "done",
        detail: `${report.findings.length} finding(s) · Grade ${report.securityGrade} (${report.riskScore}/100)`,
        meta: report.language,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Quick scan error.";
      setErrorMsg(msg);
      updateStep("scanner", { status: "error", detail: msg });
    } finally {
      setIsRunning(false);
    }
  };

  const runArena = async () => {
    if (!code.trim()) {
      setErrorMsg("Please enter source code before launching the arena.");
      return;
    }
    resetOutputs();
    setIsRunning(true);

    try {
      const res = await fetch("/api/arena", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim() || "Custom Snippet", code }),
      });

      if (!res.ok || !res.body) {
        const errBody = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(errBody?.error ?? "Unable to start multi-agent arena.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line) continue;
          const event = JSON.parse(line) as ArenaStreamEvent;

          if (event.type === "stage") {
            updateStep(event.role, { status: "running", detail: event.message });
          } else if (event.type === "scan_before") {
            setScanBefore(event.payload);
            updateStep("scanner", {
              status: "done",
              detail: `${event.payload.findings.length} finding(s) · Risk ${event.payload.riskScore}/100`,
              meta: `Grade ${event.payload.securityGrade}`,
            });
          } else if (event.type === "red") {
            setRed(event.payload);
            updateStep("red", {
              status: "done",
              detail: `${event.payload.exploitPaths.length} exploit path(s) mapped`,
              meta: `${event.payload.provider} · ${event.payload.model}`,
            });
          } else if (event.type === "blue") {
            setBlue(event.payload);
            updateStep("blue", {
              status: "done",
              detail: `${event.payload.changes.length} surgical patch(es) generated`,
              meta: `${event.payload.provider} · ${event.payload.model}`,
            });
          } else if (event.type === "verifier") {
            setScanAfter(event.payload.scanAfter);
            setVerifier(event.payload.verifier);
            updateStep("verifier", {
              status: "done",
              detail: `${event.payload.verifier.verdict.toUpperCase()} · ${event.payload.verifier.beforeScore} → ${event.payload.verifier.afterScore}`,
              meta: `Syntax: ${event.payload.verifier.syntaxCheckPassed ? "PASS" : "FAIL"}`,
            });
          } else if (event.type === "complete") {
            setLastResult(event.payload);
            appendHistory(event.payload);
          } else if (event.type === "error") {
            throw new Error(event.message);
          }
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Arena stream failed.");
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="bg-tactical-grid flex min-h-screen flex-col">
      <Navbar
        providers={providers}
        isRunning={isRunning}
        historyCount={history.length}
        onOpenHistory={() => setHistoryOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1520px] flex-1 px-4 py-6 sm:px-6">
        {/* Hero strip */}
        <section className="mb-5 flex flex-col gap-3 rounded-2xl border border-slate-800/80 bg-gradient-to-r from-[#0d111b]/95 via-[#110c15]/95 to-[#09151a]/95 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-rose-300">
              <Zap className="h-3 w-3" />
              Autonomous Adversarial Security Pipeline
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-[26px]">
              Stress-test vibe-coded apps before attackers do.
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-400 sm:text-sm">
              Deterministic CWE/OWASP scanning pairs with collaborating{" "}
              <span className="text-rose-300">Red</span>,{" "}
              <span className="text-cyan-300">Blue</span>, and{" "}
              <span className="text-emerald-300">Verifier</span> agents — proving every fix
              with real score deltas and syntax checks.
            </p>
          </div>

          {lastResult && (
            <div className="flex items-center gap-3 self-start rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 font-mono text-xs text-emerald-200 lg:self-center">
              <span>
                {lastResult.scanBefore.securityGrade} ({lastResult.scanBefore.riskScore})
              </span>
              <span className="text-emerald-400">→</span>
              <span className="font-bold text-white">
                {lastResult.scanAfter.securityGrade} ({lastResult.scanAfter.riskScore})
              </span>
              <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] text-emerald-200">
                {(lastResult.durationMs / 1000).toFixed(2)}s
              </span>
            </div>
          )}
        </section>

        {/* Main 2-column Arena */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* LEFT: Presets + Code Editor */}
          <section className="flex flex-col gap-4 xl:col-span-5">
            {/* Vulnerable Lab Selector */}
            <div className="rounded-2xl border border-slate-800/90 bg-[#0b0f18]/90 p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  1. Pick a Vibe-Coded Lab
                </span>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-slate-300 transition hover:border-slate-500 hover:text-white"
                >
                  <Upload className="h-3 w-3" />
                  Upload File
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".js,.jsx,.ts,.tsx,.py,.mjs,.cjs"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {LAB_PRESETS.map((preset) => {
                  const active = selectedPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => selectPreset(preset.id)}
                      className={cn(
                        "rounded-xl border p-2.5 text-left transition-all",
                        active
                          ? "border-rose-500/50 bg-rose-500/10 shadow-[0_0_20px_-10px_rgba(244,63,94,0.65)]"
                          : "border-slate-800 bg-[#070a11] hover:border-slate-700"
                      )}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="truncate text-xs font-semibold text-slate-100">
                          {preset.name}
                        </span>
                        <span className="shrink-0 rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[9px] uppercase text-slate-400">
                          {preset.difficulty}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-[11px] text-slate-400">
                        {preset.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Code Editor */}
            <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-slate-800/90 bg-[#070a11]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0b0f18] px-3.5 py-2.5">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <Terminal className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Snippet title"
                    className="w-full min-w-0 bg-transparent text-xs font-semibold text-slate-100 outline-none placeholder:text-slate-600"
                  />
                </div>
                <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-400">
                  {lineNumbers.length} lines · {(code.length / 1024).toFixed(1)} KB
                </span>
              </div>

              <div className="flex h-[390px] overflow-auto">
                <div className="select-none border-r border-slate-800/70 bg-[#090d16] px-2.5 py-3 text-right font-mono text-[11px] leading-6 text-slate-600">
                  {lineNumbers.map((n) => (
                    <div key={n}>{n}</div>
                  ))}
                </div>
                <textarea
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    setSelectedPresetId("custom");
                  }}
                  onKeyDown={(e) => {
                    if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !isRunning) {
                      e.preventDefault();
                      void runArena();
                    }
                  }}
                  spellCheck={false}
                  aria-label="Source code editor"
                  wrap="off"
                  className="min-w-0 flex-1 resize-none overflow-x-auto whitespace-pre bg-transparent p-3 font-mono text-xs leading-6 text-slate-200 outline-none placeholder:text-slate-600"
                  placeholder="// Paste JavaScript, TypeScript, or Python code here..."
                />
              </div>

              {/* Action Footer */}
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/80 bg-[#0b0f18] p-3">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={runArena}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-600 to-rose-500 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_0_25px_-6px_rgba(244,63,94,0.75)] transition hover:from-rose-500 hover:to-rose-400 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  {isRunning ? "Agents Battling..." : "Launch Red vs Blue Arena"}
                </button>

                <button
                  type="button"
                  disabled={isRunning}
                  onClick={runQuickScan}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs font-medium text-slate-200 transition hover:border-amber-500/50 hover:text-amber-200 disabled:opacity-50"
                >
                  <Radar className="h-3.5 w-3.5" />
                  Quick Scan
                </button>

                <button
                  type="button"
                  disabled={isRunning}
                  onClick={resetOutputs}
                  title="Reset results"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-800 bg-slate-950 p-2.5 text-slate-400 transition hover:border-slate-700 hover:text-slate-200 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}
          </section>

          {/* RIGHT: Live Multi-Agent Feed + Gauges + Intelligence Tabs */}
          <section className="flex flex-col gap-4 xl:col-span-7">
            <AgentFeed steps={steps} />

            {(scanBefore || scanAfter) && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {scanBefore && (
                  <ScoreGauge
                    label="Before Patch"
                    score={scanBefore.riskScore}
                    grade={scanBefore.securityGrade}
                    findingsCount={scanBefore.findings.length}
                    variant="before"
                  />
                )}
                {scanAfter && (
                  <ScoreGauge
                    label="After Patch (Verified)"
                    score={scanAfter.riskScore}
                    grade={scanAfter.securityGrade}
                    findingsCount={scanAfter.findings.length}
                    variant="after"
                  />
                )}
              </div>
            )}

            <ResultsTabs
              title={title}
              originalCode={lastResult?.originalCode ?? code}
              scanBefore={scanBefore}
              red={red}
              blue={blue}
              verifier={verifier}
              scanAfter={scanAfter}
              onApplyPatch={(patched) => {
                setCode(patched);
                setSelectedPresetId("custom");
              }}
            />
          </section>
        </div>
      </main>

      <footer className="border-t border-slate-800/70 bg-[#07090e]/80 px-4 py-3.5 text-center text-[11px] text-slate-500 sm:px-6">
        Built for authorized educational &amp; defensive code review · Zero user code persisted on servers · Tip: press{" "}
        <kbd className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
          Ctrl/⌘ + Enter
        </kbd>{" "}
        to launch the arena
      </footer>

      <HistoryDrawer
        open={historyOpen}
        items={history}
        onClose={() => setHistoryOpen(false)}
        onRestore={restoreHistoryItem}
        onDelete={(id) =>
          setHistory((prev) => {
            const next = prev.filter((item) => item.id !== id);
            try {
              window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
            } catch {
              // Storage quota full or disabled
            }
            return next;
          })
        }
        onClear={() => persistHistory([])}
      />
    </div>
  );
}
