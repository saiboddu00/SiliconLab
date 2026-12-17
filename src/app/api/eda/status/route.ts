import { NextResponse } from "next/server";
import { getEdaBackendUrl } from "@/lib/eda-client";

export async function GET() {
  const backendUrl = getEdaBackendUrl();
  const requireAuth = process.env.EDA_REQUIRE_AUTH === "true";
  const unsafeLangsDisabled = process.env.EDA_ALLOW_PLAYGROUND_UNSAFE_LANGS === "false";

  if (!backendUrl) {
    return NextResponse.json({
      connected: false,
      configured: false,
      requireAuth,
      unsafeLangsDisabled,
      message:
        "Local Docker EDA worker is offline (EDA_BACKEND_URL not connected). Learning Academy, Engineering Calculators, Auth, Saved Projects, Browser Verilog, SDC, and Pyodide Python remain active.",
    });
  }

  try {
    const res = await fetch(`${backendUrl}/health`, {
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return NextResponse.json({
      connected: true,
      configured: true,
      requireAuth,
      unsafeLangsDisabled,
      backend: data,
      message: "EDA Backend Connected (Docker OpenROAD / OpenSTA / Yosys / KLayout Ready).",
    });
  } catch {
    return NextResponse.json({
      connected: false,
      configured: true,
      requireAuth,
      unsafeLangsDisabled,
      message:
        "Configured Docker EDA worker is currently offline or unreachable. Learning, calculators, login, and saved projects remain available.",
    });
  }
}
