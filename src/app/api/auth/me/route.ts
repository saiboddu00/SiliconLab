import { NextResponse } from "next/server";
import { getActiveIdentity, SESSION_COOKIE_NAME } from "@/lib/auth";
import { createServerSupabaseClient, probeSupabaseCapability } from "@/lib/supabase/server";

export async function GET() {
  const identity = await getActiveIdentity();
  const supabaseStatus = await probeSupabaseCapability();
  if (!identity) {
    return NextResponse.json({ user: null, backend: null, supabaseStatus });
  }
  return NextResponse.json({
    user: identity.user,
    backend: identity.backend,
    supabaseStatus,
  });
}

export async function DELETE() {
  try {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
  } catch {
    // ignore signOut failure if unreachable
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}
