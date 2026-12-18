import { NextRequest, NextResponse } from "next/server";
import {
  authorizeEdaExecution,
  getEdaBackendUrl,
  getEdaWorkerHeaders,
  getValidWorkerToken,
  verifyJobOwnership,
} from "@/lib/eda-client";
import { cancelQueuedJob } from "@/lib/worker-queue";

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

  const requesterId = authz.userId || "local-guest";
  const ownerCheck = verifyJobOwnership(jobId, requesterId);
  if (!ownerCheck.allowed) {
    return NextResponse.json(
      { cancelled: false, error: "Forbidden: cannot cancel another user's EDA job." },
      { status: 403 }
    );
  }

  if (authz.authBackend === "supabase" && authz.supabase) {
    try {
      await authz.supabase
        .from("eda_jobs")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", jobId)
        .eq("user_id", requesterId);
    } catch {
      // ignore if eda_jobs table not yet initialized
    }
  }

  const qRes = cancelQueuedJob(jobId, requesterId);
  if (qRes.forbidden) {
    return NextResponse.json(
      { cancelled: false, error: "Forbidden: cannot cancel another user's queued EDA job." },
      { status: 403 }
    );
  }

  const backendUrl = getEdaBackendUrl();
  if (!backendUrl) {
    return NextResponse.json({ cancelled: qRes.cancelled, message: qRes.cancelled ? "Queued job cancelled" : "No direct backend configured" });
  }

  if (!getValidWorkerToken()) {
    return NextResponse.json({ cancelled: false, error: "Worker token missing; failing closed." }, { status: 503 });
  }

  try {
    const res = await fetch(`${backendUrl}/api/v1/cancel/${encodeURIComponent(jobId)}`, {
      method: "POST",
      headers: getEdaWorkerHeaders(requesterId),
      signal: AbortSignal.timeout(4000),
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json({ cancelled: qRes.cancelled });
  }
}
