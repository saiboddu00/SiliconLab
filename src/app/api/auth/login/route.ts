import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { SESSION_COOKIE_NAME, signSessionToken, verifyPassword } from "@/lib/auth";
import { createServerSupabaseClient, probeSupabaseCapability } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  let body: { email?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  if (!email || !password) {
    return NextResponse.json({ error: "Email and password required." }, { status: 400 });
  }

  const useSqliteOnly = process.env.SILICONLAB_AUTH_BACKEND === "sqlite";
  const supaCap = useSqliteOnly ? null : await probeSupabaseCapability();
  if (supaCap && supaCap.configured && supaCap.tablesReady) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (!error && data.user) {
        let name =
          (typeof data.user.user_metadata?.name === "string" && data.user.user_metadata.name.trim()) ||
          email.split("@")[0];
        let role: "student" | "admin" = "student";
        const { data: profile } = await supabase
          .from("profiles")
          .select("name, role")
          .eq("id", data.user.id)
          .maybeSingle();
        if (profile?.name) name = profile.name;
        if (profile?.role === "admin") role = "admin";
        return NextResponse.json({
          user: { id: data.user.id, email: data.user.email || email, name, role },
          backend: "supabase",
        });
      }
      if (error && /email not confirmed/i.test(error.message)) {
        return NextResponse.json(
          {
            error:
              "Please confirm your email address using the Supabase link sent to your inbox, or disable 'Confirm email' in Supabase Authentication settings.",
          },
          { status: 403 }
        );
      }
    }
  }

  // Fallback check against local SQLite users (works offline or before migrating SQLite users)
  try {
    const db = getDb();
    const user = db
      .prepare("SELECT id, email, name, password_hash, role FROM users WHERE email = ?")
      .get(email) as { id: string; email: string; name: string; password_hash: string; role: "student" | "admin" } | undefined;

    if (user && verifyPassword(password, user.password_hash)) {
      const token = signSessionToken({ userId: user.id, email: user.email, name: user.name, role: user.role });
      const res = NextResponse.json({
        user: { id: user.id, email: user.email, name: user.name, role: user.role },
        backend: "sqlite",
        supabaseStatus: supaCap,
      });
      res.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 7 * 24 * 60 * 60,
      });
      return res;
    }
  } catch {
    // SQLite unavailable in read-only deployment
  }

  return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
}
