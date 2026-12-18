import { NextRequest, NextResponse } from "next/server";
import { parseOpenStaReport } from "@/engines/def-parser";
import { authorizeEdaExecution, dispatchToEdaWorker } from "@/lib/eda-client";

export interface OpenStaClockResult {
  name: string;
  periodNs: number;
  riseEdgeNs: number;
  fallEdgeNs: number;
  frequencyMHz: number;
  dutyCyclePct: number;
  sourcePorts: string[];
}

export async function POST(req: NextRequest) {
  let body: { verilog?: string; sdc?: string; topModule?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ realOpenStaUsed: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const verilog = String(body.verilog || "");
  const sdc = String(body.sdc || "");
  const topModule = String(body.topModule || "counter_4bit");
  if (!verilog.trim() || sdc.length > 100_000) {
    return NextResponse.json({ realOpenStaUsed: false, error: "Hardware design and bounded SDC required." }, { status: 400 });
  }

  const authz = await authorizeEdaExecution("validated-sdc");
  if (!authz.allowed) {
    return NextResponse.json(
      {
        realOpenStaUsed: false,
        backendOffline: true,
        engine: "Browser Educational SDC Analyzer",
        message: authz.reason,
      },
      { status: authz.status }
    );
  }

  const workerRes = await dispatchToEdaWorker({
    kind: "sdc-sta",
    userId: authz.userId || "local-guest",
    authBackend: authz.authBackend,
    supabase: authz.supabase,
    auditSummary: `sdc-sta: ${topModule}`,
    payload: { verilog, sdc, top_module: topModule },
    timeoutMs: 45_000,
    signal: req.signal,
  });

  if (!workerRes.workerOnline || !workerRes.data) {
    return NextResponse.json({
      realOpenStaUsed: false,
      backendOffline: true,
      timedOut: workerRes.status === 504,
      engine: "Browser Educational SDC Analyzer",
      message: workerRes.error || "OpenSTA worker offline or unreachable.",
    });
  }

  if (!workerRes.ok) {
    return NextResponse.json({
      realOpenStaUsed: false,
      backendOffline: workerRes.status >= 500,
      engine: "Browser Educational SDC Analyzer",
      message: workerRes.error || `OpenSTA worker returned HTTP ${workerRes.status}.`,
    });
  }

  const data = workerRes.data;
  const combined = `${String(data.stdout || "")}\n${String(data.stderr || "")}`;
  const parsedSta = parseOpenStaReport(combined);

  return NextResponse.json({
    realOpenStaUsed: Boolean(data.success),
    workerReached: true,
    success: Boolean(data.success),
    syntaxValid: data.syntaxValid !== undefined ? Boolean(data.syntaxValid) : Boolean(data.success),
    designValid: data.designValid !== undefined ? Boolean(data.designValid) : Boolean(data.success),
    securityRejected: Boolean(data.securityRejected),
    timedOut: Boolean(data.timedOut),
    engine: (data.engine as string) || "Real OpenSTA (OpenROAD, Nangate45 PDK)",
    topModule: (data.topModule as string) || topModule,
    designPorts: Array.isArray(data.designPorts) ? data.designPorts : [],
    effectiveClocks: Array.isArray(data.effectiveClocks) ? (data.effectiveClocks as OpenStaClockResult[]) : [],
    openstaErrors: Array.isArray(data.openstaErrors) ? data.openstaErrors : [],
    openstaWarnings: Array.isArray(data.openstaWarnings) ? data.openstaWarnings : [],
    durationMs: typeof data.durationMs === "number" ? data.durationMs : undefined,
    error: data.error,
    stdout: (data.stdout as string) || "",
    stderr: (data.stderr as string) || "",
    parsedSta,
  });
}
