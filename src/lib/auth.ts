import crypto from "crypto";
import fs from "fs";
import path from "path";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "siliconlab_session";

let _cachedSecret: string | null = null;

function getAuthSecret(): string {
  if (process.env.SILICONLAB_AUTH_SECRET) {
    return process.env.SILICONLAB_AUTH_SECRET;
  }
  if (_cachedSecret) return _cachedSecret;

  // Persist fallback secret in SILICONLAB_DATA_DIR so server restarts never invalidate active sessions
  try {
    const dataDir = process.env.SILICONLAB_DATA_DIR || path.join(process.cwd(), "data");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const secretFile = path.join(dataDir, ".auth_secret");
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, "utf8").trim();
      if (existing.length >= 32) {
        _cachedSecret = existing;
        return existing;
      }
    }
    const generated = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(secretFile, generated, { encoding: "utf8", mode: 0o600 });
    _cachedSecret = generated;
    return generated;
  } catch {
    _cachedSecret = crypto.randomBytes(32).toString("hex");
    return _cachedSecret;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: "student" | "admin";
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, "exp">): string {
  const full: SessionPayload = {
    ...payload,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(full)).toString("base64url");
  const sig = crypto.createHmac("sha256", getAuthSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac("sha256", getAuthSecret()).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed.userId || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getCurrentSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export interface ActiveIdentity {
  backend: "supabase" | "sqlite";
  user: {
    id: string;
    email: string;
    name: string;
    role: "student" | "admin";
  };
  supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createServerSupabaseClient>> | null;
}

export async function getActiveIdentity(): Promise<ActiveIdentity | null> {
  // 1. Check Supabase SSR authenticated user first when configured
  try {
    const { isSupabaseConfigured } = await import("@/lib/supabase/config");
    if (isSupabaseConfigured()) {
      const { createServerSupabaseClient } = await import("@/lib/supabase/server");
      const supabase = await createServerSupabaseClient();
      if (supabase) {
        const { data } = await supabase.auth.getUser();
        if (data?.user) {
          let role: "student" | "admin" = "student";
          let name =
            (typeof data.user.user_metadata?.name === "string" && data.user.user_metadata.name.trim()) ||
            (data.user.email ? data.user.email.split("@")[0] : "Learner");
          try {
            const { data: profile } = await supabase
              .from("profiles")
              .select("name, role")
              .eq("id", data.user.id)
              .maybeSingle();
            if (profile?.name) name = profile.name;
            if (profile?.role === "admin") role = "admin";
          } catch {
            // profiles table may not be initialized yet
          }
          return {
            backend: "supabase",
            user: {
              id: data.user.id,
              email: data.user.email || "",
              name,
              role,
            },
            supabase,
          };
        }
      }
    }
  } catch {
    // Fall back to SQLite cookie session check
  }

  // 2. Fall back to local SQLite signed session cookie
  const session = await getCurrentSession();
  if (!session) return null;
  return {
    backend: "sqlite",
    user: {
      id: session.userId,
      email: session.email,
      name: session.name,
      role: session.role,
    },
    supabase: null,
  };
}
