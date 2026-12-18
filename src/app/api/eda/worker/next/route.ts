import { NextRequest, NextResponse } from "next/server";
import { claimNextPendingJob, verifyWorkerBridgeToken } from "@/lib/worker-queue";

export async function GET(req: NextRequest) {
  const tokenRes = verifyWorkerBridgeToken(req.headers.get("x-worker-token"));
  if (!tokenRes.valid) {
    return NextResponse.json({ error: tokenRes.detail }, { status: tokenRes.status });
  }

  const workerId = req.headers.get("x-worker-id") || "local-pc-docker";
  const claimed = claimNextPendingJob(workerId);
  return NextResponse.json(claimed);
}
