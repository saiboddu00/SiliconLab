import crypto from "crypto";

export type WorkerJobKind = "execute" | "sdc-sta" | "rtl-to-gdsii";

interface PendingJobRecord {
  id: string;
  kind: WorkerJobKind;
  userId: string;
  payload: Record<string, unknown>;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  createdAt: number;
  resolve: (val: { ok: boolean; status: number; data?: Record<string, unknown>; error?: string }) => void;
}

interface GlobalQueueState {
  lastHeartbeatMs: number;
  workerId: string;
  jobs: Map<string, PendingJobRecord>;
  pendingOrder: string[];
  cancelQueue: Array<{ jobId: string; userId: string }>;
}

const g = globalThis as unknown as { __siliconlabWorkerQueue?: GlobalQueueState };
const queueState: GlobalQueueState =
  g.__siliconlabWorkerQueue ||
  (g.__siliconlabWorkerQueue = {
    lastHeartbeatMs: 0,
    workerId: "",
    jobs: new Map(),
    pendingOrder: [],
    cancelQueue: [],
  });

const INSECURE_PLACEHOLDERS = new Set([
  "replace-with-strong-random-secret",
  "changeme",
  "secret",
  "default",
  "password",
  "insecure",
]);

export function verifyWorkerBridgeToken(providedToken: string | null): { valid: boolean; status: number; detail?: string } {
  const expected = (process.env.EDA_BACKEND_TOKEN || "").trim();
  if (expected.length < 16 || INSECURE_PLACEHOLDERS.has(expected.toLowerCase())) {
    return { valid: false, status: 503, detail: "EDA_BACKEND_TOKEN not configured securely; failing closed." };
  }
  const provided = (providedToken || "").trim();
  if (!provided) {
    return { valid: false, status: 401, detail: "Missing worker token." };
  }
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, status: 401, detail: "Invalid worker token." };
  }
  return { valid: true, status: 200 };
}

export function recordPollerHeartbeat(workerId: string) {
  queueState.lastHeartbeatMs = Date.now();
  queueState.workerId = workerId.slice(0, 48) || "local-pc-docker";
}

export function isWorkerPollerOnline(): boolean {
  return Date.now() - queueState.lastHeartbeatMs < 20_000;
}

export function getPollerInfo() {
  return {
    online: isWorkerPollerOnline(),
    workerId: queueState.workerId || null,
    lastSeenMsAgo: queueState.lastHeartbeatMs ? Date.now() - queueState.lastHeartbeatMs : null,
    queuedCount: queueState.pendingOrder.length,
  };
}

export function claimNextPendingJob(workerId: string): {
  job: { id: string; kind: WorkerJobKind; userId: string; payload: Record<string, unknown> } | null;
  cancelJobs: Array<{ jobId: string; userId: string }>;
} {
  recordPollerHeartbeat(workerId);
  const cancelJobs = queueState.cancelQueue.splice(0, 20);
  while (queueState.pendingOrder.length > 0) {
    const nextId = queueState.pendingOrder.shift()!;
    const job = queueState.jobs.get(nextId);
    if (job && job.status === "queued") {
      job.status = "running";
      return {
        job: {
          id: job.id,
          kind: job.kind,
          userId: job.userId,
          payload: job.payload,
        },
        cancelJobs,
      };
    }
  }
  return { job: null, cancelJobs };
}

export function completeQueuedJob(input: {
  jobId: string;
  status: "completed" | "failed";
  result?: Record<string, unknown>;
  error?: string;
}): boolean {
  const job = queueState.jobs.get(input.jobId);
  if (!job) return false;
  if (job.status === "cancelled") {
    queueState.jobs.delete(input.jobId);
    return true;
  }
  job.status = input.status;
  queueState.jobs.delete(input.jobId);
  job.resolve({
    ok: input.status === "completed",
    status: input.status === "completed" ? 200 : 500,
    data: input.result,
    error: input.error,
  });
  return true;
}

export function cancelQueuedJob(jobId: string, requesterUserId: string): { found: boolean; forbidden: boolean; cancelled: boolean } {
  const job = queueState.jobs.get(jobId);
  if (!job) return { found: false, forbidden: false, cancelled: false };
  if (job.userId && requesterUserId && job.userId !== requesterUserId) {
    return { found: true, forbidden: true, cancelled: false };
  }
  const wasRunning = job.status === "running";
  job.status = "cancelled";
  queueState.jobs.delete(jobId);
  if (wasRunning) {
    queueState.cancelQueue.push({ jobId, userId: job.userId });
  }
  job.resolve({ ok: false, status: 499, error: "Cancelled by job owner." });
  return { found: true, forbidden: false, cancelled: true };
}

export function enqueueAndWaitForPollerJob(params: {
  kind: WorkerJobKind;
  userId: string;
  payload: Record<string, unknown>;
  jobId?: string;
  timeoutMs: number;
  signal?: AbortSignal;
}): Promise<{ ok: boolean; status: number; data?: Record<string, unknown>; error?: string }> {
  const id = (params.jobId || `q_${crypto.randomUUID()}`).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      const existing = queueState.jobs.get(id);
      if (existing) {
        existing.status = "failed";
        queueState.jobs.delete(id);
      }
      resolve({ ok: false, status: 504, error: "Timed out waiting for local Docker EDA poller." });
    }, params.timeoutMs);

    const finish = (val: { ok: boolean; status: number; data?: Record<string, unknown>; error?: string }) => {
      clearTimeout(timer);
      resolve(val);
    };

    if (params.signal) {
      params.signal.addEventListener(
        "abort",
        () => {
          cancelQueuedJob(id, params.userId);
          finish({ ok: false, status: 499, error: "Execution cancelled." });
        },
        { once: true }
      );
    }

    queueState.jobs.set(id, {
      id,
      kind: params.kind,
      userId: params.userId,
      payload: params.payload,
      status: "queued",
      createdAt: Date.now(),
      resolve: finish,
    });
    queueState.pendingOrder.push(id);
  });
}
