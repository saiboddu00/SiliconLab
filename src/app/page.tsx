"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Calculator,
  Code2,
  Cpu,
  FolderGit2,
  GraduationCap,
  Sparkles,
  Terminal,
  Workflow,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { PLATFORM_COPY } from "@/data/glossary";
import { ACADEMY_LEVELS } from "@/data/academy";
import { ChipHeroIllustration } from "@/components/landing/ChipHero";
import { Badge, Button, Card } from "@/components/ui";

const BEGINNER_ROADMAP = [
  {
    step: 1,
    title: "VLSI Fundamentals",
    href: "/academy",
    plainDesc: "Start with zero background: learn voltage HIGH/LOW, binary 0s and 1s, nanoseconds, and how chips work.",
  },
  {
    step: 2,
    title: "Clock and Frequency",
    href: "/calculators/clock",
    plainDesc: "Convert MHz/GHz into nanoseconds, see rising/falling edges on a live oscilloscope, and inspect duty cycle.",
  },
  {
    step: 3,
    title: "Digital Electronics",
    href: "/labs/digital",
    plainDesc: "Build interactive AND, OR, XOR gates, truth tables, Karnaugh maps, and combinational/sequential circuits.",
  },
  {
    step: 4,
    title: "CMOS Fundamentals",
    href: "/labs/cmos",
    plainDesc: "Visualize NMOS and PMOS transistors acting as tiny silicon switches and see how dynamic power scales.",
  },
  {
    step: 5,
    title: "Verilog and RTL",
    href: "/playground",
    plainDesc: "Write hardware description code in Verilog and simulate real testbenches with Icarus Verilog and waveforms.",
  },
  {
    step: 6,
    title: "SDC Constraints",
    href: "/labs/sdc",
    plainDesc: "Tell timing tools how fast your clock beats with create_clock and verify against real designs in OpenSTA.",
  },
  {
    step: 7,
    title: "Static Timing Analysis",
    href: "/labs/sta",
    plainDesc: "Watch data race between Launch and Capture flip-flops and fix setup and hold timing violations.",
  },
  {
    step: 8,
    title: "Synthesis",
    href: "/labs/workflow",
    plainDesc: "Translate your human-readable Verilog code into physical Nangate45 standard-cell logic gates using Yosys.",
  },
  {
    step: 9,
    title: "Physical Design",
    href: "/labs/physical",
    plainDesc: "Plan chip floorplans, standard cell rows, clock trees, metal wire resistance/capacitance, and IR drop.",
  },
  {
    step: 10,
    title: "RTL-to-GDSII",
    href: "/labs/workflow",
    plainDesc: "Run the full real chip flow from RTL code through OpenROAD placement/routing and export a genuine .gds file.",
  },
];

export default function HomePage() {
  const { user, completedLevels, savedProjects, generatedChips } = useAppStore();
  const t = PLATFORM_COPY;
  const [selectedStep, setSelectedStep] = useState(0);

  const nextLevel = ACADEMY_LEVELS.find((lvl) => !completedLevels.includes(lvl.level)) ?? ACADEMY_LEVELS[0];
  const progressPct = Math.round((completedLevels.length / ACADEMY_LEVELS.length) * 100);

  return (
    <div className="space-y-12 pb-10">
      {/* Hero Section */}
      <section className="grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-6 space-y-5">
          <Badge variant="green">
            <Sparkles className="h-3.5 w-3.5" />
            SiliconLab • Zero Knowledge to Silicon Engineering
          </Badge>
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-5xl leading-[1.12]">
            {t.heroHeadline}
          </h1>
          <p className="text-base text-[var(--text-secondary)] sm:text-lg leading-relaxed">
            Learn electronics, write Verilog, test SDC constraints in OpenSTA, and build real silicon chip layouts in plain English — no prior VLSI background required.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/academy">
              <Button size="lg" variant="primary">
                <GraduationCap className="h-4 w-4" />
                Start Learning
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/playground">
              <Button size="lg" variant="secondary">
                <Code2 className="h-4 w-4" />
                Coding Playground
              </Button>
            </Link>
            <Link href="/calculators">
              <Button size="lg" variant="outline">
                <Calculator className="h-4 w-4" />
                Calculators
              </Button>
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6">
          <ChipHeroIllustration />
        </div>
      </section>

      {/* Continue Learning Section */}
      <Card className="border-[#38BDF8]/30 bg-gradient-to-r from-[#38BDF8]/10 via-transparent to-[#22C55E]/10 p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="blue">Continue Learning</Badge>
              <span className="text-xs font-mono-tech text-[var(--text-muted)]">
                {user ? `Account: ${user.name}` : "Guest Workspace"} • Progress: {completedLevels.length}/{ACADEMY_LEVELS.length} Levels ({progressPct}%)
              </span>
            </div>
            <h2 className="text-lg font-bold">
              Up Next: Level {nextLevel.level} — {nextLevel.title}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Saved Projects: <strong>{savedProjects.length}</strong> • Generated Chips: <strong>{generatedChips.length}</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/academy">
              <Button size="sm" variant="primary">
                <BookOpen className="h-3.5 w-3.5" /> Resume Lesson
              </Button>
            </Link>
            <Link href="/projects">
              <Button size="sm" variant="outline">
                <FolderGit2 className="h-3.5 w-3.5" /> My Projects
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button size="sm" variant="outline">
                Dashboard
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      {/* Clear 10-Stage Beginner Learning Roadmap */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Badge variant="purple">Step-by-Step Curriculum</Badge>
            <h2 className="mt-2 text-2xl font-bold">10-Stage Beginner to Silicon Roadmap</h2>
            <p className="text-sm text-[var(--text-muted)]">
              Follow stages 1 to 10 in order, or click any step to open its interactive lab directly.
            </p>
          </div>
          <Link href="/labs/workflow">
            <Button variant="outline" size="sm">
              Open Code-to-Chip Studio
              <Workflow className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>

        <Card className="p-4 space-y-4">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            {BEGINNER_ROADMAP.map((stage, idx) => (
              <button
                key={stage.step}
                onClick={() => setSelectedStep(idx)}
                className={`rounded-xl border px-3 py-2.5 text-left text-xs transition-all cursor-pointer ${
                  selectedStep === idx
                    ? "border-[#22C55E] bg-[#22C55E]/15 text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div className="font-mono-tech text-[10px] text-[#38BDF8] font-bold">STAGE {stage.step}</div>
                <div className="font-semibold mt-0.5 truncate">{stage.title}</div>
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-4">
            <div className="space-y-1">
              <div className="text-xs font-mono-tech text-[#22C55E]">
                Stage {BEGINNER_ROADMAP[selectedStep].step} of 10
              </div>
              <div className="text-base font-bold">{BEGINNER_ROADMAP[selectedStep].title}</div>
              <p className="text-xs text-[var(--text-secondary)]">
                {BEGINNER_ROADMAP[selectedStep].plainDesc}
              </p>
            </div>
            <Link href={BEGINNER_ROADMAP[selectedStep].href} className="shrink-0">
              <Button variant="primary" size="sm">
                Open {BEGINNER_ROADMAP[selectedStep].title}
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </Card>
      </section>

      {/* What Each Tool Does (Plain English Guide) */}
      <section className="space-y-4">
        <div>
          <Badge variant="blue">Platform Guide</Badge>
          <h2 className="mt-2 text-2xl font-bold">What Each SiliconLab Tool Does (Plain English)</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: "Engineering Calculators",
              desc: "Compute clock speed (MHz ↔ ns), Ohm's Law, RC filters, and SI unit conversions with every symbol and math step explained.",
              href: "/calculators",
              icon: Calculator,
              accent: "#22C55E",
            },
            {
              title: "VLSI Laboratories",
              desc: "Hands-on sandboxes for Digital Logic, CMOS transistors, SDC clock rules (with OpenSTA), STA Setup/Hold timing, and Floorplanning.",
              href: "/labs/sdc",
              icon: Terminal,
              accent: "#8B5CF6",
            },
            {
              title: "Coding Playground",
              desc: "Write and run real Verilog, SystemVerilog, VHDL, Tcl, SDC, Python, C, C++ & Shell right in your browser IDE with live output.",
              href: "/playground",
              icon: Code2,
              accent: "#38BDF8",
            },
            {
              title: "Code-to-Chip Studio",
              desc: "Take a Verilog design through real Yosys synthesis, OpenSTA timing checks, OpenROAD placement/routing, and download a .gds chip file.",
              href: "/labs/workflow",
              icon: Cpu,
              accent: "#22C55E",
            },
            {
              title: "My Projects",
              desc: "Access all your saved Verilog and SDC files, generated GDSII chip layouts, bookmarks, and execution history saved in SQLite.",
              href: "/projects",
              icon: FolderGit2,
              accent: "#F59E0B",
            },
            {
              title: "Interview Preparation",
              desc: "Practice fresher VLSI, Digital, CMOS, SDC, and STA questions with step-by-step answers and timed MCQ quizzes.",
              href: "/interview",
              icon: Award,
              accent: "#38BDF8",
            },
          ].map((tool) => {
            const Icon = tool.icon;
            return (
              <Link key={tool.href} href={tool.href} className="group">
                <Card className="h-full hover:border-[var(--border-strong)] transition-all space-y-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
                      style={{
                        borderColor: `${tool.accent}40`,
                        backgroundColor: `${tool.accent}18`,
                        color: tool.accent,
                      }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="font-semibold group-hover:text-[#38BDF8] transition-colors">
                      {tool.title}
                    </h3>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">{tool.desc}</p>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
