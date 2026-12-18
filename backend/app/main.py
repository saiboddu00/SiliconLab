import hmac
import os
import threading
import time
from collections import defaultdict
from contextlib import contextmanager
from typing import Dict, List, Optional

from fastapi import FastAPI, Header, HTTPException, Request
from pydantic import BaseModel, Field

from app.executor import (
    cancel_job,
    execute_sandboxed,
    get_tool_inventory,
    is_strict_sandbox_mode,
    run_real_rtl_to_gdsii,
    run_sdc_with_opensta,
)

app = FastAPI(title="SiliconLab Isolated EDA Execution Sandbox", version="3.0.0")

MAX_CODE_LEN = 100_000
RATE_WINDOW_SEC = 60
RATE_MAX_REQ = int(os.environ.get("EDA_RATE_LIMIT", "30"))
MAX_CONCURRENT_JOBS = int(os.environ.get("EDA_MAX_CONCURRENCY", "4"))

INSECURE_PLACEHOLDERS = {
    "replace-with-strong-random-secret",
    "changeme",
    "secret",
    "default",
    "password",
    "insecure",
}

_request_log: Dict[str, List[float]] = defaultdict(list)
_rate_lock = threading.Lock()
_concurrency_sem = threading.BoundedSemaphore(MAX_CONCURRENT_JOBS)


class ExecuteRequest(BaseModel):
    language: str = Field(..., min_length=1, max_length=32)
    code: str = Field(..., min_length=1, max_length=MAX_CODE_LEN)
    filename: Optional[str] = Field(default="design", max_length=64)
    job_id: Optional[str] = Field(default=None, max_length=64)


class ChipFlowRequest(BaseModel):
    verilog: str = Field(..., min_length=1, max_length=MAX_CODE_LEN)
    sdc: str = Field(default="", max_length=MAX_CODE_LEN)
    top_module: str = Field(default="top", min_length=1, max_length=48)
    job_id: Optional[str] = Field(default=None, max_length=64)


def _get_valid_worker_token() -> Optional[str]:
    token = (os.environ.get("EDA_BACKEND_TOKEN") or "").strip()
    if len(token) < 16 or token.lower() in INSECURE_PLACEHOLDERS:
        return None
    return token


def _verify_auth_and_rate(
    request: Request, x_worker_token: Optional[str], x_user_id: Optional[str] = None
) -> str:
    expected_token = _get_valid_worker_token()
    if not expected_token:
        # Fail closed when EDA_BACKEND_TOKEN is missing, weak, or a placeholder
        raise HTTPException(
            status_code=503,
            detail="Worker authentication failed closed: EDA_BACKEND_TOKEN is not configured securely.",
        )

    provided = (x_worker_token or "").strip()
    if not provided or not hmac.compare_digest(provided, expected_token):
        raise HTTPException(status_code=401, detail="Unauthorized worker token")

    client_ip = request.client.host if request.client else "unknown"
    owner_key = (x_user_id or "").strip()[:80] or "anonymous"
    now = time.monotonic()

    with _rate_lock:
        for bucket in (f"ip:{client_ip}", f"user:{owner_key}"):
            recent = [t for t in _request_log[bucket] if now - t < RATE_WINDOW_SEC]
            if len(recent) >= RATE_MAX_REQ:
                raise HTTPException(status_code=429, detail="Rate limit exceeded. Try again shortly.")
            recent.append(now)
            _request_log[bucket] = recent

    return owner_key


@contextmanager
def _acquire_worker_slot():
    acquired = _concurrency_sem.acquire(timeout=2.0)
    if not acquired:
        raise HTTPException(
            status_code=429,
            detail="EDA worker busy — concurrent execution limit reached. Please retry shortly.",
        )
    try:
        yield
    finally:
        _concurrency_sem.release()


@app.get("/health")
def health():
    return {
        "status": "ok",
        "authConfigured": _get_valid_worker_token() is not None,
        "strictSandbox": is_strict_sandbox_mode(),
        "maxConcurrency": MAX_CONCURRENT_JOBS,
        "tools": get_tool_inventory(),
    }


@app.post("/api/v1/execute")
def execute(
    req: ExecuteRequest,
    request: Request,
    x_worker_token: Optional[str] = Header(default=None),
    x_user_id: Optional[str] = Header(default=None),
):
    owner = _verify_auth_and_rate(request, x_worker_token, x_user_id)
    with _acquire_worker_slot():
        return execute_sandboxed(
            req.language, req.code, req.filename or "design", job_id=req.job_id, owner_id=owner
        )


@app.post("/api/v1/cancel/{job_id}")
def cancel(
    job_id: str,
    request: Request,
    x_worker_token: Optional[str] = Header(default=None),
    x_user_id: Optional[str] = Header(default=None),
):
    owner = _verify_auth_and_rate(request, x_worker_token, x_user_id)
    res = cancel_job(job_id, owner_id=owner)
    if res.get("forbidden"):
        raise HTTPException(status_code=403, detail="Cannot cancel a job belonging to another user.")
    return {"cancelled": bool(res.get("cancelled")), "jobId": job_id}


@app.post("/api/v1/rtl-to-gdsii")
def rtl_to_gdsii(
    req: ChipFlowRequest,
    request: Request,
    x_worker_token: Optional[str] = Header(default=None),
    x_user_id: Optional[str] = Header(default=None),
):
    owner = _verify_auth_and_rate(request, x_worker_token, x_user_id)
    with _acquire_worker_slot():
        return run_real_rtl_to_gdsii(
            req.verilog, req.sdc, req.top_module, job_id=req.job_id, owner_id=owner
        )


@app.post("/api/v1/sdc-sta")
def sdc_sta(
    req: ChipFlowRequest,
    request: Request,
    x_worker_token: Optional[str] = Header(default=None),
    x_user_id: Optional[str] = Header(default=None),
):
    owner = _verify_auth_and_rate(request, x_worker_token, x_user_id)
    with _acquire_worker_slot():
        return run_sdc_with_opensta(
            req.verilog, req.sdc, req.top_module, job_id=req.job_id, owner_id=owner
        )
