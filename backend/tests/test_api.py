import os
import threading
import time
from fastapi.testclient import TestClient
from app.main import app
from app import executor
from app.poller import _is_allowed_poll_url, _verify_local_token
from fastapi import HTTPException
import pytest

client = TestClient(app)
VALID_TEST_TOKEN = "unit-test-strong-token-9876543210abcdef"
AUTH_HEADERS = {"X-Worker-Token": VALID_TEST_TOKEN, "X-User-Id": "user-alice"}


def _with_token(fn):
    prev = os.environ.get("EDA_BACKEND_TOKEN")
    os.environ["EDA_BACKEND_TOKEN"] = VALID_TEST_TOKEN
    try:
        return fn()
    finally:
        if prev is None:
            os.environ.pop("EDA_BACKEND_TOKEN", None)
        else:
            os.environ["EDA_BACKEND_TOKEN"] = prev


def test_health_inventory():
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["strictSandbox"] is True
    assert "maxConcurrency" in body
    assert "openroad" in body["tools"]
    assert "opensta" in body["tools"]
    assert "klayout" in body["tools"]


def test_fail_closed_when_token_missing_or_placeholder():
    prev = os.environ.pop("EDA_BACKEND_TOKEN", None)
    try:
        res_missing = client.post("/api/v1/execute", json={"language": "verilog", "code": "module t; endmodule"})
        assert res_missing.status_code == 503

        os.environ["EDA_BACKEND_TOKEN"] = "replace-with-strong-random-secret"
        res_placeholder = client.post(
            "/api/v1/execute",
            headers={"X-Worker-Token": "replace-with-strong-random-secret"},
            json={"language": "verilog", "code": "module t; endmodule"},
        )
        assert res_placeholder.status_code == 503

        with pytest.raises(HTTPException) as exc_info:
            _verify_local_token("replace-with-strong-random-secret")
        assert exc_info.value.status_code == 503
    finally:
        if prev is not None:
            os.environ["EDA_BACKEND_TOKEN"] = prev


def test_reject_invalid_worker_token():
    def _run():
        unauth = client.post("/api/v1/execute", json={"language": "verilog", "code": "module t; endmodule"})
        assert unauth.status_code == 401
        wrong = client.post(
            "/api/v1/execute",
            headers={"X-Worker-Token": "wrong-token-000000000000"},
            json={"language": "verilog", "code": "module t; endmodule"},
        )
        assert wrong.status_code == 401

    _with_token(_run)


def test_reject_oversized_payload():
    def _run():
        res = client.post("/api/v1/execute", headers=AUTH_HEADERS, json={"language": "verilog", "code": "a" * 100001})
        assert res.status_code == 422

    _with_token(_run)


def test_reject_path_traversal_and_hdl_escapes():
    def _run():
        res = client.post(
            "/api/v1/execute",
            headers=AUTH_HEADERS,
            json={"language": "verilog", "code": "module t; endmodule", "filename": "../../etc/passwd"},
        )
        assert res.status_code == 200
        assert res.json()["success"] is False
        assert res.json().get("securityRejected") is True

        for bad_hdl in [
            '`include "/etc/passwd"\nmodule t; endmodule',
            'module t; initial $system("cat /etc/passwd"); endmodule',
            'module t; integer f; initial f = $fopen("/proc/self/environ", "r"); endmodule',
        ]:
            hres = client.post("/api/v1/execute", headers=AUTH_HEADERS, json={"language": "verilog", "code": bad_hdl})
            assert hres.status_code == 200
            assert hres.json()["success"] is False
            assert hres.json().get("securityRejected") is True

    _with_token(_run)


def test_strict_sandbox_blocks_arbitrary_remote_scripts():
    def _run():
        for lang, code in [
            ("python", "print(1)"),
            ("shell", "ls -la"),
            ("c", "int main(){return 0;}"),
            ("cpp", "int main(){return 0;}"),
            ("tcl", "puts hi"),
            ("opensta", "read_verilog x.v"),
            ("openroad", "initialize_floorplan"),
        ]:
            res = client.post("/api/v1/execute", headers=AUTH_HEADERS, json={"language": lang, "code": code})
            assert res.status_code == 200
            body = res.json()
            assert body["success"] is False
            assert body.get("securityRejected") is True
            assert body["engine"] == "security"

    _with_token(_run)


def test_sdc_sta_rejects_unsafe_tcl_commands():
    verilog = "module counter_4bit(input clk, output reg q); always @(posedge clk) q <= ~q; endmodule"

    def _run():
        for bad_cmd in [
            "exec ls -la",
            "set fp [open /etc/passwd r]",
            "file delete -force /tmp/x",
            "socket localhost 8080",
            "source /etc/hosts",
        ]:
            res = client.post(
                "/api/v1/sdc-sta",
                headers=AUTH_HEADERS,
                json={"verilog": verilog, "sdc": bad_cmd, "top_module": "counter_4bit"},
            )
            assert res.status_code == 200
            body = res.json()
            assert body["success"] is False
            assert body.get("securityRejected") is True

    _with_token(_run)


def test_cross_user_job_cancellation_forbidden():
    def _run():
        # Simulate an active job registered to user-alice
        with executor._proc_lock:
            executor._job_owners["alice_job_99"] = "user-alice"
        try:
            bob_cancel = client.post(
                "/api/v1/cancel/alice_job_99",
                headers={"X-Worker-Token": VALID_TEST_TOKEN, "X-User-Id": "user-bob"},
            )
            assert bob_cancel.status_code == 403
        finally:
            with executor._proc_lock:
                executor._job_owners.pop("alice_job_99", None)

    _with_token(_run)


def test_outbound_poller_https_enforcement():
    assert _is_allowed_poll_url("https://siliconlab.onrender.com") is True
    assert _is_allowed_poll_url("http://127.0.0.1:3002") is True
    assert _is_allowed_poll_url("http://siliconlab.onrender.com") is False
    assert _is_allowed_poll_url("http://evil.example.com") is False
