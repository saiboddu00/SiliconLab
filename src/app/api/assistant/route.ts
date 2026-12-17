import { NextRequest, NextResponse } from "next/server";
import { ZERO_KNOWLEDGE_GLOSSARY } from "@/data/glossary";

function offlineAnswer(question: string): { title: string; body: string } {
  const q = question.toLowerCase();
  if (q.includes("formula") || q.includes("mhz") || q.includes("period")) {
    return {
      title: "Reviewed Formula Reference",
      body: "1) Frequency & Period: T(ns) = 1000 / f(MHz). For example, 500 MHz -> 2 ns.\n2) Setup Slack = Required Time - Arrival Time.\n3) Dynamic CMOS Power: P_dyn = alpha * C_L * VDD^2 * f.",
    };
  }
  if (q.includes("waveform") || q.includes("vcd") || q.includes("clock")) {
    return {
      title: "Reading Digital Waveforms & Clocks",
      body: "Time runs left-to-right. Top flat line = HIGH (1, ON). Bottom flat line = LOW (0, OFF). Rising edge is 0 -> 1 transition; falling edge is 1 -> 0 transition. Red X indicates unknown/uninitialized signal.",
    };
  }
  if (q.includes("next") || q.includes("learn") || q.includes("start")) {
    return {
      title: "Recommended Next Steps for Beginners",
      body: "1) Start Academy Level 0-2 -> 2) Convert MHz to ns in Clock & Frequency Lab -> 3) Practice gates in Digital Lab -> 4) Write Verilog in Coding Playground -> 5) Complete the 15-step 4-bit counter in Build Your First Chip (/labs/workflow).",
    };
  }
  if (q.includes("code") || q.includes("verilog") || q.includes("sdc")) {
    return {
      title: "Hardware Code & SDC Rules Explained",
      body: "Verilog describes real electronic wires (`assign`) and memory flip-flops (`always @(posedge clk)`) running in parallel. SDC commands like `create_clock` define speed targets for OpenSTA — they do not create a hardware oscillator.",
    };
  }
  if (q.includes("error") || q.includes("wrong_port") || q.includes("fail")) {
    return {
      title: "Debugging Common VLSI Errors",
      body: "Check: (1) Port names in [get_ports ...] match your Verilog module header exactly; (2) Clock periods are strictly > 0 ns; (3) Verilog blocks end with `endmodule`; (4) Negative setup slack means the clock is faster than your combinational logic delay.",
    };
  }
  return {
    title: "Built-In Beginner Glossary Summary",
    body: ZERO_KNOWLEDGE_GLOSSARY.map((g) => `• ${g.term}: ${g.enBeginner}`).join("\n"),
  };
}

export async function POST(req: NextRequest) {
  let body: { question?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const question = String(body.question || "").trim().slice(0, 1000);
  if (!question) {
    return NextResponse.json({ error: "Question is required." }, { status: 400 });
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    const res = offlineAnswer(question);
    return NextResponse.json({
      mode: "offline-educational",
      notice: "Offline Educational Help (no external AI provider API key is configured on the server).",
      title: res.title,
      answer: res.body,
    });
  }

  try {
    const resp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.3,
        max_tokens: 350,
        messages: [
          {
            role: "system",
            content:
              "You are the SiliconLab VLSI tutor. Explain semiconductor, Verilog, SDC, STA, and physical design concepts in simple, accurate, beginner-friendly English without fabricating simulation results.",
          },
          { role: "user", content: question },
        ],
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!resp.ok) {
      throw new Error(`Provider returned HTTP ${resp.status}`);
    }
    const data = await resp.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text) throw new Error("Empty provider response");

    return NextResponse.json({
      mode: "live-ai",
      notice: "Live Server-Side AI Response (API key kept secure on server).",
      title: "SiliconLab AI Explanation",
      answer: text,
    });
  } catch (err) {
    const fallback = offlineAnswer(question);
    return NextResponse.json({
      mode: "offline-educational",
      notice: `AI provider unavailable (${err instanceof Error ? err.message : "error"}); showing reviewed offline reference instead.`,
      title: fallback.title,
      answer: fallback.body,
    });
  }
}
