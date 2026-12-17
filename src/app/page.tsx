"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  Calculator,
  Code2,
  Cpu,
  FolderGit2,
  GraduationCap,
  HelpCircle,
  Sparkles,
  Terminal,
  Workflow,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { ACADEMY_LEVELS } from "@/data/academy";
import { ChipHeroIllustration } from "@/components/landing/ChipHero";
import { Badge, Button, Card } from "@/components/ui";

const BEGINNER_ROADMAP = [
  {
    step: 1,
    title: "VLSI Fundamentals",
    href: "/academy",
    plainDesc: "Zero-knowledge introduction: electricity, binary 0s and 1s, nanoseconds, and silicon chips.",
  },
  {
    step: 2,
    title: "Clock and Frequency",
    href: "/calculators/clock",
    plainDesc: "Convert MHz/GHz into nanoseconds, see rising edges on an oscilloscope, and inspect duty cycle.",
  },
  {
    step: 3,
    title: "Digital Electronics",
    href: "/labs/digital",
    plainDesc: "Wire interactive AND, OR, XOR gates, solve truth tables & Karnaugh maps, and build circuits.",
  },
  {
    step: 4,
    title: "CMOS Fundamentals",
    href: "/labs/cmos",
    plainDesc: "See how NMOS & PMOS transistors switch 0/1 voltages and compute switching power.",
  },
  {
    step: 5,
    title: "Verilog and RTL",
    href: "/playground",
    plainDesc: "Write hardware description code in Verilog and test it with real simulation waveforms.",
  },
  {
    step: 6,
    title: "SDC Constraints",
    href: "/labs/sdc",
    plainDesc: "Set target clock speeds using create_clock and verify timing constraints with real OpenSTA.",
  },
  {
    step: 7,
    title: "Static Timing Analysis",
    href: "/labs/sta",
    plainDesc: "Check Launch-to-Capture flip-flop paths and understand setup and hold slack.",
  },
  {
    step: 8,
    title: "Synthesis",
    href: "/labs/workflow",
    plainDesc: "Convert Verilog RTL code into physical Nangate45 standard-cell logic gates using Yosys.",
  },
  {
    step: 9,
    title: "Physical Design",
    href: "/labs/physical",
    plainDesc: "Design chip floorplans, standard-cell placement, clock trees, wire RC, and IR drop.",
  },
  {
    step: 10,
    title: "RTL-to-GDSII",
    href: "/labs/workflow",
    plainDesc: "Follow our guided 15-step 4-bit counter flow to synthesize, route, and download a real .gds chip.",
  },
];

const ZERO_KNOWLEDGE_FAQ = [
  {
    q: "What is VLSI?",
    a: "Very-Large-Scale Integration (VLSI) is the art of packing millions or billions of microscopic transistor switches onto one tiny piece of silicon smaller than a fingernail.",
  },
  {
    q: "What is a semiconductor chip?",
    a: "A microchip (like a phone processor or memory chip) made from pure silicon that switches electrical 0s and 1s billions of times every second to run programs.",
  },
  {
    q: "Why should students learn VLSI?",
    a: "Every smartphone, electric car, AI server, satellite, and medical device depends on custom silicon chips — creating high-impact global engineering careers.",
  },
  {
    q: "What skills will you learn here?",
    a: "Digital logic, CMOS transistors, Verilog coding, Tcl/SDC timing constraints, Static Timing Analysis (STA), Yosys synthesis, OpenROAD placement/routing, and GDSII.",
  },
  {
    q: "How can you practice & build your first chip?",
    a: "Start in the 16-level Academy, run real Verilog/Python/Tcl/C in Coding Playground, and step through the 15-stage 4-bit Counter flow in Build Your First Chip.",
  },
  {
    q: "How can you prepare for interviews?",
    a: "Practice 40+ fresher & STA/RTL/PD interview questions, numerical timing problems, and mock MCQ exams inside the Interview Preparation studio.",
  },
];

export default function HomePage() {
  const { user, completedLevels, savedProjects, generatedChips } = useAppStore();
  const [selectedStep, setSelectedStep] = useState(0);

  const nextLevel = ACADEMY_LEVELS.find((lvl) => !completedLevels.includes(lvl.level)) ?? ACADEMY_LEVELS[0];
  const progressPct = Math.round((completedLevels.length / ACADEMY_LEVELS.length) * 100);

  return (
    <div className="space-y-10 pb-10">
      {/* Hero Section */}
      <section className="grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-6 space-y-5">
          <Badge variant="green">
            <Sparkles className="h-3.5 w-3.5" />
            SiliconLab • Absolute Beginner to Chip Design
          </Badge>
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-5xl leading-[1.12]">
            Learn VLSI from Zero. Build Your First Chip.
          </h1>
          <p className="text-base text-[var(--text-secondary)] sm:text-lg leading-relaxed">
            No electronics, math, or coding background needed. Start with simple plain-English lessons, practice real
            Verilog &amp; SDC constraints, and design a genuine 4-bit silicon chip step by step.
          </p>

          {/* Three Primary Options */}
          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/academy">
              <Button size="lg" variant="primary">
                <GraduationCap className="h-4 w-4" />
                Learn VLSI from Zero
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/playground">
              <Button size="lg" variant="secondary">
                <Code2 className="h-4 w-4" />
                Practice VLSI Coding
              </Button>
            </Link>
            <Link href="/labs/workflow">
              <Button size="lg" variant="outline">
                <Cpu className="h-4 w-4" />
                Build Your First Chip
              </Button>
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6">
          <ChipHeroIllustration />
        </div>
      </section>

      {/* Continue Learning & Progress Card */}
      <Card className="border-[#38BDF8]/30 bg-gradient-to-r from-[#38BDF8]/10 via-transparent to-[#22C55E]/10 p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="blue">Continue Learning</Badge>
              <span className="text-xs font-mono-tech text-[var(--text-muted)]">
                {user ? `Account: ${user.name}` : "Guest Mode"} • Progress: {completedLevels.length}/{ACADEMY_LEVELS.length} Levels ({progressPct}%)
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
            <Link href="/interview">
              <Button size="sm" variant="outline">
                <Award className="h-3.5 w-3.5" /> Interview Prep
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      {/* Essential Zero-Knowledge Answers */}
      <section className="space-y-4">
        <div>
          <Badge variant="green">
            <HelpCircle className="h-3 w-3" /> New to Semiconductors?
          </Badge>
          <h2 className="mt-2 text-2xl font-bold">Everything Explained in Plain English</h2>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {ZERO_KNOWLEDGE_FAQ.map((item) => (
            <Card key={item.q} className="space-y-1.5 p-4">
              <h3 className="text-sm font-bold text-[#38BDF8]">{item.q}</h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{item.a}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Interactive 10-Stage Beginner Roadmap */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Badge variant="purple">10-Step Learning Roadmap</Badge>
            <h2 className="mt-2 text-2xl font-bold">Beginner-to-Silicon Learning Path</h2>
            <p className="text-sm text-[var(--text-muted)]">
              Click any step below to see what it does and open its hands-on laboratory.
            </p>
          </div>
          <Link href="/labs/workflow">
            <Button variant="outline" size="sm">
              Start Guided 4-Bit Counter Project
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
                <div className="font-mono-tech text-[10px] text-[#38BDF8] font-bold">STEP {stage.step}</div>
                <div className="font-semibold mt-0.5 truncate">{stage.title}</div>
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-4">
            <div className="space-y-1">
              <div className="text-xs font-mono-tech text-[#22C55E]">
                Step {BEGINNER_ROADMAP[selectedStep].step} of 10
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

      {/* Practical Projects, Calculators & Career Paths */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/labs/workflow" className="group">
          <Card className="h-full space-y-2 hover:border-[#22C55E]/50">
            <Cpu className="h-5 w-5 text-[#22C55E]" />
            <h3 className="font-bold text-sm group-hover:text-[#22C55E]">Guided 4-Bit Counter Chip</h3>
            <p className="text-xs text-[var(--text-muted)]">
              Walk through all 15 engineering stages from RTL code and waveforms to a downloadable .gds layout.
            </p>
          </Card>
        </Link>
        <Link href="/calculators" className="group">
          <Card className="h-full space-y-2 hover:border-[#38BDF8]/50">
            <Calculator className="h-5 w-5 text-[#38BDF8]" />
            <h3 className="font-bold text-sm group-hover:text-[#38BDF8]">Engineering Calculators</h3>
            <p className="text-xs text-[var(--text-muted)]">
              Calculate clock periods, Ohm&apos;s Law, setup/hold slack, and unit prefixes with full step-by-step math.
            </p>
          </Card>
        </Link>
        <Link href="/labs/sdc" className="group">
          <Card className="h-full space-y-2 hover:border-[#8B5CF6]/50">
            <Terminal className="h-5 w-5 text-[#8B5CF6]" />
            <h3 className="font-bold text-sm group-hover:text-[#8B5CF6]">SDC &amp; OpenSTA Timing Lab</h3>
            <p className="text-xs text-[var(--text-muted)]">
              Write create_clock rules, catch invalid ports immediately, and inspect real timing slack waveforms.
            </p>
          </Card>
        </Link>
        <Link href="/interview" className="group">
          <Card className="h-full space-y-2 hover:border-[#F59E0B]/50">
            <Briefcase className="h-5 w-5 text-[#F59E0B]" />
            <h3 className="font-bold text-sm group-hover:text-[#F59E0B]">VLSI Careers &amp; Interviews</h3>
            <p className="text-xs text-[var(--text-muted)]">
              Explore RTL Design, Verification, STA, and Physical Design roles with fresher Q&amp;As and quizzes.
            </p>
          </Card>
        </Link>
      </section>
    </div>
  );
}
