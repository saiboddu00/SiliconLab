"use client";

import React, { useState } from "react";
import { Download, RotateCcw, Trash2 } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { Badge, Button, Card, SectionHeader } from "@/components/ui";

export default function SettingsPage() {
  const {
    settings,
    updateSettings,
    resetAllSettings,
    completedLevels,
    calcHistory,
    savedProjects,
    exportUserData,
    clearUserData,
  } = useAppStore();

  const [clearedMsg, setClearedMsg] = useState(false);

  const handleExport = () => {
    const json = exportUserData();
    const blob = new Blob([json], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "siliconlab-user-backup.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        badge="User Control Centre"
        title="Personalize Learning, Theme, Precision & Data"
        subtitle="Control your learning mode, visual accessibility, waveform colors, editor preferences, and local data privacy."
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" /> Export Data
            </Button>
            <Button size="sm" variant="outline" onClick={resetAllSettings}>
              <RotateCcw className="h-3.5 w-3.5" /> Restore Defaults
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="text-base font-bold">Learning & Accessibility</h2>

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <label className="space-y-1">
              <span>Learning Mode</span>
              <select
                value={settings.mode}
                onChange={(e) => updateSettings({ mode: e.target.value as typeof settings.mode })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2"
              >
                <option value="beginner">Beginner (Zero Knowledge)</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </label>

            <label className="space-y-1">
              <span>Theme</span>
              <select
                value={settings.theme}
                onChange={(e) => updateSettings({ theme: e.target.value as typeof settings.theme })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2"
              >
                <option value="dark">Dark (Midnight Silicon)</option>
                <option value="light">Light (High Contrast)</option>
                <option value="system">System Preference</option>
              </select>
            </label>

            <label className="space-y-1">
              <span>UI Font Size</span>
              <select
                value={settings.fontSize}
                onChange={(e) => updateSettings({ fontSize: e.target.value as typeof settings.fontSize })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2"
              >
                <option value="sm">Small (Compact)</option>
                <option value="md">Medium (Default)</option>
                <option value="lg">Large (Readable)</option>
              </select>
            </label>
          </div>

          <div className="space-y-2 text-xs">
            <label className="flex items-center justify-between rounded-lg bg-[var(--bg-primary)] p-2.5 cursor-pointer">
              <span>Reduced Motion Accessibility</span>
              <input
                type="checkbox"
                checked={settings.reduceMotion}
                onChange={(e) => updateSettings({ reduceMotion: e.target.checked })}
                className="accent-[#22C55E]"
              />
            </label>
            <label className="flex items-center justify-between rounded-lg bg-[var(--bg-primary)] p-2.5 cursor-pointer">
              <span>Auto-Calculate on Input Change</span>
              <input
                type="checkbox"
                checked={settings.autoCalculate}
                onChange={(e) => updateSettings({ autoCalculate: e.target.checked })}
                className="accent-[#22C55E]"
              />
            </label>
            <label className="flex items-center justify-between rounded-lg bg-[var(--bg-primary)] p-2.5 cursor-pointer">
              <span>Subtle UI Sound Effects</span>
              <input
                type="checkbox"
                checked={settings.soundEffects}
                onChange={(e) => updateSettings({ soundEffects: e.target.checked })}
                className="accent-[#22C55E]"
              />
            </label>
            <label className="block rounded-lg bg-[var(--bg-primary)] p-2.5">
              <div className="flex justify-between mb-1">
                <span>Animation Speed</span>
                <span className="font-mono-tech">{settings.animationSpeed}x</span>
              </div>
              <input
                type="range"
                min={0.25}
                max={2.5}
                step={0.25}
                value={settings.animationSpeed}
                onChange={(e) => updateSettings({ animationSpeed: Number(e.target.value) })}
                className="w-full accent-[#38BDF8]"
              />
            </label>
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-base font-bold">Editor, Units, Waveform & Privacy</h2>

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <label className="space-y-1">
              <span>Decimal Precision</span>
              <input
                type="number"
                min={1}
                max={8}
                value={settings.decimalPrecision}
                onChange={(e) => updateSettings({ decimalPrecision: Number(e.target.value) || 4 })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 font-mono-tech"
              />
            </label>

            <label className="space-y-1">
              <span>Monaco Editor Font Size</span>
              <input
                type="number"
                min={11}
                max={22}
                value={settings.editorFontSize}
                onChange={(e) => updateSettings({ editorFontSize: Number(e.target.value) || 14 })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 font-mono-tech"
              />
            </label>

            <label className="space-y-1">
              <span>Default Frequency Unit</span>
              <select
                value={settings.defaultFreqUnit}
                onChange={(e) => updateSettings({ defaultFreqUnit: e.target.value as "MHz" | "GHz" })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2"
              >
                <option value="MHz">MHz</option>
                <option value="GHz">GHz</option>
              </select>
            </label>

            <label className="space-y-1">
              <span>Default Time Unit</span>
              <select
                value={settings.defaultTimeUnit}
                onChange={(e) => updateSettings({ defaultTimeUnit: e.target.value as "ns" | "ps" })}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2"
              >
                <option value="ns">Nanoseconds (ns)</option>
                <option value="ps">Picoseconds (ps)</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {(["high", "low", "clk", "err"] as const).map((k) => (
              <label key={k} className="space-y-1">
                <span className="uppercase text-[10px]">WF {k}</span>
                <input
                  type="color"
                  value={settings.waveformColors[k]}
                  onChange={(e) =>
                    updateSettings({
                      waveformColors: { ...settings.waveformColors, [k]: e.target.value },
                    })
                  }
                  className="h-8 w-full rounded cursor-pointer"
                />
              </label>
            ))}
          </div>

          <div className="rounded-xl bg-[var(--bg-primary)] p-3 text-xs space-y-1">
            <div className="font-semibold">Keyboard Shortcuts & Stored Data</div>
            <div><kbd className="rounded bg-[var(--bg-tertiary)] px-1.5 py-0.5 font-mono-tech">Ctrl+K</kbd> Open Global Command Palette</div>
            <div className="pt-1 flex flex-wrap gap-2">
              <Badge variant="green">Levels: {completedLevels.length}</Badge>
              <Badge variant="blue">History: {calcHistory.length}</Badge>
              <Badge variant="purple">Projects: {savedProjects.length}</Badge>
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between">
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                clearUserData();
                setClearedMsg(true);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete All Local Data
            </Button>
            {clearedMsg && <span className="text-xs text-[#22C55E]">All local data cleared.</span>}
          </div>
        </Card>
      </div>
    </div>
  );
}
