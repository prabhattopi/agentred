import type { Severity, SupportedLanguage } from "@/types/security";

export interface ScannerRule {
  id: string;
  title: string;
  severity: Severity;
  cwe: string;
  owasp: string;
  weight: number;
  languages: SupportedLanguage[];
  /** Tested line-by-line against non-comment source code. */
  linePattern?: RegExp;
  /** Optional guard: if the line matches this safe pattern, skip the finding. */
  safeGuard?: RegExp;
  description: string;
  fixHint: string;
}

const JS_TS: SupportedLanguage[] = ["typescript", "javascript", "unknown"];
const PY: SupportedLanguage[] = ["python", "unknown"];
const ALL: SupportedLanguage[] = ["typescript", "javascript", "python", "unknown"];

/**
 * Curated deterministic SAST ruleset mapped to CWE & OWASP Top 10 / LLM Top 10.
 *
 * Why pair deterministic rules with LLM agents?
 * - LLMs can miss subtle patterns or hallucinate "clean" scores.
 * - Deterministic rules give reproducible, verifiable Before -> After proof!
 */
export const SECURITY_RULES: ScannerRule[] = [
  // 1. SQL Injection (CWE-89)
  {
    id: "sql-injection-interp",
    title: "SQL Injection via Dynamic Query Interpolation",
    severity: "critical",
    cwe: "CWE-89",
    owasp: "A03:2021 Injection",
    weight: 30,
    languages: ALL,
    linePattern:
      /\b(query|execute|execQuery|raw)\s*\(\s*(?:`[^`]*\$\{[^}]+\}[^`]*`|f["'][^"']*\{[^}]+\}[^"']*["']|["'](?:SELECT|INSERT|UPDATE|DELETE)\b[^"']*["']\s*\+)/i,
    safeGuard: /\$\d|\?\s*,|\?\)|parameterized/i,
    description:
      "User-controlled input is concatenated or interpolated directly into a SQL statement, allowing attackers to manipulate query logic or dump database tables.",
    fixHint:
      "Use parameterized queries / prepared statements (e.g., `db.query('SELECT * FROM users WHERE email = $1', [email])`) or an ORM query builder.",
  },
  // 2. OS Command Injection (CWE-78)
  {
    id: "command-injection",
    title: "OS Command Injection Risk",
    severity: "critical",
    cwe: "CWE-78",
    owasp: "A03:2021 Injection",
    weight: 32,
    languages: ALL,
    linePattern:
      /\b(?:exec|execSync)\s*\(\s*(?:`[^`]*\$\{|["'][^"']*["']\s*\+|[^,)]+\+)|\bos\.system\s*\(\s*(?:f["']|[^)]+\+)|\bsubprocess\.(?:run|Popen|call)\s*\([^)]*shell\s*=\s*True/i,
    description:
      "A shell command is built dynamically or executed with `shell=True`, letting attackers inject shell metacharacters (`;`, `&&`, `|`) for remote code execution.",
    fixHint:
      "Use `execFile` / `spawn` with an argument array and `shell: false`, and strictly allowlist permitted command arguments.",
  },
  // 3. Unsafe Dynamic Code Execution (CWE-95)
  {
    id: "unsafe-eval",
    title: "Unsafe Dynamic Code Execution (eval / Function)",
    severity: "critical",
    cwe: "CWE-95",
    owasp: "A03:2021 Injection",
    weight: 30,
    languages: ALL,
    linePattern: /(?:^|[^\w.])eval\s*\(|new\s+Function\s*\(/,
    safeGuard: /re\.compile|RegExp|router\.|statement\./i,
    description:
      "Executing arbitrary strings via `eval()` or `new Function()` gives attackers full code execution in the server or browser runtime.",
    fixHint:
      "Replace dynamic execution with a safe expression parser (e.g., `mathjs` / allowlisted AST evaluator) or explicit switch/map dispatch.",
  },
  // 4. Hardcoded Secrets / API Keys (CWE-798)
  {
    id: "hardcoded-secret",
    title: "Hardcoded Secret, Token, or API Key",
    severity: "critical",
    cwe: "CWE-798",
    owasp: "A07:2021 Auth Failures",
    weight: 28,
    languages: ALL,
    linePattern:
      /(?:sk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{16,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20,}|(?:JWT_SECRET|API_KEY|SECRET_KEY|DB_PASSWORD|OPENAI_API_KEY|STRIPE_SECRET)\s*[:=]\s*["'`][^"'`\s]{6,}["'`]|\|\|\s*["'`](?:dev-secret|supersecret|secret|fallback-secret|changeme|123456)[^"'`]*["'`])/i,
    safeGuard: /process\.env\.|os\.environ|getenv\(|your[_-]|example|placeholder|<[^>]+>/i,
    description:
      "Credentials or weak fallback signing secrets are hardcoded directly in source code and can be extracted from Git history or client bundles.",
    fixHint:
      "Load secrets strictly from environment variables (`process.env.*` / `os.getenv`), validate them at startup, and fail closed if missing.",
  },
  // 5. Path Traversal (CWE-22)
  {
    id: "path-traversal",
    title: "Path Traversal via Unvalidated File Path",
    severity: "high",
    cwe: "CWE-22",
    owasp: "A01:2021 Broken Access Control",
    weight: 24,
    languages: ALL,
    linePattern:
      /(?:path\.join|path\.resolve|readFile|readFileSync|createReadStream|sendFile|\bopen)\s*\((?:[^()]|\([^)]*\))*(?:req\.(?:query|params|body)|fileName|filename|filePath|userPath|template)\b/i,
    safeGuard: /path\.basename|startsWith\s*\(\s*SAFE_ROOT|SAFE_DIR|allowedFiles/i,
    description:
      "Untrusted user input reaches a filesystem API without canonical path boundary checks, enabling `../../etc/passwd` or `.env` file disclosure.",
    fixHint:
      "Strip directory components with `path.basename()`, resolve the canonical path, and verify `resolved.startsWith(BASE_DIR + path.sep)` before reading.",
  },
  // 6. Server-Side Request Forgery / SSRF (CWE-918)
  {
    id: "ssrf-fetch",
    title: "Server-Side Request Forgery (SSRF)",
    severity: "high",
    cwe: "CWE-918",
    owasp: "A10:2021 SSRF",
    weight: 24,
    languages: ALL,
    linePattern:
      /\b(?:fetch|axios\.get|axios\.post|requests\.get|requests\.post|http\.get)\s*\(\s*(?:req\.(?:query|params|body)\.\w+|targetUrl|webhookUrl|imageUrl|url\b)/i,
    safeGuard: /isAllowedHost|ALLOWED_HOSTS|validateSafeUrl|new URL\(/i,
    description:
      "The server fetches a user-supplied URL without host/protocol allowlisting, allowing access to internal metadata services (`169.254.169.254`) or localhost admin ports.",
    fixHint:
      "Parse with `new URL()`, allow only `https:`, block private/loopback IP ranges, and check the hostname against an explicit allowlist.",
  },
  // 7. Cross-Site Scripting / XSS (CWE-79)
  {
    id: "xss-sink",
    title: "Cross-Site Scripting (XSS) HTML Sink",
    severity: "high",
    cwe: "CWE-79",
    owasp: "A03:2021 Injection",
    weight: 22,
    languages: JS_TS,
    linePattern:
      /dangerouslySetInnerHTML|\.innerHTML\s*=|document\.write\s*\(|res\.send\s*\(\s*`[^`]*<[^`]*\$\{/i,
    safeGuard: /DOMPurify\.sanitize|escapeHtml/i,
    description:
      "Unescaped user data is rendered directly as raw HTML, letting attackers inject executable JavaScript to steal sessions or perform actions as the victim.",
    fixHint:
      "Avoid raw HTML injection (let React escape text naturally), or sanitize HTML strictly with `DOMPurify.sanitize()` / `escapeHtml()` before rendering.",
  },
  // 8. LLM01 Prompt Injection Sink
  {
    id: "llm-prompt-injection",
    title: "Direct Prompt Injection Sink in System Prompt",
    severity: "high",
    cwe: "LLM01",
    owasp: "OWASP LLM01:2025 Prompt Injection",
    weight: 24,
    languages: ALL,
    linePattern:
      /(?:systemPrompt|system_prompt|instructions|role\s*:\s*["']system["'][\s\S]{0,80}content\s*:).*(?:\$\{|["']\s*\+|f["'][^"']*\{)/i,
    safeGuard: /sanitizeUserInput|delimit|separate role|xmlTag/i,
    description:
      "Untrusted user text is interpolated directly into the LLM's system instructions, letting attackers override guardrails, leak internal secrets, or hijack tool calls.",
    fixHint:
      "Never interpolate user input into the `system` role. Keep system instructions static and pass untrusted input strictly as a delimited `user` message.",
  },
  // 9. Weak Cryptography / Password Hashing (CWE-327)
  {
    id: "weak-crypto-hash",
    title: "Weak Hash Algorithm or Predictable Token (MD5 / SHA1 / Math.random)",
    severity: "medium",
    cwe: "CWE-327",
    owasp: "A02:2021 Crypto Failures",
    weight: 16,
    languages: ALL,
    linePattern:
      /createHash\s*\(\s*["'](?:md5|sha1)["']\)|hashlib\.(?:md5|sha1)\s*\(|Math\.random\s*\(\)\s*\.\s*toString\s*\(\s*36\s*\)/i,
    description:
      "MD5, SHA-1, and `Math.random()` are cryptographically weak and unsuitable for password hashing, CSRF tokens, reset links, or session IDs.",
    fixHint:
      "Use `bcrypt` / `argon2` / `crypto.scrypt` for passwords, and `crypto.randomBytes(32).toString('hex')` or `crypto.randomUUID()` for tokens.",
  },
  // 10. Weak JWT Verification (CWE-306 / CWE-347)
  {
    id: "weak-jwt-verify",
    title: "Insecure JWT Handling (decode without verify / none algorithm)",
    severity: "high",
    cwe: "CWE-347",
    owasp: "A07:2021 Auth Failures",
    weight: 22,
    languages: JS_TS,
    linePattern:
      /jwt\.decode\s*\(|ignoreExpiration\s*:\s*true|algorithms\s*:\s*\[\s*["']none["']/i,
    description:
      "Decoding a JWT without verifying its signature/expiration allows anyone to forge admin claims with a modified base64 payload.",
    fixHint:
      "Always call `jwt.verify(token, secret, { algorithms: ['HS256'] })` with a strong env secret and never disable expiration checks.",
  },
  // 11. Mass Assignment / Unfiltered Body Spread (CWE-915)
  {
    id: "mass-assignment",
    title: "Mass Assignment via Unfiltered Request Body",
    severity: "high",
    cwe: "CWE-915",
    owasp: "A04:2021 Insecure Design",
    weight: 20,
    languages: JS_TS,
    linePattern:
      /\b(?:update|create|findOneAndUpdate|updateOne|insert)\s*\([^)]*(?:req\.body\b|\{\s*\.\.\.req\.body)|Object\.assign\s*\([^,]+,\s*req\.body\b/i,
    safeGuard: /zod|safeData|parsed\.data|pick\(/i,
    description:
      "Passing the raw `req.body` directly into a database update/create lets attackers inject privileged fields like `role: 'admin'`, `isPaid: true`, or `credits: 99999`.",
    fixHint:
      "Validate and explicitly pick allowlisted fields (e.g., via Zod `schema.parse(req.body)`) before writing to the database.",
  },
  // 12. Permissive CORS (CWE-942)
  {
    id: "permissive-cors",
    title: "Overly Permissive CORS Wildcard",
    severity: "medium",
    cwe: "CWE-942",
    owasp: "A05:2021 Security Misconfiguration",
    weight: 12,
    languages: JS_TS,
    linePattern:
      /Access-Control-Allow-Origin["']?\s*[:=,]\s*["']\*["']|origin\s*:\s*["']\*["']|cors\s*\(\s*\)/i,
    description:
      "Wildcard CORS (`*`) allows any malicious website to invoke your API endpoint from a victim's browser.",
    fixHint:
      "Restrict `Access-Control-Allow-Origin` / `cors({ origin })` to an explicit list of trusted frontend origins.",
  },
  // 13. Open Redirect (CWE-601)
  {
    id: "open-redirect",
    title: "Unvalidated Open Redirect",
    severity: "medium",
    cwe: "CWE-601",
    owasp: "A01:2021 Broken Access Control",
    weight: 14,
    languages: JS_TS,
    linePattern:
      /res\.redirect\s*\(\s*(?:req\.(?:query|params|body)\.\w+|nextUrl|redirectUrl|returnTo)\b|NextResponse\.redirect\s*\(\s*(?:req\.nextUrl\.searchParams|nextUrl|redirectUrl)/i,
    safeGuard: /isSafeRelativePath|ALLOWED_REDIRECT|startsWith\s*\(\s*["']\/["']\)/i,
    description:
      "Redirecting users directly to an unvalidated query parameter lets attackers craft phishing links hosted on your trusted domain.",
    fixHint:
      "Allow only relative paths starting with a single `/` (and not `//`) or validate hostnames against an explicit allowlist.",
  },
  // 14. Internal Error / Stack Trace Exposure (CWE-209)
  {
    id: "stack-trace-leak",
    title: "Internal Stack Trace Exposed to Client",
    severity: "medium",
    cwe: "CWE-209",
    owasp: "A05:2021 Security Misconfiguration",
    weight: 10,
    languages: ALL,
    linePattern: /(?:res\.status\([^)]*\)\.(?:json|send)|NextResponse\.json)\s*\([^)]*(?:err\.stack|error\.stack)/i,
    description:
      "Returning raw stack traces reveals file paths, library versions, and database internals that accelerate attacker reconnaissance.",
    fixHint:
      "Log the detailed error server-side and return a generic message (e.g., `{ error: 'Internal server error' }`) to the client.",
  },
  // 15. Python pickle / yaml.load unsafe deserialization (CWE-502)
  {
    id: "unsafe-deserialization-py",
    title: "Unsafe Deserialization (pickle / yaml.load)",
    severity: "critical",
    cwe: "CWE-502",
    owasp: "A08:2021 Integrity Failures",
    weight: 28,
    languages: PY,
    linePattern: /\b(?:pickle\.loads?|yaml\.load\s*\([^)]*(?!Loader\s*=\s*yaml\.SafeLoader))\b/i,
    description:
      "Deserializing untrusted data with `pickle.loads` or unsafe `yaml.load` allows arbitrary Python code execution.",
    fixHint:
      "Use `json.loads()` for untrusted data or `yaml.safe_load()` when parsing YAML.",
  },
];
