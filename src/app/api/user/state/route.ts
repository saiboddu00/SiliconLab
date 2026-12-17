import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ authenticated: false, state: null, executionHistory: [] });
  }

  const db = getDb();
  const row = db
    .prepare("SELECT state_json, updated_at FROM user_state WHERE user_id = ?")
    .get(session.userId) as { state_json: string; updated_at: string } | undefined;

  const execRows = db
    .prepare(
      "SELECT id, tool, language, summary, success, created_at FROM execution_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 30"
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
    state: row ? JSON.parse(row.state_json) : null,
    updatedAt: row?.updated_at ?? null,
    executionHistory: execRows.map((r) => ({ ...r, success: Boolean(r.success) })),
  });
}

export async function PUT(req: NextRequest) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: { state?: unknown; executionEvent?: { tool: string; language: string; summary: string; success: boolean } };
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

  if (body.executionEvent) {
    db.prepare(
      "INSERT INTO execution_history (id, user_id, tool, language, summary, success, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(
      crypto.randomUUID(),
      session.userId,
      String(body.executionEvent.tool || "studio"),
      String(body.executionEvent.language || "verilog"),
      String(body.executionEvent.summary || ""),
      body.executionEvent.success ? 1 : 0,
      now
    );
  }

  return NextResponse.json({ ok: true, updatedAt: now });
}
