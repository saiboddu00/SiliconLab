"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Cpu,
  Eye,
  EyeOff,
  RotateCcw,
  Server,
  Star,
} from "lucide-react";
import { useAppStore, DEFAULT_WIDGETS } from "@/store/useAppStore";
import { ACADEMY_LEVELS } from "@/data/academy";
import { INTERVIEW_BANK } from "@/data/interview-bank";
import { CHIP_PROJECTS } from "@/data/chip-projects";
import { analyzeClock } from "@/engines/clock";
import { convertUnit } from "@/engines/units";
import { formatNum } from "@/lib/utils";
import { Badge, Button, Card, SectionHeader } from "@/components/ui";

const TOOL_LABELS: Record<string, string> = {
  "/dashboard": "Bento Dashboard",
  "/academy": "Learning Academy",
  "/interview": "Interview Prep",
  "/calculators": "All Calculators",
  "/calculators/clock": "Clock & Frequency Lab",
  "/calculators/electronics": "Electronics Calculators",
  "/calculators/math-units": "Math & Unit Converter",
  "/labs/digital": "Digital Electronics Lab",
  "/labs/sdc": "SDC Constraint Studio",
  "/labs/sta": "STA Timing Lab",
  "/labs/cmos": "CMOS & Semiconductor Lab",
  "/labs/physical": "Physical Design Lab",
  "/labs/rtl": "RTL & Verification Studio",
  "/labs/waveform": "VCD Waveform Viewer",
  "/labs/workflow": "Code-to-Chip Studio",
  "/playground": "Coding Playground",
  "/files": "File Explorer",
  "/settings": "User Control Centre",
  "/admin": "Admin Console",
};

function getToolLabel(href: string): string {
  return TOOL_LABELS[href] || href.replace(/^\//, "").replace(/\//g, " › ");
}

export default function DashboardPage() {
  const {
    settings,
    completedLevels,
    favourites,
    toggleFavourite,
    recentTools,
    calcHistory,
    savedProjects,
    generatedChips,
    executionHistory,
    recentSimResult,
    widgets,
    setWidgets,
  } = useAppStore();

  const [editLayout, setEditLayout] = useState(false);
  const [quickFreqMhz, setQuickFreqMhz] = useState(500);
  const [quickUnitVal, setQuickUnitVal] = useState(1);
  const [quickUnitFrom, setQuickUnitFrom] = useState("ns");
  const [quickUnitTo, setQuickUnitTo] = useState("ps");
  const [edaStatus, setEdaStatus] = useState<{ connected: boolean; toolsCount: number; message: string }>({
    connected: false,
    toolsCount: 0,
    message: "Checking EDA backend...",
  });

  useEffect(() => {
    fetch("/api/eda/status")
      .then((r) => r.json())
      .then((d) => {
        const toolsObj = d?.backend?.tools || {};
        const active = Object.values(toolsObj).filter(Boolean).length;
        setEdaStatus({
          connected: Boolean(d.connected),
          toolsCount: active,
          message: d.connected
            ? `Docker EDA Worker Connected (${active} tools ready)`
            : d.message || "EDA Worker Offline (browser engines active)",
        });
      })
      .catch(() =>
        setEdaStatus({ connected: false, toolsCount: 0, message: "EDA status check failed (browser engines active)." })
      );
  }, []);

  const clockQuick = useMemo(
    () =>
      analyzeClock({
        mode: "freq-to-period",
        frequencyValue: quickFreqMhz,
        frequencyUnit: "MHz",
        periodValue: 2,
        periodUnit: "ns",
        dutyCyclePct: 50,
        dividerRatio: 2,
        multiplierRatio: 2,
        phaseDegrees: 90,
        launchLatencyNs: 0.4,
        captureLatencyNs: 0.5,
        jitterNs: 0.05,
        uncertaintyNs: 0.15,
        riseTimeNs: 0.1,
        fallTimeNs: 0.1,
        clockName: "clk",
        portName: "clk",
        windowDurationNs: 20,
      }),
    [quickFreqMhz]
  );

  const unitQuick = useMemo(
    () => convertUnit("time", quickUnitVal, quickUnitFrom, quickUnitTo),
    [quickUnitVal, quickUnitFrom, quickUnitTo]
  );

  const nextLevel = ACADEMY_LEVELS.find((l) => !completedLevels.includes(l.level)) ?? ACADEMY_LEVELS[0];
  const progressPct = Math.round((completedLevels.length / ACADEMY_LEVELS.length) * 100);
  const [dailyIdx, setDailyIdx] = useState(0);
  useEffect(() => {
    setDailyIdx(new Date().getDate() % INTERVIEW_BANK.length);
  }, []);
  const dailyProblem = INTERVIEW_BANK[dailyIdx];

  const sortedWidgets = useMemo(
    () => [...widgets].sort((a, b) => a.order - b.order),
    [widgets]
  );

  const moveWidget = (id: string, dir: -1 | 1) => {
    const arr = [...sortedWidgets];
    const idx = arr.findIndex((w) => w.id === id);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= arr.length) return;
    const temp = arr[idx].order;
    arr[idx] = { ...arr[idx], order: arr[swapIdx].order };
    arr[swapIdx] = { ...arr[swapIdx], order: temp };
    setWidgets(arr);
  };

  const toggleWidget = (id: string) => {
    setWidgets((prev) => prev.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w)));
  };

  const renderWidgetBody = (id: string) => {
    switch (id) {
      case "continue-learning":
        return (
          <div className="space-y-2">
            <div className="text-xs text-[#22C55E] font-mono-tech">Level {nextLevel.level}</div>
            <div className="text-base font-bold">{nextLevel.title}</div>
            <p className="text-xs text-[var(--text-muted)]">{nextLevel.subtitle}</p>
            <Link href="/academy">
              <Button size="sm" variant="primary" className="mt-2">
                Continue Lesson
              </Button>
            </Link>
          </div>
        );

      case "live-clock-calc":
        return (
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={quickFreqMhz}
                min={1}
                onChange={(e) => setQuickFreqMhz(Number(e.target.value) || 1)}
                className="w-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1 text-xs font-mono-tech"
              />
              <span className="text-xs text-[var(--text-muted)]">MHz</span>
            </div>
            {clockQuick.valid ? (
              <div className="space-y-2">
                <div className="rounded-lg bg-[var(--bg-primary)] p-2.5 text-xs space-y-1">
                  <div className="font-mono-tech text-[#38BDF8]">
                    Period = {formatNum(clockQuick.periodNs, 4)} ns ({formatNum(clockQuick.periodPs, 2)} ps)
                  </div>
                  <div className="text-[var(--text-muted)]">
                    50% Duty: {formatNum(clockQuick.highTimeNs, 4)} ns HIGH / {formatNum(clockQuick.lowTimeNs, 4)} ns LOW
                  </div>
                </div>
                <svg viewBox="0 0 260 44" className="w-full h-11 rounded-lg bg-[#0B0F19] border border-slate-800">
                  <path
                    d="M 5 34 L 25 34 L 25 10 L 80 10 L 80 34 L 135 34 L 135 10 L 190 10 L 190 34 L 245 34"
                    fill="none"
                    stroke="#22C55E"
                    strokeWidth={2}
                  />
                  <text x="32" y="24" fill="#94A3B8" fontSize="9" fontFamily="monospace">
                    {formatNum(clockQuick.highTimeNs, 3)} ns
                  </text>
                  <text x="142" y="24" fill="#38BDF8" fontSize="9" fontFamily="monospace">
                    T={formatNum(clockQuick.periodNs, 3)} ns
                  </text>
                </svg>
              </div>
            ) : (
              <div className="text-xs text-red-400">{clockQuick.error}</div>
            )}
            <Link href="/calculators/clock" className="inline-block text-xs text-[#38BDF8] hover:underline">
              Open Full Oscilloscope Lab →
            </Link>
          </div>
        );

      case "quick-unit-conv":
        return (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={quickUnitVal}
                onChange={(e) => setQuickUnitVal(Number(e.target.value))}
                className="w-20 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-1 text-xs font-mono-tech"
              />
              <select
                value={quickUnitFrom}
                onChange={(e) => setQuickUnitFrom(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-1 text-xs"
              >
                {["fs", "ps", "ns", "us", "ms", "s"].map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
              <span className="text-xs">→</span>
              <select
                value={quickUnitTo}
                onChange={(e) => setQuickUnitTo(e.target.value)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-1 text-xs"
              >
                {["fs", "ps", "ns", "us", "ms", "s"].map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
            <div className="rounded-lg bg-[var(--bg-primary)] p-2.5 font-mono-tech text-xs text-[#22C55E]">
              {unitQuick.valid
                ? `${quickUnitVal} ${quickUnitFrom} = ${formatNum(unitQuick.value, 6)} ${quickUnitTo}`
                : unitQuick.error}
            </div>
          </div>
        );

      case "learning-progress":
        return (
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span>{completedLevels.length} / {ACADEMY_LEVELS.length} Levels Completed</span>
              <span className="font-mono-tech text-[#22C55E]">{progressPct}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-primary)]">
              <div className="h-full bg-[#22C55E] transition-all" style={{ width: `${progressPct}%` }} />
            </div>
            <p className="text-[11px] text-[var(--text-muted)] capitalize">Learning Mode: {settings.mode}</p>
          </div>
        );

      case "recent-calcs":
        return (
          <ul className="space-y-1.5 text-xs">
            {calcHistory.slice(0, 4).map((c) => (
              <li key={c.id} className="rounded-lg bg-[var(--bg-primary)] p-2">
                <div className="font-semibold">{c.title}</div>
                <div className="text-[var(--text-muted)]">{c.summary}</div>
              </li>
            ))}
          </ul>
        );

      case "favourites":
        return (
          <div className="flex flex-wrap gap-2">
            {favourites.map((f) => (
              <div key={f} className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-xs">
                <Link href={f} className="font-medium hover:text-[#38BDF8]">
                  {getToolLabel(f)}
                </Link>
                <button onClick={() => toggleFavourite(f)} className="text-[#F59E0B] cursor-pointer" title="Unfavourite">
                  <Star className="h-3 w-3 fill-current" />
                </button>
              </div>
            ))}
            {recentTools.length > 0 && (
              <div className="w-full pt-1 text-[11px] text-[var(--text-muted)]">
                Recent: {recentTools.slice(0, 3).map(getToolLabel).join(" • ")}
              </div>
            )}
          </div>
        );

      case "saved-projects":
        return (
          <div className="space-y-1.5 text-xs">
            {savedProjects.slice(0, 4).map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-lg bg-[var(--bg-primary)] px-2.5 py-1.5">
                <span className="font-mono-tech">{p.name}</span>
                <Badge variant="purple">{p.language}</Badge>
              </div>
            ))}
            <div className="flex flex-wrap gap-3 pt-1">
              <Link href="/playground" className="text-xs text-[#38BDF8] hover:underline">
                Open in IDE →
              </Link>
              <Link href="/projects" className="text-xs text-[#22C55E] hover:underline">
                All Projects ({savedProjects.length}) • Chips ({generatedChips.length}) →
              </Link>
            </div>
          </div>
        );

      case "daily-problem":
        return (
          <div className="space-y-2 text-xs">
            <Badge variant="orange">{dailyProblem.category} • {dailyProblem.difficulty}</Badge>
            <p className="text-[var(--text-primary)] font-medium">{dailyProblem.question}</p>
            <Link href="/interview" className="inline-block text-[#F59E0B] hover:underline">
              Solve in Interview Arena →
            </Link>
          </div>
        );

      case "recommended-lessons":
        return (
          <div className="space-y-1.5 text-xs">
            {ACADEMY_LEVELS.slice(nextLevel.level, nextLevel.level + 3).map((lvl) => (
              <Link
                key={lvl.id}
                href={lvl.recommendedLabUrl}
                className="block rounded-lg bg-[var(--bg-primary)] px-2.5 py-2 hover:text-[#38BDF8]"
              >
                Level {lvl.level}: {lvl.title}
              </Link>
            ))}
          </div>
        );

      case "formula-of-day":
        return (
          <div className="space-y-2 text-xs">
            <div className="rounded-lg bg-[var(--bg-primary)] p-2.5 font-mono-tech text-[#8B5CF6]">
              Setup Slack = (T + L_capture - T_setup - U) - (L_launch + T_cq + T_comb)
            </div>
            <p className="text-[var(--text-muted)]">
              Positive slack means data arrives safely before the capturing clock edge requires it.
            </p>
          </div>
        );

      case "interview-prep":
        return (
          <div className="space-y-2 text-xs">
            <p className="text-[var(--text-muted)]">
              Practice conceptual Q&amp;As, STA numericals, Verilog bug hunts, and timed MCQ exams.
            </p>
            <Link href="/interview">
              <Button size="sm" variant="secondary">Start Practice</Button>
            </Link>
          </div>
        );

      case "recent-sim":
        return (
          <div className="space-y-2 text-xs">
            <div className="rounded-lg bg-[var(--bg-primary)] p-2.5 font-mono-tech text-[var(--text-secondary)]">
              {executionHistory[0]
                ? `[${executionHistory[0].tool}] ${executionHistory[0].summary}`
                : recentSimResult}
            </div>
            {generatedChips[0] && (
              <div className="rounded-lg border border-[#22C55E]/30 bg-[#22C55E]/5 px-2.5 py-1.5 text-[11px] font-mono-tech text-[#22C55E]">
                Latest GDSII: {generatedChips[0].topModule} ({generatedChips[0].gdsBytes} B)
              </div>
            )}
            <div className="grid grid-cols-2 gap-1.5">
              {CHIP_PROJECTS.slice(4, 6).map((cp) => (
                <Link
                  key={cp.id}
                  href="/labs/workflow"
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-1.5 text-[11px] hover:border-[#22C55E]"
                >
                  <Cpu className="inline h-3 w-3 mr-1 text-[#22C55E]" />
                  {cp.topModule}
                </Link>
              ))}
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/labs/workflow" className="text-xs text-[#22C55E] font-semibold hover:underline">
                Build Your First Chip →
              </Link>
              <Link href="/labs/waveform" className="text-xs text-[#38BDF8] hover:underline">
                Waveform Viewer →
              </Link>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        badge="Personalized Engineering Workspace"
        title="SiliconLab Bento Dashboard"
        subtitle="Track learning progress, run quick timing/unit checks, monitor real EDA backend status, and customize dashboard widgets."
        actions={
          <>
            <Badge variant={edaStatus.connected ? "green" : "orange"}>
              <Server className="h-3 w-3" />
              {edaStatus.connected ? `EDA Backend Online (${edaStatus.toolsCount} tools)` : "EDA Backend Offline"}
            </Badge>
            <Button variant="outline" size="sm" onClick={() => setEditLayout((v) => !v)}>
              {editLayout ? "Done Customizing" : "Customize Widgets"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setWidgets(DEFAULT_WIDGETS)}
              title="Restore default widget layout"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore Layout
            </Button>
          </>
        }
      />

      {editLayout && (
        <Card className="border-[#38BDF8]/40 bg-[#38BDF8]/5">
          <div className="mb-2 text-xs font-semibold text-[#38BDF8]">
            Show, hide, or reorder dashboard widgets:
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {sortedWidgets.map((w, idx) => (
              <div
                key={w.id}
                className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs"
              >
                <span className={!w.visible ? "line-through text-[var(--text-muted)]" : ""}>{w.label}</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => moveWidget(w.id, -1)}
                    disabled={idx === 0}
                    className="p-1 hover:bg-[var(--bg-tertiary)] rounded disabled:opacity-30 cursor-pointer"
                    title="Move up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => moveWidget(w.id, 1)}
                    disabled={idx === sortedWidgets.length - 1}
                    className="p-1 hover:bg-[var(--bg-tertiary)] rounded disabled:opacity-30 cursor-pointer"
                    title="Move down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => toggleWidget(w.id)}
                    className="p-1 hover:bg-[var(--bg-tertiary)] rounded cursor-pointer"
                    title={w.visible ? "Hide widget" : "Show widget"}
                  >
                    {w.visible ? <Eye className="h-3.5 w-3.5 text-[#22C55E]" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Asymmetric Bento Grid */}
      <div className="grid gap-4 md:grid-cols-6">
        {sortedWidgets
          .filter((w) => w.visible)
          .map((w, i) => {
            const spanClass =
              i % 5 === 0
                ? "md:col-span-3"
                : i % 5 === 1
                ? "md:col-span-3"
                : "md:col-span-2";
            return (
              <Card key={w.id} className={spanClass}>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">{w.label}</h2>
                </div>
                {renderWidgetBody(w.id)}
              </Card>
            );
          })}
      </div>
    </div>
  );
}
