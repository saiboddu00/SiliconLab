export interface SupabasePublicConfig {
  url: string;
  key: string;
  configured: boolean;
}

export function getSupabaseConfig(): SupabasePublicConfig {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/$/, "");
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  ).trim();

  return {
    url,
    key,
    configured: Boolean(url && key && url.startsWith("https://")),
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig().configured;
}

export const CHIP_ARTIFACTS_BUCKET = "chip-artifacts";
