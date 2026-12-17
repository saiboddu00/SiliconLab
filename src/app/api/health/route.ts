import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getEdaBackendUrl } from "@/lib/eda-client";

export async function GET() {
  let dbHealthy = false;
  try {
    const db = getDb();
    const row = db.prepare("SELECT 1 AS ok").get() as { ok: number } | undefined;
    dbHealthy = row?.ok === 1;
  } catch {
    dbHealthy = false;
  }

  return NextResponse.json(
    {
      status: dbHealthy ? "ok" : "degraded",
      service: "siliconlab-web",
      db: dbHealthy,
      edaConfigured: Boolean(getEdaBackendUrl()),
    },
    { status: dbHealthy ? 200 : 503 }
  );
}
