import { NextResponse } from "next/server";
import { getEdaBackendUrl } from "@/lib/eda-client";
import { getPollerInfo } from "@/lib/worker-queue";

const g = globalThis as unknown as {
  __siliconlabStatusCache?: { at: number; payload: Record<string, unknown> };
};

export async function GET() {
  const backendUrl = getEdaBackendUrl();
  const poller = getPollerInfo();
  const requireAuth = process.env.EDA_REQUIRE_AUTH === "true";
  const requireAllowlist = process.env.EDA_REQUIRE_ALLOWLIST === "true";
  const allowedEmailsConfigured = Boolean((process.env.EDA_ALLOWED_EMAILS || "").trim());
  const unsafeLangsDisabled = process.env.EDA_ALLOW_PLAYGROUND_UNSAFE_LANGS !== "true";

  const cached = g.__siliconlabStatusCache;
  if (cached && Date.now() - cached.at < 4000) {
    return NextResponse.json(cached.payload);
  }

  if (backendUrl) {
    try {
      const res = await fetch(`${backendUrl}/health`, {
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const payload = {
        connected: true,
        configured: true,
        mode: "direct-loopback",
        requireAuth,
        requireAllowlist,
        allowedEmailsConfigured,
        unsafeLangsDisabled,
        backend: data,
        message: "EDA Backend Connected (Isolated Docker Sandbox on 127.0.0.1).",
      };
      g.__siliconlabStatusCache = { at: Date.now(), payload };
      return NextResponse.json(payload);
    } catch {
      // Fall through to check poller or report offline
    }
  }

  if (poller.online) {
    const payload = {
      connected: true,
      configured: true,
      mode: "outbound-poller",
      requireAuth,
      requireAllowlist,
      allowedEmailsConfigured,
      unsafeLangsDisabled,
      poller,
      message: "EDA Backend Connected via Outbound PC Docker Poller.",
    };
    g.__siliconlabStatusCache = { at: Date.now(), payload };
    return NextResponse.json(payload);
  }

  return NextResponse.json({
    connected: false,
    configured: Boolean(backendUrl),
    mode: "offline",
    requireAuth,
    requireAllowlist,
    allowedEmailsConfigured,
    unsafeLangsDisabled,
    poller,
    message:
      "Local Docker EDA worker is offline. Learning Academy, Engineering Calculators, Account Login, Saved Projects, Browser Verilog, SDC Parser, and Pyodide Python remain active.",
  });
}
