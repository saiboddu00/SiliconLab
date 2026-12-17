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
    run_real_rtl_to_gdsii,
    run_sdc_with_opensta,
)

app = FastAPI(title="SiliconLab Isolated EDA & Code Execution API", version="2.1.0")

MAX_CODE_LEN = 100_000
RATE_WINDOW_SEC = 60
RATE_MAX_REQ = int(os.environ.get("EDA_RATE_LIMIT", "30"))
MAX_CONCURRENT_JOBS = int(os.environ.get("EDA_MAX_CONCURRENCY", "4"))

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


def _verify_auth_and_rate(request: Request, x_worker_token: Optional[str]) -> None:
    expected_token = os.environ.get("EDA_BACKEND_TOKEN")
    if expected_token:
        provided = x_worker_token or ""
        if not hmac.compare_digest(provided, expected_token):
            raise HTTPException(status_code=401, detail="Unauthorized worker token")

    client_ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    with _rate_lock:
        recent = [t for t in _request_log[client_ip] if now - t < RATE_WINDOW_SEC]
        if len(recent) >= RATE_MAX_REQ:
            raise HTTPException(status_code=429, detail="Rate limit exceeded. Try again shortly.")
        recent.append(now)
        _request_log[client_ip] = recent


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
        "maxConcurrency": MAX_CONCURRENT_JOBS,
        "tools": get_tool_inventory(),
    }


@app.post("/api/v1/execute")
def execute(
    req: ExecuteRequest,
    request: Request,
    x_worker_token: Optional[str] = Header(default=None),
):
    _verify_auth_and_rate(request, x_worker_token)
    with _acquire_worker_slot():
        return execute_sandboxed(req.language, req.code, req.filename or "design", job_id=req.job_id)


@app.post("/api/v1/cancel/{job_id}")
def cancel(
    job_id: str,
    request: Request,
    x_worker_token: Optional[str] = Header(default=None),
):
    _verify_auth_and_rate(request, x_worker_token)
    terminated = cancel_job(job_id)
    return {"cancelled": terminated, "jobId": job_id}


@app.post("/api/v1/rtl-to-gdsii")
def rtl_to_gdsii(
    req: ChipFlowRequest,
    request: Request,
    x_worker_token: Optional[str] = Header(default=None),
):
    _verify_auth_and_rate(request, x_worker_token)
    with _acquire_worker_slot():
        return run_real_rtl_to_gdsii(req.verilog, req.sdc, req.top_module)


@app.post("/api/v1/sdc-sta")
def sdc_sta(
    req: ChipFlowRequest,
    request: Request,
    x_worker_token: Optional[str] = Header(default=None),
):
    _verify_auth_and_rate(request, x_worker_token)
    with _acquire_worker_slot():
        return run_sdc_with_opensta(req.verilog, req.sdc, req.top_module)
