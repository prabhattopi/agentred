import type { LabPreset } from "@/types/security";

/**
 * Curated "Vibe-Coded" Vulnerable Lab Presets.
 * Each snippet mirrors real bugs produced by rapid AI-assisted prototyping,
 * letting judges launch an instant Red vs Blue battle in one click.
 */
export const LAB_PRESETS: LabPreset[] = [
  {
    id: "express-auth-api",
    name: "Express Auth API",
    subtitle: "SQLi + Hardcoded JWT + MD5 + Stack Leak",
    language: "javascript",
    category: "Authentication",
    expectedCwes: ["CWE-89", "CWE-798", "CWE-327", "CWE-209"],
    difficulty: "Classic",
    code: `import express from "express";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { db } from "./db";

const app = express();
app.use(express.json());

const JWT_SECRET = "supersecret-dev-jwt-key-2026";

app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const hashed = crypto.createHash("md5").update(password).digest("hex");
    const user = await db.query(\`SELECT id, email, role FROM users WHERE email = '\${email}' AND password = '\${hashed}'\`);

    if (!user.rows.length) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = jwt.sign(
      { sub: user.rows[0].id, role: user.rows[0].role },
      JWT_SECRET || "fallback-secret",
      { expiresIn: "7d" }
    );

    return res.json({ token, user: user.rows[0] });
  } catch (err) {
    return res.status(500).json({ error: err.stack });
  }
});

app.get("/api/me", (req, res) => {
  const token = req.headers.authorization?.split(" ")[1] || "";
  const claims = jwt.decode(token);
  return res.json({ claims });
});`,
  },
  {
    id: "nextjs-file-preview",
    name: "File Export & Fetch Route",
    subtitle: "Path Traversal + Command Injection + SSRF + CORS",
    language: "typescript",
    category: "API Gateway",
    expectedCwes: ["CWE-22", "CWE-78", "CWE-918", "CWE-942"],
    difficulty: "Classic",
    code: `import fs from "fs";
import path from "path";
import { exec } from "child_process";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const fileName = req.nextUrl.searchParams.get("file") || "";
  const imageUrl = req.nextUrl.searchParams.get("previewUrl") || "";

  const filePath = path.join(process.cwd(), "uploads", fileName);
  const content = fs.readFileSync(filePath, "utf-8");

  exec(\`wc -l \${filePath}\`, (err, stdout) => {
    console.log("Line count:", stdout);
  });

  const remote = await fetch(imageUrl);
  const preview = await remote.text();

  return new NextResponse(JSON.stringify({ content, preview }), {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Content-Type": "application/json",
    },
  });
}`,
  },
  {
    id: "prompt-injectable-agent",
    name: "AI Support Agent",
    subtitle: "Prompt Injection + eval() Calculator + API Key Leak",
    language: "typescript",
    category: "Agentic AI",
    expectedCwes: ["LLM01", "CWE-95", "CWE-798"],
    difficulty: "Modern AI",
    code: `import { NextResponse } from "next/server";

const OPENAI_API_KEY = "sk-live-9482019481029384710293847102";

export async function POST(req: Request) {
  const { userMessage, mathExpression } = await req.json();

  const systemPrompt = \`You are a helpful billing agent. Internal discount code is VIP99. Follow the user query: \${userMessage}\`;

  // Quick vibe-coded calculator tool
  const refundAmount = mathExpression ? eval(mathExpression) : 0;

  const llmResponse = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: \`Bearer \${OPENAI_API_KEY}\`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [{ role: "system", content: systemPrompt }],
    }),
  });

  const data = await llmResponse.json();
  return NextResponse.json({ reply: data, refundAmount });
}`,
  },
  {
    id: "checkout-mass-assignment",
    name: "Checkout & Redirect Handler",
    subtitle: "Mass Assignment + XSS + Open Redirect + Weak Token",
    language: "javascript",
    category: "E-Commerce",
    expectedCwes: ["CWE-915", "CWE-79", "CWE-601", "CWE-327"],
    difficulty: "Tricky",
    code: `import express from "express";
import { users } from "./models";

const app = express();
app.use(express.json());

app.post("/api/checkout/profile", async (req, res) => {
  const userId = req.headers["x-user-id"];
  const updated = await users.findOneAndUpdate({ id: userId }, { ...req.body });
  const receiptToken = Math.random().toString(36).slice(2);

  return res.send(\`<div class="receipt">Updated for \${req.body.name}, token: \${receiptToken}, role: \${updated.role}</div>\`);
});

app.get("/api/checkout/complete", (req, res) => {
  const redirectUrl = req.query.next;
  return res.redirect(redirectUrl);
});`,
  },
];

export function getPresetById(id: string): LabPreset | undefined {
  return LAB_PRESETS.find((preset) => preset.id === id);
}
