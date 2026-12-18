"""
SiliconLab Isolated Gateway + Outbound Poller (`eda-gateway`).

Security boundaries:
1. Bound strictly to 127.0.0.1:8000 on the host (never exposed publicly).
2. Zero user code executes inside this container; all jobs forward across
   `eda_internal` (internal: true, zero internet egress) to `http://eda-sandbox:8000`.
3. Never mounts the Docker socket (`/var/run/docker.sock`).
4. When SILICONLAB_WEB_URL is configured (e.g. https://<your-app>.onrender.com),
   opens outbound-only HTTPS polling to claim queued jobs cleanly without
   exposing any port on the local PC.
"""

import hmac
import os
import threading
import time
from contextlib import asynccontextmanager
from typing import Optional

import httpx
from fastapi import FastAPI, Header, HTTPException, Request, Response

SANDBOX_URL = (os.environ.get("SANDBOX_URL") or "http://eda-sandbox:8000").rstrip("/")
INSECURE_PLACEHOLDERS = {
    "replace-with-strong-random-secret",
    "changeme",
    "secret",
    "default",
    "password",
    "insecure",
}


def _get_token() -> Optional[str]:
    tok = (os.environ.get("EDA_BACKEND_TOKEN") or "").strip()
    if len(tok) < 16 or tok.lower() in INSECURE_PLACEHOLDERS:
        return None
    return tok


def _verify_local_token(x_worker_token: Optional[str]) -> str:
    expected = _get_token()
    if not expected:
        raise HTTPException(status_code=503, detail="Worker token missing or insecure; failing closed.")
    if not x_worker_token or not hmac.compare_digest(x_worker_token.strip(), expected):
        raise HTTPException(status_code=401, detail="Unauthorized worker token")
    return expected


def _is_allowed_poll_url(web_url: str) -> bool:
    if web_url.startswith("https://"):
        return True
    # Permit plain HTTP only for explicit local/container test targets
    return (
        web_url.startswith("http://127.0.0.1")
        or web_url.startswith("http://localhost")
        or web_url.startswith("http://host.docker.internal")
    )


def _run_outbound_poller(stop_event: threading.Event) -> None:
    if os.environ.get("SILICONLAB_POLL_ENABLED", "false").lower() != "true":
        return
    web_url = (os.environ.get("SILICONLAB_WEB_URL") or "").strip().rstrip("/")
    if not web_url or not _is_allowed_poll_url(web_url):
        return

    poll_sec = max(1.5, float(os.environ.get("SILICONLAB_POLL_INTERVAL_SEC", "2.0")))
    worker_id = (os.environ.get("SILICONLAB_WORKER_ID") or "local-pc-docker").strip()[:48]

    with httpx.Client(timeout=15.0) as cloud, httpx.Client(timeout=130.0) as sandbox:
        while not stop_event.is_set():
            token = _get_token()
            if not token:
                stop_event.wait(5.0)
                continue

            headers = {
                "X-Worker-Token": token,
                "X-Worker-Id": worker_id,
                "User-Agent": "SiliconLab-Outbound-Poller/3.0",
            }
            try:
                claim_res = cloud.get(f"{web_url}/api/eda/worker/next", headers=headers)
                if claim_res.status_code != 200:
                    stop_event.wait(poll_sec)
                    continue
                data = claim_res.json()

                # Propagate owner cancellations to sandbox
                for citem in data.get("cancelJobs") or []:
                    cid = str(citem.get("jobId") or "")
                    cuser = str(citem.get("userId") or "")
                    if cid:
                        try:
                            sandbox.post(
                                f"{SANDBOX_URL}/api/v1/cancel/{cid}",
                                headers={"X-Worker-Token": token, "X-User-Id": cuser},
                            )
                        except Exception:
                            pass

                job = data.get("job")
                if not job:
                    stop_event.wait(poll_sec)
                    continue

                job_id = str(job["id"])
                kind = str(job["kind"])
                owner_id = str(job.get("userId") or "remote-user")
                payload = dict(job.get("payload") or {})

                endpoint = {
                    "execute": "/api/v1/execute",
                    "sdc-sta": "/api/v1/sdc-sta",
                    "rtl-to-gdsii": "/api/v1/rtl-to-gdsii",
                }.get(kind)

                if not endpoint:
                    cloud.post(
                        f"{web_url}/api/eda/worker/complete",
                        headers=headers,
                        json={"jobId": job_id, "status": "failed", "error": f"Unknown job kind: {kind}"},
                    )
                    continue

                sb_headers = {"X-Worker-Token": token, "X-User-Id": owner_id}
                payload["job_id"] = job_id
                sb_res = sandbox.post(f"{SANDBOX_URL}{endpoint}", headers=sb_headers, json=payload)
                result_json = sb_res.json()
                cloud.post(
                    f"{web_url}/api/eda/worker/complete",
                    headers=headers,
                    json={
                        "jobId": job_id,
                        "status": "completed" if sb_res.status_code == 200 else "failed",
                        "result": result_json,
                        "error": None if sb_res.status_code == 200 else result_json.get("detail", "Sandbox error"),
                    },
                )
            except Exception:
                # Never crash poller loop on transient internet/Render cold starts
                stop_event.wait(max(poll_sec, 3.0))


_stop_event = threading.Event()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    t = threading.Thread(target=_run_outbound_poller, args=(_stop_event,), daemon=True)
    t.start()
    try:
        yield
    finally:
        _stop_event.set()
        t.join(timeout=2.0)


app = FastAPI(title="SiliconLab Outbound Gateway", version="3.0.0", lifespan=lifespan)


@app.get("/health")
def health():
    try:
        with httpx.Client(timeout=4.0) as c:
            r = c.get(f"{SANDBOX_URL}/health")
            data = r.json()
            data["gatewayMode"] = (
                "outbound-poller+loopback"
                if (os.environ.get("SILICONLAB_WEB_URL") or "").strip()
                else "loopback-only"
            )
            return data
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Sandbox offline: {exc}")


async def _forward(path: str, request: Request, x_worker_token: Optional[str], x_user_id: Optional[str]):
    token = _verify_local_token(x_worker_token)
    body = await request.body()
    headers = {
        "Content-Type": "application/json",
        "X-Worker-Token": token,
        **({"X-User-Id": x_user_id} if x_user_id else {}),
    }
    async with httpx.AsyncClient(timeout=130.0) as c:
        res = await c.post(f"{SANDBOX_URL}{path}", content=body, headers=headers)
        return Response(content=res.content, status_code=res.status_code, media_type="application/json")


@app.post("/api/v1/execute")
async def proxy_execute(
    request: Request,
    x_worker_token: Optional[str] = Header(default=None),
    x_user_id: Optional[str] = Header(default=None),
):
    return await _forward("/api/v1/execute", request, x_worker_token, x_user_id)


@app.post("/api/v1/sdc-sta")
async def proxy_sdc(
    request: Request,
    x_worker_token: Optional[str] = Header(default=None),
    x_user_id: Optional[str] = Header(default=None),
):
    return await _forward("/api/v1/sdc-sta", request, x_worker_token, x_user_id)


@app.post("/api/v1/rtl-to-gdsii")
async def proxy_chip(
    request: Request,
    x_worker_token: Optional[str] = Header(default=None),
    x_user_id: Optional[str] = Header(default=None),
):
    return await _forward("/api/v1/rtl-to-gdsii", request, x_worker_token, x_user_id)


@app.post("/api/v1/cancel/{job_id}")
async def proxy_cancel(
    job_id: str,
    request: Request,
    x_worker_token: Optional[str] = Header(default=None),
    x_user_id: Optional[str] = Header(default=None),
):
    return await _forward(f"/api/v1/cancel/{job_id}", request, x_worker_token, x_user_id)
