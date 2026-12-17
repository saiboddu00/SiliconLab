import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getActiveIdentity } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { CHIP_ARTIFACTS_BUCKET } from "@/lib/supabase/config";
import { probeSupabaseCapability } from "@/lib/supabase/server";

export async function GET() {
  const [identity, supabaseStatus] = await Promise.all([getActiveIdentity(), probeSupabaseCapability()]);

  if (!identity) {
    return NextResponse.json({
      authenticated: false,
      storageBackend: null,
      supabaseStatus,
      state: null,
      projects: [],
      generatedChips: [],
      executionHistory: [],
    });
  }

  if (identity.backend === "supabase" && identity.supabase) {
    const sb = identity.supabase;
    const uid = identity.user.id;

    const [stateRes, projRes, chipRes, execRes] = await Promise.all([
      sb.from("user_state").select("state_json, updated_at").eq("user_id", uid).maybeSingle(),
      sb
        .from("saved_projects")
        .select("id, name, language, code, sdc_code, tcl_code, updated_at")
        .eq("user_id", uid)
        .order("updated_at", { ascending: false })
        .limit(50),
      sb
        .from("generated_chips")
        .select("id, top_module, engine, cell_count, area_um2, wns_ns, gds_bytes, gds_storage_path, gds_base64, sta_report, created_at")
        .eq("user_id", uid)
        .order("created_at", { ascending: false })
        .limit(20),
      sb
        .from("execution_history")
        .select("id, tool, language, summary, success, created_at")
        .eq("user_id", uid)
        .order("created_at", { ascending: false })
        .limit(40),
    ]);

    return NextResponse.json({
      authenticated: true,
      storageBackend: "supabase",
      supabaseStatus,
      user: identity.user,
      state: stateRes.data?.state_json ?? null,
      updatedAt: stateRes.data?.updated_at ?? null,
      projects: (projRes.data || []).map((p) => ({
        id: p.id,
        name: p.name,
        language: p.language,
        code: p.code,
        sdcCode: p.sdc_code || "",
        tclCode: p.tcl_code || "",
        updatedAt: p.updated_at,
      })),
      generatedChips: (chipRes.data || []).map((c) => ({
        id: c.id,
        topModule: c.top_module,
        engine: c.engine,
        cellCount: c.cell_count,
        areaUm2: c.area_um2,
        wnsNs: c.wns_ns,
        gdsBytes: c.gds_bytes,
        gdsStoragePath: c.gds_storage_path || "",
        downloadUrl: `/api/chips/${encodeURIComponent(c.id)}/download`,
        gdsBase64: c.gds_base64 || "",
        staReport: c.sta_report || "",
        createdAt: c.created_at,
      })),
      executionHistory: (execRes.data || []).map((r) => ({
        id: r.id,
        tool: r.tool,
        language: r.language,
        summary: r.summary,
        success: Boolean(r.success),
        createdAt: r.created_at,
      })),
    });
  }

  // Local SQLite fallback path
  const db = getDb();
  const row = db
    .prepare("SELECT state_json, updated_at FROM user_state WHERE user_id = ?")
    .get(identity.user.id) as { state_json: string; updated_at: string } | undefined;

  const projectRows = db
    .prepare(
      "SELECT id, name, language, code, sdc_code, tcl_code, updated_at FROM saved_projects WHERE user_id = ? ORDER BY updated_at DESC LIMIT 50"
    )
    .all(identity.user.id) as {
    id: string;
    name: string;
    language: string;
    code: string;
    sdc_code: string;
    tcl_code: string;
    updated_at: string;
  }[];

  const chipRows = db
    .prepare(
      "SELECT id, top_module, engine, cell_count, area_um2, wns_ns, gds_bytes, gds_base64, sta_report, created_at FROM generated_chips WHERE user_id = ? ORDER BY created_at DESC LIMIT 20"
    )
    .all(identity.user.id) as {
    id: string;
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

  const execRows = db
    .prepare(
      "SELECT id, tool, language, summary, success, created_at FROM execution_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 40"
    )
    .all(identity.user.id) as {
    id: string;
    tool: string;
    language: string;
    summary: string;
    success: number;
    created_at: string;
  }[];

  return NextResponse.json({
    authenticated: true,
    storageBackend: "sqlite",
    supabaseStatus,
    user: identity.user,
    state: row ? JSON.parse(row.state_json) : null,
    updatedAt: row?.updated_at ?? null,
    projects: projectRows.map((p) => ({
      id: p.id,
      name: p.name,
      language: p.language,
      code: p.code,
      sdcCode: p.sdc_code || "",
      tclCode: p.tcl_code || "",
      updatedAt: p.updated_at,
    })),
    generatedChips: chipRows.map((c) => ({
      id: c.id,
      topModule: c.top_module,
      engine: c.engine,
      cellCount: c.cell_count,
      areaUm2: c.area_um2,
      wnsNs: c.wns_ns,
      gdsBytes: c.gds_bytes,
      downloadUrl: `/api/chips/${encodeURIComponent(c.id)}/download`,
      gdsBase64: c.gds_base64 || "",
      staReport: c.sta_report || "",
      createdAt: c.created_at,
    })),
    executionHistory: execRows.map((r) => ({
      id: r.id,
      tool: r.tool,
      language: r.language,
      summary: r.summary,
      success: Boolean(r.success),
      createdAt: r.created_at,
    })),
  });
}

export async function PUT(req: NextRequest) {
  const identity = await getActiveIdentity();
  if (!identity) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: {
    state?: unknown;
    projectEvent?: { name: string; language: string; code: string; sdcCode?: string; tclCode?: string };
    chipEvent?: {
      topModule: string;
      engine: string;
      cellCount: number;
      areaUm2: number;
      wnsNs: number | null;
      gdsBytes: number;
      gdsBase64?: string;
      staReport?: string;
    };
    executionEvent?: { tool: string; language: string; summary: string; success: boolean };
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const now = new Date().toISOString();

  if (identity.backend === "supabase" && identity.supabase) {
    const sb = identity.supabase;
    const uid = identity.user.id;

    if (body.state !== undefined) {
      const serialized = JSON.stringify(body.state);
      if (serialized.length > 500_000) {
        return NextResponse.json({ error: "User state exceeds 500KB limit." }, { status: 413 });
      }
      const { error } = await sb
        .from("user_state")
        .upsert({ user_id: uid, state_json: body.state, updated_at: now }, { onConflict: "user_id" });
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (body.projectEvent) {
      const pName = String(body.projectEvent.name || "untitled.v").slice(0, 120);
      const { error } = await sb.from("saved_projects").upsert(
        {
          user_id: uid,
          name: pName,
          language: String(body.projectEvent.language || "verilog").slice(0, 32),
          code: String(body.projectEvent.code || "").slice(0, 100_000),
          sdc_code: String(body.projectEvent.sdcCode || "").slice(0, 50_000),
          tcl_code: String(body.projectEvent.tclCode || "").slice(0, 50_000),
          updated_at: now,
        },
        { onConflict: "user_id,name" }
      );
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (body.chipEvent) {
      const chipId = crypto.randomUUID();
      const topSafe = String(body.chipEvent.topModule || "top")
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 64);
      const gdsB64 = String(body.chipEvent.gdsBase64 || "").slice(0, 1_500_000);
      let gdsStoragePath = "";

      if (gdsB64.length > 0) {
        try {
          const buf = Buffer.from(gdsB64, "base64");
          const candidatePath = `${uid}/${chipId}_${topSafe}.gds`;
          const { error: upErr } = await sb.storage
            .from(CHIP_ARTIFACTS_BUCKET)
            .upload(candidatePath, buf, { contentType: "application/octet-stream", upsert: true });
          if (!upErr) {
            gdsStoragePath = candidatePath;
          }
        } catch {
          // Storage bucket optional fallback
        }
      }

      const { error } = await sb.from("generated_chips").insert({
        id: chipId,
        user_id: uid,
        top_module: topSafe,
        engine: String(body.chipEvent.engine || "EDA").slice(0, 120),
        cell_count: Number(body.chipEvent.cellCount || 0),
        area_um2: Number(body.chipEvent.areaUm2 || 0),
        wns_ns: body.chipEvent.wnsNs ?? null,
        gds_bytes: Number(body.chipEvent.gdsBytes || 0),
        gds_storage_path: gdsStoragePath,
        // Store inline base64 fallback only when private Storage upload wasn't used
        gds_base64: gdsStoragePath ? "" : gdsB64.slice(0, 400_000),
        sta_report: String(body.chipEvent.staReport || "").slice(0, 50_000),
        created_at: now,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (body.executionEvent) {
      const { error } = await sb.from("execution_history").insert({
        id: crypto.randomUUID(),
        user_id: uid,
        tool: String(body.executionEvent.tool || "studio").slice(0, 64),
        language: String(body.executionEvent.language || "verilog").slice(0, 32),
        summary: String(body.executionEvent.summary || "").slice(0, 500),
        success: Boolean(body.executionEvent.success),
        created_at: now,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, storageBackend: "supabase", updatedAt: now });
  }

  // Local SQLite persistence
  const db = getDb();

  if (body.state !== undefined) {
    const serialized = JSON.stringify(body.state);
    if (serialized.length > 500_000) {
      return NextResponse.json({ error: "User state exceeds 500KB limit." }, { status: 413 });
    }
    db.prepare(
      `INSERT INTO user_state (user_id, state_json, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`
    ).run(identity.user.id, serialized, now);
  }

  if (body.projectEvent) {
    const pName = String(body.projectEvent.name || "untitled.v").slice(0, 120);
    const pLang = String(body.projectEvent.language || "verilog").slice(0, 32);
    const pCode = String(body.projectEvent.code || "").slice(0, 100_000);
    const pSdc = String(body.projectEvent.sdcCode || "").slice(0, 50_000);
    const pTcl = String(body.projectEvent.tclCode || "").slice(0, 50_000);
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO saved_projects (id, user_id, name, language, code, sdc_code, tcl_code, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, name) DO UPDATE SET
         language = excluded.language,
         code = excluded.code,
         sdc_code = excluded.sdc_code,
         tcl_code = excluded.tcl_code,
         updated_at = excluded.updated_at`
    ).run(id, identity.user.id, pName, pLang, pCode, pSdc, pTcl, now);
  }

  if (body.chipEvent) {
    const gdsB64 = String(body.chipEvent.gdsBase64 || "").slice(0, 400_000);
    const staRpt = String(body.chipEvent.staReport || "").slice(0, 50_000);
    db.prepare(
      `INSERT INTO generated_chips (id, user_id, top_module, engine, cell_count, area_um2, wns_ns, gds_bytes, gds_base64, sta_report, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      identity.user.id,
      String(body.chipEvent.topModule || "top").slice(0, 64),
      String(body.chipEvent.engine || "EDA").slice(0, 120),
      Number(body.chipEvent.cellCount || 0),
      Number(body.chipEvent.areaUm2 || 0),
      body.chipEvent.wnsNs ?? null,
      Number(body.chipEvent.gdsBytes || 0),
      gdsB64,
      staRpt,
      now
    );
  }

  if (body.executionEvent) {
    db.prepare(
      "INSERT INTO execution_history (id, user_id, tool, language, summary, success, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(
      crypto.randomUUID(),
      identity.user.id,
      String(body.executionEvent.tool || "studio").slice(0, 64),
      String(body.executionEvent.language || "verilog").slice(0, 32),
      String(body.executionEvent.summary || "").slice(0, 500),
      body.executionEvent.success ? 1 : 0,
      now
    );
  }

  return NextResponse.json({ ok: true, storageBackend: "sqlite", updatedAt: now });
}

export async function DELETE(req: NextRequest) {
  const identity = await getActiveIdentity();
  if (!identity) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind");
  const id = searchParams.get("id");
  if (!kind || !id) {
    return NextResponse.json({ error: "Missing kind or id parameter." }, { status: 400 });
  }

  if (identity.backend === "supabase" && identity.supabase) {
    const sb = identity.supabase;
    const uid = identity.user.id;
    if (kind === "project") {
      await sb.from("saved_projects").delete().eq("id", id).eq("user_id", uid);
    } else if (kind === "chip") {
      const { data: row } = await sb
        .from("generated_chips")
        .select("gds_storage_path")
        .eq("id", id)
        .eq("user_id", uid)
        .maybeSingle();
      if (row?.gds_storage_path) {
        await sb.storage.from(CHIP_ARTIFACTS_BUCKET).remove([row.gds_storage_path]);
      }
      await sb.from("generated_chips").delete().eq("id", id).eq("user_id", uid);
    } else {
      return NextResponse.json({ error: "Invalid delete kind." }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }

  const db = getDb();
  if (kind === "project") {
    db.prepare("DELETE FROM saved_projects WHERE id = ? AND user_id = ?").run(id, identity.user.id);
  } else if (kind === "chip") {
    db.prepare("DELETE FROM generated_chips WHERE id = ? AND user_id = ?").run(id, identity.user.id);
  } else {
    return NextResponse.json({ error: "Invalid delete kind." }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
