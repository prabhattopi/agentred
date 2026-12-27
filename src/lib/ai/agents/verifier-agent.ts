import { checkBasicSyntax, scanCode } from "@/lib/scanner/engine";
import type {
  BlueAgentOutput,
  ScanReport,
  VerifierOutput,
} from "@/types/security";

/**
 * Independent Verifier Agent (Judge).
 *
 * Unlike typical single-LLM wrappers that ask an AI "is your own fix safe?",
 * AgentRed re-runs the deterministic CWE/OWASP scanner + syntax checker on
 * Blue Agent's patched code and proves the exact risk-score delta.
 */
export function runVerifierAgent(
  scanBefore: ScanReport,
  blue: BlueAgentOutput
): { scanAfter: ScanReport; verifier: VerifierOutput } {
  const scanAfter = scanCode(blue.patchedCode, scanBefore.language);
  const syntax = checkBasicSyntax(blue.patchedCode, scanBefore.language);

  const afterRuleIds = new Set(scanAfter.findings.map((f) => f.ruleId));
  const fixedFindingIds = scanBefore.findings
    .filter((f) => !afterRuleIds.has(f.ruleId))
    .map((f) => f.id);

  const beforeScore = scanBefore.riskScore;
  const afterScore = scanAfter.riskScore;
  const scoreDelta = beforeScore - afterScore;

  let verdict: VerifierOutput["verdict"] = "needs_review";
  if (syntax.passed && scanAfter.findings.length === 0) {
    verdict = "verified";
  } else if (syntax.passed && scoreDelta > 0) {
    verdict = "partial";
  }

  const summary = !syntax.passed
    ? `Patch failed structural syntax verification: ${syntax.issue}`
    : verdict === "verified"
      ? `Verified clean: all ${scanBefore.findings.length} finding(s) eliminated. Risk score dropped ${beforeScore} -> ${afterScore} (Grade ${scanBefore.securityGrade} -> ${scanAfter.securityGrade}) with passing syntax checks.`
      : verdict === "partial"
        ? `Partial mitigation: risk score dropped ${beforeScore} -> ${afterScore} (${scoreDelta} pts reduced). ${scanAfter.findings.length} finding(s) still need manual review.`
        : `Manual review required: ${scanAfter.findings.length} finding(s) remain after patching.`;

  const changeBullets =
    blue.changes.length > 0
      ? blue.changes
          .map((c) => `- **${c.title}**: ${c.rationale}`)
          .join("\n")
      : "- No code modifications required.";

  const remainingBullets =
    scanAfter.findings.length > 0
      ? scanAfter.findings
          .map((f) => `- [ ] \`${f.cwe}\` (Line ${f.line}): ${f.title}`)
          .join("\n")
      : "- All baseline findings resolved.";

  const prSummaryMarkdown = `## AgentRed Security Patch Summary

| Metric | Before | After |
| :--- | :---: | :---: |
| **Risk Score** | \`${beforeScore}/100\` | \`${afterScore}/100\` |
| **Security Grade** | **${scanBefore.securityGrade}** | **${scanAfter.securityGrade}** |
| **Findings** | ${scanBefore.findings.length} | ${scanAfter.findings.length} |
| **Syntax Check** | — | ${syntax.passed ? "PASS" : "FAIL"} |
| **Verdict** | — | \`${verdict.toUpperCase()}\` |

### Surgical Fixes Applied
${changeBullets}

### Remaining Review Items
${remainingBullets}

_Generated and re-verified by AgentRed (${blue.provider} / ${blue.model} + deterministic SAST engine)._`;

  return {
    scanAfter,
    verifier: {
      provider: "deterministic",
      model: "agentred-verifier-v1",
      verdict,
      beforeScore,
      afterScore,
      scoreDelta,
      fixedFindingIds,
      remainingFindings: scanAfter.findings,
      syntaxCheckPassed: syntax.passed,
      summary,
      prSummaryMarkdown,
    },
  };
}
