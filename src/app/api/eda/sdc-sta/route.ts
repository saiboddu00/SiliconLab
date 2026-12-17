import { NextRequest, NextResponse } from "next/server";
import { parseOpenStaReport } from "@/engines/def-parser";
import { authorizeEdaExecution, getEdaBackendUrl, getEdaWorkerHeaders } from "@/lib/eda-client";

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

  const authz = await authorizeEdaExecution("sdc");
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

  const backendUrl = getEdaBackendUrl();
  if (!backendUrl) {
    return NextResponse.json({
      realOpenStaUsed: false,
      backendOffline: true,
      engine: "Browser Educational SDC Analyzer",
      message: "EDA_BACKEND_URL is not configured; backend is offline.",
    });
  }

  try {
    const timeoutSig = AbortSignal.timeout(45000);
    const combinedSig =
      typeof AbortSignal.any === "function" ? AbortSignal.any([req.signal, timeoutSig]) : timeoutSig;

    const res = await fetch(`${backendUrl}/api/v1/sdc-sta`, {
      method: "POST",
      headers: getEdaWorkerHeaders(),
      body: JSON.stringify({ verilog, sdc, top_module: topModule }),
      signal: combinedSig,
    });

    if (!res.ok) {
      return NextResponse.json({
        realOpenStaUsed: false,
        backendOffline: res.status >= 500,
        engine: "Browser Educational SDC Analyzer",
        message: `OpenSTA worker returned HTTP ${res.status}.`,
      });
    }

    const data = await res.json();
    const combined = `${data.stdout || ""}\n${data.stderr || ""}`;
    const parsedSta = parseOpenStaReport(combined);

    return NextResponse.json({
      realOpenStaUsed: Boolean(data.success),
      workerReached: true,
      success: Boolean(data.success),
      syntaxValid: data.syntaxValid !== undefined ? Boolean(data.syntaxValid) : Boolean(data.success),
      designValid: data.designValid !== undefined ? Boolean(data.designValid) : Boolean(data.success),
      securityRejected: Boolean(data.securityRejected),
      timedOut: Boolean(data.timedOut),
      engine: data.engine || "Real OpenSTA (OpenROAD, Nangate45 PDK)",
      topModule: data.topModule || topModule,
      designPorts: Array.isArray(data.designPorts) ? data.designPorts : [],
      effectiveClocks: Array.isArray(data.effectiveClocks) ? (data.effectiveClocks as OpenStaClockResult[]) : [],
      openstaErrors: Array.isArray(data.openstaErrors) ? data.openstaErrors : [],
      openstaWarnings: Array.isArray(data.openstaWarnings) ? data.openstaWarnings : [],
      durationMs: typeof data.durationMs === "number" ? data.durationMs : undefined,
      error: data.error,
      stdout: data.stdout || "",
      stderr: data.stderr || "",
      parsedSta,
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "TimeoutError";
    return NextResponse.json({
      realOpenStaUsed: false,
      backendOffline: !isTimeout,
      timedOut: isTimeout,
      engine: "Browser Educational SDC Analyzer",
      message: isTimeout
        ? "OpenSTA worker execution timed out after 45 seconds."
        : `OpenSTA worker offline or unreachable: ${err instanceof Error ? err.message : String(err)}`,
    });
  }
}
