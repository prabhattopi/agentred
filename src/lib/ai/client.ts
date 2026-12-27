import { GoogleGenAI } from "@google/genai";
import Groq from "groq-sdk";
import { getServerEnv } from "@/lib/env";
import type { ProviderUsed } from "@/types/security";

export interface LlmJsonResult {
  provider: Exclude<ProviderUsed, "deterministic">;
  model: string;
  json: unknown;
}

const PROVIDER_TIMEOUT_MS = 22_000;

/**
 * Extracts a JSON object cleanly even if a model wraps output in ```json fences.
 */
function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fencedMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  let candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  const tryParse = (text: string) => {
    try {
      return { ok: true as const, value: JSON.parse(text) };
    } catch {
      return { ok: false as const };
    }
  };

  let attempt = tryParse(candidate);
  if (attempt.ok) return attempt.value;

  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start !== -1 && end > start) {
    candidate = candidate.slice(start, end + 1);
    attempt = tryParse(candidate);
    if (attempt.ok) return attempt.value;

    // Light repair for common LLM formatting glitches (trailing commas / smart quotes)
    const repaired = candidate
      .replace(/,\s*([}\]])/g, "$1")
      .replace(/[\u201C\u201D]/g, '"');
    attempt = tryParse(repaired);
    if (attempt.ok) return attempt.value;
  }

  throw new Error("Model response did not contain valid JSON.");
}

function withTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${PROVIDER_TIMEOUT_MS}ms`)),
      PROVIDER_TIMEOUT_MS
    );
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err: unknown) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

export interface LlmTextResult {
  provider: Exclude<ProviderUsed, "deterministic">;
  model: string;
  text: string;
}

/**
 * Calls configured free-tier LLM providers and returns raw text output.
 * Ideal when returning source code patches where JSON string-escaping
 * of quotes, regexes, and backslashes frequently breaks LLM parsers.
 */
export async function generateText(
  systemPrompt: string,
  userPrompt: string,
  options?: { temperature?: number; maxTokens?: number }
): Promise<LlmTextResult | null> {
  const env = getServerEnv();
  const temperature = options?.temperature ?? 0.1;
  const maxTokens = options?.maxTokens ?? 4096;

  if (env.GROQ_API_KEY) {
    try {
      const groq = new Groq({ apiKey: env.GROQ_API_KEY });
      const completion = await withTimeout(
        groq.chat.completions.create({
          model: env.GROQ_MODEL,
          temperature,
          max_tokens: maxTokens,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
        "Groq"
      );
      const text = completion.choices[0]?.message?.content;
      if (text) {
        return { provider: "groq", model: env.GROQ_MODEL, text };
      }
    } catch (err) {
      console.warn(
        "[AgentRed AI] Groq text fallback triggered:",
        err instanceof Error ? err.message : err
      );
    }
  }

  if (env.GEMINI_API_KEY) {
    try {
      const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
      const response = await withTimeout(
        ai.models.generateContent({
          model: env.GEMINI_MODEL,
          contents: userPrompt,
          config: {
            systemInstruction: systemPrompt,
            temperature,
          },
        }),
        "Gemini"
      );
      const text = response.text;
      if (text) {
        return { provider: "gemini", model: env.GEMINI_MODEL, text };
      }
    } catch (err) {
      console.warn(
        "[AgentRed AI] Gemini text fallback triggered:",
        err instanceof Error ? err.message : err
      );
    }
  }

  if (env.OPENROUTER_API_KEY) {
    try {
      const res = await withTimeout(
        fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
            "Content-Type": "application/json",
            "HTTP-Referer": env.NEXT_PUBLIC_APP_URL,
            "X-Title": "AgentRed Security Gym",
          },
          body: JSON.stringify({
            model: env.OPENROUTER_MODEL,
            temperature,
            max_tokens: maxTokens,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
          }),
        }),
        "OpenRouter"
      );

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content;
        if (text) {
          return { provider: "openrouter", model: env.OPENROUTER_MODEL, text };
        }
      }
    } catch (err) {
      console.warn(
        "[AgentRed AI] OpenRouter text fallback triggered:",
        err instanceof Error ? err.message : err
      );
    }
  }

  return null;
}

/**
 * Calls configured free-tier LLM providers in resilient priority order:
 *   1. Groq (ultra-fast LPU inference)
 *   2. Google Gemini (AI Studio free tier)
 *   3. OpenRouter (:free models fallback)
 * Returns null if no keys are configured or every provider fails/times out,
 * allowing callers to fall back gracefully to the deterministic engine.
 */
export async function generateStructuredJson(
  systemPrompt: string,
  userPrompt: string,
  options?: { temperature?: number }
): Promise<LlmJsonResult | null> {
  const env = getServerEnv();
  const temperature = options?.temperature ?? 0.2;

  // 1. Groq (fastest for multi-agent pipelines)
  if (env.GROQ_API_KEY) {
    try {
      const groq = new Groq({ apiKey: env.GROQ_API_KEY });
      const completion = await withTimeout(
        groq.chat.completions.create({
          model: env.GROQ_MODEL,
          temperature,
          max_tokens: 6144,
          messages: [
            {
              role: "system",
              content: `${systemPrompt}\n\nIMPORTANT: Output ONLY a raw valid JSON object. Do not include commentary or markdown fences.`,
            },
            { role: "user", content: userPrompt },
          ],
        }),
        "Groq"
      );
      const text = completion.choices[0]?.message?.content;
      if (text) {
        return {
          provider: "groq",
          model: env.GROQ_MODEL,
          json: extractJsonObject(text),
        };
      }
    } catch (err) {
      console.warn("[AgentRed AI] Groq fallback triggered:", err instanceof Error ? err.message : err);
    }
  }

  // 2. Google Gemini via @google/genai
  if (env.GEMINI_API_KEY) {
    try {
      const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
      const response = await withTimeout(
        ai.models.generateContent({
          model: env.GEMINI_MODEL,
          contents: userPrompt,
          config: {
            systemInstruction: systemPrompt,
            temperature,
            responseMimeType: "application/json",
          },
        }),
        "Gemini"
      );
      const text = response.text;
      if (text) {
        return {
          provider: "gemini",
          model: env.GEMINI_MODEL,
          json: extractJsonObject(text),
        };
      }
    } catch (err) {
      console.warn("[AgentRed AI] Gemini fallback triggered:", err instanceof Error ? err.message : err);
    }
  }

  // 3. OpenRouter backup (:free models)
  if (env.OPENROUTER_API_KEY) {
    try {
      const res = await withTimeout(
        fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
            "Content-Type": "application/json",
            "HTTP-Referer": env.NEXT_PUBLIC_APP_URL,
            "X-Title": "AgentRed Security Gym",
          },
          body: JSON.stringify({
            model: env.OPENROUTER_MODEL,
            temperature,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
          }),
        }),
        "OpenRouter"
      );

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content;
        if (text) {
          return {
            provider: "openrouter",
            model: env.OPENROUTER_MODEL,
            json: extractJsonObject(text),
          };
        }
      }
    } catch (err) {
      console.warn("[AgentRed AI] OpenRouter fallback triggered:", err instanceof Error ? err.message : err);
    }
  }

  return null;
}
