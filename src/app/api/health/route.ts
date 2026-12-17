import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getEdaBackendUrl } from "@/lib/eda-client";
import { probeSupabaseCapability } from "@/lib/supabase/server";

export async function GET() {
  let dbHealthy = false;
  try {
    const db = getDb();
    const row = db.prepare("SELECT 1 AS ok").get() as { ok: number } | undefined;
    dbHealthy = row?.ok === 1;
  } catch {
    dbHealthy = false;
  }

  const supabase = await probeSupabaseCapability();
  const overallOk = dbHealthy || supabase.authReachable;

  return NextResponse.json(
    {
      status: overallOk ? "ok" : "degraded",
      service: "siliconlab-web",
      db: dbHealthy,
      persistenceMode: supabase.tablesReady ? "supabase" : "sqlite",
      supabase,
      edaConfigured: Boolean(getEdaBackendUrl()),
    },
    { status: overallOk ? 200 : 503 }
  );
}
