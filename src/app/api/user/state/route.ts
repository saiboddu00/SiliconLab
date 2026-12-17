import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({
      authenticated: false,
      state: null,
      projects: [],
      generatedChips: [],
      executionHistory: [],
    });
  }

  const db = getDb();
  const row = db
    .prepare("SELECT state_json, updated_at FROM user_state WHERE user_id = ?")
    .get(session.userId) as { state_json: string; updated_at: string } | undefined;

  const projectRows = db
    .prepare(
      "SELECT id, name, language, code, sdc_code, tcl_code, updated_at FROM saved_projects WHERE user_id = ? ORDER BY updated_at DESC LIMIT 50"
    )
    .all(session.userId) as {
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
    .all(session.userId) as {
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
    .all(session.userId) as {
    id: string;
    tool: string;
    language: string;
    summary: string;
    success: number;
    created_at: string;
  }[];

  return NextResponse.json({
    authenticated: true,
    user: { id: session.userId, email: session.email, name: session.name, role: session.role },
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
  const session = await getCurrentSession();
  if (!session) {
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

  const db = getDb();
  const now = new Date().toISOString();

  if (body.state !== undefined) {
    const serialized = JSON.stringify(body.state);
    if (serialized.length > 500_000) {
      return NextResponse.json({ error: "User state exceeds 500KB limit." }, { status: 413 });
    }
    db.prepare(
      `INSERT INTO user_state (user_id, state_json, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`
    ).run(session.userId, serialized, now);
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
    ).run(id, session.userId, pName, pLang, pCode, pSdc, pTcl, now);
  }

  if (body.chipEvent) {
    const gdsB64 = String(body.chipEvent.gdsBase64 || "").slice(0, 400_000);
    const staRpt = String(body.chipEvent.staReport || "").slice(0, 50_000);
    db.prepare(
      `INSERT INTO generated_chips (id, user_id, top_module, engine, cell_count, area_um2, wns_ns, gds_bytes, gds_base64, sta_report, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      session.userId,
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
      session.userId,
      String(body.executionEvent.tool || "studio").slice(0, 64),
      String(body.executionEvent.language || "verilog").slice(0, 32),
      String(body.executionEvent.summary || "").slice(0, 500),
      body.executionEvent.success ? 1 : 0,
      now
    );
  }

  return NextResponse.json({ ok: true, updatedAt: now });
}

export async function DELETE(req: NextRequest) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind");
  const id = searchParams.get("id");
  if (!kind || !id) {
    return NextResponse.json({ error: "Missing kind or id parameter." }, { status: 400 });
  }

  const db = getDb();
  if (kind === "project") {
    db.prepare("DELETE FROM saved_projects WHERE id = ? AND user_id = ?").run(id, session.userId);
  } else if (kind === "chip") {
    db.prepare("DELETE FROM generated_chips WHERE id = ? AND user_id = ?").run(id, session.userId);
  } else {
    return NextResponse.json({ error: "Invalid delete kind." }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
