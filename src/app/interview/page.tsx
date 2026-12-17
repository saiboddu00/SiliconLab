"use client";

import React, { useMemo, useState } from "react";
import { Award, CheckCircle2, XCircle } from "lucide-react";
import { INTERVIEW_BANK } from "@/data/interview-bank";
import { Badge, Button, Card, SectionHeader } from "@/components/ui";

export default function InterviewPrepPage() {
  const [category, setCategory] = useState<string>("All");
  const [difficulty, setDifficulty] = useState<string>("All");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [examSubmitted, setExamSubmitted] = useState(false);

  const categories = ["All", "Fresher", "Digital Electronics", "CMOS", "SDC", "STA", "Physical Design", "Verilog", "Tcl"];
  const difficulties = ["All", "Easy", "Medium", "Hard"];

  const filtered = useMemo(
    () =>
      INTERVIEW_BANK.filter(
        (q) =>
          (category === "All" || q.category === category) &&
          (difficulty === "All" || q.difficulty === difficulty)
      ),
    [category, difficulty]
  );

  const mcqQuestions = filtered.filter((q) => q.options && q.correctOptionIndex !== undefined);
  const mcqScore = mcqQuestions.filter((q) => answers[q.id] === q.correctOptionIndex).length;

  return (
    <div className="space-y-6">
      <SectionHeader
        badge="Career & Skill Assessment"
        title="VLSI Interview & Career Preparation Arena"
        subtitle="Practice conceptual questions, STA numericals, Verilog/Tcl coding challenges, and MCQ skill checks with step-by-step explanations."
        actions={
          <Button variant="primary" size="sm" onClick={() => setExamSubmitted(true)}>
            <Award className="h-3.5 w-3.5" /> Grade Attempted MCQs ({mcqScore}/{mcqQuestions.length})
          </Button>
        }
      />

      {/* Filters */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                category === c ? "bg-[#22C55E] text-[#0B0F19]" : "bg-[var(--bg-primary)]"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[var(--text-muted)]">Difficulty:</span>
          {difficulties.map((d) => (
            <button
              key={d}
              onClick={() => setDifficulty(d)}
              className={`rounded-lg px-2.5 py-1 cursor-pointer ${
                difficulty === d ? "bg-[#38BDF8] text-[#0B0F19] font-semibold" : "bg-[var(--bg-primary)]"
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </Card>

      {examSubmitted && (
        <Card className="border-[#22C55E]/40 bg-[#22C55E]/5 p-4 text-xs flex items-center justify-between">
          <div>
            <strong>MCQ Assessment Score:</strong> {mcqScore} / {mcqQuestions.length} correct.
            Focus on any missed categories in the Learning Academy and Labs!
          </div>
          <Button size="sm" variant="outline" onClick={() => { setAnswers({}); setExamSubmitted(false); }}>
            Reset Assessment
          </Button>
        </Card>
      )}

      {/* Question Cards */}
      <div className="space-y-4">
        {filtered.map((q, idx) => (
          <Card key={q.id} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge variant="blue">{q.category}</Badge>
                <Badge variant={q.difficulty === "Easy" ? "green" : q.difficulty === "Medium" ? "orange" : "purple"}>
                  {q.difficulty}
                </Badge>
                <Badge variant="neutral">{q.type.toUpperCase()}</Badge>
              </div>
              <span className="font-mono-tech text-xs text-[var(--text-muted)]">#{idx + 1}</span>
            </div>

            <h3 className="text-sm font-bold">{q.question}</h3>

            {q.options ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {q.options.map((opt, optIdx) => {
                  const chosen = answers[q.id] === optIdx;
                  const isCorrect = q.correctOptionIndex === optIdx;
                  return (
                    <button
                      key={opt}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs cursor-pointer ${
                        chosen
                          ? isCorrect
                            ? "border-[#22C55E] bg-[#22C55E]/15 text-[#22C55E]"
                            : "border-red-500 bg-red-500/15 text-red-400"
                          : "border-[var(--border-subtle)] bg-[var(--bg-primary)]"
                      }`}
                    >
                      <span>{opt}</span>
                      {chosen && (isCorrect ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />)}
                    </button>
                  );
                })}
              </div>
            ) : null}

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setRevealed((r) => ({ ...r, [q.id]: !r[q.id] }))}
              >
                {revealed[q.id] ? "Hide Detailed Answer" : "Reveal Answer & Explanation"}
              </Button>
            </div>

            {(revealed[q.id] || answers[q.id] !== undefined) && (
              <div className="rounded-xl bg-[var(--bg-primary)] p-3.5 text-xs space-y-1.5">
                <pre className="font-mono-tech text-[#22C55E] whitespace-pre-wrap">{q.answer}</pre>
                <p className="text-[var(--text-secondary)]">{q.explanation}</p>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
