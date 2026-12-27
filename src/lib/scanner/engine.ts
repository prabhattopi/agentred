import type {
  ScanReport,
  SecurityFinding,
  Severity,
  SupportedLanguage,
} from "@/types/security";
import { SECURITY_RULES } from "@/lib/scanner/rules";

const SEVERITY_ORDER: Record<Severity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

/**
 * Lightweight language heuristic so users can paste any snippet without
 * having to manually pick a language dropdown.
 */
export function detectLanguage(code: string): SupportedLanguage {
  const sample = code.slice(0, 4000);

  const pythonSignals = [
    /\bdef\s+\w+\s*\(/,
    /\bfrom\s+\w+\s+import\s+/,
    /\bos\.system\b/,
    /\bsubprocess\./,
    /\brequests\.(?:get|post)\b/,
    /\bflask|fastapi\b/i,
  ].filter((r) => r.test(sample)).length;

  const tsSignals = [
    /\binterface\s+\w+/,
    /\btype\s+\w+\s*=/,
    /:\s*(?:string|number|boolean|NextRequest|Request|Response)\b/,
    /\bas\s+const\b/,
    /from\s+["']next\/server["']/,
  ].filter((r) => r.test(sample)).length;

  const jsSignals = [
    /\b(?:const|let|var)\s+\w+/,
    /\bmodule\.exports\b/,
    /\brequire\s*\(/,
    /=>\s*\{/,
    /\bres\.(?:json|send|status|redirect)\b/,
  ].filter((r) => r.test(sample)).length;

  if (pythonSignals >= 2 && pythonSignals >= jsSignals) return "python";
  if (tsSignals >= 1) return "typescript";
  if (jsSignals >= 1) return "javascript";
  return "unknown";
}

function isPureCommentLine(trimmed: string, inBlockComment: boolean): {
  skip: boolean;
  nextInBlock: boolean;
} {
  if (inBlockComment) {
    const closes = trimmed.includes("*/");
    return { skip: true, nextInBlock: !closes };
  }
  if (trimmed.startsWith("/*")) {
    const closesSameLine = trimmed.includes("*/");
    return { skip: true, nextInBlock: !closesSameLine };
  }
  if (trimmed.startsWith("//") || trimmed.startsWith("#") || trimmed.startsWith("*")) {
    return { skip: true, nextInBlock: false };
  }
  return { skip: false, nextInBlock: false };
}

function computeRiskScore(findings: SecurityFinding[]): number {
  const raw = findings.reduce((sum, f) => sum + f.weight, 0);
  // Cap at 100 while preserving meaningful drops when high-severity bugs are patched.
  return Math.min(100, raw);
}

function computeGrade(score: number): "A" | "B" | "C" | "D" | "F" {
  if (score <= 10) return "A";
  if (score <= 29) return "B";
  if (score <= 54) return "C";
  if (score <= 79) return "D";
  return "F";
}

/**
 * Deterministic static security scanner (zero LLM dependency).
 * Produces reproducible findings with exact line numbers, CWE IDs,
 * OWASP categories, risk score (0–100), and letter grade (A–F).
 */
export function scanCode(
  code: string,
  languageOverride?: SupportedLanguage
): ScanReport {
  const language =
    languageOverride && languageOverride !== "unknown"
      ? languageOverride
      : detectLanguage(code);

  const lines = code.split(/\r?\n/);
  const findings: SecurityFinding[] = [];
  const seenKeys = new Set<string>();
  let inBlockComment = false;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) continue;

    const commentState = isPureCommentLine(trimmed, inBlockComment);
    inBlockComment = commentState.nextInBlock;
    if (commentState.skip) continue;

    for (const rule of SECURITY_RULES) {
      if (!rule.languages.includes(language)) continue;
      if (!rule.linePattern) continue;

      const match = rule.linePattern.exec(rawLine);
      if (!match) continue;

      if (rule.safeGuard && rule.safeGuard.test(rawLine)) continue;

      // Also check a 2-line lookback for simple safe wrappers in patched code.
      const prevContext = `${lines[i - 2] ?? ""}\n${lines[i - 1] ?? ""}`;
      if (
        rule.id === "path-traversal" &&
        /basename|startsWith\s*\(/i.test(prevContext)
      ) {
        continue;
      }

      const dedupeKey = `${rule.id}:${i + 1}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      findings.push({
        id: `${rule.id}-L${i + 1}`,
        ruleId: rule.id,
        title: rule.title,
        severity: rule.severity,
        cwe: rule.cwe,
        owasp: rule.owasp,
        line: i + 1,
        column: (match.index ?? 0) + 1,
        snippet: trimmed.slice(0, 140),
        description: rule.description,
        fixHint: rule.fixHint,
        weight: rule.weight,
      });
    }
  }

  findings.sort((a, b) => {
    const sevDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    return sevDiff !== 0 ? sevDiff : a.line - b.line;
  });

  const riskScore = computeRiskScore(findings);

  return {
    language,
    riskScore,
    securityGrade: computeGrade(riskScore),
    totalLines: lines.length,
    findings,
    scannedAt: new Date().toISOString(),
  };
}

/**
 * Basic structural syntax sanity check used by the Verifier Agent
 * to confirm a patched snippet wasn't truncated or corrupted by an LLM.
 */
export function checkBasicSyntax(
  code: string,
  language: SupportedLanguage
): { passed: boolean; issue?: string } {
  if (code.trim().length < 20) {
    return { passed: false, issue: "Patched code is unexpectedly short or empty." };
  }

  if (language === "python") {
    const openParens = (code.match(/\(/g) ?? []).length;
    const closeParens = (code.match(/\)/g) ?? []).length;
    if (openParens !== closeParens) {
      return { passed: false, issue: "Unbalanced parentheses in Python patch." };
    }
    return { passed: true };
  }

  // Track braces/parens/brackets outside quotes, comments, and simple regex literals.
  const stack: string[] = [];
  const pairs: Record<string, string> = { "(": ")", "[": "]", "{": "}" };
  let quote: "'" | '"' | "`" | null = null;
  let inLineComment = false;
  let inRegex = false;
  let inCharClass = false;

  for (let i = 0; i < code.length; i++) {
    const ch = code[i];
    const next = code[i + 1];
    const prev = code[i - 1];

    if (inLineComment) {
      if (ch === "\n") inLineComment = false;
      continue;
    }

    if (inRegex) {
      if (ch === "\n") {
        inRegex = false;
        inCharClass = false;
      } else if (prev !== "\\") {
        if (ch === "[") inCharClass = true;
        else if (ch === "]") inCharClass = false;
        else if (ch === "/" && !inCharClass) inRegex = false;
      }
      continue;
    }

    if (quote) {
      if (ch === quote && prev !== "\\") quote = null;
      continue;
    }

    if (ch === "/" && next === "/") {
      inLineComment = true;
      continue;
    }

    if (ch === "/" && next !== "*" && next !== "/") {
      const lookback = code.slice(Math.max(0, i - 16), i).trimEnd();
      const lastChar = lookback.at(-1) ?? "";
      if (/[=(,:!&|?[{;^~+-]/.test(lastChar) || lookback === "") {
        inRegex = true;
        continue;
      }
    }

    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
      continue;
    }

    if (ch in pairs) {
      stack.push(pairs[ch]);
    } else if (ch === ")" || ch === "]" || ch === "}") {
      const expected = stack.pop();
      if (expected !== ch) {
        return {
          passed: false,
          issue: `Mismatched delimiter '${ch}' detected in patched code.`,
        };
      }
    }
  }

  if (quote !== null) {
    return { passed: false, issue: "Unclosed string literal detected in patch." };
  }
  if (stack.length > 0) {
    return { passed: false, issue: "Unclosed brace/bracket detected in patch." };
  }

  return { passed: true };
}
