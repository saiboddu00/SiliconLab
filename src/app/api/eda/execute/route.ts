import { NextRequest, NextResponse } from "next/server";
import { authorizeEdaExecution, dispatchToEdaWorker } from "@/lib/eda-client";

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

  const res = await dispatchToEdaWorker({
    kind: "execute",
    userId: authz.userId || "local-guest",
    authBackend: authz.authBackend,
    supabase: authz.supabase,
    auditSummary: `${language}: ${String(body.filename || "design").slice(0, 64)}`,
    payload: {
      language,
      code,
      filename: body.filename || "design",
    },
    jobId: body.jobId,
    timeoutMs: 25_000,
    signal: req.signal,
  });

  if (!res.workerOnline) {
    return NextResponse.json({
      executedByBackend: false,
      engine: "EDA Worker Offline",
      message: res.error || "Docker EDA worker is currently offline.",
    });
  }

  return NextResponse.json(
    { executedByBackend: res.ok && !res.data?.securityRejected, ...(res.data || { error: res.error }) },
    { status: res.status }
  );
}
