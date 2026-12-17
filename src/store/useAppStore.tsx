"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { LearningMode } from "@/data/glossary";
import type { CalculatorDefinition } from "@/engines/calculator-registry";

export type ThemePreference = "dark" | "light" | "system";

export interface SavedCalculation {
  id: string;
  toolId: string;
  title: string;
  summary: string;
  timestamp: string;
}

export interface SavedProject {
  id: string;
  name: string;
  language: string;
  code: string;
  updatedAt: string;
}

export interface DashboardWidgetConfig {
  id: string;
  label: string;
  visible: boolean;
  order: number;
}

export interface AdminAnnouncement {
  id: string;
  title: string;
  body: string;
  status: "draft" | "published";
  version: number;
}

export interface AppSettings {
  mode: LearningMode;
  theme: ThemePreference;
  fontSize: "sm" | "md" | "lg";
  reduceMotion: boolean;
  animationSpeed: number;
  waveformColors: { high: string; low: string; clk: string; err: string };
  editorTheme: "vs-dark" | "light";
  editorFontSize: number;
  decimalPrecision: number;
  defaultFreqUnit: "MHz" | "GHz";
  defaultTimeUnit: "ns" | "ps";
  autoCalculate: boolean;
  soundEffects: boolean;
  fullScreenLab: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  mode: "beginner",
  theme: "dark",
  fontSize: "md",
  reduceMotion: false,
  animationSpeed: 1,
  waveformColors: { high: "#22C55E", low: "#38BDF8", clk: "#8B5CF6", err: "#EF4444" },
  editorTheme: "vs-dark",
  editorFontSize: 14,
  decimalPrecision: 4,
  defaultFreqUnit: "MHz",
  defaultTimeUnit: "ns",
  autoCalculate: true,
  soundEffects: false,
  fullScreenLab: false,
};

export const DEFAULT_WIDGETS: DashboardWidgetConfig[] = [
  { id: "continue-learning", label: "Continue Learning", visible: true, order: 0 },
  { id: "live-clock-calc", label: "Live Clock Calculator", visible: true, order: 1 },
  { id: "quick-unit-conv", label: "Quick Unit Converter", visible: true, order: 2 },
  { id: "learning-progress", label: "Learning Progress", visible: true, order: 3 },
  { id: "recent-calcs", label: "Recently Opened Calculators", visible: true, order: 4 },
  { id: "favourites", label: "Favourite Tools", visible: true, order: 5 },
  { id: "saved-projects", label: "Saved Code Projects", visible: true, order: 6 },
  { id: "daily-problem", label: "Daily Practice Problem", visible: true, order: 7 },
  { id: "recommended-lessons", label: "Recommended Next Lessons", visible: true, order: 8 },
  { id: "formula-of-day", label: "Formula of the Day", visible: true, order: 9 },
  { id: "interview-prep", label: "Interview Preparation", visible: true, order: 10 },
  { id: "recent-sim", label: "Recent Simulation Results", visible: true, order: 11 },
];

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: "student" | "admin";
}

interface AppContextValue {
  user: AuthUser | null;
  setUser: (u: AuthUser | null) => void;
  logoutUser: () => Promise<void>;
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetAllSettings: () => void;
  completedLevels: number[];
  toggleLevelComplete: (level: number) => void;
  favourites: string[];
  toggleFavourite: (toolId: string) => void;
  recentTools: string[];
  recordToolVisit: (toolId: string) => void;
  calcHistory: SavedCalculation[];
  addCalculation: (item: Omit<SavedCalculation, "id" | "timestamp">) => void;
  savedProjects: SavedProject[];
  saveProject: (proj: Omit<SavedProject, "id" | "updatedAt">) => void;
  recentSimResult: string;
  setRecentSimResult: (summary: string) => void;
  widgets: DashboardWidgetConfig[];
  setWidgets: React.Dispatch<React.SetStateAction<DashboardWidgetConfig[]>>;
  customCalculators: CalculatorDefinition[];
  addCustomCalculator: (calc: CalculatorDefinition) => void;
  featureFlags: Record<string, boolean>;
  toggleFeatureFlag: (key: string) => void;
  announcements: AdminAnnouncement[];
  setAnnouncements: React.Dispatch<React.SetStateAction<AdminAnnouncement[]>>;
  assistantOpen: boolean;
  setAssistantOpen: (open: boolean) => void;
  assistantPrompt: string;
  askAssistant: (prompt: string) => void;
  exportUserData: () => string;
  clearUserData: () => void;
}

const STORAGE_KEY = "siliconlab_state_v1";

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [completedLevels, setCompletedLevels] = useState<number[]>([0]);
  const [favourites, setFavourites] = useState<string[]>(["/calculators/clock", "/labs/sta", "/playground"]);
  const [recentTools, setRecentTools] = useState<string[]>(["/calculators/clock", "/labs/digital"]);
  const [calcHistory, setCalcHistory] = useState<SavedCalculation[]>([
    {
      id: "init-1",
      toolId: "clock",
      title: "500 MHz Clock Period",
      summary: "500 MHz = 2 ns period (1 ns HIGH / 1 ns LOW)",
      timestamp: new Date().toISOString(),
    },
  ]);
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>([
    {
      id: "proj-1",
      name: "half_adder.v",
      language: "verilog",
      code: "module half_adder(input a, input b, output sum, output carry);\n  assign sum = a ^ b;\n  assign carry = a & b;\nendmodule",
      updatedAt: new Date().toISOString(),
    },
  ]);
  const [recentSimResult, setRecentSimResult] = useState<string>(
    "No simulation run yet in this session. Open Coding Playground or RTL Studio to run a design."
  );
  const [widgets, setWidgets] = useState<DashboardWidgetConfig[]>(DEFAULT_WIDGETS);
  const [customCalculators, setCustomCalculators] = useState<CalculatorDefinition[]>([]);
  const [featureFlags, setFeatureFlags] = useState<Record<string, boolean>>({
    academy: true,
    playground: true,
    sdcStudio: true,
    staLab: true,
    physicalDesign: true,
    aiAssistantExternal: false,
  });
  const [announcements, setAnnouncements] = useState<AdminAnnouncement[]>([
    {
      id: "ann-1",
      title: "SiliconLab v1.0 Launched",
      body: "All offline calculators, interactive STA, SDC Studio, Digital Builder, and VCD Waveform Viewer are ready.",
      status: "published",
      version: 1,
    },
  ]);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantPrompt, setAssistantPrompt] = useState("Explain like I am a beginner");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.settings) setSettings({ ...DEFAULT_SETTINGS, ...parsed.settings });
        if (Array.isArray(parsed.completedLevels)) setCompletedLevels(parsed.completedLevels);
        if (Array.isArray(parsed.favourites)) setFavourites(parsed.favourites);
        if (Array.isArray(parsed.recentTools)) setRecentTools(parsed.recentTools);
        if (Array.isArray(parsed.calcHistory)) setCalcHistory(parsed.calcHistory);
        if (Array.isArray(parsed.savedProjects)) setSavedProjects(parsed.savedProjects);
        if (typeof parsed.recentSimResult === "string") setRecentSimResult(parsed.recentSimResult);
        if (Array.isArray(parsed.widgets)) setWidgets(parsed.widgets);
        if (Array.isArray(parsed.customCalculators)) setCustomCalculators(parsed.customCalculators);
        if (parsed.featureFlags) setFeatureFlags(parsed.featureFlags);
        if (Array.isArray(parsed.announcements)) setAnnouncements(parsed.announcements);
      }
    } catch {
      // ignore corrupted storage
    }
    // Hydrate authenticated user + SQLite persisted state if signed in
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then(async (authData) => {
        if (authData?.user) {
          setUser(authData.user);
          const sRes = await fetch("/api/user/state");
          const sData = await sRes.json();
          if (sData?.authenticated && sData.state) {
            const st = sData.state;
            if (st.settings) setSettings({ ...DEFAULT_SETTINGS, ...st.settings });
            if (Array.isArray(st.completedLevels)) setCompletedLevels(st.completedLevels);
            if (Array.isArray(st.favourites)) setFavourites(st.favourites);
            if (Array.isArray(st.calcHistory)) setCalcHistory(st.calcHistory);
            if (Array.isArray(st.savedProjects)) setSavedProjects(st.savedProjects);
            if (Array.isArray(st.widgets)) setWidgets(st.widgets);
          }
        }
      })
      .catch(() => null);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          settings,
          completedLevels,
          favourites,
          recentTools,
          calcHistory,
          savedProjects,
          recentSimResult,
          widgets,
          customCalculators,
          featureFlags,
          announcements,
        })
      );
    } catch {
      // ignore quota
    }
    if (user) {
      fetch("/api/user/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          state: { settings, completedLevels, favourites, recentTools, calcHistory, savedProjects, widgets },
        }),
      }).catch(() => null);
    }
  }, [
    user,
    hydrated,
    settings,
    completedLevels,
    favourites,
    recentTools,
    calcHistory,
    savedProjects,
    recentSimResult,
    widgets,
    customCalculators,
    featureFlags,
    announcements,
  ]);

  useEffect(() => {
    const root = document.documentElement;
    const prefersLight = window.matchMedia?.("(prefers-color-scheme: light)").matches;
    const effectiveLight = settings.theme === "light" || (settings.theme === "system" && prefersLight);
    root.classList.toggle("light", effectiveLight);
    root.classList.toggle("reduce-motion", settings.reduceMotion);
    root.style.fontSize = settings.fontSize === "sm" ? "14px" : settings.fontSize === "lg" ? "18px" : "16px";
  }, [settings.theme, settings.reduceMotion, settings.fontSize]);

  const updateSettings = (patch: Partial<AppSettings>) => setSettings((s) => ({ ...s, ...patch }));
  const resetAllSettings = () => setSettings(DEFAULT_SETTINGS);

  const toggleLevelComplete = (level: number) =>
    setCompletedLevels((prev) => (prev.includes(level) ? prev.filter((l) => l !== level) : [...prev, level]));

  const toggleFavourite = (toolId: string) =>
    setFavourites((prev) => (prev.includes(toolId) ? prev.filter((t) => t !== toolId) : [...prev, toolId]));

  const recordToolVisit = (toolId: string) =>
    setRecentTools((prev) => [toolId, ...prev.filter((t) => t !== toolId)].slice(0, 8));

  const addCalculation = (item: Omit<SavedCalculation, "id" | "timestamp">) =>
    setCalcHistory((prev) => [
      { ...item, id: `calc-${Date.now()}`, timestamp: new Date().toISOString() },
      ...prev.slice(0, 29),
    ]);

  const saveProject = (proj: Omit<SavedProject, "id" | "updatedAt">) =>
    setSavedProjects((prev) => [
      { ...proj, id: `proj-${Date.now()}`, updatedAt: new Date().toISOString() },
      ...prev.filter((p) => p.name !== proj.name),
    ]);

  const addCustomCalculator = (calc: CalculatorDefinition) =>
    setCustomCalculators((prev) => [...prev.filter((c) => c.id !== calc.id), calc]);

  const toggleFeatureFlag = (key: string) =>
    setFeatureFlags((prev) => ({ ...prev, [key]: !prev[key] }));

  const askAssistant = (prompt: string) => {
    setAssistantPrompt(prompt);
    setAssistantOpen(true);
  };

  const exportUserData = () =>
    JSON.stringify({ settings, completedLevels, favourites, calcHistory, savedProjects }, null, 2);

  const clearUserData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setSettings(DEFAULT_SETTINGS);
    setCompletedLevels([]);
    setFavourites([]);
    setRecentTools([]);
    setCalcHistory([]);
    setWidgets(DEFAULT_WIDGETS);
  };

  const logoutUser = async () => {
    await fetch("/api/auth/me", { method: "DELETE" }).catch(() => null);
    setUser(null);
  };

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        logoutUser,
        settings,
        updateSettings,
        resetAllSettings,
        completedLevels,
        toggleLevelComplete,
        favourites,
        toggleFavourite,
        recentTools,
        recordToolVisit,
        calcHistory,
        addCalculation,
        savedProjects,
        saveProject,
        recentSimResult,
        setRecentSimResult,
        widgets,
        setWidgets,
        customCalculators,
        addCustomCalculator,
        featureFlags,
        toggleFeatureFlag,
        announcements,
        setAnnouncements,
        assistantOpen,
        setAssistantOpen,
        assistantPrompt,
        askAssistant,
        exportUserData,
        clearUserData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppStore() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppStore must be used inside AppProvider");
  return ctx;
}
