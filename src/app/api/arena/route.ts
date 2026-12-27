import { z } from "zod";
import { scanCode } from "@/lib/scanner/engine";
import { runRedAgent } from "@/lib/ai/agents/red-agent";
import { runBlueAgent } from "@/lib/ai/agents/blue-agent";
import { runVerifierAgent } from "@/lib/ai/agents/verifier-agent";
import type { ArenaResult, ArenaStreamEvent } from "@/types/security";

const arenaRequestSchema = z.object({
  title: z.string().trim().min(1).max(80).default("Custom Snippet"),
  code: z
    .string()
    .trim()
    .min(1, "Please provide source code to analyze.")
    .max(50_000, "Source code exceeds the 50 KB limit."),
  language: z
    .enum(["typescript", "javascript", "python", "unknown"])
    .optional(),
});

function formatEvent(event: ArenaStreamEvent): Uint8Array {
  return new TextEncoder().encode(`${JSON.stringify(event)}\n`);
}

function nowIso(): string {
  return new Date().toISOString();
}

/**
 * POST /api/arena
 * Orchestrates the 4-stage pipeline over an NDJSON real-time stream:
 *   Scanner -> Red Agent -> Blue Agent -> Verifier Agent
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid JSON request body." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const parsed = arenaRequestSchema.safeParse(body);
  if (!parsed.success) {
    return new Response(
      JSON.stringify({
        error: "Invalid arena request.",
        details: parsed.error.flatten().fieldErrors,
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const { title, code, language } = parsed.data;
  const startedAt = Date.now();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: ArenaStreamEvent) => {
        controller.enqueue(formatEvent(event));
      };

      try {
        // Stage 1: Deterministic Static Security Scan
        emit({
          type: "stage",
          role: "scanner",
          message: "Running CWE / OWASP static analysis baseline...",
          timestamp: nowIso(),
        });
        const scanBefore = scanCode(code, language);
        emit({ type: "scan_before", payload: scanBefore });

        // Stage 2: Red Agent (Attacker / Exploit Path & Attack Graph)
        emit({
          type: "stage",
          role: "red",
          message: `Red Agent mapping exploit chains across ${scanBefore.findings.length} finding(s)...`,
          timestamp: nowIso(),
        });
        const red = await runRedAgent(code, scanBefore);
        emit({ type: "red", payload: red });

        // Stage 3: Blue Agent (Defender / Minimal Surgical Patch)
        emit({
          type: "stage",
          role: "blue",
          message: "Blue Agent synthesizing minimal surgical security patch...",
          timestamp: nowIso(),
        });
        const blue = await runBlueAgent(code, scanBefore, red);
        emit({ type: "blue", payload: blue });

        // Stage 4: Independent Verifier Agent (Re-Scan + Syntax Check + PR Summary)
        emit({
          type: "stage",
          role: "verifier",
          message: "Verifier re-scanning patched code & checking syntax integrity...",
          timestamp: nowIso(),
        });
        const { scanAfter, verifier } = runVerifierAgent(scanBefore, blue);
        emit({ type: "verifier", payload: { scanAfter, verifier } });

        const result: ArenaResult = {
          id: `run-${Date.now()}`,
          title,
          language: scanBefore.language,
          originalCode: code,
          scanBefore,
          red,
          blue,
          scanAfter,
          verifier,
          createdAt: nowIso(),
          durationMs: Date.now() - startedAt,
        };

        emit({ type: "complete", payload: result });
      } catch (err) {
        emit({
          type: "error",
          message:
            err instanceof Error
              ? err.message
              : "Unexpected error during multi-agent analysis.",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
