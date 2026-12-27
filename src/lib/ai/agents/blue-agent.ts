import { z } from "zod";
import { generateStructuredJson } from "@/lib/ai/client";
import { runDeterministicBlueAgent } from "@/lib/ai/deterministic";
import { checkBasicSyntax, scanCode } from "@/lib/scanner/engine";
import type {
  BlueAgentOutput,
  RedAgentOutput,
  ScanReport,
} from "@/types/security";

const blueResponseSchema = z.object({
  summary: z.string().min(10),
  patchedCode: z.string().min(20),
  changes: z.array(
    z.object({
      title: z.string(),
      findingId: z.string(),
      rationale: z.string(),
      beforeSnippet: z.string(),
      afterSnippet: z.string(),
    })
  ),
  hardeningNotes: z.array(z.string()).default([]),
});

const BLUE_SYSTEM_PROMPT = `You are Blue Agent, a principal application security engineer inside AgentRed.
Your job: produce a MINIMAL, SURGICAL security patch that fixes ALL findings reported by the deterministic scanner and Red Agent without breaking functionality.
Rules:
- Return the COMPLETE patched source code (never use "..." or truncate lines).
- Use parameterized SQL ($1, $2), process.env.* secrets (fail-closed), path.basename() + startsWith(SAFE_DIR), execFile() instead of exec(), escapeHtml/DOMPurify, crypto.scryptSync/randomUUID, jwt.verify(), explicit allowlists, and strict system/user prompt separation.
- Do not include raw stack traces in responses.
- Return STRICT JSON matching:
{
  "summary": "2 concise sentences explaining the patch strategy",
  "patchedCode": "full patched source code string",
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
}`;

export async function runBlueAgent(
  originalCode: string,
  scan: ScanReport,
  red: RedAgentOutput
): Promise<BlueAgentOutput> {
  const baseline = runDeterministicBlueAgent(originalCode, scan);
  if (scan.findings.length === 0) return baseline;

  const userPrompt = JSON.stringify(
    {
      language: scan.language,
      findings: scan.findings.map((f) => ({
        id: f.id,
        cwe: f.cwe,
        line: f.line,
        title: f.title,
        fixHint: f.fixHint,
      })),
      primaryThreat: red.primaryThreat,
      originalCode: originalCode.slice(0, 10_000),
    },
    null,
    2
  );

  const llm = await generateStructuredJson(BLUE_SYSTEM_PROMPT, userPrompt, {
    temperature: 0.1,
  });

  if (!llm) return baseline;

  const parsed = blueResponseSchema.safeParse(llm.json);
  if (!parsed.success) {
    console.warn("[AgentRed Blue] Zod validation failed, using deterministic patcher.");
    return baseline;
  }

  // Quality gate: reject truncated, broken, or worse-scoring LLM patches.
  const candidate = parsed.data.patchedCode;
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

  return {
    provider: llm.provider,
    model: llm.model,
    summary: parsed.data.summary,
    patchedCode: candidate,
    changes:
      parsed.data.changes.length > 0 ? parsed.data.changes : baseline.changes,
    hardeningNotes:
      parsed.data.hardeningNotes.length > 0
        ? parsed.data.hardeningNotes
        : baseline.hardeningNotes,
  };
}
