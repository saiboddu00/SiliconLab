"use client";

import React, { useState } from "react";
import { PlusCircle, RotateCcw, ShieldAlert, ShieldCheck } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import type { CalculatorDefinition } from "@/engines/calculator-registry";
import { Badge, Button, Card, SectionHeader } from "@/components/ui";

export default function AdminDashboardPage() {
  const {
    featureFlags,
    toggleFeatureFlag,
    announcements,
    setAnnouncements,
    customCalculators,
    addCustomCalculator,
  } = useAppStore();

  const [role, setRole] = useState<"student" | "admin">("admin");
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [healthResult, setHealthResult] = useState<string | null>(null);

  const createSchemaCalculator = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const id = newTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const calc: CalculatorDefinition = {
      id,
      title: newTitle.trim(),
      category: "Electronics",
      shortDescription: newDesc.trim() || "Admin-registered schema-driven Ohm's Law variant.",
      conceptIntro: "Registered dynamically via the Schema-Driven Calculator Registry (no unsafe eval).",
      whyRequired: "Demonstrates safe zero-code-rewrite extensibility using reviewed compute kernels.",
      whereUsed: "SiliconLab Calculator Hub",
      formulaLatex: "I = \\frac{V}{R}",
      formulaSymbols: [
        { symbol: "V", meaning: "Voltage (V)" },
        { symbol: "R", meaning: "Resistance (Ω)" },
      ],
      assumptions: ["Uses validated built-in ohms-law compute kernel."],
      commonMistakes: ["Dividing by zero resistance."],
      interviewQuestions: [{ q: "Why schema-driven calculators?", a: "Security and maintainability — no arbitrary code execution." }],
      practiceProblems: [{ prompt: "Test 3.3 V across 330 Ω.", answer: "10 mA" }],
      relatedIds: ["ohms-law"],
      computeKey: "ohms-law",
      fields: [
        { key: "voltage", label: "Voltage", unit: "V", type: "number", defaultValue: 3.3, min: 0, max: 24, step: 0.1, meaning: "Supply rail" },
        { key: "resistance", label: "Resistance", unit: "Ω", type: "number", defaultValue: 330, min: 1, max: 100000, step: 10, meaning: "Load resistance" },
      ],
      presets: [{ name: "3.3V / 330Ω", values: { voltage: 3.3, resistance: 330 } }],
    };
    addCustomCalculator(calc);
    setNewTitle("");
    setNewDesc("");
  };

  const createDraftAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim()) return;
    setAnnouncements((prev) => [
      { id: `ann-${Date.now()}`, title: annTitle, body: annBody, status: "draft", version: prev.length + 1 },
      ...prev,
    ]);
    setAnnTitle("");
    setAnnBody("");
  };

  const checkHealth = async () => {
    try {
      const r = await fetch("/api/eda/status");
      const data = await r.json();
      setHealthResult(`Frontend: OK | EDA Worker: ${data.connected ? "Connected" : "Offline"} (${data.message})`);
    } catch {
      setHealthResult("Frontend: OK | EDA API check failed");
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        badge="RBAC Admin Console"
        title="Administration, Content Lifecycle & Feature Flags"
        subtitle="Manage feature flags, schema-driven calculator definitions, draft/publish/rollback workflows, and system health."
        actions={
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--text-muted)]">Active Role:</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as "student" | "admin")}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-1.5 text-xs"
            >
              <option value="admin">Administrator (RBAC)</option>
              <option value="student">Student (Read-Only Demo)</option>
            </select>
          </div>
        }
      />

      {role !== "admin" ? (
        <Card className="border-red-500/40 bg-red-500/5 p-6 text-center space-y-2">
          <ShieldAlert className="h-8 w-8 text-red-400 mx-auto" />
          <div className="font-bold">Access Restricted (RBAC Enforcement)</div>
          <p className="text-xs text-[var(--text-muted)]">
            Student accounts cannot modify feature flags, calculators, or published announcements. Switch role or authenticate as Administrator in production Supabase/FastAPI RBAC.
          </p>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Feature Flags & System Health */}
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#22C55E]" /> Module Feature Flags
              </h2>
              <Button size="sm" variant="secondary" onClick={checkHealth}>
                Check System Health
              </Button>
            </div>
            {healthResult && (
              <div className="rounded-lg bg-[var(--bg-primary)] p-2.5 text-xs font-mono-tech text-[#38BDF8]">
                {healthResult}
              </div>
            )}
            <div className="space-y-2 text-xs">
              {Object.entries(featureFlags).map(([key, val]) => (
                <label key={key} className="flex items-center justify-between rounded-lg bg-[var(--bg-primary)] px-3 py-2 cursor-pointer">
                  <span className="font-mono-tech">{key}</span>
                  <input type="checkbox" checked={val} onChange={() => toggleFeatureFlag(key)} className="accent-[#22C55E]" />
                </label>
              ))}
            </div>
          </Card>

          {/* Schema-Driven Calculator Registry Builder */}
          <Card className="space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2">
              <PlusCircle className="h-4 w-4 text-[#38BDF8]" /> Add Schema-Driven Calculator
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Safe architecture: binds to reviewed, validated compute kernels (never executes arbitrary eval strings).
            </p>
            <form onSubmit={createSchemaCalculator} className="space-y-2.5 text-xs">
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Calculator Title (e.g. I/O Pull-up Resistor Check)"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2"
              />
              <input
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Short description..."
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2"
              />
              <Button type="submit" size="sm" variant="primary">
                Register Calculator in Hub
              </Button>
            </form>
            {customCalculators.length > 0 && (
              <div className="text-xs space-y-1">
                <div className="font-semibold text-[#22C55E]">Custom Registered ({customCalculators.length}):</div>
                {customCalculators.map((c) => (
                  <div key={c.id} className="rounded bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono-tech">
                    {c.title} → /calculators/{c.id}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Draft -> Publish -> Rollback Workflow */}
          <Card className="lg:col-span-2 space-y-4">
            <h2 className="text-base font-bold">Content Versioning: Draft → Preview → Publish → Rollback</h2>
            <form onSubmit={createDraftAnnouncement} className="grid gap-2 sm:grid-cols-3 text-xs">
              <input
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Release / Announcement Title"
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2"
              />
              <input
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Release notes or update details..."
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2"
              />
              <Button type="submit" size="sm" variant="secondary">Create Draft Version</Button>
            </form>

            <div className="space-y-2 text-xs">
              {announcements.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-primary)] p-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant={a.status === "published" ? "green" : "orange"}>v{a.version} • {a.status}</Badge>
                      <strong>{a.title}</strong>
                    </div>
                    <p className="mt-1 text-[var(--text-muted)]">{a.body}</p>
                  </div>
                  <div className="flex gap-1.5">
                    {a.status === "draft" ? (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          setAnnouncements((prev) =>
                            prev.map((x) => (x.id === a.id ? { ...x, status: "published" } : x))
                          )
                        }
                      >
                        Publish
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setAnnouncements((prev) =>
                            prev.map((x) => (x.id === a.id ? { ...x, status: "draft" } : x))
                          )
                        }
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Rollback to Draft
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
