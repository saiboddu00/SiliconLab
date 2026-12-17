import { NextRequest, NextResponse } from "next/server";
import { authorizeEdaExecution, getEdaBackendUrl, getEdaWorkerHeaders } from "@/lib/eda-client";

export async function POST(req: NextRequest) {
  let body: { language?: string; code?: string; filename?: string; jobId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ executedByBackend: false, message: "Invalid JSON payload." }, { status: 400 });
  }

  const language = String(body.language || "");
  const code = String(body.code || "");
  if (!language || !code || code.length > 100_000) {
    return NextResponse.json({ executedByBackend: false, message: "Language and bounded source code (<=100KB) required." }, { status: 400 });
  }

  const authz = await authorizeEdaExecution(language);
  if (!authz.allowed) {
    return NextResponse.json(
      { executedByBackend: false, engine: "Policy Guard", message: authz.reason },
      { status: authz.status }
    );
  }

  const backendUrl = getEdaBackendUrl();
  if (!backendUrl) {
    return NextResponse.json({
      executedByBackend: false,
      engine: "No External EDA Worker Configured",
      message: `Isolated execution worker for '${language}' is not connected. Configure EDA_BACKEND_URL to enable sandboxed ${language} execution.`,
    });
  }

  try {
    const res = await fetch(`${backendUrl}/api/v1/execute`, {
      method: "POST",
      headers: getEdaWorkerHeaders(),
      body: JSON.stringify({
        language,
        code,
        filename: body.filename || "design",
        ...(body.jobId ? { job_id: String(body.jobId).slice(0, 64) } : {}),
      }),
      signal: AbortSignal.timeout(25000),
    });
    const data = await res.json();
    return NextResponse.json({ executedByBackend: true, ...data }, { status: res.status });
  } catch (err) {
    return NextResponse.json({
      executedByBackend: false,
      engine: "Backend Timeout/Unreachable",
      message: `EDA backend unreachable: ${err instanceof Error ? err.message : String(err)}`,
    });
  }
}
