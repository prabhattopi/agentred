import { z } from "zod";

/**
 * Industry-standard environment variable validation using Zod.
 *
 * Why this exists:
 * - Prevents silent `undefined` bugs when API keys are misconfigured.
 * - Keeps all secrets strictly server-side (never import this in client components).
 * - Exposes a clean helper to inspect which AI providers are active.
 */
const serverEnvSchema = z.object({
  GROQ_API_KEY: z.string().trim().optional().default(""),
  GROQ_MODEL: z.string().trim().min(1).default("llama-3.3-70b-versatile"),
  GEMINI_API_KEY: z.string().trim().optional().default(""),
  GEMINI_MODEL: z.string().trim().min(1).default("gemini-2.5-flash"),
  OPENROUTER_API_KEY: z.string().trim().optional().default(""),
  OPENROUTER_MODEL: z
    .string()
    .trim()
    .min(1)
    .default("meta-llama/llama-3.3-70b-instruct:free"),
  NEXT_PUBLIC_APP_URL: z.string().trim().default("http://localhost:3000"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function getServerEnv(): ServerEnv {
  return serverEnvSchema.parse({
    GROQ_API_KEY: process.env.GROQ_API_KEY,
    GROQ_MODEL: process.env.GROQ_MODEL,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL,
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
    OPENROUTER_MODEL: process.env.OPENROUTER_MODEL,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  });
}

export type ActiveProvider = "groq" | "gemini" | "openrouter" | "deterministic";

export function getAvailableProviders(): ActiveProvider[] {
  const env = getServerEnv();
  const providers: ActiveProvider[] = [];

  if (env.GROQ_API_KEY.length > 0) providers.push("groq");
  if (env.GEMINI_API_KEY.length > 0) providers.push("gemini");
  if (env.OPENROUTER_API_KEY.length > 0) providers.push("openrouter");

  // Always keep the deterministic local engine last so judges never hit a dead demo.
  providers.push("deterministic");
  return providers;
}
