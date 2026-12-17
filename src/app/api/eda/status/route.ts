import { NextResponse } from "next/server";
import { getEdaBackendUrl } from "@/lib/eda-client";

export async function GET() {
  const backendUrl = getEdaBackendUrl();
  if (!backendUrl) {
    return NextResponse.json({
      connected: false,
      message:
        "EDA_BACKEND_URL is not configured. Browser-native calculators, SDC/VCD/Tcl/Educational-Verilog engines are active; connect the Docker FastAPI backend for OpenSTA, Yosys, Icarus Verilog, Verilator, GHDL, and GCC/G++.",
    });
  }

  try {
    const res = await fetch(`${backendUrl}/health`, {
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return NextResponse.json({ connected: true, backend: data, message: "EDA Backend Connected." });
  } catch (err) {
    return NextResponse.json({
      connected: false,
      message: `EDA backend configured at ${backendUrl} is unreachable (${err instanceof Error ? err.message : "timeout"}).`,
    });
  }
}
