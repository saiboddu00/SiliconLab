import base64
import os
import re
import shutil
import signal
import subprocess
import tempfile
import threading
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

TIMEOUT_SECONDS = 20
FLOW_TIMEOUT_SECONDS = 120
MAX_OUTPUT_BYTES = 128_000
MAX_NOFILE = 128

_active_procs: Dict[str, subprocess.Popen[str]] = {}
_job_owners: Dict[str, str] = {}
_proc_lock = threading.Lock()


def is_strict_sandbox_mode() -> bool:
    return os.environ.get("EDA_STRICT_SANDBOX", "true").lower() == "true"


def cancel_job(job_id: str, owner_id: Optional[str] = None) -> Dict[str, Any]:
    clean_id = sanitize_identifier(job_id, "")
    if not clean_id:
        return {"cancelled": False, "forbidden": False}
    with _proc_lock:
        recorded_owner = _job_owners.get(clean_id)
        if recorded_owner and owner_id and recorded_owner != owner_id:
            return {"cancelled": False, "forbidden": True}
        proc = _active_procs.get(clean_id)
    if not proc:
        return {"cancelled": False, "forbidden": False}
    try:
        if os.name == "posix":
            os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
        else:
            proc.kill()
        return {"cancelled": True, "forbidden": False}
    except Exception:
        return {"cancelled": False, "forbidden": False}


def _available(tool: str) -> bool:
    return shutil.which(tool) is not None


def get_tool_inventory() -> Dict[str, bool]:
    return {
        "iverilog": _available("iverilog"),
        "vvp": _available("vvp"),
        "verilator": _available("verilator"),
        "ghdl": _available("ghdl"),
        "yosys": _available("yosys"),
        "opensta": _available("sta") or _available("openroad"),
        "openroad": _available("openroad"),
        "klayout": _available("klayout"),
        "tclsh": _available("tclsh"),
        "gcc": _available("gcc"),
        "g++": _available("g++"),
        "python3": _available("python3"),
    }


def sanitize_identifier(name: str, default: str = "design") -> str:
    clean = re.sub(r"[^a-zA-Z0-9_]", "_", name or default)
    return clean[:48] or default


def _posix_limits(cpu_sec: int, mem_mb: int = 0):
    if os.name != "posix":
        return None
    import resource

    def _apply():
        # Cap CPU time, max file size (32 MB), open file descriptors, and optional virtual memory
        resource.setrlimit(resource.RLIMIT_CPU, (cpu_sec, cpu_sec + 2))
        resource.setrlimit(resource.RLIMIT_FSIZE, (32 * 1024 * 1024, 32 * 1024 * 1024))
        try:
            resource.setrlimit(resource.RLIMIT_NOFILE, (MAX_NOFILE, MAX_NOFILE))
        except Exception:
            pass
        if mem_mb > 0 and hasattr(resource, "RLIMIT_AS"):
            limit_bytes = mem_mb * 1024 * 1024
            try:
                resource.setrlimit(resource.RLIMIT_AS, (limit_bytes, limit_bytes))
            except Exception:
                pass

    return _apply


def _run_cmd(
    cmd: List[str],
    cwd: Path,
    timeout: int = TIMEOUT_SECONDS,
    job_id: Optional[str] = None,
    mem_mb: int = 0,
    owner_id: Optional[str] = None,
) -> subprocess.CompletedProcess[str]:
    # Strict clean environment: never inherit EDA_BACKEND_TOKEN or host secrets
    env = {
        "PATH": os.environ.get(
            "PATH",
            "/OpenROAD-flow-scripts/tools/install/OpenROAD/bin:/OpenROAD-flow-scripts/tools/install/yosys/bin:/opt/orfs-python/bin:/usr/local/bin:/usr/bin:/bin",
        ),
        "HOME": str(cwd),
        "TMPDIR": str(cwd),
    }
    clean_job = sanitize_identifier(job_id, "") if job_id else None
    clean_owner = (owner_id or "").strip()[:80]
    proc = subprocess.Popen(
        cmd,
        cwd=str(cwd),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        env=env,
        start_new_session=(os.name == "posix"),
        preexec_fn=_posix_limits(timeout, mem_mb),
    )
    if clean_job:
        with _proc_lock:
            _active_procs[clean_job] = proc
            if clean_owner:
                _job_owners[clean_job] = clean_owner
    try:
        stdout, stderr = proc.communicate(timeout=timeout)
        return subprocess.CompletedProcess(cmd, proc.returncode, stdout, stderr)
    except subprocess.TimeoutExpired:
        try:
            if os.name == "posix":
                os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
            else:
                proc.kill()
        except Exception:
            proc.kill()
        proc.communicate()
        raise
    finally:
        if clean_job:
            with _proc_lock:
                _active_procs.pop(clean_job, None)
                _job_owners.pop(clean_job, None)


UNSAFE_SANDBOX_TCL_RE = re.compile(
    r"(?:^|[\s;\[{])(exec|socket|http|load|unload|registry|dde|interp|open\s+/|file\s+(?:delete|copy|rename|mkdir))\b|\$::?env\b",
    re.IGNORECASE,
)

UNSAFE_SHELL_RE = re.compile(
    r"(/etc/(?:passwd|shadow|hosts)|/proc/|\b(curl|wget|nc|netcat|ssh|scp|sudo|su|chmod|chown|mkfs|dd)\b|rm\s+-rf\s+/|:\s*\(\s*\)\s*\{)",
    re.IGNORECASE,
)

UNSAFE_HDL_RE = re.compile(
    r"(\x00|`include\s+[\"'](?:[^\"']*(?:/|\.\.|\\)[^\"']*)[\"']|\$system\b|\$(?:fopen|readmem[bh])\s*\(\s*[\"'][^\"']*(?:/etc/|/proc/|/srv/|/var/|\.\.|\\)[^\"']*[\"'])",
    re.IGNORECASE,
)


def _validate_hdl_security(code: str) -> Optional[str]:
    if not code or "\x00" in code:
        return "Null bytes or empty HDL rejected."
    m = UNSAFE_HDL_RE.search(code)
    if m:
        return f"Restricted HDL path/system directive rejected by sandbox security policy."
    return None


STRICT_ALLOWED_EXECUTE_LANGS = {"verilog", "systemverilog", "vhdl", "yosys"}


def execute_sandboxed(
    language: str, code: str, filename: str = "design", job_id: Optional[str] = None, owner_id: Optional[str] = None
) -> Dict[str, Any]:
    lang = language.lower().strip()
    start = time.monotonic()

    if ".." in filename or "/" in filename or "\\" in filename:
        return {"success": False, "securityRejected": True, "engine": "security", "stdout": [], "stderr": ["Invalid filename path characters rejected."]}

    if is_strict_sandbox_mode() and lang not in STRICT_ALLOWED_EXECUTE_LANGS:
        return {
            "success": False,
            "securityRejected": True,
            "engine": "security",
            "stdout": [],
            "stderr": [
                f"Direct remote execution of '{lang}' is blocked by strict sandbox policy. Use browser Pyodide (Python), Educational Tcl, Validated SDC Studio (/labs/sdc), or RTL-to-GDSII Studio (/labs/workflow)."
            ],
        }

    if lang in ("verilog", "systemverilog", "vhdl", "yosys"):
        hdl_err = _validate_hdl_security(code)
        if hdl_err:
            return {"success": False, "securityRejected": True, "engine": "security", "stdout": [], "stderr": [hdl_err]}

    with tempfile.TemporaryDirectory(prefix="siliconlab_") as tmp:
        workdir = Path(tmp)
        try:
            os.chmod(workdir, 0o700)
        except Exception:
            pass
        try:
            if lang == "verilog":
                if not (_available("iverilog") and _available("vvp")):
                    return {"success": False, "engine": "iverilog", "stdout": [], "stderr": ["iverilog/vvp not installed in worker"]}
                src = workdir / "design.v"
                vvp_out = workdir / "sim.vvp"
                src.write_text(code, encoding="utf-8")
                c_res = _run_cmd(["iverilog", "-g2012", "-o", str(vvp_out), str(src)], workdir, job_id=job_id, owner_id=owner_id)
                if c_res.returncode != 0:
                    return {"success": False, "engine": "Icarus Verilog", "stdout": [], "stderr": c_res.stderr.splitlines()}
                r_res = _run_cmd(["vvp", str(vvp_out)], workdir, job_id=job_id, owner_id=owner_id)
                vcd_content = None
                for vcd_file in workdir.glob("*.vcd"):
                    vcd_content = vcd_file.read_text(encoding="utf-8", errors="replace")[:200_000]
                    break
                return {
                    "success": r_res.returncode == 0,
                    "engine": "Icarus Verilog",
                    "stdout": r_res.stdout[:MAX_OUTPUT_BYTES].splitlines(),
                    "stderr": r_res.stderr[:MAX_OUTPUT_BYTES].splitlines(),
                    "vcd": vcd_content,
                }

            if lang == "systemverilog":
                if not _available("verilator"):
                    return {"success": False, "engine": "verilator", "stdout": [], "stderr": ["verilator not installed in worker"]}
                src = workdir / "design.sv"
                src.write_text(code if code.endswith("\n") else code + "\n", encoding="utf-8")
                res = _run_cmd(["verilator", "--lint-only", "-Wall", "-Wno-DECLFILENAME", str(src)], workdir)
                return {
                    "success": res.returncode == 0,
                    "engine": "Verilator",
                    "stdout": res.stdout.splitlines() or (["Verilator lint passed with 0 errors."] if res.returncode == 0 else []),
                    "stderr": res.stderr.splitlines(),
                }

            if lang == "vhdl":
                if not _available("ghdl"):
                    return {"success": False, "engine": "ghdl", "stdout": [], "stderr": ["ghdl not installed in worker"]}
                src = workdir / "design.vhd"
                src.write_text(code, encoding="utf-8")
                res = _run_cmd(["ghdl", "-a", str(src)], workdir)
                return {
                    "success": res.returncode == 0,
                    "engine": "GHDL",
                    "stdout": res.stdout.splitlines() or (["GHDL analysis succeeded."] if res.returncode == 0 else []),
                    "stderr": res.stderr.splitlines(),
                }

            if lang == "yosys":
                if not _available("yosys"):
                    return {"success": False, "engine": "yosys", "stdout": [], "stderr": ["yosys not installed in worker"]}
                src = workdir / "design.v"
                src.write_text(code, encoding="utf-8")
                res = _run_cmd(["yosys", "-p", f"read_verilog {src}; synth; stat"], workdir)
                return {"success": res.returncode == 0, "engine": "Yosys", "stdout": res.stdout[:MAX_OUTPUT_BYTES].splitlines(), "stderr": res.stderr.splitlines()}

            if lang == "opensta":
                bin_cmd = "sta" if _available("sta") else "openroad"
                if not _available(bin_cmd):
                    return {"success": False, "engine": "OpenSTA", "stdout": [], "stderr": ["OpenSTA not installed in worker"]}
                src = workdir / "run_sta.tcl"
                src.write_text(code, encoding="utf-8")
                res = _run_cmd([bin_cmd, "-exit", str(src)], workdir)
                return {"success": res.returncode == 0, "engine": "OpenSTA (OpenROAD)", "stdout": res.stdout[:MAX_OUTPUT_BYTES].splitlines(), "stderr": res.stderr.splitlines()}

            if lang == "openroad":
                if not _available("openroad"):
                    return {"success": False, "engine": "OpenROAD", "stdout": [], "stderr": ["`openroad` not installed in worker"]}
                src = workdir / "flow.tcl"
                src.write_text(code, encoding="utf-8")
                res = _run_cmd(["openroad", "-exit", str(src)], workdir, timeout=FLOW_TIMEOUT_SECONDS)
                return {"success": res.returncode == 0, "engine": "OpenROAD", "stdout": res.stdout[:MAX_OUTPUT_BYTES].splitlines(), "stderr": res.stderr.splitlines()}

            if lang == "tcl":
                if UNSAFE_SANDBOX_TCL_RE.search(code):
                    return {
                        "success": False,
                        "engine": "security",
                        "stdout": [],
                        "stderr": ["Unsafe Tcl command (e.g. exec, socket, filesystem escape) blocked by sandbox policy."],
                    }
                if not _available("tclsh"):
                    return {"success": False, "engine": "tclsh", "stdout": [], "stderr": ["tclsh not installed in worker"]}
                src = workdir / "script.tcl"
                src.write_text(code, encoding="utf-8")
                res = _run_cmd(["tclsh", str(src)], workdir, job_id=job_id, mem_mb=512)
                return {"success": res.returncode == 0, "engine": "tclsh", "stdout": res.stdout.splitlines(), "stderr": res.stderr.splitlines()}

            if lang == "python":
                py_bin = "python3" if _available("python3") else "python"
                if not _available(py_bin):
                    return {"success": False, "engine": "python3", "stdout": [], "stderr": ["python3 not installed"]}
                src = workdir / "script.py"
                src.write_text(code, encoding="utf-8")
                res = _run_cmd([py_bin, "-I", str(src)], workdir, job_id=job_id, mem_mb=512)
                return {"success": res.returncode == 0, "engine": "Python 3 (-I isolated)", "stdout": res.stdout[:MAX_OUTPUT_BYTES].splitlines(), "stderr": res.stderr.splitlines()}

            if lang in ("c", "cpp"):
                compiler = "gcc" if lang == "c" else "g++"
                if not _available(compiler):
                    return {"success": False, "engine": compiler, "stdout": [], "stderr": [f"{compiler} not installed in worker"]}
                ext = "c" if lang == "c" else "cpp"
                src = workdir / f"main.{ext}"
                exe = workdir / "a.out"
                src.write_text(code, encoding="utf-8")
                c_res = _run_cmd([compiler, "-O2", "-Wall", str(src), "-o", str(exe)], workdir, job_id=job_id, mem_mb=768)
                if c_res.returncode != 0:
                    return {"success": False, "engine": compiler, "stdout": [], "stderr": c_res.stderr.splitlines()}
                r_res = _run_cmd([str(exe)], workdir, job_id=job_id, mem_mb=512)
                return {"success": r_res.returncode == 0, "engine": compiler, "stdout": r_res.stdout[:MAX_OUTPUT_BYTES].splitlines(), "stderr": r_res.stderr.splitlines()}

            if lang == "shell":
                if os.environ.get("ALLOW_PUBLIC_SHELL", "true").lower() != "true":
                    return {
                        "success": False,
                        "engine": "security",
                        "stdout": [],
                        "stderr": [
                            "Interactive shell execution is disabled in hosted cloud mode because container sandboxing is restricted to VLSI EDA tools."
                        ],
                    }
                if UNSAFE_SHELL_RE.search(code):
                    return {
                        "success": False,
                        "engine": "security",
                        "stdout": [],
                        "stderr": ["Restricted shell policy blocked privileged, network, or system-path command."],
                    }
                if not _available("bash"):
                    return {"success": False, "engine": "bash", "stdout": [], "stderr": ["bash not installed"]}
                src = workdir / "script.sh"
                src.write_text(code, encoding="utf-8")
                res = _run_cmd(["bash", "-r", str(src)], workdir, job_id=job_id, mem_mb=512)
                return {"success": res.returncode == 0, "engine": "Restricted bash (-r)", "stdout": res.stdout[:MAX_OUTPUT_BYTES].splitlines(), "stderr": res.stderr.splitlines()}

            return {"success": False, "engine": "unsupported", "stdout": [], "stderr": [f"Unsupported language: {language}"]}
        except subprocess.TimeoutExpired:
            return {"success": False, "engine": lang, "stdout": [], "stderr": [f"Execution timed out after {TIMEOUT_SECONDS}s"]}
        finally:
            _ = round(time.monotonic() - start, 3)


def run_real_rtl_to_gdsii(
    verilog: str, sdc: str, top_module: str, job_id: Optional[str] = None, owner_id: Optional[str] = None
) -> Dict[str, Any]:
    """
    Executes the genuine Yosys + OpenSTA + OpenROAD + KLayout RTL-to-GDSII pipeline
    using the Nangate45 open PDK bundled in ORFS.
    """
    hdl_err = _validate_hdl_security(verilog)
    if hdl_err:
        return {"success": False, "securityRejected": True, "error": hdl_err}
    sec_errs = _validate_sdc_security(sdc or "")
    if sec_errs:
        return {"success": False, "securityRejected": True, "error": sec_errs[0]}

    inventory = get_tool_inventory()
    missing = [t for t in ("yosys", "openroad") if not inventory.get(t)]
    if missing:
        return {
            "success": False,
            "missingTools": missing,
            "error": f"Real RTL-to-GDSII backend requires missing tools: {', '.join(missing)}.",
        }

    pdk_dir = Path(os.environ.get("SILICONLAB_PDK_DIR", "/OpenROAD-flow-scripts/flow/platforms/nangate45"))
    lib_path = pdk_dir / "lib" / "NangateOpenCellLibrary_typical.lib"
    tech_lef = pdk_dir / "lef" / "NangateOpenCellLibrary.tech.lef"
    macro_lef = pdk_dir / "lef" / "NangateOpenCellLibrary.macro.mod.lef"
    cell_gds = pdk_dir / "gds" / "NangateOpenCellLibrary.gds"
    lyt_file = pdk_dir / "FreePDK45.lyt"
    tracks_tcl = pdk_dir / "make_tracks.tcl"
    setrc_tcl = pdk_dir / "setRC.tcl"

    if not (lib_path.exists() and tech_lef.exists() and macro_lef.exists()):
        return {"success": False, "error": f"Nangate45 PDK files not found under {pdk_dir}"}

    top = sanitize_identifier(top_module, "top")
    if not re.match(r"^[a-zA-Z_][a-zA-Z0-9_]{0,47}$", top):
        top = "top"
    dut_verilog = re.sub(r"module\s+(?:tb|testbench[a-zA-Z0-9_]*)\b[\s\S]*?endmodule", "", verilog, flags=re.IGNORECASE).strip() or verilog

    with tempfile.TemporaryDirectory(prefix="siliconlab_flow_") as tmp:
        workdir = Path(tmp)
        try:
            os.chmod(workdir, 0o700)
        except Exception:
            pass
        (workdir / "design.v").write_text(dut_verilog, encoding="utf-8")
        (workdir / "constraints.sdc").write_text(sdc or "", encoding="utf-8")

        # 1. Real Yosys synthesis mapped to Nangate45 typical library
        ys = (
            f"read_verilog design.v; hierarchy -check -top {top}; proc; opt; fsm; opt; memory; opt; "
            f"techmap; opt; dfflibmap -liberty {lib_path}; abc -liberty {lib_path}; clean; "
            f"stat -liberty {lib_path}; write_verilog -noattr gate.v; write_json netlist.json"
        )
        y_res = _run_cmd(["yosys", "-p", ys], workdir, timeout=FLOW_TIMEOUT_SECONDS, job_id=job_id, owner_id=owner_id)
        if y_res.returncode != 0:
            return {"success": False, "stage": "yosys", "error": y_res.stderr, "logs": y_res.stdout}

        # 2. Real OpenSTA (via OpenROAD) timing report
        sta_tcl = f"""
read_liberty {lib_path}
read_lef {tech_lef}
read_lef {macro_lef}
read_verilog gate.v
link_design {top}
read_sdc constraints.sdc
source {setrc_tcl}
report_checks -path_delay min_max -fields {{slew cap input_pins nets}} -digits 3
report_wns
report_tns
"""
        (workdir / "run_sta.tcl").write_text(sta_tcl, encoding="utf-8")
        sta_res = _run_cmd(["openroad", "-no_init", "-exit", "run_sta.tcl"], workdir, timeout=FLOW_TIMEOUT_SECONDS, job_id=job_id, owner_id=owner_id)

        # 3. Real OpenROAD Floorplan -> Tracks -> Pins -> Placement -> CTS -> Routing -> DEF
        or_tcl = f"""
read_liberty {lib_path}
read_lef {tech_lef}
read_lef {macro_lef}
read_verilog gate.v
link_design {top}
read_sdc constraints.sdc
source {setrc_tcl}
initialize_floorplan -utilization 40 -aspect_ratio 1.0 -core_space 4.0 -site FreePDK45_38x28_10R_NP_162NW_34O
source {tracks_tcl}
place_pins -hor_layers metal3 -ver_layers metal2
global_placement -density 0.65
detailed_placement
if {{[llength [all_clocks]] > 0}} {{
  clock_tree_synthesis -root_buf BUF_X4 -buf_list "BUF_X1 BUF_X2 BUF_X4"
  detailed_placement
}}
set_routing_layers -signal metal2-metal6 -clock metal3-metal6
global_route -congestion_iterations 20
detailed_route -output_drc or_drc.rpt
write_def routed.def
"""
        (workdir / "or_flow.tcl").write_text(or_tcl, encoding="utf-8")
        or_res = _run_cmd(["openroad", "-no_init", "-exit", "or_flow.tcl"], workdir, timeout=FLOW_TIMEOUT_SECONDS, job_id=job_id, owner_id=owner_id)

        routed_def = (workdir / "routed.def").read_text(encoding="utf-8") if (workdir / "routed.def").exists() else ""
        drc_rpt = (workdir / "or_drc.rpt").read_text(encoding="utf-8") if (workdir / "or_drc.rpt").exists() else ""

        # 4. Real KLayout DEF-to-GDSII stream generation & verification
        gds_b64 = ""
        klayout_log = ""
        def2stream = Path("/OpenROAD-flow-scripts/flow/util/def2stream.py")
        if routed_def and def2stream.exists() and cell_gds.exists() and lyt_file.exists():
            kl_cmd = [
                "python3",
                str(def2stream),
                "--design-name",
                top,
                "--in-def",
                "routed.def",
                "--in-files",
                str(cell_gds),
                "--tech-file",
                str(lyt_file),
                "--out-file",
                "chip.gds",
            ]
            kl_res = _run_cmd(kl_cmd, workdir, timeout=FLOW_TIMEOUT_SECONDS)
            klayout_log = kl_res.stdout + "\n" + kl_res.stderr
            gds_file = workdir / "chip.gds"
            if gds_file.exists():
                gds_bytes = gds_file.read_bytes()
                gds_b64 = base64.b64encode(gds_bytes).decode("ascii")
                # Verify readable via klayout.db
                v_res = _run_cmd(
                    ["python3", "-c", "import klayout.db as db; l=db.Layout(); l.read('chip.gds'); print('KLayout GDS verified: top=', l.top_cell().name, 'cells=', l.cells(), 'dbu=', l.dbu)"],
                    workdir,
                )
                klayout_log += "\n" + v_res.stdout + v_res.stderr

        return {
            "success": True,
            "engine": "Real Yosys + OpenSTA + OpenROAD + KLayout (Nangate45 PDK)",
            "gateVerilog": (workdir / "gate.v").read_text(encoding="utf-8"),
            "netlistJson": (workdir / "netlist.json").read_text(encoding="utf-8"),
            "staReport": sta_res.stdout + "\n" + sta_res.stderr,
            "openroadLog": or_res.stdout + "\n" + or_res.stderr,
            "routedDef": routed_def,
            "drcReport": drc_rpt,
            "klayoutLog": klayout_log,
            "gdsBase64": gds_b64,
        }


UNSAFE_SDC_RE = re.compile(
    r"(?:^|[\s;\[{])(exec|open|close|read|puts|file|socket|http|load|unload|package|source|cd|pwd|glob|exit|interp|after|vwait|fconfigure|fcopy|flush|seek|tell|chan|encoding|registry|dde|auto_load|eval|uplevel)\b|\$::?env\b|\benv\s*\(|\||`",
    re.IGNORECASE,
)


EMPTY_COLLECTION_RE = re.compile(
    r"\[(get_(?:ports|pins|cells|clocks|nets))\s*(?:\{\s*\})?\s*\]",
    re.IGNORECASE,
)


def _validate_sdc_security(sdc: str) -> List[str]:
    errors: List[str] = []
    for idx, raw_line in enumerate(sdc.splitlines(), start=1):
        trimmed = raw_line.strip()
        if not trimmed or trimmed.startswith("#"):
            continue
        m = UNSAFE_SDC_RE.search(trimmed)
        if m:
            tok = m.group(1) or m.group(0).strip()
            errors.append(
                f"Line {idx}: Unsafe Tcl command or operator '{tok}' blocked by SDC sandbox policy."
            )
    return errors


def _validate_sdc_empty_collections(sdc: str) -> List[str]:
    errors: List[str] = []
    for idx, raw_line in enumerate(sdc.splitlines(), start=1):
        trimmed = raw_line.strip()
        if not trimmed or trimmed.startswith("#"):
            continue
        m = EMPTY_COLLECTION_RE.search(trimmed)
        if m:
            errors.append(
                f"Line {idx}: Empty object collection '[{m.group(1)}]' is invalid; specify a port or object name."
            )
    return errors


def run_sdc_with_opensta(
    verilog: str, sdc: str, top_module: str, job_id: Optional[str] = None, owner_id: Optional[str] = None
) -> Dict[str, Any]:
    """
    Synthesizes the selected hardware design with Yosys to Nangate45, validates SDC security
    and zero-period / empty collection edge cases, runs real OpenSTA (OpenROAD), inspects
    warnings/errors (including STA-0366 port not found), and returns verified clock properties.
    """
    start = time.monotonic()
    hdl_err = _validate_hdl_security(verilog or "")
    if hdl_err:
        return {
            "success": False,
            "securityRejected": True,
            "syntaxValid": False,
            "designValid": False,
            "engine": "OpenSTA Security Gate",
            "topModule": sanitize_identifier(top_module, "counter_4bit"),
            "error": hdl_err,
            "openstaErrors": [hdl_err],
            "openstaWarnings": [],
            "designPorts": [],
            "effectiveClocks": [],
            "durationMs": int((time.monotonic() - start) * 1000),
            "stdout": "",
            "stderr": hdl_err,
        }
    sec_errors = _validate_sdc_security(sdc or "")
    if sec_errors:
        return {
            "success": False,
            "securityRejected": True,
            "syntaxValid": False,
            "designValid": False,
            "engine": "OpenSTA Security Gate",
            "topModule": sanitize_identifier(top_module, "counter_4bit"),
            "error": sec_errors[0],
            "openstaErrors": sec_errors,
            "openstaWarnings": [],
            "designPorts": [],
            "effectiveClocks": [],
            "durationMs": int((time.monotonic() - start) * 1000),
            "stdout": "",
            "stderr": "\n".join(sec_errors),
        }

    empty_errors = _validate_sdc_empty_collections(sdc or "")
    if empty_errors:
        return {
            "success": False,
            "securityRejected": False,
            "syntaxValid": True,
            "designValid": False,
            "engine": "Real OpenSTA Pre-Validation",
            "topModule": sanitize_identifier(top_module, "counter_4bit"),
            "error": empty_errors[0],
            "openstaErrors": empty_errors,
            "openstaWarnings": [],
            "designPorts": [],
            "effectiveClocks": [],
            "durationMs": int((time.monotonic() - start) * 1000),
            "stdout": "",
            "stderr": "\n".join(empty_errors),
        }

    inventory = get_tool_inventory()
    if not (inventory.get("yosys") and inventory.get("openroad")):
        return {
            "success": False,
            "error": "Yosys/OpenROAD not installed in worker.",
            "durationMs": int((time.monotonic() - start) * 1000),
        }

    pdk_dir = Path(os.environ.get("SILICONLAB_PDK_DIR", "/OpenROAD-flow-scripts/flow/platforms/nangate45"))
    lib_path = pdk_dir / "lib" / "NangateOpenCellLibrary_typical.lib"
    tech_lef = pdk_dir / "lef" / "NangateOpenCellLibrary.tech.lef"
    macro_lef = pdk_dir / "lef" / "NangateOpenCellLibrary.macro.mod.lef"
    setrc_tcl = pdk_dir / "setRC.tcl"

    top = sanitize_identifier(top_module, "counter_4bit")
    if not re.match(r"^[a-zA-Z_][a-zA-Z0-9_]{0,47}$", top):
        top = "counter_4bit"
    dut_verilog = re.sub(r"module\s+(?:tb|testbench[a-zA-Z0-9_]*)\b[\s\S]*?endmodule", "", verilog, flags=re.IGNORECASE).strip() or verilog

    with tempfile.TemporaryDirectory(prefix="siliconlab_sdc_") as tmp:
        workdir = Path(tmp)
        try:
            os.chmod(workdir, 0o700)
        except Exception:
            pass
        (workdir / "design.v").write_text(dut_verilog, encoding="utf-8")
        (workdir / "constraints.sdc").write_text(sdc or "", encoding="utf-8")

        try:
            ys = (
                f"read_verilog design.v; hierarchy -check -top {top}; proc; opt; fsm; opt; memory; opt; "
                f"techmap; opt; dfflibmap -liberty {lib_path}; abc -liberty {lib_path}; clean; "
                f"write_verilog -noattr gate.v"
            )
            y_res = _run_cmd(["yosys", "-p", ys], workdir, timeout=FLOW_TIMEOUT_SECONDS)
            if y_res.returncode != 0:
                return {
                    "success": False,
                    "stage": "yosys",
                    "error": y_res.stderr or y_res.stdout,
                    "durationMs": int((time.monotonic() - start) * 1000),
                }

            sta_tcl = f"""
read_liberty {lib_path}
read_lef {tech_lef}
read_lef {macro_lef}
read_verilog gate.v
link_design {top}
set _sl_ports {{}}
foreach _p [get_ports *] {{ lappend _sl_ports [get_name $_p] }}
puts "SILICONLAB_PORTS_BEGIN:$_sl_ports:SILICONLAB_PORTS_END"
read_sdc constraints.sdc
source {setrc_tcl}
puts "SILICONLAB_CLOCK_PROPS_BEGIN"
report_clock_properties
puts "SILICONLAB_CLOCK_PROPS_END"
foreach _c [all_clocks] {{
  set _cname [get_name $_c]
  set _cper [get_property $_c period]
  set _csrcs {{}}
  foreach _s [get_property $_c sources] {{ lappend _csrcs [get_full_name $_s] }}
  puts "SILICONLAB_CLK_META|$_cname|$_cper|[join $_csrcs ,]"
}}
report_checks -path_delay min_max -fields {{slew cap input_pins}} -digits 3
report_wns
report_tns
"""
            (workdir / "run_sdc_sta.tcl").write_text(sta_tcl, encoding="utf-8")
            sta_res = _run_cmd(["openroad", "-no_init", "-exit", "run_sdc_sta.tcl"], workdir, timeout=45)
        except subprocess.TimeoutExpired:
            return {
                "success": False,
                "timedOut": True,
                "engine": "Real OpenSTA (OpenROAD, Nangate45 PDK)",
                "topModule": top,
                "error": "OpenSTA execution timed out after 45s.",
                "openstaErrors": ["Execution timed out after 45s."],
                "openstaWarnings": [],
                "durationMs": int((time.monotonic() - start) * 1000),
                "stdout": "",
                "stderr": "Execution timed out after 45s.",
            }

        combined_out = (sta_res.stdout or "") + "\n" + (sta_res.stderr or "")

        # Extract actual design ports from OpenSTA (strip Tcl braces on vector indices)
        design_ports: List[str] = []
        pm = re.search(r"SILICONLAB_PORTS_BEGIN:(.*?):SILICONLAB_PORTS_END", combined_out)
        if pm:
            design_ports = [p.strip().strip("{}") for p in pm.group(1).split() if p.strip()]

        # Extract source port mappings per clock
        clk_sources: Dict[str, List[str]] = {}
        for m in re.finditer(r"SILICONLAB_CLK_META\|([^|]+)\|([^|]+)\|([^\r\n]*)", combined_out):
            cname = m.group(1).strip()
            srcs = [s.strip() for s in m.group(3).split(",") if s.strip()]
            clk_sources[cname] = srcs

        # Extract effective clock rows from report_clock_properties
        effective_clocks: List[Dict[str, Any]] = []
        cp_m = re.search(r"SILICONLAB_CLOCK_PROPS_BEGIN([\s\S]*?)SILICONLAB_CLOCK_PROPS_END", combined_out)
        if cp_m:
            for line in cp_m.group(1).splitlines():
                line_s = line.strip()
                if not line_s or line_s.startswith("Clock") or line_s.startswith("---"):
                    continue
                parts = line_s.split()
                if len(parts) >= 4:
                    cname = parts[0]
                    try:
                        per = float(parts[1])
                        rise = float(parts[2])
                        fall = float(parts[3])
                    except ValueError:
                        continue
                    freq = round(1000.0 / per, 6) if per > 0 else 0.0
                    duty = round(((fall - rise) / per) * 100.0, 4) if per > 0 else 0.0
                    effective_clocks.append({
                        "name": cname,
                        "periodNs": per,
                        "riseEdgeNs": rise,
                        "fallEdgeNs": fall,
                        "frequencyMHz": freq,
                        "dutyCyclePct": duty,
                        "sourcePorts": clk_sources.get(cname, []),
                    })

        # Detect OpenSTA errors & critical constraint-binding failures (e.g. STA-0366 port not found)
        opensta_errors: List[str] = []
        opensta_warnings: List[str] = []
        design_failures: List[str] = []

        for line in combined_out.splitlines():
            ls = line.strip()
            if "[ERROR" in ls or "sta_error" in ls:
                opensta_errors.append(ls)
            elif "[WARNING" in ls:
                opensta_warnings.append(ls)
                if "STA-0366" in ls or "not found" in ls.lower() or "empty" in ls.lower():
                    design_failures.append(ls)

        # Also fail if any create_clock had zero period in OpenSTA or [get_ports ...] bound to empty sources
        for ec in effective_clocks:
            if ec["periodNs"] <= 0:
                design_failures.append(f"Clock '{ec['name']}' has non-positive period ({ec['periodNs']} ns) in OpenSTA.")
        if re.search(r"create_clock[^\n]*\[get_ports\b", sdc or ""):
            for ec in effective_clocks:
                if len(ec.get("sourcePorts", [])) == 0:
                    design_failures.append(
                        f"Clock '{ec['name']}' specified [get_ports ...] but bound to 0 ports in design '{top}'. Valid ports: {', '.join(design_ports)}."
                    )

        # Filter internal markers from user-visible stdout
        clean_stdout_lines = [
            l
            for l in (sta_res.stdout or "").splitlines()
            if not l.startswith("SILICONLAB_")
        ]

        design_valid = len(design_failures) == 0
        overall_success = (sta_res.returncode == 0) and (len(opensta_errors) == 0) and design_valid

        return {
            "success": overall_success,
            "syntaxValid": sta_res.returncode == 0 and len(opensta_errors) == 0,
            "designValid": design_valid,
            "engine": "Real OpenSTA (OpenROAD, Nangate45 PDK)",
            "topModule": top,
            "designPorts": design_ports,
            "effectiveClocks": effective_clocks,
            "openstaErrors": opensta_errors + design_failures,
            "openstaWarnings": opensta_warnings,
            "durationMs": int((time.monotonic() - start) * 1000),
            "stdout": "\n".join(clean_stdout_lines)[:MAX_OUTPUT_BYTES],
            "stderr": (sta_res.stderr or "")[:MAX_OUTPUT_BYTES],
        }
