/**
 * Shared TypeScript domain contracts for AgentRed.
 *
 * Keeping all core types in one dedicated module guarantees that the
 * deterministic scanner, multi-agent backend, API routes, attack graph,
 * and UI stay strictly synchronized.
 */

export type Severity = "critical" | "high" | "medium" | "low";

export type SupportedLanguage = "typescript" | "javascript" | "python" | "unknown";

export type AgentRole = "scanner" | "red" | "blue" | "verifier";

export type ProviderUsed = "groq" | "gemini" | "openrouter" | "deterministic";

export interface SecurityFinding {
  id: string;
  ruleId: string;
  title: string;
  severity: Severity;
  cwe: string;
  owasp: string;
  line: number;
  column: number;
  snippet: string;
  description: string;
  fixHint: string;
  /** Heuristic risk weight (0–35) contributing to the overall risk score. */
  weight: number;
}

export interface ScanReport {
  language: SupportedLanguage;
  riskScore: number; // 0 (safest) -> 100 (most dangerous)
  securityGrade: "A" | "B" | "C" | "D" | "F";
  totalLines: number;
  findings: SecurityFinding[];
  scannedAt: string;
}

export interface AttackGraphNode {
  id: string;
  label: string;
  kind: "source" | "input" | "sink" | "impact" | "control";
  detail: string;
  status: "vulnerable" | "mitigated" | "neutral";
  line?: number;
  cwe?: string;
}

export interface AttackGraphEdge {
  id: string;
  source: string;
  target: string;
  label: string;
  status: "vulnerable" | "mitigated";
}

export interface ExploitPath {
  findingId: string;
  title: string;
  attackVector: string;
  /** Strictly educational, harmless proof-of-concept payload. */
  pocPayload: string;
  blastRadius: string;
  likelihood: "high" | "medium" | "low";
  steps: string[];
}

export interface RedAgentOutput {
  provider: ProviderUsed;
  model: string;
  summary: string;
  primaryThreat: string;
  exploitPaths: ExploitPath[];
  attackNodes: AttackGraphNode[];
  attackEdges: AttackGraphEdge[];
}

export interface PatchChange {
  title: string;
  findingId: string;
  rationale: string;
  beforeSnippet: string;
  afterSnippet: string;
}

export interface BlueAgentOutput {
  provider: ProviderUsed;
  model: string;
  summary: string;
  patchedCode: string;
  changes: PatchChange[];
  hardeningNotes: string[];
}

export interface VerifierOutput {
  provider: ProviderUsed;
  model: string;
  verdict: "verified" | "partial" | "needs_review";
  beforeScore: number;
  afterScore: number;
  scoreDelta: number;
  fixedFindingIds: string[];
  remainingFindings: SecurityFinding[];
  syntaxCheckPassed: boolean;
  summary: string;
  prSummaryMarkdown: string;
}

export interface ArenaResult {
  id: string;
  title: string;
  language: SupportedLanguage;
  originalCode: string;
  scanBefore: ScanReport;
  red: RedAgentOutput;
  blue: BlueAgentOutput;
  scanAfter: ScanReport;
  verifier: VerifierOutput;
  createdAt: string;
  durationMs: number;
}

export type ArenaStreamEvent =
  | { type: "stage"; role: AgentRole; message: string; timestamp: string }
  | { type: "scan_before"; payload: ScanReport }
  | { type: "red"; payload: RedAgentOutput }
  | { type: "blue"; payload: BlueAgentOutput }
  | { type: "verifier"; payload: { scanAfter: ScanReport; verifier: VerifierOutput } }
  | { type: "complete"; payload: ArenaResult }
  | { type: "error"; message: string };

export interface LabPreset {
  id: string;
  name: string;
  subtitle: string;
  language: SupportedLanguage;
  category: string;
  expectedCwes: string[];
  difficulty: "Classic" | "Modern AI" | "Tricky";
  code: string;
}
