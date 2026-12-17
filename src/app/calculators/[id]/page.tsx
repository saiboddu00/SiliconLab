"use client";

import React, { use, useMemo, useState } from "react";
import { notFound } from "next/navigation";
import { CALCULATOR_REGISTRY, evaluateRegistryCalculator } from "@/engines/calculator-registry";
import { useAppStore } from "@/store/useAppStore";
import { UniversalCalculatorShell } from "@/components/calculator/UniversalCalculatorShell";
import { SectionHeader } from "@/components/ui";

export default function DynamicCalculatorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { customCalculators } = useAppStore();
  const def = [...CALCULATOR_REGISTRY, ...customCalculators].find((c) => c.id === id);

  if (!def) {
    notFound();
  }

  return <DynamicCalculatorClient def={def} />;
}

function DynamicCalculatorClient({ def }: { def: (typeof CALCULATOR_REGISTRY)[number] }) {
  const initialValues = useMemo(() => {
    const obj: Record<string, number | string> = {};
    def.fields.forEach((f) => {
      obj[f.key] = f.defaultValue;
    });
    return obj;
  }, [def]);

  const [values, setValues] = useState<Record<string, number | string>>(initialValues);
  const evalRes = useMemo(() => evaluateRegistryCalculator(def, values), [def, values]);

  return (
    <div className="space-y-6">
      <SectionHeader badge={def.category} title={def.title} subtitle={def.shortDescription} />
      <UniversalCalculatorShell
        toolId={def.id}
        title={def.title}
        category={def.category}
        conceptIntro={def.conceptIntro}
        whyRequired={def.whyRequired}
        whereUsed={def.whereUsed}
        formulaLatex={def.formulaLatex}
        formulaSymbols={def.formulaSymbols}
        stepByStep={evalRes.valid ? evalRes.steps : [evalRes.error || "Invalid input"]}
        resultSummary={evalRes.valid ? evalRes.resultText : `Error: ${evalRes.error}`}
        resultExplanation={evalRes.valid ? evalRes.explanation : evalRes.error || ""}
        practicalApplication={def.whereUsed}
        commonMistakes={def.commonMistakes}
        interviewQuestions={def.interviewQuestions}
        practiceProblems={def.practiceProblems}
        assumptions={def.assumptions}
        relatedLinks={def.relatedIds.map((rid) => ({ label: rid, href: `/calculators/${rid}` }))}
        inputSnapshot={values}
        onReset={() => setValues(initialValues)}
        onClear={() => {
          const cleared: Record<string, number | string> = {};
          def.fields.forEach((f) => (cleared[f.key] = 0));
          setValues(cleared);
        }}
      >
        <div className="flex flex-wrap gap-1.5">
          {def.presets.map((p) => (
            <button
              key={p.name}
              onClick={() => setValues({ ...values, ...p.values })}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1 text-xs hover:border-[#22C55E] cursor-pointer"
            >
              {p.name}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {def.fields.map((f) => (
            <div key={f.key} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-medium">
                  {f.label} {f.unit ? `(${f.unit})` : ""}
                </span>
                <span className="text-[var(--text-muted)]">{f.meaning}</span>
              </div>
              <input
                type="number"
                step={f.step ?? "any"}
                value={values[f.key] ?? ""}
                onChange={(e) => setValues({ ...values, [f.key]: Number(e.target.value) })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-1.5 text-sm font-mono-tech"
              />
              {f.min !== undefined && f.max !== undefined && (
                <input
                  type="range"
                  min={f.min}
                  max={f.max}
                  step={f.step ?? 1}
                  value={Number(values[f.key] ?? f.min)}
                  onChange={(e) => setValues({ ...values, [f.key]: Number(e.target.value) })}
                  className="w-full accent-[#22C55E]"
                />
              )}
            </div>
          ))}
        </div>
      </UniversalCalculatorShell>
    </div>
  );
}
