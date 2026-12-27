"use client";

import { useMemo, useState } from "react";
import { diffLines } from "diff";
import {
  ArrowRightLeft,
  Check,
  Copy,
  Download,
  Rows3,
  WandSparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  BlueAgentOutput,
  RedAgentOutput,
  ScanReport,
  VerifierOutput,
} from "@/types/security";

interface PatchDiffViewerProps {
  title: string;
  originalCode: string;
  blue: BlueAgentOutput;
  red: RedAgentOutput | null;
  scanBefore: ScanReport;
  scanAfter: ScanReport | null;
  verifier: VerifierOutput | null;
  onApplyPatch: (patchedCode: string) => void;
}

export function PatchDiffViewer({
  title,
  originalCode,
  blue,
  red,
  scanBefore,
  scanAfter,
  verifier,
  onApplyPatch,
}: PatchDiffViewerProps) {
  const [viewMode, setViewMode] = useState<"unified" | "split">("unified");
  const [copied, setCopied] = useState(false);

  const chunks = useMemo(
    () => diffLines(originalCode, blue.patchedCode),
    [originalCode, blue.patchedCode]
  );

  const stats = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const part of chunks) {
      const count = part.value.replace(/\n$/, "").split("\n").length;
      if (part.added) added += count;
      if (part.removed) removed += count;
    }
    return { added, removed };
  }, [chunks]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(blue.patchedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadReport = () => {
    const sections = [
      `# AgentRed Security Audit Report — ${title}`,
      ``,
      `Generated: ${new Date().toISOString()}`,
      `Language: ${scanBefore.language}`,
      ``,
      verifier?.prSummaryMarkdown ??
        `Risk Score: ${scanBefore.riskScore}/100 (Grade ${scanBefore.securityGrade})`,
      ``,
      `## Red Agent Analysis`,
      red ? `${red.summary}\n\nPrimary Threat: ${red.primaryThreat}` : "N/A",
      ``,
      `## Patched Source Code`,
      `\`\`\`${scanBefore.language === "unknown" ? "" : scanBefore.language}`,
      blue.patchedCode,
      `\`\`\``,
      ``,
      scanAfter
        ? `Final Verified Risk Score: ${scanAfter.riskScore}/100 (Grade ${scanAfter.securityGrade})`
        : "",
    ].join("\n");

    const blob = new Blob([sections], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    a.href = url;
    a.download = `agentred-report-${slug || "audit"}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#070a11] p-1">
            <button
              type="button"
              onClick={() => setViewMode("unified")}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition",
                viewMode === "unified"
                  ? "bg-slate-800 text-white"
                  : "text-slate-400 hover:text-slate-200"
              )}
            >
              <Rows3 className="h-3 w-3" />
              Unified
            </button>
            <button
              type="button"
              onClick={() => setViewMode("split")}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition",
                viewMode === "split"
                  ? "bg-slate-800 text-white"
                  : "text-slate-400 hover:text-slate-200"
              )}
            >
              <ArrowRightLeft className="h-3 w-3" />
              Side-by-Side
            </button>
          </div>

          <span className="font-mono text-[11px] text-emerald-400">
            +{stats.added}
          </span>
          <span className="font-mono text-[11px] text-rose-400">
            -{stats.removed}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onApplyPatch(blue.patchedCode)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
          >
            <WandSparkles className="h-3 w-3" />
            Apply Patch to Editor
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-200 transition hover:bg-slate-800"
          >
            {copied ? (
              <Check className="h-3 w-3 text-emerald-400" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
            {copied ? "Copied" : "Copy"}
          </button>

          <button
            type="button"
            onClick={handleDownloadReport}
            className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] text-cyan-200 transition hover:bg-cyan-500/20"
          >
            <Download className="h-3 w-3" />
            .md Report
          </button>
        </div>
      </div>

      {/* Diff Canvas */}
      {viewMode === "unified" ? (
        <div className="max-h-[410px] overflow-auto rounded-xl border border-slate-800 bg-[#05070c] font-mono text-[11px] leading-5">
          {chunks.map((part, idx) => {
            const lines = part.value.replace(/\n$/, "").split("\n");
            return lines.map((line, lineIdx) => (
              <div
                key={`${idx}-${lineIdx}`}
                className={cn(
                  "flex whitespace-pre px-3 py-0.5",
                  part.added
                    ? "bg-emerald-500/12 text-emerald-200"
                    : part.removed
                      ? "bg-rose-500/14 text-rose-200"
                      : "text-slate-400"
                )}
              >
                <span className="mr-3 w-3 shrink-0 select-none opacity-70">
                  {part.added ? "+" : part.removed ? "-" : " "}
                </span>
                <span>{line || " "}</span>
              </div>
            ));
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
          <div className="overflow-hidden rounded-xl border border-rose-500/25 bg-[#05070c]">
            <div className="border-b border-rose-500/20 bg-rose-950/25 px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-rose-300">
              Original (Grade {scanBefore.securityGrade})
            </div>
            <pre className="max-h-[380px] overflow-auto p-3 font-mono text-[11px] leading-5 text-rose-100/90">
              {originalCode}
            </pre>
          </div>

          <div className="overflow-hidden rounded-xl border border-emerald-500/25 bg-[#05070c]">
            <div className="border-b border-emerald-500/20 bg-emerald-950/25 px-3 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
              Patched{" "}
              {scanAfter ? `(Grade ${scanAfter.securityGrade})` : "(Blue Agent)"}
            </div>
            <pre className="max-h-[380px] overflow-auto p-3 font-mono text-[11px] leading-5 text-emerald-100/90">
              {blue.patchedCode}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
