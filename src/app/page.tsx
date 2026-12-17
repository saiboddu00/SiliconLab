"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BookOpen,
  Calculator,
  Code2,
  Cpu,
  Gauge,
  Layers,
  Sparkles,
  Terminal,
  Workflow,
  Zap,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { PLATFORM_COPY } from "@/data/glossary";
import { ChipHeroIllustration } from "@/components/landing/ChipHero";
import { Badge, Button, Card } from "@/components/ui";

const ROADMAP_STAGES = [
  { name: "Specification", desc: "Define chip goals, speed, and power budget." },
  { name: "Architecture", desc: "Partition into CPU, memory, and bus blocks." },
  { name: "RTL Design", desc: "Describe hardware in Verilog / SystemVerilog." },
  { name: "Verification", desc: "Simulate testbenches & check waveforms." },
  { name: "Synthesis", desc: "Translate RTL into standard-cell logic gates." },
  { name: "Floorplanning", desc: "Define core area, aspect ratio, and macro placement." },
  { name: "Placement", desc: "Place thousands of standard cells onto rows." },
  { name: "CTS", desc: "Distribute clock signal with minimal skew." },
  { name: "Routing", desc: "Connect multi-layer copper wires cleanly." },
  { name: "STA Sign-off", desc: "Prove setup & hold timing pass across corners." },
  { name: "GDSII", desc: "Final foundry polygon stream for fabrication." },
];

export default function HomePage() {
  useAppStore();
  const t = PLATFORM_COPY;
  const [selectedStage, setSelectedStage] = useState(0);

  return (
    <div className="space-y-14 pb-12">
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
            {t.heroSubtitle}
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/academy">
              <Button size="lg" variant="primary">
                {t.startFromZero}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/calculators">
              <Button size="lg" variant="secondary">
                <Calculator className="h-4 w-4" />
                {t.exploreCalculators}
              </Button>
            </Link>
            <Link href="/playground">
              <Button size="lg" variant="outline">
                <Code2 className="h-4 w-4" />
                {t.openPlayground}
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-3 pt-4 sm:grid-cols-3 text-xs">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
              <div className="font-semibold text-[#22C55E]">3 Learning Modes</div>
              <div className="mt-1 text-[var(--text-muted)]">Beginner (plain, everyday English), Intermediate, and Industry Advanced.</div>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
              <div className="font-semibold text-[#38BDF8]">Genuine Tools</div>
              <div className="mt-1 text-[var(--text-muted)]">Real VCD parsing, K-map solver, SDC parser, STA path math & HDL/Tcl execution.</div>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
              <div className="font-semibold text-[#8B5CF6]">Honest Architecture</div>
              <div className="mt-1 text-[var(--text-muted)]">Clear labels distinguish browser math/educational models from Docker EDA backends.</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <ChipHeroIllustration />
        </div>
      </section>

      {/* Interactive RTL-to-GDSII Roadmap */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Badge variant="purple">Interactive Chip Flow</Badge>
            <h2 className="mt-2 text-2xl font-bold">Interactive RTL-to-GDSII Roadmap</h2>
            <p className="text-sm text-[var(--text-muted)]">
              Click any stage to see how ideas transform into manufactured silicon wafers.
            </p>
          </div>
          <Link href="/labs/workflow">
            <Button variant="outline" size="sm">
              Launch Full Workflow Simulator
              <Workflow className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>

        <Card className="p-4">
          <div className="flex flex-wrap gap-2">
            {ROADMAP_STAGES.map((st, idx) => (
              <button
                key={st.name}
                onClick={() => setSelectedStage(idx)}
                className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  selectedStage === idx
                    ? "border-[#22C55E] bg-[#22C55E]/15 text-[#22C55E]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-tertiary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {idx + 1}. {st.name}
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-4">
            <div>
              <div className="text-xs font-mono-tech text-[#38BDF8]">
                Stage {selectedStage + 1} of {ROADMAP_STAGES.length}
              </div>
              <div className="text-lg font-bold mt-0.5">{ROADMAP_STAGES[selectedStage].name}</div>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                {ROADMAP_STAGES[selectedStage].desc}
              </p>
            </div>
            <Link href="/labs/physical">
              <Button variant="secondary" size="sm">
                Inspect Full Stage Details
              </Button>
            </Link>
          </div>
        </Card>
      </section>

      {/* Featured Engineering Laboratories */}
      <section className="space-y-4">
        <div>
          <Badge variant="blue">Hands-On Labs</Badge>
          <h2 className="mt-2 text-2xl font-bold">Featured Engineering Laboratories</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: "Clock & Oscilloscope Lab",
              desc: "Convert MHz/GHz to ns/ps, inspect duty cycle, jitter & skew on a live digital oscilloscope, and auto-generate SDC create_clock.",
              href: "/calculators/clock",
              icon: Activity,
              accent: "#22C55E",
            },
            {
              title: "Static Timing Analysis Lab",
              desc: "Interactive Launch → Comb → Capture flip-flop circuit showing setup/hold windows, WNS, TNS, OCV derating, and violation fixes.",
              href: "/labs/sta",
              icon: Gauge,
              accent: "#38BDF8",
            },
            {
              title: "SDC Constraint Studio",
              desc: "Write and validate 25+ SDC commands with syntax diagnostics, generated clock hierarchies, and false/multicycle path warnings.",
              href: "/labs/sdc",
              icon: Terminal,
              accent: "#8B5CF6",
            },
            {
              title: "Digital Electronics & Circuit Builder",
              desc: "Number systems, 2's complement, Quine-McCluskey K-map solver, truth tables, and drag-and-drop gate simulator.",
              href: "/labs/digital",
              icon: Cpu,
              accent: "#F59E0B",
            },
            {
              title: "CMOS & Semiconductor Lab",
              desc: "Explore P/N doping, MOSFET operating regions, CMOS inverter switching, P = αCV²f power, and RC delay models.",
              href: "/labs/cmos",
              icon: Zap,
              accent: "#22C55E",
            },
            {
              title: "Physical Design & Floorplanner",
              desc: "Calculate core/die area, utilization, wire RC delay, IR drop, electromigration, and place macros interactively.",
              href: "/labs/physical",
              icon: Layers,
              accent: "#38BDF8",
            },
          ].map((lab) => {
            const Icon = lab.icon;
            return (
              <Link key={lab.href} href={lab.href} className="group">
                <Card className="h-full hover:border-[var(--border-strong)] transition-all">
                  <div className="flex items-center gap-2.5 mb-2">
                    <div
                      className="flex h-9 w-9 items-center justify-center rounded-lg border"
                      style={{
                        borderColor: `${lab.accent}40`,
                        backgroundColor: `${lab.accent}18`,
                        color: lab.accent,
                      }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="font-semibold group-hover:text-[#38BDF8] transition-colors">{lab.title}</h3>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">{lab.desc}</p>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Beginner Journey, Popular Formulas, Sample Projects */}
      <section className="grid gap-6 lg:grid-cols-3">
        <Card>
          <div className="flex items-center gap-2 text-sm font-bold text-[#22C55E] mb-3">
            <BookOpen className="h-4 w-4" />
            Beginner Learning Journey
          </div>
          <ol className="space-y-2.5 text-xs text-[var(--text-secondary)]">
            <li>1. Level 0–1: What is a second, nanosecond & MHz?</li>
            <li>2. Level 2–3: Ohm&apos;s Law & digital 1s / 0s logic gates.</li>
            <li>3. Level 4–5: Silicon transistors & CMOS switching power.</li>
            <li>4. Level 6–10: Clocks, Verilog RTL, Tcl, SDC & STA timing.</li>
            <li>5. Level 11–15: Physical design, projects & interview prep.</li>
          </ol>
          <Link href="/academy" className="mt-4 inline-block text-xs font-semibold text-[#22C55E] hover:underline">
            Open 16-Level Academy →
          </Link>
        </Card>

        <Card>
          <div className="flex items-center gap-2 text-sm font-bold text-[#38BDF8] mb-3">
            <Calculator className="h-4 w-4" />
            Popular Engineering Formulas
          </div>
          <ul className="space-y-2.5 font-mono-tech text-xs text-[var(--text-secondary)]">
            <li className="rounded-lg bg-[var(--bg-primary)] p-2">T = 1 / f &nbsp;(500 MHz → 2 ns)</li>
            <li className="rounded-lg bg-[var(--bg-primary)] p-2">I = V / R &nbsp;(5 V / 1 kΩ → 5 mA)</li>
            <li className="rounded-lg bg-[var(--bg-primary)] p-2">P_dyn = α · C_L · V_DD² · f</li>
            <li className="rounded-lg bg-[var(--bg-primary)] p-2">Setup Slack = Required - Arrival</li>
          </ul>
          <Link href="/calculators" className="mt-4 inline-block text-xs font-semibold text-[#38BDF8] hover:underline">
            Try Universal Calculators →
          </Link>
        </Card>

        <Card>
          <div className="flex items-center gap-2 text-sm font-bold text-[#8B5CF6] mb-3">
            <Code2 className="h-4 w-4" />
            Sample Silicon Projects
          </div>
          <ul className="space-y-2.5 text-xs text-[var(--text-secondary)]">
            <li>• 4-Bit Synchronous Counter (RTL → VCD → SDC → STA)</li>
            <li>• 4-Bit Arithmetic Logic Unit (ALU)</li>
            <li>• 8×8 Synchronous FIFO Buffer</li>
            <li>• 8N1 UART Serial Transmitter</li>
          </ul>
          <Link href="/labs/rtl" className="mt-4 inline-block text-xs font-semibold text-[#8B5CF6] hover:underline">
            Explore 11 Runnable RTL Designs →
          </Link>
        </Card>
      </section>
    </div>
  );
}
