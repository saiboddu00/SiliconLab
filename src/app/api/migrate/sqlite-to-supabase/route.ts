import crypto from "crypto";
import { NextResponse } from "next/server";
import { getActiveIdentity } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { CHIP_ARTIFACTS_BUCKET } from "@/lib/supabase/config";

export async function POST() {
  const identity = await getActiveIdentity();
  if (!identity || identity.backend !== "supabase" || !identity.supabase) {
    return NextResponse.json(
      { error: "Sign in with an active Supabase account first to migrate local SQLite records." },
      { status: 401 }
    );
  }

  const sb = identity.supabase;
  const uid = identity.user.id;
  const email = identity.user.email.toLowerCase();

  try {
    const db = getDb();
    const sqliteUser = db
      .prepare("SELECT id FROM users WHERE email = ?")
      .get(email) as { id: string } | undefined;

    if (!sqliteUser) {
      return NextResponse.json({
        migrated: { state: false, projects: 0, chips: 0, history: 0 },
        message: "No local SQLite user record matched your email; SQLite database left untouched.",
      });
    }

    let stateMigrated = false;
    const stateRow = db
      .prepare("SELECT state_json, updated_at FROM user_state WHERE user_id = ?")
      .get(sqliteUser.id) as { state_json: string; updated_at: string } | undefined;
    if (stateRow) {
      await sb.from("user_state").upsert(
        {
          user_id: uid,
          state_json: JSON.parse(stateRow.state_json),
          updated_at: stateRow.updated_at || new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );
      stateMigrated = true;
    }

    const projects = db
      .prepare("SELECT name, language, code, sdc_code, tcl_code, updated_at FROM saved_projects WHERE user_id = ?")
      .all(sqliteUser.id) as {
      name: string;
      language: string;
      code: string;
      sdc_code: string;
      tcl_code: string;
      updated_at: string;
    }[];

    for (const p of projects) {
      await sb.from("saved_projects").upsert(
        {
          user_id: uid,
          name: p.name,
          language: p.language,
          code: p.code,
          sdc_code: p.sdc_code || "",
          tcl_code: p.tcl_code || "",
          updated_at: p.updated_at,
        },
        { onConflict: "user_id,name" }
      );
    }

    const chips = db
      .prepare(
        "SELECT top_module, engine, cell_count, area_um2, wns_ns, gds_bytes, gds_base64, sta_report, created_at FROM generated_chips WHERE user_id = ?"
      )
      .all(sqliteUser.id) as {
      top_module: string;
      engine: string;
      cell_count: number;
      area_um2: number;
      wns_ns: number | null;
      gds_bytes: number;
      gds_base64: string;
      sta_report: string;
      created_at: string;
    }[];

    for (const c of chips) {
      const chipId = crypto.randomUUID();
      const safeTop = c.top_module.replace(/[^a-zA-Z0-9_-]/g, "_");
      let storagePath = "";
      if (c.gds_base64) {
        const buf = Buffer.from(c.gds_base64, "base64");
        const candidate = `${uid}/${chipId}_${safeTop}.gds`;
        const { error: upErr } = await sb.storage
          .from(CHIP_ARTIFACTS_BUCKET)
          .upload(candidate, buf, { contentType: "application/octet-stream", upsert: true });
        if (!upErr) storagePath = candidate;
      }
      await sb.from("generated_chips").insert({
        id: chipId,
        user_id: uid,
        top_module: c.top_module,
        engine: c.engine,
        cell_count: c.cell_count,
        area_um2: c.area_um2,
        wns_ns: c.wns_ns,
        gds_bytes: c.gds_bytes,
        gds_storage_path: storagePath,
        gds_base64: storagePath ? "" : c.gds_base64 || "",
        sta_report: c.sta_report || "",
        created_at: c.created_at,
      });
    }

    const logs = db
      .prepare("SELECT tool, language, summary, success, created_at FROM execution_history WHERE user_id = ? LIMIT 40")
      .all(sqliteUser.id) as { tool: string; language: string; summary: string; success: number; created_at: string }[];

    if (logs.length > 0) {
      await sb.from("execution_history").insert(
        logs.map((l) => ({
          id: crypto.randomUUID(),
          user_id: uid,
          tool: l.tool,
          language: l.language,
          summary: l.summary,
          success: Boolean(l.success),
          created_at: l.created_at,
        }))
      );
    }

    return NextResponse.json({
      migrated: {
        state: stateMigrated,
        projects: projects.length,
        chips: chips.length,
        history: logs.length,
      },
      message: "Local SQLite records safely copied to Supabase PostgreSQL & Storage (local SQLite preserved).",
    });
  } catch (err) {
    return NextResponse.json(
      { error: `Migration check failed: ${err instanceof Error ? err.message : String(err)}` },
      { status: 500 }
    );
  }
}
