# AgentRed Product & Security Specification

This specification defines core invariants for Prelint PR review and code alignment checks.

## 1. Security Invariants
- Never expose server-side API keys (`GROQ_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`) to client components or `/api/health`.
- Validate all incoming request payloads on `/api/scan` and `/api/arena` using Zod schemas and enforce the 50 KB source-code ceiling.
- Never execute untrusted user-submitted code on the server. All analysis must remain strictly static or LLM-mediated.
- Red Agent outputs must remain strictly educational and defensive (harmless proof-of-concept payloads only).

## 2. Multi-Agent Quality Gate
- Blue Agent patches must pass `checkBasicSyntax()` and must not increase the deterministic risk score returned by `scanCode()`.
- When LLM providers fail, time out, or return invalid JSON, the pipeline must gracefully fall back to the deterministic engine so the user never sees a dead screen.
- Verifier Agent must independently re-run `scanCode()` on patched code and report accurate `beforeScore`, `afterScore`, and `scoreDelta`.

## 3. Privacy & Persistence
- Audit history must be stored exclusively client-side in `localStorage`. Zero user-submitted source code may be logged or persisted on the backend.
- `.env.local` and real secrets must remain excluded via `.gitignore`; only `.env.example` may be committed.
