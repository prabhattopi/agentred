# AgentRed — Multi-Agent Security Gym for "Vibe-Coded" Apps

![AgentRed Thumbnail](./public/thumbnail.jpg)

> **Red Agent attacks. Blue Agent patches. An independent Verifier proves the fix.**

Built from scratch for **ForgeHacks December 2026** (`AI + Cybersecurity` Track · Multi-Agent Orchestration).
**Repository:** https://github.com/prabhattopi/agentred

AgentRed is an adversarial AI security gym designed for rapid AI-assisted ("vibe-coded") apps. Instead of acting like another passive LLM wrapper or noisy linter, AgentRed pairs a **deterministic CWE/OWASP static analysis engine** with **collaborating Red, Blue, and Verifier agents** to map harmless proof-of-concept exploit paths, synthesize minimal surgical patches, visualize **Before → After** attack-chain mitigation in an interactive graph, and **prove risk reduction with real syntax and re-scan verification**.

---

## ✨ Key Features

- **Hybrid Deterministic + Multi-Agent Pipeline** — 15 curated CWE / OWASP Top 10 / **OWASP LLM Top 10 (`LLM01`)** rules anchor every run so agents never hallucinate "clean" scores.
- **Real Cross-Provider Collaboration** — Resilient automatic fallback chain:
  - `Groq` (`openai/gpt-oss-20b` — blazing-fast LPU inference)
  - `Google Gemini` (`gemini-3.5-flash-lite` via `@google/genai`)
  - `OpenRouter` (`:free` backup models)
  - **Zero-Key Deterministic Engine** (guarantees the demo never breaks even during free-tier 429/503 spikes!)
- **Live NDJSON Streaming (`POST /api/arena`)** — Watch `Static Scanner → Red Agent → Blue Agent → Verifier Judge` execute stage-by-stage in real time with exact provider/model badges.
- **Interactive Attack-Chain Graph (`@xyflow/react`)** — Layered `Untrusted Actor → Input Boundary → CWE Sink → Exploit Impact` topology with a **Before Patch (Attack Path)** vs **After Patch (Mitigated)** toggle that flips animated crimson edges into dashed emerald `BLOCKED` edges.
- **Surgical Patch Diff Viewer (`diff`)** — Unified & Side-by-Side views, `+added / -removed` counts, 1-click **Apply Patch to Editor** (re-scan instantly to verify `Grade A / 0`!), copy code, and **downloadable Markdown audit reports (`.md`)**.
- **Blue Agent Quality Gate & Delimiter Tag Parsing** — Blue Agent returns raw code inside `<PATCHED_CODE>` tags (eliminating JSON string-escaping bugs on regexes/quotes!), then faces an independent syntax check + deterministic re-scan gate.
- **4 One-Click "Vibe-Coded" Vulnerable Labs** — Express Auth API, Next.js File Export & SSRF Route, Prompt-Injectable AI Support Agent (`LLM01`), and Checkout Mass-Assignment Handler — plus custom file upload (`.js/.ts/.tsx/.py`) and `Ctrl/⌘ + Enter` shortcut.
- **Local-First Audit History** — Past runs are saved exclusively in browser `localStorage` (click any card to load, single-item delete supported). Zero user code is stored on any server.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U["Developer / Judge<br/>(Code Editor or Lab Preset)"] --> S["1. Deterministic SAST Engine<br/>(15 CWE / OWASP / LLM01 Rules)"]
    S -->|"Baseline ScanReport<br/>Score 0-100 · Grade A-F"| R["2. Red Agent<br/>(Gemini / Groq / Fallback)"]
    R -->|"Harmless PoCs +<br/>Attack-Chain Graph"| B["3. Blue Agent<br/>(<PATCHED_CODE> Tag Output)"]
    B -->|"Minimal Surgical Patch"| V["4. Independent Verifier Judge<br/>(Re-Scan + Syntax Check)"]
    V -->|"Verified Delta<br/>+ PR Markdown"| UI["Interactive Arena UI<br/>(React Flow Graph + Diff Viewer)"]
```

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript `5` (`strict: true`) |
| **Styling & Motion** | Tailwind CSS `4.3.3`, `lucide-react`, `clsx`, `tailwind-merge` |
| **Visualization & Diff** | `@xyflow/react` `13.1.0` (Attack Graph), `diff` `10.0.1` (Unified/Split Diff) |
| **AI SDKs & Validation** | `groq-sdk` `1.6.0`, `@google/genai` `3.12.0`, OpenRouter API, `zod` `4.6.7` |
| **CI & Quality** | GitHub Actions CI (`typecheck` · `lint` · `build`), Prelint spec (`.prelint/spec.md`) |

---

## 📁 Project Structure

```text
agentred/
├── .github/workflows/ci.yml        # Automated CI (typecheck, lint, build)
├── .prelint/spec.md                # Security & architecture invariants for Prelint PR review
├── .env.example                    # Safe env template (never commit .env.local!)
└── src/
    ├── app/
    │   ├── api/
    │   │   ├── arena/route.ts      # Streaming NDJSON multi-agent orchestration endpoint
    │   │   ├── scan/route.ts       # Deterministic CWE/OWASP static analysis endpoint
    │   │   └── health/route.ts     # Public health & active AI provider chain endpoint
    │   ├── error.tsx               # App Router error boundary
    │   ├── globals.css             # Tailwind v4 tokens + tactical grid + React Flow theme
    │   ├── layout.tsx              # Root metadata & dark shell
    │   └── page.tsx                # Server Component entry loading ArenaWorkspace
    ├── components/
    │   ├── ArenaWorkspace.tsx      # Core 2-column arena, labs, editor, history state
    │   ├── AgentFeed.tsx           # 4-stage live streaming agent status cards
    │   ├── AttackGraphView.tsx     # Interactive React Flow graph (Exposed ↔ Mitigated)
    │   ├── HistoryDrawer.tsx       # Local-first audit history slide-over drawer
    │   ├── Navbar.tsx              # Command bar + live AI fallback chain indicator
    │   ├── PatchDiffViewer.tsx     # Unified/split diff, .md export, apply patch
    │   ├── ResultsTabs.tsx         # Tabbed console (Graph, Diff, Findings, PoCs, Fixes, PR)
    │   └── ScoreGauge.tsx          # Animated SVG radial risk gauges (Before/After)
    ├── data/
    │   └── presets.ts              # 4 realistic vibe-coded vulnerable demo labs
    ├── lib/
    │   ├── ai/
    │   │   ├── client.ts           # Multi-provider fallback (Groq -> Gemini -> OpenRouter)
    │   │   ├── deterministic.ts    # Zero-key Red/Blue fallback engine + PoC templates
    │   │   └── agents/
    │   │       ├── red-agent.ts    # Exploit path & harmless PoC generator
    │   │       ├── blue-agent.ts   # Surgical patcher with tag parser & quality gate
    │   │       └── verifier-agent.ts # Independent re-scanner + PR Markdown generator
    │   ├── scanner/
    │   │   ├── rules.ts            # 15 curated CWE/OWASP/LLM01 static rules
    │   │   └── engine.ts           # Language detect, line scanner, syntax sanity check
    │   ├── env.ts                  # Zod server environment validation
    │   └── utils.ts                # Tailwind cn() helper
    └── types/
        └── security.ts             # Shared TypeScript domain contracts
```

---

## 🚀 Getting Started Locally

### 1. Clone & Install
```bash
git clone https://github.com/prabhattopi/agentred.git
cd agentred
npm install
```

### 2. Configure Free-Tier API Keys (Optional!)
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
Fill in either (or both) free keys — or leave blank to run with the deterministic engine:
```env
GROQ_API_KEY=your_groq_key          # https://console.groq.com/keys
GROQ_MODEL=openai/gpt-oss-20b

GEMINI_API_KEY=your_gemini_key      # https://aistudio.google.com/apikey
GEMINI_MODEL=gemini-3.5-flash-lite
```

### 3. Verify & Run
```bash
npm run typecheck
npm run lint
npm run build
npm run dev
```
Open `http://localhost:3000`, pick any lab preset, and press **`Ctrl/⌘ + Enter`** (or click **Launch Red vs Blue Arena**).

---

## 🛡️ Security & Ethical Use

- **Authorized & Educational Only:** Red Agent generates strictly harmless, illustrative proof-of-concept payloads for learning and defensive code review.
- **No Remote Execution:** Untrusted user-submitted code is **never executed** on the server.
- **Zero Secret Exposure:** API keys are validated strictly server-side (`src/lib/env.ts`) and never returned by `/api/health` or bundled into the client.
- **Privacy-First:** Audit history lives exclusively in your browser's `localStorage`.

---

## 📄 License

MIT License — built for **ForgeHacks December 2026**.
