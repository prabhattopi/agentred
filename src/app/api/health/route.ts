import { NextResponse } from "next/server";
import { getAvailableProviders } from "@/lib/env";

/**
 * Public health & provider-chain check (never exposes actual secret values).
 */
export function GET() {
  return NextResponse.json({
    status: "ok",
    service: "agentred",
    version: "0.1.0",
    providers: getAvailableProviders(),
    timestamp: new Date().toISOString(),
  });
}
