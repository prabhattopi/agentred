import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AgentRed — Multi-Agent Security Gym for Vibe-Coded Apps",
  description:
    "Red Agent attacks, Blue Agent patches, Verifier Agent proves the fix. Built for ForgeHacks December 2026.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-full bg-[#07090e] text-slate-100 flex flex-col font-sans selection:bg-rose-500/30 selection:text-rose-100">
        {children}
      </body>
    </html>
  );
}
