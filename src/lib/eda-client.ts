/**
 * Resolves the configured EDA backend base URL.
 * Supports full URLs (http://localhost:8000, https://...) as well as Render
 * private service host:port bindings (e.g. siliconlab-eda-worker:10000).
 */
export function getEdaBackendUrl(): string | null {
  const raw = process.env.EDA_BACKEND_URL?.trim();
  if (!raw) return null;
  const normalized =
    raw.startsWith("http://") || raw.startsWith("https://") ? raw : `http://${raw}`;
  return normalized.replace(/\/$/, "");
}

export function getEdaWorkerHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    ...(process.env.EDA_BACKEND_TOKEN
      ? { "X-Worker-Token": process.env.EDA_BACKEND_TOKEN }
      : {}),
  };
}
