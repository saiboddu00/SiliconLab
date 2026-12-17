"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Activity,
  Bookmark,
  Code2,
  Cpu,
  Database,
  Download,
  ExternalLink,
  FolderGit2,
  GraduationCap,
  Trash2,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { ACADEMY_LEVELS } from "@/data/academy";
import { Badge, Button, Card, SectionHeader } from "@/components/ui";

const TOOL_NAMES: Record<string, string> = {
  "/calculators/clock": "Clock & Frequency Lab",
  "/calculators/electronics": "Electronics Calculators",
  "/calculators/math-units": "Math & Unit Converter",
  "/labs/sta": "STA Timing Lab",
  "/labs/sdc": "SDC Constraint Studio",
  "/labs/digital": "Digital Electronics Lab",
  "/labs/cmos": "CMOS & Semiconductor",
  "/labs/physical": "Physical Design Lab",
  "/labs/workflow": "Code-to-Chip Studio",
  "/playground": "Coding Playground",
  "/academy": "Learning Academy",
};

export default function MyProjectsPage() {
  const {
    user,
    storageBackend,
    supabaseStatus,
    refreshUserState,
    savedProjects,
    deleteProject,
    generatedChips,
    deleteGeneratedChip,
    executionHistory,
    completedLevels,
    favourites,
    calcHistory,
  } = useAppStore();

  const [selectedChipSta, setSelectedChipSta] = useState<string | null>(null);
  const [migrating, setMigrating] = useState(false);
  const [migrateMsg, setMigrateMsg] = useState<string | null>(null);

  const downloadFile = (name: string, content: string) => {
    const blob = new Blob([content], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const downloadGds = (topModule: string, base64: string) => {
    const raw = atob(base64);
    const arr = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
    const blob = new Blob([arr], { type: "application/octet-stream" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${topModule}.gds`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        badge="My Engineering Workspace"
        title="My Projects, Saved Code & Generated Chips"
        subtitle="Manage your saved Verilog, SDC, and Coding Playground files, download generated GDSII layouts, and track your permanent SQLite progress."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/playground">
              <Button size="sm" variant="primary">
                <Code2 className="h-3.5 w-3.5" /> Open Playground
              </Button>
            </Link>
            <Link href="/labs/workflow">
              <Button size="sm" variant="outline">
                <Cpu className="h-3.5 w-3.5" /> Code-to-Chip Studio
              </Button>
            </Link>
          </div>
        }
      />

      {/* Database Persistence Status Card */}
      <Card
        className={`p-4 text-xs flex flex-col gap-3 ${
          user
            ? "border-[#22C55E]/35 bg-[#22C55E]/5"
            : "border-[#F59E0B]/35 bg-[#F59E0B]/5"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Database className={`h-4 w-4 shrink-0 mt-0.5 ${user ? "text-[#22C55E]" : "text-[#F59E0B]"}`} />
            <div>
              {user ? (
                <>
                  <strong className="text-[#22C55E]">
                    {storageBackend === "supabase"
                      ? "Permanent Supabase Cloud Storage Active:"
                      : "Permanent SQLite Storage Active:"}
                  </strong>{" "}
                  Signed in as{" "}
                  <span className="font-mono-tech font-semibold text-[var(--text-primary)]">{user.email}</span>. All saved
                  projects, SDC/Verilog code, generated chips, settings, progress, bookmarks, and execution logs sync
                  across browsers and devices.
                </>
              ) : (
                <>
                  <strong className="text-[#F59E0B]">Guest Session Only:</strong> Sign in from the top bar to save code,
                  generated chips, and progress permanently into your private cloud or SQLite database account.
                </>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={user ? "green" : "orange"}>
              {user ? (storageBackend === "supabase" ? "Supabase Synced" : "SQLite Synced") : "Local Guest"}
            </Badge>
            {user && storageBackend === "supabase" && (
              <Button
                size="sm"
                variant="outline"
                disabled={migrating}
                onClick={async () => {
                  setMigrating(true);
                  setMigrateMsg(null);
                  try {
                    const res = await fetch("/api/migrate/sqlite-to-supabase", { method: "POST" });
                    const data = await res.json();
                    setMigrateMsg(
                      res.ok
                        ? `${data.message} (Projects: ${data.migrated?.projects ?? 0}, Chips: ${data.migrated?.chips ?? 0})`
                        : data.error || "Migration failed."
                    );
                    await refreshUserState();
                  } catch {
                    setMigrateMsg("Migration request failed.");
                  } finally {
                    setMigrating(false);
                  }
                }}
              >
                {migrating ? "Migrating..." : "Migrate Local SQLite → Supabase"}
              </Button>
            )}
          </div>
        </div>

        {supabaseStatus?.configured && !supabaseStatus.tablesReady && (
          <div className="rounded-lg border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-3 py-2 text-[11px] text-[#38BDF8]">
            Supabase Free Auth connected ({supabaseStatus.details}). Local SQLite remains safely active until{" "}
            <code>supabase/schema.sql</code> is executed in Supabase SQL Editor.
          </div>
        )}
        {migrateMsg && (
          <div className="rounded-lg border border-[#22C55E]/30 bg-[#22C55E]/10 px-3 py-2 text-[11px] text-[#22C55E]">
            {migrateMsg}
          </div>
        )}
      </Card>

      {/* Summary Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <Card className="space-y-1">
          <div className="flex items-center gap-1.5 text-[var(--text-muted)]">
            <FolderGit2 className="h-3.5 w-3.5 text-[#38BDF8]" /> Saved Code Projects
          </div>
          <div className="text-2xl font-bold font-mono-tech text-[#38BDF8]">{savedProjects.length}</div>
        </Card>
        <Card className="space-y-1">
          <div className="flex items-center gap-1.5 text-[var(--text-muted)]">
            <Cpu className="h-3.5 w-3.5 text-[#22C55E]" /> Generated Silicon Chips
          </div>
          <div className="text-2xl font-bold font-mono-tech text-[#22C55E]">{generatedChips.length}</div>
        </Card>
        <Card className="space-y-1">
          <div className="flex items-center gap-1.5 text-[var(--text-muted)]">
            <GraduationCap className="h-3.5 w-3.5 text-[#8B5CF6]" /> Academy Completed
          </div>
          <div className="text-2xl font-bold font-mono-tech text-[#8B5CF6]">
            {completedLevels.length} / {ACADEMY_LEVELS.length}
          </div>
        </Card>
        <Card className="space-y-1">
          <div className="flex items-center gap-1.5 text-[var(--text-muted)]">
            <Activity className="h-3.5 w-3.5 text-[#F59E0B]" /> Execution History
          </div>
          <div className="text-2xl font-bold font-mono-tech text-[#F59E0B]">{executionHistory.length}</div>
        </Card>
      </div>

      {/* Saved Code Projects */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Saved Verilog, SDC &amp; Playground Code ({savedProjects.length})</h2>
          <Link href="/playground" className="text-xs text-[#38BDF8] hover:underline">
            + Create New in Playground
          </Link>
        </div>

        {savedProjects.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            No saved code projects yet. Click <strong>Save</strong> inside Coding Playground, SDC Studio, or Code-to-Chip Studio.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {savedProjects.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3.5 space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono-tech font-bold text-[#38BDF8] truncate">{p.name}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {p.language.toUpperCase()} • Updated {p.updatedAt.slice(0, 16).replace("T", " ")} UTC
                    </div>
                  </div>
                  <Badge variant="purple">{p.language}</Badge>
                </div>

                <pre className="max-h-24 overflow-auto rounded-lg bg-[#0B0F19] p-2.5 font-mono-tech text-[11px] text-slate-300 border border-slate-800">
                  {p.code.slice(0, 320)}
                  {p.code.length > 320 ? "\n..." : ""}
                </pre>

                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/playground?load=${encodeURIComponent(p.name)}`}>
                    <Button size="sm" variant="secondary">
                      <ExternalLink className="h-3 w-3" /> Open in Playground
                    </Button>
                  </Link>
                  <Button size="sm" variant="outline" onClick={() => downloadFile(p.name, p.code)}>
                    <Download className="h-3 w-3" /> Download
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => deleteProject(p.id)}>
                    <Trash2 className="h-3 w-3" /> Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Generated Chip Designs (GDSII) */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Generated Silicon Chip Artifacts ({generatedChips.length})</h2>
          <Link href="/labs/workflow" className="text-xs text-[#22C55E] hover:underline">
            Run New RTL-to-GDSII Chip →
          </Link>
        </div>

        {generatedChips.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            No generated chip artifacts saved yet. Run <strong>Generate Chip</strong> in Code-to-Chip Studio while signed in.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {generatedChips.map((chip) => (
              <div
                key={chip.id}
                className="rounded-xl border border-[#22C55E]/30 bg-[var(--bg-primary)] p-3.5 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech font-bold text-[#22C55E]">{chip.topModule}</span>
                  <Badge variant="green">{chip.gdsBytes} B .gds</Badge>
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">Engine: {chip.engine}</div>
                <div className="grid grid-cols-3 gap-2 font-mono-tech text-[11px]">
                  <div className="rounded bg-[var(--bg-secondary)] p-2">Cells: {chip.cellCount}</div>
                  <div className="rounded bg-[var(--bg-secondary)] p-2">Area: {chip.areaUm2.toFixed(2)} μm²</div>
                  <div className="rounded bg-[var(--bg-secondary)] p-2">
                    WNS: {chip.wnsNs !== null ? `${chip.wnsNs.toFixed(3)} ns` : "N/A"}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {(chip.gdsBase64 || chip.downloadUrl) && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        if (chip.downloadUrl && storageBackend === "supabase" && !chip.gdsBase64) {
                          window.open(chip.downloadUrl, "_blank", "noopener,noreferrer");
                        } else if (chip.gdsBase64) {
                          downloadGds(chip.topModule, chip.gdsBase64);
                        } else if (chip.downloadUrl) {
                          window.open(chip.downloadUrl, "_blank", "noopener,noreferrer");
                        }
                      }}
                    >
                      <Download className="h-3 w-3" /> Download .gds
                    </Button>
                  )}
                  {chip.staReport && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedChipSta(selectedChipSta === chip.staReport ? null : chip.staReport || null)}
                    >
                      View Timing Report
                    </Button>
                  )}
                  <Button size="sm" variant="danger" onClick={() => deleteGeneratedChip(chip.id)}>
                    <Trash2 className="h-3 w-3" /> Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {selectedChipSta && (
          <pre className="max-h-60 overflow-auto rounded-xl bg-[#0B0F19] p-3 font-mono-tech text-[11px] text-slate-200 border border-slate-800">
            {selectedChipSta}
          </pre>
        )}
      </Card>

      {/* Bookmarks, Calculation History & Execution Log */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Bookmark className="h-4 w-4 text-[#8B5CF6]" /> Bookmarked Tools &amp; Saved Calculations
          </div>
          <div className="flex flex-wrap gap-1.5">
            {favourites.map((f) => (
              <Link
                key={f}
                href={f}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1 hover:border-[#38BDF8]"
              >
                {TOOL_NAMES[f] || f}
              </Link>
            ))}
          </div>
          <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
            {calcHistory.slice(0, 6).map((c) => (
              <div key={c.id} className="rounded-lg bg-[var(--bg-primary)] p-2">
                <div className="font-semibold">{c.title}</div>
                <div className="font-mono-tech text-[var(--text-muted)]">{c.summary}</div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Activity className="h-4 w-4 text-[#38BDF8]" /> Persistent Execution History ({executionHistory.length})
          </div>
          {executionHistory.length === 0 ? (
            <p className="text-[var(--text-muted)]">No execution runs recorded yet.</p>
          ) : (
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {executionHistory.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-primary)] p-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">
                      [{ev.tool} • {ev.language}] {ev.summary}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      {ev.createdAt.slice(0, 19).replace("T", " ")} UTC
                    </div>
                  </div>
                  <Badge variant={ev.success ? "green" : "red"}>{ev.success ? "PASS" : "FAIL"}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
