import { z } from "zod";
import { generateStructuredJson } from "@/lib/ai/client";
import { runDeterministicRedAgent } from "@/lib/ai/deterministic";
import type { RedAgentOutput, ScanReport } from "@/types/security";

const redResponseSchema = z.object({
  summary: z.string().min(10),
  primaryThreat: z.string().min(3),
  exploitPaths: z.array(
    z.object({
      findingId: z.string(),
      title: z.string(),
      attackVector: z.string(),
      pocPayload: z.string(),
      blastRadius: z.string(),
      likelihood: z.enum(["high", "medium", "low"]),
      steps: z.array(z.string()).min(1).max(5),
    })
  ),
  attackNodes: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        kind: z.enum(["source", "input", "sink", "impact", "control"]),
        detail: z.string(),
        status: z.enum(["vulnerable", "mitigated", "neutral"]),
        line: z.number().int().positive().optional(),
        cwe: z.string().optional(),
      })
    )
    .optional(),
  attackEdges: z
    .array(
      z.object({
        id: z.string(),
        source: z.string(),
        target: z.string(),
        label: z.string(),
        status: z.enum(["vulnerable", "mitigated"]),
      })
    )
    .optional(),
});

const RED_SYSTEM_PROMPT = `You are Red Agent inside AgentRed, an authorized educational application security gym.
Analyze ONLY the provided source snippet and deterministic static scan findings.
Return STRICT JSON matching this exact shape:
{
  "summary": "2 concise sentences summarizing overall attack surface",
  "primaryThreat": "CWE-XXX: short title",
  "exploitPaths": [
    {
      "findingId": "exact finding id from input",
      "title": "short exploit title",
      "attackVector": "concise vector description",
      "pocPayload": "SAFE educational illustrative payload only (never weaponized)",
      "blastRadius": "business/security impact",
      "likelihood": "high" | "medium" | "low",
      "steps": ["step 1", "step 2", "step 3"]
    }
  ]
}
Keep payloads strictly harmless, defensive, and educational. Do not output markdown fences or unescaped double quotes inside JSON string values (use single quotes inside text/payload strings).`;

export async function runRedAgent(
  code: string,
  scan: ScanReport
): Promise<RedAgentOutput> {
  const baseline = runDeterministicRedAgent(scan);
  if (scan.findings.length === 0) return baseline;

  const userPrompt = JSON.stringify(
    {
      language: scan.language,
      riskScore: scan.riskScore,
      findings: scan.findings.map((f) => ({
        id: f.id,
        cwe: f.cwe,
        severity: f.severity,
        line: f.line,
        title: f.title,
        snippet: f.snippet,
      })),
      codePreview: code.slice(0, 6000),
    },
    null,
    2
  );

  const llm = await generateStructuredJson(RED_SYSTEM_PROMPT, userPrompt, {
    temperature: 0.25,
  });

  if (!llm) return baseline;

  const parsed = redResponseSchema.safeParse(llm.json);
  if (!parsed.success) {
    console.warn("[AgentRed Red] Zod validation failed, using deterministic baseline.");
    return baseline;
  }

  return {
    provider: llm.provider,
    model: llm.model,
    summary: parsed.data.summary,
    primaryThreat: parsed.data.primaryThreat,
    exploitPaths:
      parsed.data.exploitPaths.length > 0
        ? parsed.data.exploitPaths
        : baseline.exploitPaths,
    // Always preserve clean deterministic topology if LLM omits or breaks graph nodes
    attackNodes:
      parsed.data.attackNodes && parsed.data.attackNodes.length >= 2
        ? parsed.data.attackNodes
        : baseline.attackNodes,
    attackEdges:
      parsed.data.attackEdges && parsed.data.attackEdges.length >= 1
        ? parsed.data.attackEdges
        : baseline.attackEdges,
  };
}
