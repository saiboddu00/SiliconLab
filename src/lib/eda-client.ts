import crypto from "crypto";
import { enqueueAndWaitForPollerJob, isWorkerPollerOnline, type WorkerJobKind } from "@/lib/worker-queue";

/**
 * Resolves the configured EDA backend base URL and enforces authentication,
 * fail-closed worker tokens, allowlists, per-user rate limits, job ownership,
 * and arbitrary-script blocking.
 */
const INSECURE_PLACEHOLDERS = new Set([
  "replace-with-strong-random-secret",
  "changeme",
  "secret",
  "default",
  "password",
  "insecure",
]);

export function getEdaBackendUrl(): string | null {
  const raw = process.env.EDA_BACKEND_URL?.trim();
  if (!raw) return null;
  let normalized =
    raw.startsWith("http://") || raw.startsWith("https://") ? raw : `http://${raw}`;
  // Avoid Node.js IPv6 ::1 vs Docker IPv4 127.0.0.1 loopback mismatch on Windows
  normalized = normalized.replace(/^(https?:\/\/)localhost(?=[:/]|$)/i, "$1127.0.0.1");
  return normalized.replace(/\/$/, "");
}

export function getValidWorkerToken(): string | null {
  const tok = (process.env.EDA_BACKEND_TOKEN || "").trim();
  if (tok.length < 16 || INSECURE_PLACEHOLDERS.has(tok.toLowerCase())) {
    return null;
  }
  return tok;
}

export function getEdaWorkerHeaders(userId?: string): Record<string, string> {
  const tok = getValidWorkerToken();
  return {
    "Content-Type": "application/json",
    ...(tok ? { "X-Worker-Token": tok } : {}),
    ...(userId ? { "X-User-Id": userId } : {}),
  };
}

const ARBITRARY_SCRIPT_LANGS = new Set([
  "bash",
  "sh",
  "shell",
  "python",
  "py",
  "c",
  "cpp",
  "c++",
  "tcl",
  "opensta",
  "openroad",
]);

interface GlobalSecurityState {
  rateBuckets: Map<string, number[]>;
  jobOwners: Map<string, { ownerId: string; createdAt: number }>;
}

const g = globalThis as unknown as { __siliconlabEdaSec?: GlobalSecurityState };
const secState: GlobalSecurityState =
  g.__siliconlabEdaSec ||
  (g.__siliconlabEdaSec = {
    rateBuckets: new Map(),
    jobOwners: new Map(),
  });

export function checkEdaUserRateLimit(key: string, maxPerMin = 20): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const prev = (secState.rateBuckets.get(key) || []).filter((ts) => ts > windowStart);
  if (prev.length >= maxPerMin) {
    secState.rateBuckets.set(key, prev);
    return false;
  }
  prev.push(now);
  secState.rateBuckets.set(key, prev);
  return true;
}

export function registerJobOwner(jobId: string, ownerId: string) {
  const cleanId = jobId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
  if (!cleanId) return;
  secState.jobOwners.set(cleanId, { ownerId, createdAt: Date.now() });
  if (secState.jobOwners.size > 500) {
    const oldest = secState.jobOwners.keys().next().value;
    if (oldest) secState.jobOwners.delete(oldest);
  }
}

export function verifyJobOwnership(jobId: string, requesterId: string): { allowed: boolean; ownerId?: string } {
  const cleanId = jobId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
  const rec = secState.jobOwners.get(cleanId);
  if (!rec) return { allowed: true };
  return { allowed: rec.ownerId === requesterId, ownerId: rec.ownerId };
}

export interface EdaAuthDecision {
  allowed: boolean;
  status: number;
  userId?: string;
  userEmail?: string;
  authBackend?: "supabase" | "sqlite";
  supabase?: Awaited<ReturnType<typeof import("@/lib/supabase/server").createServerSupabaseClient>> | null;
  reason?: string;
}

export async function authorizeEdaExecution(language?: string): Promise<EdaAuthDecision> {
  const lang = (language || "").toLowerCase().trim();

  // Fail closed for arbitrary script execution unless explicitly opted in
  if (process.env.EDA_ALLOW_PLAYGROUND_UNSAFE_LANGS !== "true" && lang && ARBITRARY_SCRIPT_LANGS.has(lang)) {
    return {
      allowed: false,
      status: 403,
      reason: `Remote execution of '${lang}' scripts is blocked by strict security policy. Use browser Pyodide (Python), Educational Tcl, Validated SDC Studio (/labs/sdc), or RTL-to-GDSII Studio (/labs/workflow).`,
    };
  }

  const requireAuth = process.env.EDA_REQUIRE_AUTH === "true";
  const requireAllowlist = process.env.EDA_REQUIRE_ALLOWLIST === "true";
  const allowlistRaw = (process.env.EDA_ALLOWED_EMAILS || "").trim();

  if (requireAllowlist && !allowlistRaw) {
    return {
      allowed: false,
      status: 403,
      reason: "Remote EDA execution is disabled until EDA_ALLOWED_EMAILS explicitly authorizes at least one email account.",
    };
  }

  let identity: Awaited<ReturnType<typeof import("@/lib/auth")["getActiveIdentity"]>> = null;
  try {
    const { getActiveIdentity } = await import("@/lib/auth");
    identity = await getActiveIdentity();
  } catch {
    identity = null;
  }

  if ((requireAuth || requireAllowlist || allowlistRaw) && !identity) {
    return {
      allowed: false,
      status: 401,
      reason: "Sign in to an authorized account to run jobs on the connected Docker EDA worker.",
    };
  }

  if ((requireAllowlist || allowlistRaw) && identity) {
    const allowedEmails = allowlistRaw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (allowedEmails.length === 0 || !allowedEmails.includes(identity.user.email.toLowerCase())) {
      return {
        allowed: false,
        status: 403,
        reason: "Your account is signed in cleanly for Academy/Projects, but is not on EDA_ALLOWED_EMAILS for remote Docker execution.",
      };
    }
  }

  const rateKey = identity ? `uid:${identity.user.id}` : "local:anonymous";
  const maxPerMin = Number(process.env.EDA_USER_RATE_LIMIT || "24");
  if (!checkEdaUserRateLimit(rateKey, Number.isFinite(maxPerMin) ? maxPerMin : 24)) {
    return {
      allowed: false,
      status: 429,
      reason: "Per-user EDA rate limit reached. Please wait a minute before submitting another job.",
    };
  }

  return {
    allowed: true,
    status: 200,
    userId: identity?.user.id || "local-guest",
    userEmail: identity?.user.email,
    authBackend: identity?.backend,
    supabase: identity?.supabase || null,
  };
}

async function syncSupabaseJob(
  supabase: EdaAuthDecision["supabase"],
  action: "insert" | "update",
  row: {
    id: string;
    user_id: string;
    job_type?: WorkerJobKind;
    status: "queued" | "running" | "completed" | "failed" | "cancelled";
    summary?: string;
    error?: string;
  }
) {
  if (!supabase) return;
  try {
    if (action === "insert") {
      await supabase.from("eda_jobs").insert({
        id: row.id,
        user_id: row.user_id,
        job_type: row.job_type || "execute",
        status: row.status,
        summary: (row.summary || "").slice(0, 240),
      });
    } else {
      await supabase
        .from("eda_jobs")
        .update({
          status: row.status,
          error: (row.error || "").slice(0, 500),
          updated_at: new Date().toISOString(),
        })
        .eq("id", row.id)
        .eq("user_id", row.user_id);
    }
  } catch {
    // Gracefully skip if 002_eda_jobs.sql has not been applied yet
  }
}

export async function dispatchToEdaWorker(params: {
  kind: WorkerJobKind;
  userId: string;
  authBackend?: "supabase" | "sqlite";
  supabase?: EdaAuthDecision["supabase"];
  auditSummary?: string;
  payload: Record<string, unknown>;
  jobId?: string;
  timeoutMs: number;
  signal?: AbortSignal;
}): Promise<{ workerOnline: boolean; ok: boolean; status: number; data?: Record<string, unknown>; error?: string }> {
  const jobId = (params.jobId || `job_${crypto.randomUUID()}`).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
  registerJobOwner(jobId, params.userId);
  const sb = params.authBackend === "supabase" ? params.supabase : null;

  const backendUrl = getEdaBackendUrl();
  if (backendUrl) {
    const token = getValidWorkerToken();
    if (!token) {
      return {
        workerOnline: false,
        ok: false,
        status: 503,
        error: "EDA_BACKEND_TOKEN is missing or weak; failing closed cleanly.",
      };
    }

    await syncSupabaseJob(sb, "insert", {
      id: jobId,
      user_id: params.userId,
      job_type: params.kind,
      status: "running",
      summary: params.auditSummary || `${params.kind} via loopback`,
    });

    const endpoint = {
      execute: "/api/v1/execute",
      "sdc-sta": "/api/v1/sdc-sta",
      "rtl-to-gdsii": "/api/v1/rtl-to-gdsii",
    }[params.kind];

    const timeoutSig = AbortSignal.timeout(params.timeoutMs);
    const combinedSig =
      params.signal && typeof AbortSignal.any === "function"
        ? AbortSignal.any([params.signal, timeoutSig])
        : timeoutSig;

    try {
      const res = await fetch(`${backendUrl}${endpoint}`, {
        method: "POST",
        headers: getEdaWorkerHeaders(params.userId),
        body: JSON.stringify({ ...params.payload, job_id: jobId }),
        signal: combinedSig,
      });
      const data = (await res.json()) as Record<string, unknown>;
      const errMsg = res.ok ? "" : String(data.detail || data.error || `HTTP ${res.status}`);
      await syncSupabaseJob(sb, "update", {
        id: jobId,
        user_id: params.userId,
        status: res.ok && !data.securityRejected ? "completed" : "failed",
        error: errMsg,
      });
      return {
        workerOnline: true,
        ok: res.ok,
        status: res.status,
        data,
        error: res.ok ? undefined : errMsg,
      };
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === "TimeoutError";
      const errMsg = isTimeout
        ? `Execution timed out after ${Math.round(params.timeoutMs / 1000)}s.`
        : "Local Docker EDA worker is offline or unreachable.";
      await syncSupabaseJob(sb, "update", {
        id: jobId,
        user_id: params.userId,
        status: "failed",
        error: errMsg,
      });
      return {
        workerOnline: isTimeout,
        ok: false,
        status: isTimeout ? 504 : 503,
        error: errMsg,
      };
    }
  }

  // Cloud mode (Render Free without exposed port 8000): dispatch over outbound polling queue
  if (isWorkerPollerOnline()) {
    await syncSupabaseJob(sb, "insert", {
      id: jobId,
      user_id: params.userId,
      job_type: params.kind,
      status: "queued",
      summary: params.auditSummary || `${params.kind} via outbound poller`,
    });
    const qRes = await enqueueAndWaitForPollerJob({
      kind: params.kind,
      userId: params.userId,
      payload: params.payload,
      jobId,
      timeoutMs: params.timeoutMs,
      signal: params.signal,
    });
    await syncSupabaseJob(sb, "update", {
      id: jobId,
      user_id: params.userId,
      status: qRes.status === 499 ? "cancelled" : qRes.ok ? "completed" : "failed",
      error: qRes.error || "",
    });
    return {
      workerOnline: true,
      ok: qRes.ok,
      status: qRes.status,
      data: qRes.data,
      error: qRes.error,
    };
  }

  return {
    workerOnline: false,
    ok: false,
    status: 503,
    error: "Local Docker EDA worker is offline. Connect `eda-gateway` outbound poller or local Docker.",
  };
}
