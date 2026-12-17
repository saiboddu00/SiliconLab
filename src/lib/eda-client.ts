/**
 * Resolves the configured EDA backend base URL and enforces execution authorization
 * & public-hosting safety policies before forwarding jobs to a local/tunneled Docker worker.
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

const ARBITRARY_SCRIPT_LANGS = new Set(["bash", "sh", "shell", "python", "py", "c", "cpp", "c++"]);

export interface EdaAuthDecision {
  allowed: boolean;
  status: number;
  reason?: string;
}

export async function authorizeEdaExecution(language?: string): Promise<EdaAuthDecision> {
  const lang = (language || "").toLowerCase().trim();

  if (process.env.EDA_ALLOW_PLAYGROUND_UNSAFE_LANGS === "false" && lang && ARBITRARY_SCRIPT_LANGS.has(lang)) {
    return {
      allowed: false,
      status: 403,
      reason: `Remote execution of '${lang}' is disabled on this public deployment to protect the worker host. Use browser Pyodide for Python, or run hardware Verilog, SystemVerilog, VHDL, and SDC flows.`,
    };
  }

  const requireAuth = process.env.EDA_REQUIRE_AUTH === "true";
  const allowlistRaw = (process.env.EDA_ALLOWED_EMAILS || "").trim();
  if (!requireAuth && !allowlistRaw) {
    return { allowed: true, status: 200 };
  }

  const { getActiveIdentity } = await import("@/lib/auth");
  const identity = await getActiveIdentity();
  if (!identity) {
    return {
      allowed: false,
      status: 401,
      reason: "Sign in to an authorized account to run jobs on the connected Docker EDA worker.",
    };
  }

  if (allowlistRaw) {
    const allowedEmails = allowlistRaw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (allowedEmails.length > 0 && !allowedEmails.includes(identity.user.email.toLowerCase())) {
      return {
        allowed: false,
        status: 403,
        reason: "Your account is signed in cleanly for Academy/Projects, but is not on EDA_ALLOWED_EMAILS for remote Docker execution.",
      };
    }
  }

  return { allowed: true, status: 200 };
}
