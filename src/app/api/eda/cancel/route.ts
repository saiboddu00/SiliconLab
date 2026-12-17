import { NextRequest, NextResponse } from "next/server";
import { authorizeEdaExecution, getEdaBackendUrl, getEdaWorkerHeaders } from "@/lib/eda-client";

export async function POST(req: NextRequest) {
  const authz = await authorizeEdaExecution();
  if (!authz.allowed) {
    return NextResponse.json({ cancelled: false, error: authz.reason }, { status: authz.status });
  }

  let body: { jobId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ cancelled: false, error: "Invalid JSON" }, { status: 400 });
  }

  const jobId = String(body.jobId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  if (!jobId) {
    return NextResponse.json({ cancelled: false, error: "Missing jobId" }, { status: 400 });
  }

  const backendUrl = getEdaBackendUrl();
  if (!backendUrl) {
    return NextResponse.json({ cancelled: false, message: "No backend configured" });
  }

  try {
    const res = await fetch(`${backendUrl}/api/v1/cancel/${encodeURIComponent(jobId)}`, {
      method: "POST",
      headers: getEdaWorkerHeaders(),
      signal: AbortSignal.timeout(4000),
    });
    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ cancelled: false });
  }
}
