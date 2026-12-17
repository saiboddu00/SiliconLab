import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { authorizeEdaExecution, getEdaBackendUrl, getEdaWorkerHeaders } from "@/lib/eda-client";
import {
  analyzeNetlistTiming,
  buildEducationalPhysicalLayout,
  parseYosysNetlistJson,
} from "@/engines/yosys-synth";
import { parseDef, parseOpenStaReport } from "@/engines/def-parser";

export async function POST(req: NextRequest) {
  let body: { verilog?: string; sdc?: string; topModule?: string; stage?: "synthesize" | "timing" | "chip" };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const verilog = String(body.verilog || "");
  const sdc = String(body.sdc || "");
  const stage = body.stage || "chip";
  if (!verilog.trim() || verilog.length > 100_000) {
    return NextResponse.json(
      { success: false, error: "Verilog RTL code (1 to 100,000 chars) is required." },
      { status: 400 }
    );
  }

  // If external OpenROAD/OpenSTA backend is configured and caller is authorized for remote execution
  const authz = await authorizeEdaExecution("verilog");
  const backendUrl = authz.allowed ? getEdaBackendUrl() : null;
  if (backendUrl && stage === "chip") {
    try {
      const hRes = await fetch(`${backendUrl}/health`, { signal: AbortSignal.timeout(2500) });
      if (hRes.ok) {
        const hJson = (await hRes.json()) as { tools?: Record<string, boolean> };
        if (hJson.tools?.openroad && hJson.tools?.opensta && hJson.tools?.yosys) {
          const fRes = await fetch(`${backendUrl}/api/v1/rtl-to-gdsii`, {
            method: "POST",
            headers: getEdaWorkerHeaders(),
            body: JSON.stringify({ verilog, sdc, top_module: body.topModule || "top" }),
            signal: AbortSignal.timeout(75000),
          });
          if (fRes.ok) {
            const bData = await fRes.json();
            if (bData.success) {
              const netlist = parseYosysNetlistJson(bData.netlistJson);
              const timing = analyzeNetlistTiming(netlist, sdc);
              const physical = buildEducationalPhysicalLayout(netlist);
              const parsedDef = bData.routedDef ? parseDef(bData.routedDef) : null;
              const parsedSta = bData.staReport ? parseOpenStaReport(bData.staReport) : null;
              if (bData.gdsBase64) {
                physical.gdsBase64 = bData.gdsBase64;
                physical.gdsByteLength = Buffer.from(bData.gdsBase64, "base64").length;
              }
              if (parsedDef && parsedDef.components.length > 0) {
                physical.dieWidthUm = parsedDef.dieWidthUm;
                physical.dieHeightUm = parsedDef.dieHeightUm;
                physical.placedCells = parsedDef.components.map((c, idx) => ({
                  cellId: c.name,
                  type: c.macro,
                  isSequential: /DFF/i.test(c.macro),
                  row: idx,
                  xUm: c.xUm,
                  yUm: c.yUm,
                  wUm: 1.14,
                  hUm: 1.4,
                }));
              }
              if (parsedSta && parsedSta.wnsNs !== null) {
                timing.wnsNs = parsedSta.wnsNs;
              }
              if (parsedSta && parsedSta.tnsNs !== null) {
                timing.tnsNs = parsedSta.tnsNs;
              }
              return NextResponse.json({
                success: true,
                realBackendUsed: true,
                synthesisEngine: "Real Yosys (Nangate45 PDK)",
                timingEngine: "Real OpenSTA Sign-off Engine (OpenROAD)",
                physicalEngine: "Real OpenROAD Floorplan + Placement + CTS + Detailed Route + KLayout GDSII",
                gateVerilog: bData.gateVerilog,
                netlist,
                timing,
                physical,
                parsedDef,
                parsedSta,
                staReport: bData.staReport,
                drcReport: bData.drcReport || "",
                klayoutLog: bData.klayoutLog || "",
                routedDef: bData.routedDef,
                yosysLog: bData.openroadLog || "",
              });
            }
          }
        }
      }
    } catch {
      // Backend unreachable -> fall through transparently to YoWASP Yosys WASM
    }
  }

  const dutVerilog = extractSynthesizableRtl(verilog);

  try {
    const { runYosys } = await import("@yowasp/yosys");
    const pdkDir = path.join(process.cwd(), "pdk", "edu_45nm");
    const libText = fs.readFileSync(path.join(pdkDir, "edu_45nm.lib"), "utf8");
    const cellsMapText = fs.readFileSync(path.join(pdkDir, "edu_cells_map.v"), "utf8");

    const topFlag = body.topModule ? `-top ${body.topModule.replace(/[^a-zA-Z0-9_]/g, "")}` : "";
    const yosysScript = [
      "read_verilog design.v",
      `hierarchy -check ${topFlag}`.trim(),
      "proc; opt; fsm; opt; memory; opt; techmap; opt",
      "dfflibmap -liberty edu.lib",
      "simplemap",
      "techmap -map cells_map.v",
      "clean",
      "stat -liberty edu.lib",
      "write_verilog -noattr gate.v",
      "write_json netlist.json",
    ].join("; ");

    let logs = "";
    const filesOut = await runYosys(
      ["-p", yosysScript],
      {
        "design.v": dutVerilog,
        "edu.lib": libText,
        "cells_map.v": cellsMapText,
      },
      {
        stdout: (chunk: Uint8Array | null) => {
          if (chunk) logs += Buffer.from(chunk).toString("utf8");
        },
        stderr: (chunk: Uint8Array | null) => {
          if (chunk) logs += Buffer.from(chunk).toString("utf8");
        },
      }
    );

    const gateVerilog = String(filesOut?.["gate.v"] || "");
    const netlistJson = String(filesOut?.["netlist.json"] || "");
    if (!netlistJson) {
      return NextResponse.json(
        { success: false, error: "Yosys synthesis produced no netlist JSON.", logs },
        { status: 422 }
      );
    }

    const netlist = parseYosysNetlistJson(netlistJson);
    const timing = analyzeNetlistTiming(netlist, sdc);
    const physical = buildEducationalPhysicalLayout(netlist);

    return NextResponse.json({
      success: true,
      realBackendUsed: false,
      synthesisEngine: "YoWASP Yosys 0.70+188 (WebAssembly, edu_45nm.lib)",
      timingEngine: "SiliconLab Liberty Path Analyzer (edu_45nm.lib + SDC)",
      physicalEngine: physical.engineLabel,
      gateVerilog,
      netlist,
      timing,
      physical,
      yosysLog: logs.slice(-8000),
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Yosys synthesis failed.",
      },
      { status: 500 }
    );
  }
}

function extractSynthesizableRtl(code: string): string {
  const withoutTb = code.replace(/module\s+(?:tb|testbench[a-zA-Z0-9_]*)\b[\s\S]*?endmodule/gi, "").trim();
  return withoutTb || code;
}
