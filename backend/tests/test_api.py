import os
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health_inventory():
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert "maxConcurrency" in body
    assert "openroad" in body["tools"]
    assert "opensta" in body["tools"]
    assert "klayout" in body["tools"]


def test_reject_oversized_payload():
    res = client.post("/api/v1/execute", json={"language": "verilog", "code": "a" * 100001})
    assert res.status_code == 422


def test_reject_path_traversal_filename():
    res = client.post(
        "/api/v1/execute",
        json={"language": "verilog", "code": "module t; endmodule", "filename": "../../etc/passwd"},
    )
    assert res.status_code == 200
    assert res.json()["success"] is False
    assert "Invalid filename" in res.json()["stderr"][0]


def test_reject_unsupported_language():
    res = client.post("/api/v1/execute", json={"language": "ruby", "code": "puts 1"})
    assert res.status_code == 200
    assert res.json()["success"] is False


def test_worker_token_enforcement():
    os.environ["EDA_BACKEND_TOKEN"] = "secret-test-token"
    try:
        unauth = client.post("/api/v1/execute", json={"language": "tcl", "code": "puts hi"})
        assert unauth.status_code == 401
        auth = client.post(
            "/api/v1/execute",
            headers={"X-Worker-Token": "secret-test-token"},
            json={"language": "tcl", "code": "puts hi"},
        )
        assert auth.status_code == 200
    finally:
        os.environ.pop("EDA_BACKEND_TOKEN", None)


def test_sdc_sta_rejects_unsafe_tcl_commands():
    verilog = "module counter_4bit(input clk, output reg q); always @(posedge clk) q <= ~q; endmodule"
    for bad_cmd in [
        "exec ls -la",
        "set fp [open /etc/passwd r]",
        "file delete -force /tmp/x",
        "socket localhost 8080",
        "source /etc/hosts",
    ]:
        res = client.post(
            "/api/v1/sdc-sta",
            json={"verilog": verilog, "sdc": bad_cmd, "top_module": "counter_4bit"},
        )
        assert res.status_code == 200
        body = res.json()
        assert body["success"] is False
        assert body.get("securityRejected") is True


def test_playground_sandbox_blocks_tcl_and_shell_escapes():
    for bad_tcl in ["exec rm -rf /tmp/test", "socket localhost 80", "open /etc/passwd r"]:
        res = client.post("/api/v1/execute", json={"language": "tcl", "code": bad_tcl})
        assert res.status_code == 200
        assert res.json()["success"] is False
        assert res.json()["engine"] == "security"

    for bad_sh in ["cat /etc/passwd", "curl https://example.com", "wget http://bad.local"]:
        res = client.post("/api/v1/execute", json={"language": "shell", "code": bad_sh})
        assert res.status_code == 200
        assert res.json()["success"] is False
        assert res.json()["engine"] == "security"


def test_cloud_mode_disables_public_shell_and_cancel_endpoint_works():
    os.environ["ALLOW_PUBLIC_SHELL"] = "false"
    try:
        res = client.post("/api/v1/execute", json={"language": "shell", "code": "echo hello"})
        assert res.status_code == 200
        assert res.json()["success"] is False
        assert "cloud mode" in res.json()["stderr"][0]
    finally:
        os.environ.pop("ALLOW_PUBLIC_SHELL", None)

    c_res = client.post("/api/v1/cancel/nonexistent_job_123")
    assert c_res.status_code == 200
    assert c_res.json()["cancelled"] is False


