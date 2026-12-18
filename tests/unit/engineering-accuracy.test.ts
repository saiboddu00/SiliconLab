import { describe, expect, it } from "vitest";
import { analyzeClock } from "@/engines/clock";
import { convertUnit } from "@/engines/units";
import { calcOhmsLaw, calcRCRLFilter, calcVoltageDivider } from "@/engines/electronics";
import { convertNumberSystems, evaluateCircuit, evaluateGate, generateTruthTable, solveKMap } from "@/engines/digital";
import { parseSdc, extractVerilogPorts, validateSdcSecurity } from "@/engines/sdc";
import { analyzeStaPath } from "@/engines/sta";
import { analyzeCmos } from "@/engines/cmos";
import { analyzePhysicalDesign } from "@/engines/physical";
import { parseVcd } from "@/engines/vcd";
import { runEducationalVerilog } from "@/engines/verilog-lite";
import { runTclSubset } from "@/engines/tcl-lite";
import { generateGdsiiBinary } from "@/engines/gdsii";
import { analyzeNetlistTiming, buildEducationalPhysicalLayout, parseYosysNetlistJson } from "@/engines/yosys-synth";
import { parseDef, parseOpenStaReport } from "@/engines/def-parser";
import { hashPassword, verifyPassword, signSessionToken, verifySessionToken } from "@/lib/auth";
import {
  authorizeEdaExecution,
  getEdaBackendUrl,
  getValidWorkerToken,
  registerJobOwner,
  verifyJobOwnership,
} from "@/lib/eda-client";
import {
  cancelQueuedJob,
  claimNextPendingJob,
  completeQueuedJob,
  enqueueAndWaitForPollerJob,
  verifyWorkerBridgeToken,
} from "@/lib/worker-queue";
import { getSupabaseConfig } from "@/lib/supabase/config";

describe("Section 29: Engineering & VLSI Accuracy Verification", () => {
  it("verifies clock frequencies and periods accurately", () => {
    const base = {
      mode: "freq-to-period" as const,
      frequencyValue: 100,
      frequencyUnit: "MHz" as const,
      periodValue: 1,
      periodUnit: "ns" as const,
      dutyCyclePct: 50,
      dividerRatio: 2,
      multiplierRatio: 2,
      phaseDegrees: 90,
      launchLatencyNs: 0,
      captureLatencyNs: 0,
      jitterNs: 0,
      uncertaintyNs: 0,
      riseTimeNs: 0.1,
      fallTimeNs: 0.1,
      clockName: "clk",
      portName: "clk",
      windowDurationNs: 100,
    };

    expect(analyzeClock({ ...base, frequencyValue: 50 }).periodNs).toBeCloseTo(20, 6);
    expect(analyzeClock({ ...base, frequencyValue: 100 }).periodNs).toBeCloseTo(10, 6);
    expect(analyzeClock({ ...base, frequencyValue: 500 }).periodNs).toBeCloseTo(2, 6);
    expect(analyzeClock({ ...base, frequencyValue: 1, frequencyUnit: "GHz" }).periodNs).toBeCloseTo(1, 6);

    const tenNs = analyzeClock({ ...base, mode: "period-to-freq", periodValue: 10, periodUnit: "ns", dutyCyclePct: 50 });
    expect(tenNs.highTimeNs).toBeCloseTo(5, 6);
    expect(tenNs.lowTimeNs).toBeCloseTo(5, 6);
    expect(tenNs.sdcCommand).toBe("create_clock -name clk -period 10 [get_ports clk]");
  });

  it("verifies 1 ns = 1000 ps exact string (no IEEE-754 drift) and unit conversions", () => {
    const res = convertUnit("time", 1, "ns", "ps");
    expect(res.valid).toBe(true);
    expect(res.value).toBe(1000);
    expect(String(res.value)).toBe("1000");

    const tempInvalid = convertUnit("temperature", -300, "C", "K");
    expect(tempInvalid.valid).toBe(false);
  });

  it("verifies 5 V across 1 kΩ = 5 mA and electronics formulas", () => {
    const ohm = calcOhmsLaw("I", 5, 0, 1000);
    expect(ohm.valid).toBe(true);
    expect(ohm.primaryValue).toBeCloseTo(0.005, 6); // 5 mA

    const div = calcVoltageDivider(5, 1000, 1000);
    expect(div.primaryValue).toBeCloseTo(2.5, 6);

    const rc = calcRCRLFilter("rc", 1000, 1e-12);
    expect(rc.primaryValue).toBeCloseTo(1e-9, 12);
  });

  it("verifies truth tables for all supported logic gates", () => {
    expect(generateTruthTable("AND").rows.map((r) => r[2])).toEqual(["0", "0", "0", "1"]);
    expect(generateTruthTable("OR").rows.map((r) => r[2])).toEqual(["0", "1", "1", "1"]);
    expect(generateTruthTable("NOT").rows.map((r) => r[1])).toEqual(["1", "0"]);
    expect(generateTruthTable("NAND").rows.map((r) => r[2])).toEqual(["1", "1", "1", "0"]);
    expect(generateTruthTable("NOR").rows.map((r) => r[2])).toEqual(["1", "0", "0", "0"]);
    expect(generateTruthTable("XOR").rows.map((r) => r[2])).toEqual(["0", "1", "1", "0"]);
    expect(generateTruthTable("XNOR").rows.map((r) => r[2])).toEqual(["1", "0", "0", "1"]);
    expect(evaluateGate("AND", ["0", "X"])).toBe("0");
  });

  it("verifies signed/unsigned number conversions, K-map, and circuit evaluation", () => {
    const n = convertNumberSystems("-5", 10, 8);
    expect(n.valid).toBe(true);
    expect(n.binary).toBe("11111011");
    expect(n.signedDecimal).toBe(-5);
    expect(n.unsignedDecimal).toBe(251);
    expect(n.hexadecimal).toBe("FB");

    const kmap = solveKMap(2, [1, 2, 3]);
    expect(kmap.expression.length).toBeGreaterThan(0);

    const circ = evaluateCircuit(
      [
        { id: "a", kind: "INPUT", label: "A", x: 0, y: 0, value: "1" },
        { id: "b", kind: "INPUT", label: "B", x: 0, y: 0, value: "1" },
        { id: "g", kind: "XOR", label: "X1", x: 0, y: 0, value: "X" },
        { id: "o", kind: "OUTPUT", label: "Y", x: 0, y: 0, value: "X" },
      ],
      [
        { id: "w1", fromNodeId: "a", toNodeId: "g", toPinIndex: 0 },
        { id: "w2", fromNodeId: "b", toNodeId: "g", toPinIndex: 1 },
        { id: "w3", fromNodeId: "g", toNodeId: "o", toPinIndex: 0 },
      ]
    );
    expect(circ.hasCycle).toBe(false);
    expect(circ.nodes.find((x) => x.id === "o")?.value).toBe("0");
  });

  it("verifies setup and hold calculations under documented assumptions", () => {
    const sta = analyzeStaPath({
      clockPeriodNs: 10,
      launchLatencyNs: 0.5,
      captureLatencyNs: 0.5,
      tClkToQNs: 0.3,
      tCombMaxNs: 4.0,
      tCombMinNs: 0.5,
      tSetupNs: 0.2,
      tHoldNs: 0.1,
      uncertaintySetupNs: 0.1,
      uncertaintyHoldNs: 0.05,
      derateEarly: 1,
      derateLate: 1,
      cpprCreditNs: 0,
      recoveryTimeNs: 0.2,
      removalTimeNs: 0.1,
      minPulseWidthRequiredNs: 1.0,
      dutyCyclePct: 50,
    });
    expect(sta.valid).toBe(true);
    expect(sta.setupArrivalTimeNs).toBeCloseTo(4.8, 5);
    expect(sta.setupRequiredTimeNs).toBeCloseTo(10.2, 5);
    expect(sta.setupSlackNs).toBeCloseTo(5.4, 5);
    expect(sta.holdSlackNs).toBeCloseTo(0.65, 5);
  });

  it("verifies SDC parsing, OpenSTA duplicate replacement, -add multi-clock, design port validation & security", () => {
    const ports = ["clk", "rst_n", "en", "count"];
    const extracted = extractVerilogPorts(
      "module counter_4bit(input clk, input rst_n, input en, output reg [3:0] count); endmodule",
      "counter_4bit"
    );
    expect(extracted).toEqual(ports);

    // Periods: 10, 2, 5, 1, 0.5 ns
    expect(parseSdc("create_clock -name clk -period 10 [get_ports clk]", ports).clocks[0].frequencyMHz).toBeCloseTo(100, 6);
    expect(parseSdc("create_clock -name clk -period 2 [get_ports clk]", ports).clocks[0].frequencyMHz).toBeCloseTo(500, 6);
    expect(parseSdc("create_clock -name clk -period 5 [get_ports clk]", ports).clocks[0].frequencyMHz).toBeCloseTo(200, 6);
    expect(parseSdc("create_clock -name clk -period 1 [get_ports clk]", ports).clocks[0].frequencyMHz).toBeCloseTo(1000, 6);
    expect(parseSdc("create_clock -name clk -period 0.5 [get_ports clk]", ports).clocks[0].frequencyMHz).toBeCloseTo(2000, 6);

    // Duty cycles & waveforms
    const wfDefault = parseSdc("create_clock -name clk -period 10 [get_ports clk]", ports).clocks[0];
    expect(wfDefault.dutyCyclePct).toBeCloseTo(50, 6);

    const wf30 = parseSdc("create_clock -name clk -period 10 -waveform {0 3} [get_ports clk]", ports).clocks[0];
    expect(wf30.dutyCyclePct).toBeCloseTo(30, 6);
    expect(wf30.fallEdgeNs - wf30.riseEdgeNs).toBeCloseTo(3, 6);
    expect(wf30.periodNs - (wf30.fallEdgeNs - wf30.riseEdgeNs)).toBeCloseTo(7, 6);

    const wfShifted = parseSdc("create_clock -name clk -period 10 -waveform {2 7} [get_ports clk]", ports).clocks[0];
    expect(wfShifted.dutyCyclePct).toBeCloseTo(50, 6);
    expect(wfShifted.riseEdgeNs).toBe(2);
    expect(wfShifted.fallEdgeNs).toBe(7);

    // Duplicate clock replacement semantics (OpenSTA keeps the second 5 ns / 200 MHz definition)
    const dup = parseSdc(
      `
      create_clock -name clk -period 10 [get_ports clk]
      create_clock -name clk -period 5 [get_ports clk]
      set_false_path
      set_multicycle_path 2 -setup -from [get_cells a] -to [get_cells b]
    `,
      ports
    );
    expect(dup.clocks.length).toBe(1);
    expect(dup.clocks[0].periodNs).toBe(5);
    expect(dup.clocks[0].frequencyMHz).toBeCloseTo(200, 4);
    expect(dup.clockHistory.length).toBe(2);
    expect(dup.clockHistory[0].active).toBe(false);
    expect(dup.diagnostics.some((d) => d.message.includes("Duplicate clock"))).toBe(true);
    expect(dup.diagnostics.some((d) => d.severity === "warning")).toBe(true);

    // Intentional multi-clock via -add
    const multi = parseSdc(
      `
      create_clock -name clk_fast -period 5 [get_ports clk]
      create_clock -name clk_slow -period 10 -add [get_ports clk]
    `,
      ports
    );
    expect(multi.valid).toBe(true);
    expect(multi.clocks.length).toBe(2);

    // Nonexistent port & empty collection fail design validation cleanly
    const badPort = parseSdc("create_clock -name clk -period 10 [get_ports wrong_port]", ports);
    expect(badPort.syntaxValid).toBe(true);
    expect(badPort.designValid).toBe(false);
    expect(badPort.valid).toBe(false);
    expect(badPort.clocks.length).toBe(0);

    const emptyCol = parseSdc("create_clock -name clk -period 10 [get_ports ]", ports);
    expect(emptyCol.designValid).toBe(false);
    expect(emptyCol.valid).toBe(false);

    // Zero/negative period, invalid waveform, empty editor, unsupported command, unsafe Tcl
    expect(parseSdc("create_clock -name clk -period 0 [get_ports clk]", ports).valid).toBe(false);
    expect(parseSdc("create_clock -name clk -period -5 [get_ports clk]", ports).valid).toBe(false);
    expect(parseSdc("create_clock -name clk -period 10 -waveform {8 3} [get_ports clk]", ports).valid).toBe(false);
    expect(parseSdc("   \n# comment only", ports).valid).toBe(false);
    expect(parseSdc("foobar_cmd -x 1", ports).valid).toBe(false);

    const sec = parseSdc("exec rm -rf /", ports);
    expect(sec.valid).toBe(false);
    expect(sec.diagnostics.some((d) => d.category === "security")).toBe(true);
    expect(validateSdcSecurity("set fp [open /etc/passwd r]").length).toBe(1);
  });

  it("verifies CMOS, Physical Design, Verilog sim, Tcl subset, and VCD parsing", () => {
    const cmos = analyzeCmos({
      vddV: 1.0, vthNmosV: 0.35, vthPmosAbsV: 0.35, vgsV: 1.0, vdsV: 0.8,
      kPrimeUaPerV2: 200, widthOverLength: 2, cLoadFf: 100, rOnOhm: 1000,
      freqMHz: 1000, alphaActivity: 0.2, iLeakageNa: 10, iShortCircuitMa: 0.1,
    });
    expect(cmos.valid).toBe(true);
    expect(cmos.dynamicPowerMw).toBeCloseTo(0.02, 4);

    const pd = analyzePhysicalDesign({
      stdCellAreaUm2: 7000, macroAreaUm2: 0, targetUtilizationPct: 70,
      aspectRatioHtoW: 1, ioRingMarginUm: 0, wireLengthUm: 100, rPerUmOhm: 0.5, cPerUmFf: 0.2,
      totalPowerMw: 10, supplyVoltageV: 1, pdnResistanceOhm: 0.5, metalWidthUm: 1, metalThicknessUm: 1,
      numGates: 1000, avgBufferSpacingUm: 50,
    });
    expect(pd.coreAreaUm2).toBeCloseTo(10000, 4);

    const sim = runEducationalVerilog(`
      module tb;
        reg a, b; wire y;
        assign y = a & b;
        initial begin
          #0 a = 1; b = 1;
          #5 $display("y=%b", y);
        end
      endmodule
    `);
    expect(sim.success).toBe(true);
    expect(sim.stdout[0]).toContain("y=1");

    const vcd = parseVcd(sim.vcdText);
    expect(vcd.signals.length).toBeGreaterThanOrEqual(3);

    const tcl = runTclSubset(`set f 500\nset T [expr {1000.0 / $f}]\nputs "T=$T"`);
    expect(tcl.success).toBe(true);
    expect(tcl.stdout[0]).toBe("T=2");
  });

  it("handles invalid inputs gracefully", () => {
    expect(analyzeClock({
      mode: "freq-to-period", frequencyValue: -10, frequencyUnit: "MHz",
      periodValue: 1, periodUnit: "ns", dutyCyclePct: 50, dividerRatio: 1,
      multiplierRatio: 1, phaseDegrees: 0, launchLatencyNs: 0, captureLatencyNs: 0,
      jitterNs: 0, uncertaintyNs: 0, riseTimeNs: 0, fallTimeNs: 0,
      clockName: "c", portName: "c", windowDurationNs: 10,
    }).valid).toBe(false);

    expect(calcOhmsLaw("I", 5, 0, 0).valid).toBe(false);
    expect(convertNumberSystems("XYZ", 2, 8).valid).toBe(false);
  });

  it("verifies sequential Verilog simulation, Yosys netlist timing/layout, and Calma GDSII binary stream", () => {
    const seqSim = runEducationalVerilog(`
      module tb;
        reg clk, rst_n, en;
        reg [3:0] count;
        always @(posedge clk) begin
          if (!rst_n) count <= 4'b0000;
          else if (en) count <= count + 4'b0001;
        end
        initial begin
          #0 clk = 0; rst_n = 0; en = 1;
          #5 clk = 1; #5 clk = 0;
          #0 rst_n = 1;
          repeat (6) #5 clk = ~clk;
          #1 $display("cnt=%d", count);
        end
      endmodule
    `);
    expect(seqSim.success).toBe(true);
    expect(seqSim.stdout[0]).toContain("cnt=3");

    const sampleJson = JSON.stringify({
      modules: {
        mini: {
          ports: {
            clk: { direction: "input", bits: [2] },
            d: { direction: "input", bits: [3] },
            q: { direction: "output", bits: [4] },
          },
          cells: {
            u_inv: { type: "INV_X1", port_directions: { A: "input", Y: "output" }, connections: { A: [3], Y: [5] } },
            u_ff: { type: "DFF_X1", port_directions: { CK: "input", D: "input", Q: "output" }, connections: { CK: [2], D: [5], Q: [4] } },
          },
        },
      },
    });
    const graph = parseYosysNetlistJson(sampleJson);
    expect(graph.cells.length).toBe(2);
    const timing = analyzeNetlistTiming(graph, "create_clock -name clk -period 5 [get_ports clk]");
    expect(timing.wnsNs).toBeGreaterThan(4);

    const layout = buildEducationalPhysicalLayout(graph);
    expect(layout.placedCells.length).toBe(2);
    expect(layout.gdsByteLength).toBeGreaterThan(60);

    const gds = generateGdsiiBinary("mini", [{ layer: 11, x1Um: 0, y1Um: 0, x2Um: 1, y2Um: 1 }]);
    // Standard GDSII HEADER record: 00 06 00 02 02 58
    expect(gds[0]).toBe(0x00);
    expect(gds[1]).toBe(0x06);
    expect(gds[2]).toBe(0x00);
    expect(gds[3]).toBe(0x02);
    expect(gds[4]).toBe(0x02);
    expect(gds[5]).toBe(0x58);
  });

  it("verifies DEF/OpenSTA parsers and scrypt/HMAC session security", () => {
    const def = parseDef(`
      DESIGN counter_4bit ;
      UNITS DISTANCE MICRONS 1000 ;
      DIEAREA ( 0 0 ) ( 20000 20000 ) ;
      COMPONENTS 1 ;
      - u_ff DFF_X1 + PLACED ( 4000 5000 ) N ;
      END COMPONENTS
    `);
    expect(def.designName).toBe("counter_4bit");
    expect(def.dieWidthUm).toBe(20);
    expect(def.components[0].xUm).toBe(4);

    const sta = parseOpenStaReport("Startpoint: u_ff\nwns -0.15\ntns -0.45");
    expect(sta.wnsNs).toBe(-0.15);
    expect(sta.tnsNs).toBe(-0.45);
    expect(sta.pathCount).toBe(1);

    const hash = hashPassword("vlsi-secret-123");
    expect(verifyPassword("vlsi-secret-123", hash)).toBe(true);
    expect(verifyPassword("wrong-pass", hash)).toBe(false);

    const tok = signSessionToken({ userId: "u1", email: "a@b.com", name: "Test", role: "student" });
    expect(verifySessionToken(tok)?.userId).toBe("u1");
    expect(verifySessionToken(tok + "tamper")).toBeNull();

    // Verify Render host:port service discovery URL normalization
    const prevUrl = process.env.EDA_BACKEND_URL;
    process.env.EDA_BACKEND_URL = "siliconlab-eda-worker:10000";
    expect(getEdaBackendUrl()).toBe("http://siliconlab-eda-worker:10000");
    process.env.EDA_BACKEND_URL = "https://worker.example.com/";
    expect(getEdaBackendUrl()).toBe("https://worker.example.com");
    process.env.EDA_BACKEND_URL = prevUrl;
  });

  it("verifies Phase 8 fail-closed worker tokens, strict script blocking, ownership & rate gates", async () => {
    const prevUnsafe = process.env.EDA_ALLOW_PLAYGROUND_UNSAFE_LANGS;
    const prevTok = process.env.EDA_BACKEND_TOKEN;
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const prevKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    // 1. Fail-closed worker token checks
    delete process.env.EDA_BACKEND_TOKEN;
    expect(getValidWorkerToken()).toBeNull();
    expect(verifyWorkerBridgeToken("anything").valid).toBe(false);
    expect(verifyWorkerBridgeToken("anything").status).toBe(503);

    process.env.EDA_BACKEND_TOKEN = "replace-with-strong-random-secret";
    expect(getValidWorkerToken()).toBeNull();
    expect(verifyWorkerBridgeToken("replace-with-strong-random-secret").status).toBe(503);

    process.env.EDA_BACKEND_TOKEN = "strong-production-secret-token-987654";
    expect(getValidWorkerToken()).toBe("strong-production-secret-token-987654");
    expect(verifyWorkerBridgeToken("wrong").status).toBe(401);
    expect(verifyWorkerBridgeToken("strong-production-secret-token-987654").valid).toBe(true);

    // 2. Arbitrary remote scripts blocked by default (even when unset)
    delete process.env.EDA_ALLOW_PLAYGROUND_UNSAFE_LANGS;
    for (const blocked of ["bash", "python", "c", "cpp", "tcl", "opensta", "openroad"]) {
      const dec = await authorizeEdaExecution(blocked);
      expect(dec.allowed).toBe(false);
      expect(dec.status).toBe(403);
    }

    const allowedVerilog = await authorizeEdaExecution("verilog");
    expect(allowedVerilog.allowed).toBe(true);
    const allowedSdc = await authorizeEdaExecution("validated-sdc");
    expect(allowedSdc.allowed).toBe(true);

    // 3. Explicit Email Allowlist Fail-Closed Check
    const prevReqAllow = process.env.EDA_REQUIRE_ALLOWLIST;
    const prevAllowedEmails = process.env.EDA_ALLOWED_EMAILS;
    process.env.EDA_REQUIRE_ALLOWLIST = "true";
    delete process.env.EDA_ALLOWED_EMAILS;
    const emptyAllowlistDecision = await authorizeEdaExecution("verilog");
    expect(emptyAllowlistDecision.allowed).toBe(false);
    expect(emptyAllowlistDecision.status).toBe(403);
    if (prevReqAllow === undefined) delete process.env.EDA_REQUIRE_ALLOWLIST;
    else process.env.EDA_REQUIRE_ALLOWLIST = prevReqAllow;
    if (prevAllowedEmails === undefined) delete process.env.EDA_ALLOWED_EMAILS;
    else process.env.EDA_ALLOWED_EMAILS = prevAllowedEmails;

    // 4. Outbound Poller Queue Lifecycle + Cross-User Cancellation Ownership
    registerJobOwner("job_alice_1", "user-alice");
    expect(verifyJobOwnership("job_alice_1", "user-alice").allowed).toBe(true);
    expect(verifyJobOwnership("job_alice_1", "user-bob").allowed).toBe(false);
    expect(cancelQueuedJob("missing", "user-bob").forbidden).toBe(false);

    const jobPromise = enqueueAndWaitForPollerJob({
      kind: "sdc-sta",
      userId: "user-alice",
      payload: { verilog: "module t; endmodule", sdc: "" },
      jobId: "q_test_alice_1",
      timeoutMs: 5000,
    });
    const claimed = claimNextPendingJob("test-poller");
    expect(claimed.job?.id).toBe("q_test_alice_1");
    expect(claimed.job?.userId).toBe("user-alice");
    expect(cancelQueuedJob("q_test_alice_1", "user-bob").forbidden).toBe(true);
    completeQueuedJob({ jobId: "q_test_alice_1", status: "completed", result: { success: true } });
    const completed = await jobPromise;
    expect(completed.ok).toBe(true);
    expect(completed.data?.success).toBe(true);

    // Cancel running job propagates to next poller claim
    const jobPromise2 = enqueueAndWaitForPollerJob({
      kind: "rtl-to-gdsii",
      userId: "user-alice",
      payload: { verilog: "module t; endmodule" },
      jobId: "q_test_alice_2",
      timeoutMs: 5000,
    });
    const claimed2 = claimNextPendingJob("test-poller");
    expect(claimed2.job?.id).toBe("q_test_alice_2");
    const aliceCancel = cancelQueuedJob("q_test_alice_2", "user-alice");
    expect(aliceCancel.cancelled).toBe(true);
    const res2 = await jobPromise2;
    expect(res2.status).toBe(499);
    const cancelDrain = claimNextPendingJob("test-poller");
    expect(cancelDrain.cancelJobs.some((c) => c.jobId === "q_test_alice_2")).toBe(true);

    // 5. Supabase config resolution
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co/";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
    const cfg = getSupabaseConfig();
    expect(cfg.configured).toBe(true);
    expect(cfg.url).toBe("https://example.supabase.co");

    process.env.EDA_ALLOW_PLAYGROUND_UNSAFE_LANGS = prevUnsafe;
    process.env.EDA_BACKEND_TOKEN = prevTok;
    process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevKey;
  });
});
