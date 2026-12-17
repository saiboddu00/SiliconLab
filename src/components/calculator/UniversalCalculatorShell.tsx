"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  BookmarkPlus,
  Check,
  Copy,
  Download,
  GitCompare,
  Redo2,
  RotateCcw,
  Share2,
  Trash2,
  Undo2,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { Badge, Button, Card, MathFormula } from "@/components/ui";

export interface UniversalCalculatorProps {
  toolId: string;
  title: string;
  category: string;
  conceptIntro: string;
  whyRequired: string;
  whereUsed: string;
  formulaLatex: string;
  formulaSymbols: { symbol: string; meaning: string }[];
  stepByStep: string[];
  resultSummary: string;
  resultExplanation: string;
  practicalApplication: string;
  commonMistakes: string[];
  interviewQuestions: { q: string; a: string }[];
  practiceProblems: { prompt: string; answer: string }[];
  assumptions: string[];
  relatedLinks: { label: string; href: string }[];
  formulaReferences?: string[];
  inputSnapshot: Record<string, unknown>;
  onCalculate?: () => void;
  onReset: () => void;
  onClear: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  visualization?: React.ReactNode;
  children: React.ReactNode; // Editable inputs & sliders
}

export function UniversalCalculatorShell(props: UniversalCalculatorProps) {
  const { settings, updateSettings, addCalculation, askAssistant } = useAppStore();
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [comparedSnap, setComparedSnap] = useState<{ snapshot: string; result: string } | null>(null);
  const [revealedAnswers, setRevealedAnswers] = useState<Record<number, boolean>>({});

  const handleCopy = async () => {
    const text = `${props.title}\nResult: ${props.resultSummary}\nExplanation: ${props.resultExplanation}\nSteps:\n${props.stepByStep.join("\n")}`;
    await navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleSave = () => {
    addCalculation({
      toolId: props.toolId,
      title: props.title,
      summary: props.resultSummary,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleShare = async () => {
    const encoded = encodeURIComponent(JSON.stringify(props.inputSnapshot));
    const url = `${window.location.origin}${window.location.pathname}?state=${encoded}`;
    await navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleExport = () => {
    const payload = {
      tool: props.title,
      exportedAt: new Date().toISOString(),
      inputs: props.inputSnapshot,
      result: props.resultSummary,
      steps: props.stepByStep,
      explanation: props.resultExplanation,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${props.toolId}-result.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-6">
      {/* Control Toolbar (all 11 required controls) */}
      <Card className="p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {props.onCalculate && (
              <Button size="sm" variant="primary" onClick={props.onCalculate}>
                Calculate
              </Button>
            )}
            <label className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={settings.autoCalculate}
                onChange={(e) => updateSettings({ autoCalculate: e.target.checked })}
                className="accent-[#22C55E]"
              />
              Auto-calc
            </label>
            <Button size="sm" variant="outline" onClick={props.onReset}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </Button>
            <Button size="sm" variant="ghost" onClick={props.onClear}>
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </Button>
            {props.onUndo && (
              <Button size="sm" variant="ghost" onClick={props.onUndo} disabled={!props.canUndo} title="Undo">
                <Undo2 className="h-3.5 w-3.5" /> Undo
              </Button>
            )}
            {props.onRedo && (
              <Button size="sm" variant="ghost" onClick={props.onRedo} disabled={!props.canRedo} title="Redo">
                <Redo2 className="h-3.5 w-3.5" /> Redo
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" variant="secondary" onClick={handleCopy}>
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button size="sm" variant="outline" onClick={handleSave}>
              <BookmarkPlus className="h-3.5 w-3.5" />
              {savedNotice ? "Saved" : "Save"}
            </Button>
            <Button size="sm" variant="outline" onClick={handleShare}>
              <Share2 className="h-3.5 w-3.5" /> Share
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setComparedSnap({
                  snapshot: JSON.stringify(props.inputSnapshot),
                  result: props.resultSummary,
                })
              }
            >
              <GitCompare className="h-3.5 w-3.5" /> Compare
            </Button>
            <Button size="sm" variant="outline" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" /> Export
            </Button>
          </div>
        </div>
      </Card>

      {/* Concept Intro, Why, Where */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-4">
          <Badge variant="green" className="mb-2">Concept Introduction</Badge>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{props.conceptIntro}</p>
        </Card>
        <Card className="p-4">
          <Badge variant="blue" className="mb-2">Why It Is Required</Badge>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{props.whyRequired}</p>
        </Card>
        <Card className="p-4">
          <Badge variant="purple" className="mb-2">Where It Is Used</Badge>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{props.whereUsed}</p>
        </Card>
      </div>

      {/* Main Calculator Inputs & Real-time Result */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 space-y-4">{props.children}</Card>

        <div className="lg:col-span-7 space-y-4">
          <Card className="border-[#22C55E]/35 bg-[#22C55E]/5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#22C55E]">
                Real-Time Result & Meaning
              </span>
              <button
                onClick={() => askAssistant(`Explain this formula and result for ${props.title}`)}
                className="text-xs text-[#8B5CF6] hover:underline cursor-pointer"
              >
                Ask Assistant →
              </button>
            </div>
            <div className="text-lg font-bold font-mono-tech text-[var(--text-primary)]">
              {props.resultSummary || "Adjust inputs to compute."}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              {props.resultExplanation}
            </p>
          </Card>

          {comparedSnap && (
            <Card className="border-[#F59E0B]/40 bg-[#F59E0B]/5 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-[#F59E0B]">
                <span>Comparison Snapshot</span>
                <button onClick={() => setComparedSnap(null)} className="underline cursor-pointer">Clear Compare</button>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 text-xs">
                <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">
                  <div className="text-[var(--text-muted)]">Saved Baseline</div>
                  <div className="font-mono-tech mt-1">{comparedSnap.result}</div>
                </div>
                <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">
                  <div className="text-[var(--text-muted)]">Current Run</div>
                  <div className="font-mono-tech mt-1 text-[#22C55E]">{props.resultSummary}</div>
                </div>
              </div>
            </Card>
          )}

          {props.visualization && <Card>{props.visualization}</Card>}
        </div>
      </div>

      {/* Formula, Symbols, Step-by-Step Substitution */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="text-sm font-bold mb-2">Mathematical Formula & Symbol Meanings</h3>
          <div className="rounded-xl bg-[var(--bg-primary)] p-3">
            <MathFormula latex={props.formulaLatex} />
          </div>
          <ul className="mt-3 space-y-1.5 text-xs">
            {props.formulaSymbols.map((s) => (
              <li key={s.symbol} className="flex gap-2">
                <code className="rounded bg-[var(--bg-tertiary)] px-1.5 py-0.5 font-mono-tech text-[#38BDF8]">
                  {s.symbol}
                </code>
                <span className="text-[var(--text-secondary)]">{s.meaning}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <h3 className="text-sm font-bold mb-2">Step-by-Step Substitution</h3>
          <ol className="space-y-2 font-mono-tech text-xs text-[var(--text-secondary)]">
            {props.stepByStep.map((st, idx) => (
              <li key={idx} className="rounded-lg bg-[var(--bg-primary)] p-2.5">
                {st}
              </li>
            ))}
          </ol>
        </Card>
      </div>

      {/* Application, Common Mistakes, Assumptions, References */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <h3 className="text-sm font-bold mb-2 text-[#22C55E]">Practical Application</h3>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{props.practicalApplication}</p>
        </Card>
        <Card>
          <h3 className="text-sm font-bold mb-2 text-[#F59E0B]">Common Mistakes</h3>
          <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-secondary)]">
            {props.commonMistakes.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        </Card>
        <Card>
          <h3 className="text-sm font-bold mb-2 text-[#38BDF8]">Assumptions & Limitations</h3>
          <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-secondary)]">
            {props.assumptions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
          {props.formulaReferences && props.formulaReferences.length > 0 && (
            <div className="mt-3 pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
              Refs: {props.formulaReferences.join(" • ")}
            </div>
          )}
        </Card>
      </div>

      {/* Interview Qs, Practice Problems, Related Calculators */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="text-sm font-bold mb-3">Interview Questions</h3>
          <div className="space-y-3 text-xs">
            {props.interviewQuestions.map((iq, idx) => (
              <div key={idx} className="rounded-lg bg-[var(--bg-primary)] p-3">
                <div className="font-semibold text-[var(--text-primary)]">Q: {iq.q}</div>
                <div className="mt-1 text-[#22C55E]">A: {iq.a}</div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h3 className="text-sm font-bold mb-3">Practice Problems & Related Tools</h3>
          <div className="space-y-2.5 text-xs">
            {props.practiceProblems.map((pp, idx) => (
              <div key={idx} className="rounded-lg bg-[var(--bg-primary)] p-3">
                <div>{pp.prompt}</div>
                <button
                  onClick={() => setRevealedAnswers((r) => ({ ...r, [idx]: !r[idx] }))}
                  className="mt-1.5 text-[#38BDF8] hover:underline cursor-pointer"
                >
                  {revealedAnswers[idx] ? "Hide Answer" : "Reveal Answer"}
                </button>
                {revealedAnswers[idx] && <div className="mt-1 font-mono-tech text-[#22C55E]">{pp.answer}</div>}
              </div>
            ))}
          </div>
          {props.relatedLinks.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {props.relatedLinks.map((rl) => (
                <Link key={rl.href} href={rl.href}>
                  <Badge variant="neutral" className="hover:border-[#38BDF8]">{rl.label} →</Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
