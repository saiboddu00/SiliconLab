import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { hashPassword, SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";

export async function POST(req: NextRequest) {
  let body: { email?: string; name?: string; password?: string; role?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const email = String(body.email || "").trim().toLowerCase();
  const name = String(body.name || "").trim();
  const password = String(body.password || "");

  if (!email.includes("@") || name.length < 2 || password.length < 6) {
    return NextResponse.json(
      { error: "Valid email, name (>=2 chars), and password (>=6 chars) required." },
      { status: 400 }
    );
  }

  const db = getDb();
  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email) as { id: string } | undefined;
  if (existing) {
    return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
  }

  // First registered user on a fresh instance may become admin if requested, otherwise strictly student
  const countRow = db.prepare("SELECT COUNT(*) as cnt FROM users").get() as { cnt: number };
  const role: "student" | "admin" = countRow.cnt === 0 && body.role === "admin" ? "admin" : "student";

  const id = crypto.randomUUID();
  const pwHash = hashPassword(password);
  const now = new Date().toISOString();

  db.prepare(
    "INSERT INTO users (id, email, name, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(id, email, name, pwHash, role, now);

  const token = signSessionToken({ userId: id, email, name, role });
  const res = NextResponse.json({ user: { id, email, name, role } });
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
  return res;
}
