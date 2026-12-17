import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { CHIP_ARTIFACTS_BUCKET, getSupabaseConfig } from "./config";

export async function createServerSupabaseClient() {
  const { url, key, configured } = getSupabaseConfig();
  if (!configured) return null;

  const cookieStore = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Safe to ignore in Server Components where response cookies cannot be mutated
        }
      },
    },
  });
}

export interface SupabaseCapabilityStatus {
  configured: boolean;
  authReachable: boolean;
  tablesReady: boolean;
  storageReady: boolean;
  missingTables: string[];
  details: string;
}

let _cachedCap: { at: number; value: SupabaseCapabilityStatus } | null = null;

export async function probeSupabaseCapability(forceRefresh = false): Promise<SupabaseCapabilityStatus> {
  const cfg = getSupabaseConfig();
  if (!cfg.configured) {
    return {
      configured: false,
      authReachable: false,
      tablesReady: false,
      storageReady: false,
      missingTables: [],
      details: "NEXT_PUBLIC_SUPABASE_URL / key not configured; using SQLite mode.",
    };
  }

  if (!forceRefresh && _cachedCap && Date.now() - _cachedCap.at < 20_000) {
    return _cachedCap.value;
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      configured: false,
      authReachable: false,
      tablesReady: false,
      storageReady: false,
      missingTables: [],
      details: "Supabase SSR client unavailable.",
    };
  }

  let authReachable = false;
  try {
    const authRes = await fetch(`${cfg.url}/auth/v1/settings`, {
      headers: { apikey: cfg.key },
      signal: AbortSignal.timeout(3000),
    });
    authReachable = authRes.ok;
  } catch {
    authReachable = false;
  }

  const requiredTables = ["profiles", "user_state", "saved_projects", "generated_chips", "execution_history"];
  const missingTables: string[] = [];

  for (const tbl of requiredTables) {
    try {
      const { error } = await supabase.from(tbl).select("*").limit(1);
      if (error && (error.code === "PGRST205" || /Could not find the table/i.test(error.message))) {
        missingTables.push(tbl);
      }
    } catch {
      missingTables.push(tbl);
    }
  }

  const tablesReady = authReachable && missingTables.length === 0;

  let storageReady = false;
  try {
    const { error } = await supabase.storage.from(CHIP_ARTIFACTS_BUCKET).download("__healthcheck__.gds");
    storageReady = Boolean(error && !/bucket not found/i.test(error.message));
  } catch {
    storageReady = false;
  }

  const details = !authReachable
    ? "Supabase URL unreachable or blocked."
    : tablesReady
    ? "Supabase Auth + PostgreSQL tables active."
    : `Supabase Auth connected, but schema script not yet applied (missing tables: ${missingTables.join(", ")}). Run supabase/schema.sql in Supabase SQL Editor.`;

  const result: SupabaseCapabilityStatus = {
    configured: true,
    authReachable,
    tablesReady,
    storageReady,
    missingTables,
    details,
  };
  _cachedCap = { at: Date.now(), value: result };
  return result;
}
