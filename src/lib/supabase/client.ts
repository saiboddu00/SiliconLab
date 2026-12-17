import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseConfig } from "./config";

export function createBrowserSupabaseClient() {
  const { url, key, configured } = getSupabaseConfig();
  if (!configured) return null;
  return createBrowserClient(url, key);
}
