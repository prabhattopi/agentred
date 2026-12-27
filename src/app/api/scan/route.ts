import { NextResponse } from "next/server";
import { z } from "zod";
import { scanCode } from "@/lib/scanner/engine";

/**
 * Input validation contract for POST /api/scan.
 * Limits code length to 50 KB to guard against accidental huge payloads / DoS.
 */
const scanRequestSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Please paste or select source code to scan.")
    .max(50_000, "Source code exceeds the 50 KB limit."),
  language: z
    .enum(["typescript", "javascript", "python", "unknown"])
    .optional(),
});

export async function POST(req: Request) {
  try {
    const body: unknown = await req.json();
    const parsed = scanRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid scan request",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const report = scanCode(parsed.data.code, parsed.data.language);
    return NextResponse.json(report, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Unable to parse JSON request body." },
      { status: 400 }
    );
  }
}
