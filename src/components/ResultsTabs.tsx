"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Crosshair,
  FileCode2,
  GitCompareArrows,
  Network,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  BlueAgentOutput,
  RedAgentOutput,
  ScanReport,
  Severity,
  VerifierOutput,
} from "@/types/security";
import { AttackGraphView } from "@/components/AttackGraphView";
import { PatchDiffViewer } from "@/components/PatchDiffViewer";

type ResultTab = "graph" | "diff" | "findings" | "red" | "blue" | "verifier";

interface ResultsTabsProps {
  title: string;
  originalCode: string;
  scanBefore: ScanReport | null;
  red: RedAgentOutput | null;
  blue: BlueAgentOutput | null;
  verifier: VerifierOutput | null;
  scanAfter: ScanReport | null;
  onApplyPatch: (patchedCode: string) => void;
}

const SEVERITY_BADGE: Record<Severity, string> = {
  critical: "border-rose-500/40 bg-rose-500/15 text-rose-300",
  high: "border-orange-500/40 bg-orange-500/15 text-orange-300",
  medium: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  low: "border-sky-500/40 bg-sky-500/15 text-sky-300",
};

function cleanTicks(text: string): string {
  return text.replace(/`/g, "");
}

export function ResultsTabs({
  title,
  originalCode,
  scanBefore,
  red,
  blue,
  verifier,
  scanAfter,
  onApplyPatch,
}: ResultsTabsProps) {
  const [activeTab, setActiveTab] = useState<ResultTab>("findings");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  };

  if (!scanBefore) {
    return (
      <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-[#090d16]/70 p-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/80 text-slate-400">
          <FileCode2 className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-sm font-semibold text-slate-200">
          Ready for Red vs Blue Combat
        </h3>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
          Pick one of the vibe-coded vulnerable labs on the left (or paste your own code)
          and hit <span className="font-semibold text-rose-300">Launch Red vs Blue Arena</span>{" "}
          to stream interactive attack graphs, surgical diffs, and verified security scores.
        </p>
      </div>
    );
  }

  const tabs: Array<{
    id: ResultTab;
    label: string;
    icon: typeof AlertTriangle;
    count?: number;
    disabled?: boolean;
  }> = [
    {
      id: "graph",
      label: "Attack Graph",
      icon: Network,
      count: red?.attackNodes.length,
      disabled: !red,
    },
    {
      id: "diff",
      label: "Patch Diff",
      icon: GitCompareArrows,
      count: blue?.changes.length,
      disabled: !blue,
    },
    {
      id: "findings",
      label: "Findings",
      icon: AlertTriangle,
      count: scanBefore.findings.length,
    },
    {
      id: "red",
      label: "Red PoCs",
      icon: Crosshair,
      count: red?.exploitPaths.length,
      disabled: !red,
    },
    {
      id: "blue",
      label: "Blue Fixes",
      icon: Wrench,
      count: blue?.changes.length,
      disabled: !blue,
    },
    {
      id: "verifier",
      label: "PR Report",
      icon: ShieldCheck,
      disabled: !verifier,
    },
  ];

  // Auto-resolve disabled active tab cleanly without needing an effect.
  const currentTab: ResultTab =
    tabs.find((t) => t.id === activeTab && !t.disabled)?.id ??
    (red ? "graph" : "findings");

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800/90 bg-[#0b0f18]/90">
      {/* Tab Bar */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-800/80 bg-[#080b12] p-1.5">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = currentTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              disabled={tab.disabled}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all",
                active
                  ? "bg-slate-800/95 text-white shadow-sm ring-1 ring-slate-700"
                  : "text-slate-400 hover:bg-slate-900 hover:text-slate-200",
                tab.disabled && "cursor-not-allowed opacity-40 hover:bg-transparent"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span className="rounded-full bg-slate-950/90 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="max-h-[540px] overflow-y-auto p-4">
        {currentTab === "graph" && red && (
          <AttackGraphView
            nodes={red.attackNodes}
            edges={red.attackEdges}
            verifier={verifier}
          />
        )}

        {currentTab === "diff" && blue && (
          <PatchDiffViewer
            title={title}
            originalCode={originalCode}
            blue={blue}
            red={red}
            scanBefore={scanBefore}
            scanAfter={scanAfter}
            verifier={verifier}
            onApplyPatch={onApplyPatch}
          />
        )}

        {currentTab === "findings" && (
          <div className="space-y-3">
            {scanBefore.findings.length === 0 ? (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
                Clean baseline — zero CWE/OWASP signatures matched.
              </div>
            ) : (
              scanBefore.findings.map((f) => (
                <div
                  key={f.id}
                  className="rounded-xl border border-slate-800 bg-[#070a11] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase",
                          SEVERITY_BADGE[f.severity]
                        )}
                      >
                        {f.severity}
                      </span>
                      <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-200">
                        {f.cwe}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400">
                        Line {f.line}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500">{f.owasp}</span>
                  </div>

                  <h4 className="mt-2 text-sm font-semibold text-slate-100">
                    {f.title}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {cleanTicks(f.description)}
                  </p>

                  <pre className="mt-2.5 overflow-x-auto rounded-lg border border-rose-500/20 bg-rose-950/20 px-3 py-2 font-mono text-[11px] text-rose-200">
                    {f.snippet}
                  </pre>

                  <p className="mt-2 text-[11px] text-emerald-300/90">
                    <span className="font-semibold text-emerald-400">Fix Hint:</span>{" "}
                    {cleanTicks(f.fixHint)}
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        {currentTab === "red" && red && (
          <div className="space-y-3">
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-rose-300">
                  Red Agent Summary · {red.provider} / {red.model}
                </span>
                <span className="rounded bg-rose-500/20 px-2 py-0.5 font-mono text-[10px] text-rose-200">
                  Primary: {red.primaryThreat}
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-rose-100/90">
                {red.summary}
              </p>
            </div>

            {red.exploitPaths.map((ep) => (
              <div
                key={ep.findingId}
                className="rounded-xl border border-slate-800 bg-[#070a11] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-rose-200">
                    {ep.title}
                  </h4>
                  <span className="rounded border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 font-mono text-[10px] uppercase text-rose-300">
                    {ep.likelihood} likelihood
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">{ep.attackVector}</p>

                <div className="mt-2.5">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                    Harmless Educational PoC Payload
                  </p>
                  <pre className="mt-1 overflow-x-auto rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-[11px] text-amber-300">
                    {ep.pocPayload}
                  </pre>
                </div>

                <p className="mt-2 text-xs text-slate-300">
                  <span className="font-semibold text-rose-400">Blast Radius:</span>{" "}
                  {ep.blastRadius}
                </p>

                <ol className="mt-2 list-decimal space-y-1 pl-4 text-[11px] text-slate-400">
                  {ep.steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        )}

        {currentTab === "blue" && blue && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3.5">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                  Blue Agent Summary · {blue.provider} / {blue.model}
                </p>
                <p className="mt-1 text-xs text-cyan-100/90">{blue.summary}</p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy("patched-code", blue.patchedCode)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/25"
              >
                {copiedId === "patched-code" ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Copied Patch
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Patched Code
                  </>
                )}
              </button>
            </div>

            {blue.changes.map((change, idx) => (
              <div
                key={`${change.findingId}-${idx}`}
                className="rounded-xl border border-slate-800 bg-[#070a11] p-3.5"
              >
                <h4 className="text-sm font-semibold text-cyan-200">
                  {change.title}
                </h4>
                <p className="mt-1 text-xs text-slate-400">{change.rationale}</p>
                <div className="mt-2.5 grid grid-cols-1 gap-2 lg:grid-cols-2">
                  <pre className="overflow-x-auto rounded-lg border border-rose-500/25 bg-rose-950/20 px-2.5 py-2 font-mono text-[11px] text-rose-200">
                    - {change.beforeSnippet}
                  </pre>
                  <pre className="overflow-x-auto rounded-lg border border-emerald-500/25 bg-emerald-950/20 px-2.5 py-2 font-mono text-[11px] text-emerald-200">
                    + {change.afterSnippet}
                  </pre>
                </div>
              </div>
            ))}
          </div>
        )}

        {currentTab === "verifier" && verifier && (
          <div className="space-y-3">
            <div
              className={cn(
                "rounded-xl border p-3.5",
                verifier.verdict === "verified"
                  ? "border-emerald-500/40 bg-emerald-500/10"
                  : "border-amber-500/40 bg-amber-500/10"
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Verdict: {verifier.verdict.replace("_", " ")}
                </span>
                <div className="flex items-center gap-2 font-mono text-xs">
                  <span className="rounded bg-slate-950/70 px-2 py-0.5 text-slate-200">
                    Delta: -{verifier.scoreDelta} pts
                  </span>
                  <span
                    className={cn(
                      "rounded px-2 py-0.5",
                      verifier.syntaxCheckPassed
                        ? "bg-emerald-500/20 text-emerald-200"
                        : "bg-rose-500/20 text-rose-200"
                    )}
                  >
                    Syntax: {verifier.syntaxCheckPassed ? "PASS" : "FAIL"}
                  </span>
                </div>
              </div>
              <p className="mt-1.5 text-xs text-slate-200">{verifier.summary}</p>
            </div>

            {scanAfter && scanAfter.findings.length > 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-950/15 p-3">
                <p className="text-xs font-semibold text-amber-300">
                  Remaining items needing manual review ({scanAfter.findings.length})
                </p>
                <ul className="mt-1.5 space-y-1 text-[11px] text-amber-200/90">
                  {scanAfter.findings.map((f) => (
                    <li key={f.id}>
                      • {f.cwe} (Line {f.line}): {f.title}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-xl border border-slate-800 bg-[#070a11] p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                  Pull Request Markdown Summary
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy("pr-md", verifier.prSummaryMarkdown)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-slate-800"
                >
                  {copiedId === "pr-md" ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy Markdown
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
                {verifier.prSummaryMarkdown}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
