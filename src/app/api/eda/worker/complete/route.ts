import { NextRequest, NextResponse } from "next/server";
import { completeQueuedJob, verifyWorkerBridgeToken } from "@/lib/worker-queue";

export async function POST(req: NextRequest) {
  const tokenRes = verifyWorkerBridgeToken(req.headers.get("x-worker-token"));
  if (!tokenRes.valid) {
    return NextResponse.json({ error: tokenRes.detail }, { status: tokenRes.status });
  }

  let body: { jobId?: string; status?: "completed" | "failed"; result?: Record<string, unknown>; error?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body.jobId) {
    return NextResponse.json({ error: "Missing jobId" }, { status: 400 });
  }

  const accepted = completeQueuedJob({
    jobId: String(body.jobId),
    status: body.status === "completed" ? "completed" : "failed",
    result: body.result,
    error: body.error,
  });

  return NextResponse.json({ accepted });
}
