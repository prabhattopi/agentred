import { z } from "zod";
import { generateText } from "@/lib/ai/client";
import { runDeterministicBlueAgent } from "@/lib/ai/deterministic";
import { checkBasicSyntax, scanCode } from "@/lib/scanner/engine";
import type {
  BlueAgentOutput,
  RedAgentOutput,
  ScanReport,
} from "@/types/security";

const metadataSchema = z.object({
  summary: z.string().min(10),
  changes: z
    .array(
      z.object({
        title: z.string(),
        findingId: z.string(),
        rationale: z.string(),
        beforeSnippet: z.string(),
        afterSnippet: z.string(),
      })
    )
    .default([]),
  hardeningNotes: z.array(z.string()).default([]),
});

const BLUE_SYSTEM_PROMPT = `You are Blue Agent, a principal application security engineer inside AgentRed.
Produce a MINIMAL, SURGICAL security patch that fixes ALL flagged findings without breaking functionality.
Security rules:
- Use parameterized SQL ($1, $2), fail-closed process.env.* secrets, path.basename() + startsWith(SAFE_DIR), execFile() instead of exec(), escapeHtml/DOMPurify, crypto.scryptSync/randomUUID, jwt.verify(), explicit allowlists, and strict system/user prompt separation.
- Never return raw stack traces to clients.
- Return the COMPLETE patched source code (never truncate or write "...").

CRITICAL OUTPUT FORMAT (avoid JSON-escaping source code!):
Wrap your response using these exact tags:

<PATCHED_CODE>
...complete raw patched source code here (NO markdown fences)...
</PATCHED_CODE>

<SUMMARY_JSON>
{
  "summary": "2 concise sentences explaining the patch strategy",
  "changes": [
    {
      "title": "Fix CWE-XXX: short title",
      "findingId": "exact finding id",
      "rationale": "why this fix closes the exploit path",
      "beforeSnippet": "vulnerable line",
      "afterSnippet": "patched line"
    }
  ],
  "hardeningNotes": ["short actionable prod note"]
}
</SUMMARY_JSON>`;

function extractTaggedBlock(raw: string, tag: string): string | null {
  const re = new RegExp(`<${tag}>\\s*([\\s\\S]*?)\\s*</${tag}>`, "i");
  const match = re.exec(raw);
  if (!match) return null;
  let content = match[1].trim();
  // Strip accidental markdown fences if a model still added them inside the tag
  const fenced = /^```[a-zA-Z0-9_-]*\s*([\s\S]*?)\s*```$/m.exec(content);
  if (fenced) content = fenced[1].trim();
  return content;
}

export async function runBlueAgent(
  originalCode: string,
  scan: ScanReport,
  red: RedAgentOutput
): Promise<BlueAgentOutput> {
  const baseline = runDeterministicBlueAgent(originalCode, scan);
  if (scan.findings.length === 0) return baseline;

  const userPrompt = [
    `Language: ${scan.language}`,
    `Primary Threat: ${red.primaryThreat}`,
    `Findings to fix:`,
    ...scan.findings.map(
      (f) => `- [${f.id}] ${f.cwe} (Line ${f.line}): ${f.title} | Hint: ${f.fixHint}`
    ),
    ``,
    `Original Code:`,
    originalCode.slice(0, 10_000),
  ].join("\n");

  const llm = await generateText(BLUE_SYSTEM_PROMPT, userPrompt, {
    temperature: 0.1,
    maxTokens: 6144,
  });

  if (!llm) return baseline;

  const candidate = extractTaggedBlock(llm.text, "PATCHED_CODE");
  if (!candidate || candidate.length < 20) {
    console.warn("[AgentRed Blue] Missing <PATCHED_CODE> tag; using deterministic patcher.");
    return baseline;
  }

  // Quality gate: reject truncated, broken, or worse-scoring LLM patches.
  const syntax = checkBasicSyntax(candidate, scan.language);
  const rescan = scanCode(candidate, scan.language);

  if (
    !syntax.passed ||
    candidate.length < originalCode.length * 0.45 ||
    rescan.riskScore > scan.riskScore
  ) {
    console.warn("[AgentRed Blue] LLM patch failed quality gate; using deterministic patcher.");
    return baseline;
  }

  // Metadata JSON is optional-safe: even if a model glitches on metadata, we still keep the verified patch!
  let summary = baseline.summary;
  let changes = baseline.changes;
  let hardeningNotes = baseline.hardeningNotes;

  const rawMeta = extractTaggedBlock(llm.text, "SUMMARY_JSON");
  if (rawMeta) {
    try {
      const parsed = metadataSchema.safeParse(JSON.parse(rawMeta));
      if (parsed.success) {
        summary = parsed.data.summary;
        if (parsed.data.changes.length > 0) changes = parsed.data.changes;
        if (parsed.data.hardeningNotes.length > 0) {
          hardeningNotes = parsed.data.hardeningNotes;
        }
      }
    } catch {
      // Keep baseline change summary alongside the verified LLM patch
    }
  }

  return {
    provider: llm.provider,
    model: llm.model,
    summary,
    patchedCode: candidate,
    changes,
    hardeningNotes,
  };
}
