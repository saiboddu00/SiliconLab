"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, ExternalLink } from "lucide-react";
import { ACADEMY_LEVELS } from "@/data/academy";
import { ZERO_KNOWLEDGE_GLOSSARY } from "@/data/glossary";
import { useAppStore } from "@/store/useAppStore";
import { Badge, Button, Card, SectionHeader } from "@/components/ui";

export default function AcademyPage() {
  const { settings, updateSettings, completedLevels, toggleLevelComplete } = useAppStore();
  const firstIncomplete = ACADEMY_LEVELS.find((l) => !completedLevels.includes(l.level))?.level ?? 0;
  const [activeLevel, setActiveLevel] = useState<number>(firstIncomplete);
  const [selectedQuizOption, setSelectedQuizOption] = useState<number | null>(null);

  const lvl = ACADEMY_LEVELS.find((l) => l.level === activeLevel) ?? ACADEMY_LEVELS[0];
  const isCompleted = completedLevels.includes(lvl.level);
  const progressPct = Math.round((completedLevels.length / ACADEMY_LEVELS.length) * 100);

  return (
    <div className="space-y-8">
      <SectionHeader
        badge="Structured Course Roadmap (Levels 0–15)"
        title="SiliconLab VLSI Learning Academy"
        subtitle="Start from zero knowledge of electronics, math, or coding. Switch seamlessly between Beginner, Intermediate, and Advanced modes anytime without losing progress."
        actions={
          <Badge variant="green">{progressPct}% Completed ({completedLevels.length}/{ACADEMY_LEVELS.length})</Badge>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4 p-3 space-y-1.5 max-h-[680px] overflow-y-auto">
          {ACADEMY_LEVELS.map((item) => {
            const done = completedLevels.includes(item.level);
            const active = item.level === activeLevel;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveLevel(item.level);
                  setSelectedQuizOption(null);
                }}
                className={`w-full flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                  active
                    ? "bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30"
                    : "hover:bg-[var(--bg-tertiary)]"
                }`}
              >
                {done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C55E] mt-0.5" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-[var(--text-muted)] mt-0.5" />
                )}
                <div>
                  <div className="font-semibold">Level {item.level}: {item.title}</div>
                  <div className="text-[10px] text-[var(--text-muted)]">{item.estimatedMinutes} min</div>
                </div>
              </button>
            );
          })}
        </Card>

        <div className="lg:col-span-8 space-y-5">
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Badge variant="purple">Level {lvl.level} • {settings.mode.toUpperCase()} MODE</Badge>
                <h2 className="mt-2 text-xl font-bold">{lvl.title}</h2>
                <p className="text-xs text-[var(--text-muted)]">{lvl.subtitle}</p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant={isCompleted ? "secondary" : "primary"}
                  onClick={() => toggleLevelComplete(lvl.level)}
                >
                  {isCompleted ? "Completed ✓" : "Mark Level Complete"}
                </Button>
                <Link href={lvl.recommendedLabUrl}>
                  <Button size="sm" variant="outline">
                    Open Lab <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              </div>
            </div>

            <div className="flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-1 text-xs">
              {(["beginner", "intermediate", "advanced"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => updateSettings({ mode: m })}
                  className={`flex-1 rounded-md py-1.5 font-semibold capitalize cursor-pointer ${
                    settings.mode === m ? "bg-[#22C55E] text-[#0B0F19]" : "text-[var(--text-muted)]"
                  }`}
                >
                  {m} Explanation
                </button>
              ))}
            </div>

            {settings.mode === "beginner" && (
              <div className="space-y-3 rounded-xl bg-[var(--bg-primary)] p-4 text-sm leading-relaxed">
                <p>{lvl.beginner.en}</p>
                <div className="rounded-lg border border-[#22C55E]/30 bg-[#22C55E]/5 p-3 text-xs">
                  <strong className="text-[#22C55E]">Everyday Analogy: </strong>
                  {lvl.beginner.everydayAnalogy}
                </div>
              </div>
            )}

            {settings.mode === "intermediate" && (
              <div className="space-y-3 rounded-xl bg-[var(--bg-primary)] p-4 text-sm leading-relaxed">
                <p>{lvl.intermediate.en}</p>
                <div className="rounded-lg bg-[#0B0F19] p-3 font-mono-tech text-xs text-[#38BDF8]">
                  {lvl.intermediate.formulaOrCode}
                </div>
              </div>
            )}

            {settings.mode === "advanced" && (
              <div className="space-y-3 rounded-xl bg-[var(--bg-primary)] p-4 text-sm leading-relaxed">
                <p>{lvl.advanced.en}</p>
                <div className="rounded-lg border border-[#8B5CF6]/30 bg-[#8B5CF6]/5 p-3 text-xs">
                  <strong className="text-[#8B5CF6]">Industry Workflow Context: </strong>
                  {lvl.advanced.industryContext}
                </div>
              </div>
            )}

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] p-3.5 text-xs">
              <strong className="text-[#F59E0B]">Practical Application: </strong>
              {lvl.practicalApplication}
            </div>
          </Card>

          <Card className="space-y-3">
            <h3 className="text-sm font-bold">Quick Knowledge Check</h3>
            <p className="text-xs font-medium">{lvl.quiz.question}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {lvl.quiz.options.map((opt, idx) => {
                const chosen = selectedQuizOption === idx;
                const isRight = idx === lvl.quiz.correctIndex;
                return (
                  <button
                    key={opt}
                    onClick={() => setSelectedQuizOption(idx)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs cursor-pointer ${
                      chosen
                        ? isRight
                          ? "border-[#22C55E] bg-[#22C55E]/15 text-[#22C55E]"
                          : "border-red-500 bg-red-500/15 text-red-400"
                        : "border-[var(--border-subtle)] bg-[var(--bg-primary)]"
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {selectedQuizOption !== null && (
              <div className="rounded-lg bg-[var(--bg-primary)] p-3 text-xs text-[var(--text-secondary)]">
                {selectedQuizOption === lvl.quiz.correctIndex ? "Correct! " : "Not quite — "}
                {lvl.quiz.explanation}
              </div>
            )}
          </Card>
        </div>
      </div>

      <Card>
        <h2 className="text-base font-bold mb-3">Zero-Knowledge Core Glossary</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {ZERO_KNOWLEDGE_GLOSSARY.map((g) => (
            <div key={g.term} className="rounded-xl bg-[var(--bg-primary)] p-3.5 text-xs space-y-1.5">
              <div className="font-bold text-[#38BDF8]">{g.term}</div>
              <p className="text-[var(--text-secondary)]">{g.enBeginner}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
