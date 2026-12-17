"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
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
  sdcCode?: string;
  tclCode?: string;
  updatedAt: string;
}

export interface GeneratedChipArtifact {
  id: string;
  topModule: string;
  engine: string;
  cellCount: number;
  areaUm2: number;
  wnsNs: number | null;
  gdsBytes: number;
  gdsStoragePath?: string;
  downloadUrl?: string;
  gdsBase64?: string;
  staReport?: string;
  createdAt: string;
}

export interface SupabaseStatusInfo {
  configured: boolean;
  authReachable: boolean;
  tablesReady: boolean;
  storageReady: boolean;
  missingTables?: string[];
  details: string;
}

export interface EdaWorkerStatusInfo {
  connected: boolean;
  configured?: boolean;
  requireAuth?: boolean;
  unsafeLangsDisabled?: boolean;
  message: string;
}

export interface ExecutionHistoryEntry {
  id: string;
  tool: string;
  language: string;
  summary: string;
  success: boolean;
  createdAt: string;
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
  authReady: boolean;
  storageBackend: "supabase" | "sqlite" | null;
  supabaseStatus: SupabaseStatusInfo | null;
  edaStatus: EdaWorkerStatusInfo | null;
  refreshEdaStatus: () => Promise<void>;
  setUser: (u: AuthUser | null) => void;
  completeAuth: (u: AuthUser, isNewRegistration?: boolean) => Promise<void>;
  refreshUserState: () => Promise<void>;
  logoutUser: () => Promise<void>;
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetAllSettings: () => void;
  completedLevels: number[];
  toggleLevelComplete: (level: number) => void;
  quizResults: Record<number, { selectedIndex: number; correct: boolean }>;
  saveQuizResult: (level: number, selectedIndex: number, correct: boolean) => void;
  favourites: string[];
  toggleFavourite: (toolId: string) => void;
  recentTools: string[];
  recordToolVisit: (toolId: string) => void;
  calcHistory: SavedCalculation[];
  addCalculation: (item: Omit<SavedCalculation, "id" | "timestamp">) => void;
  savedProjects: SavedProject[];
  saveProject: (proj: Omit<SavedProject, "id" | "updatedAt">) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  generatedChips: GeneratedChipArtifact[];
  recordChipGeneration: (chip: Omit<GeneratedChipArtifact, "id" | "createdAt">) => Promise<void>;
  deleteGeneratedChip: (id: string) => Promise<void>;
  executionHistory: ExecutionHistoryEntry[];
  recordExecution: (ev: Omit<ExecutionHistoryEntry, "id" | "createdAt">) => Promise<void>;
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

const GUEST_STORAGE_KEY = "siliconlab_guest_v1";

const DEFAULT_CALCS: SavedCalculation[] = [
  {
    id: "init-1",
    toolId: "clock",
    title: "500 MHz Clock Period",
    summary: "500 MHz = 2 ns period (1 ns HIGH / 1 ns LOW)",
    timestamp: "2026-01-01T00:00:00.000Z",
  },
];

const DEFAULT_PROJECTS: SavedProject[] = [
  {
    id: "proj-1",
    name: "half_adder.v",
    language: "verilog",
    code: "module half_adder(input a, input b, output sum, output carry);\n  assign sum = a ^ b;\n  assign carry = a & b;\nendmodule",
    updatedAt: "2026-01-01T00:00:00.000Z",
  },
];

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [storageBackend, setStorageBackend] = useState<"supabase" | "sqlite" | null>(null);
  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseStatusInfo | null>(null);
  const [edaStatus, setEdaStatus] = useState<EdaWorkerStatusInfo | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [completedLevels, setCompletedLevels] = useState<number[]>([0]);
  const [quizResults, setQuizResults] = useState<Record<number, { selectedIndex: number; correct: boolean }>>({});
  const [favourites, setFavourites] = useState<string[]>(["/calculators/clock", "/labs/sta", "/playground"]);
  const [recentTools, setRecentTools] = useState<string[]>(["/calculators/clock", "/labs/digital"]);
  const [calcHistory, setCalcHistory] = useState<SavedCalculation[]>(DEFAULT_CALCS);
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>(DEFAULT_PROJECTS);
  const [generatedChips, setGeneratedChips] = useState<GeneratedChipArtifact[]>([]);
  const [executionHistory, setExecutionHistory] = useState<ExecutionHistoryEntry[]>([]);
  const [recentSimResult, setRecentSimResult] = useState<string>(
    "No simulation run yet in this session. Open Coding Playground or Code-to-Chip Studio to run a design."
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
      title: "SiliconLab Ready",
      body: "All calculators, SDC Constraint Studio, STA Lab, Coding Playground, and RTL-to-GDSII Studio are active.",
      status: "published",
      version: 1,
    },
  ]);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantPrompt, setAssistantPrompt] = useState("Explain like I am a beginner");

  // Track which authenticated user's SQLite state is currently loaded so we never overwrite DB on login
  const dbHydratedUserRef = useRef<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const resetToGuestDefaults = useCallback(() => {
    dbHydratedUserRef.current = null;
    setStorageBackend(null);
    setSettings(DEFAULT_SETTINGS);
    setCompletedLevels([0]);
    setQuizResults({});
    setFavourites(["/calculators/clock", "/labs/sta", "/playground"]);
    setRecentTools(["/calculators/clock", "/labs/digital"]);
    setCalcHistory(DEFAULT_CALCS);
    setSavedProjects(DEFAULT_PROJECTS);
    setGeneratedChips([]);
    setExecutionHistory([]);
    setRecentSimResult("No simulation run yet in this session.");
    setWidgets(DEFAULT_WIDGETS);
  }, []);

  const loadFromSqlite = useCallback(async (expectedUserId: string, seedOnEmpty = false) => {
    try {
      const sRes = await fetch("/api/user/state", { cache: "no-store" });
      const sData = await sRes.json();
      if (sData?.supabaseStatus) setSupabaseStatus(sData.supabaseStatus);
      if (sData?.storageBackend) setStorageBackend(sData.storageBackend);
      if (!sData?.authenticated) return;

      const st = sData.state;
      if (st) {
        if (st.settings) setSettings({ ...DEFAULT_SETTINGS, ...st.settings });
        if (Array.isArray(st.completedLevels)) setCompletedLevels(st.completedLevels);
        if (st.quizResults && typeof st.quizResults === "object") setQuizResults(st.quizResults);
        if (Array.isArray(st.favourites)) setFavourites(st.favourites);
        if (Array.isArray(st.recentTools)) setRecentTools(st.recentTools);
        if (Array.isArray(st.calcHistory)) setCalcHistory(st.calcHistory);
        if (Array.isArray(st.widgets)) setWidgets(st.widgets);
        if (typeof st.recentSimResult === "string") setRecentSimResult(st.recentSimResult);
      } else if (!seedOnEmpty) {
        // Fresh clean user state when signing in to an account without saved state yet
        setSettings(DEFAULT_SETTINGS);
        setCompletedLevels([0]);
    setQuizResults({});
        setFavourites(["/calculators/clock", "/labs/sdc", "/playground"]);
        setRecentTools(["/calculators/clock"]);
        setCalcHistory([]);
        setWidgets(DEFAULT_WIDGETS);
      }

      if (Array.isArray(sData.projects)) {
        setSavedProjects(sData.projects);
      } else {
        setSavedProjects([]);
      }
      if (Array.isArray(sData.generatedChips)) {
        setGeneratedChips(sData.generatedChips);
      } else {
        setGeneratedChips([]);
      }
      if (Array.isArray(sData.executionHistory)) {
        setExecutionHistory(sData.executionHistory);
      } else {
        setExecutionHistory([]);
      }
      dbHydratedUserRef.current = expectedUserId;
    } catch {
      // ignore temporary network glitch
    }
  }, []);

  const refreshEdaStatus = useCallback(async () => {
    try {
      const r = await fetch("/api/eda/status", { cache: "no-store" });
      const d = await r.json();
      setEdaStatus({
        connected: Boolean(d.connected),
        configured: Boolean(d.configured),
        requireAuth: Boolean(d.requireAuth),
        unsafeLangsDisabled: Boolean(d.unsafeLangsDisabled),
        message: d.message || "EDA status checked.",
      });
    } catch {
      setEdaStatus({ connected: false, message: "EDA status unavailable." });
    }
  }, []);

  useEffect(() => {
    let active = true;
    refreshEdaStatus();
    (async () => {
      try {
        const authRes = await fetch("/api/auth/me", { cache: "no-store" });
        const authData = await authRes.json();
        if (!active) return;

        if (authData?.supabaseStatus) setSupabaseStatus(authData.supabaseStatus);
        if (authData?.backend) setStorageBackend(authData.backend);

        if (authData?.user) {
          setUserState(authData.user);
          await loadFromSqlite(authData.user.id, false);
        } else {
          // Unauthenticated guest mode only: hydrate from guest localStorage
          try {
            const raw = localStorage.getItem(GUEST_STORAGE_KEY);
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
        }
      } catch {
        // offline fallback
      } finally {
        if (active) {
          setHydrated(true);
          setAuthReady(true);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [loadFromSqlite, refreshEdaStatus]);

  // Persist changes: SQLite for authenticated users (never relying on localStorage for private permanent data),
  // guest localStorage only when unauthenticated.
  useEffect(() => {
    if (!hydrated) return;

    if (user) {
      if (dbHydratedUserRef.current !== user.id) return;
      fetch("/api/user/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          state: {
            settings,
            completedLevels,
            quizResults,
            favourites,
            recentTools,
            calcHistory,
            widgets,
            recentSimResult,
          },
        }),
      }).catch(() => null);
      return;
    }

    try {
      localStorage.setItem(
        GUEST_STORAGE_KEY,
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
  }, [
    user,
    hydrated,
    settings,
    completedLevels,
    quizResults,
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

  const completeAuth = async (authUser: AuthUser, isNewRegistration = false) => {
    dbHydratedUserRef.current = null;
    setUserState(authUser);
    if (isNewRegistration) {
      // Initialize clean starter projects for brand-new user and persist to SQLite
      await loadFromSqlite(authUser.id, true);
      await fetch("/api/user/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          state: {
            settings: DEFAULT_SETTINGS,
            completedLevels: [0],
            favourites: ["/calculators/clock", "/labs/sdc", "/playground"],
            recentTools: ["/calculators/clock"],
            calcHistory: [],
            widgets: DEFAULT_WIDGETS,
            recentSimResult: "Account created cleanly.",
          },
        }),
      }).catch(() => null);
    } else {
      await loadFromSqlite(authUser.id, false);
    }
  };

  const refreshUserState = async () => {
    if (user) {
      await loadFromSqlite(user.id, false);
    }
  };

  const logoutUser = async () => {
    await fetch("/api/auth/me", { method: "DELETE" }).catch(() => null);
    setUserState(null);
    resetToGuestDefaults();
  };

  const updateSettings = (patch: Partial<AppSettings>) => setSettings((s) => ({ ...s, ...patch }));
  const resetAllSettings = () => setSettings(DEFAULT_SETTINGS);

  const toggleLevelComplete = (level: number) =>
    setCompletedLevels((prev) => (prev.includes(level) ? prev.filter((l) => l !== level) : [...prev, level]));

  const saveQuizResult = (level: number, selectedIndex: number, correct: boolean) =>
    setQuizResults((prev) => ({ ...prev, [level]: { selectedIndex, correct } }));

  const toggleFavourite = (toolId: string) =>
    setFavourites((prev) => (prev.includes(toolId) ? prev.filter((t) => t !== toolId) : [...prev, toolId]));

  const recordToolVisit = (toolId: string) =>
    setRecentTools((prev) => [toolId, ...prev.filter((t) => t !== toolId)].slice(0, 8));

  const addCalculation = (item: Omit<SavedCalculation, "id" | "timestamp">) =>
    setCalcHistory((prev) => [
      { ...item, id: `calc-${Date.now()}`, timestamp: new Date().toISOString() },
      ...prev.slice(0, 29),
    ]);

  const saveProject = async (proj: Omit<SavedProject, "id" | "updatedAt">) => {
    const optimistic: SavedProject = {
      ...proj,
      id: `proj-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    setSavedProjects((prev) => [optimistic, ...prev.filter((p) => p.name !== proj.name)]);

    if (user) {
      await fetch("/api/user/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectEvent: {
            name: proj.name,
            language: proj.language,
            code: proj.code,
            sdcCode: proj.sdcCode || "",
            tclCode: proj.tclCode || "",
          },
        }),
      }).catch(() => null);
      await loadFromSqlite(user.id, false);
    }
  };

  const deleteProject = async (id: string) => {
    setSavedProjects((prev) => prev.filter((p) => p.id !== id));
    if (user) {
      await fetch(`/api/user/state?kind=project&id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      }).catch(() => null);
    }
  };

  const recordChipGeneration = async (chip: Omit<GeneratedChipArtifact, "id" | "createdAt">) => {
    const optimistic: GeneratedChipArtifact = {
      ...chip,
      id: `chip-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setGeneratedChips((prev) => [optimistic, ...prev.slice(0, 19)]);
    if (user) {
      await fetch("/api/user/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chipEvent: chip }),
      }).catch(() => null);
      await loadFromSqlite(user.id, false);
    }
  };

  const deleteGeneratedChip = async (id: string) => {
    setGeneratedChips((prev) => prev.filter((c) => c.id !== id));
    if (user) {
      await fetch(`/api/user/state?kind=chip&id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      }).catch(() => null);
    }
  };

  const recordExecution = async (ev: Omit<ExecutionHistoryEntry, "id" | "createdAt">) => {
    const optimistic: ExecutionHistoryEntry = {
      ...ev,
      id: `exec-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setExecutionHistory((prev) => [optimistic, ...prev.slice(0, 39)]);
    if (user) {
      await fetch("/api/user/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ executionEvent: ev }),
      }).catch(() => null);
    }
  };

  const addCustomCalculator = (calc: CalculatorDefinition) =>
    setCustomCalculators((prev) => [...prev.filter((c) => c.id !== calc.id), calc]);

  const toggleFeatureFlag = (key: string) =>
    setFeatureFlags((prev) => ({ ...prev, [key]: !prev[key] }));

  const askAssistant = (prompt: string) => {
    setAssistantPrompt(prompt);
    setAssistantOpen(true);
  };

  const exportUserData = () =>
    JSON.stringify(
      {
        user,
        settings,
        completedLevels,
        favourites,
        calcHistory,
        savedProjects,
        generatedChips: generatedChips.map((c) => ({ ...c, gdsBase64: c.gdsBase64 ? "[binary omitted]" : "" })),
        executionHistory,
      },
      null,
      2
    );

  const clearUserData = () => {
    localStorage.removeItem(GUEST_STORAGE_KEY);
    resetToGuestDefaults();
  };

  return (
    <AppContext.Provider
      value={{
        user,
        authReady,
        storageBackend,
        supabaseStatus,
        edaStatus,
        refreshEdaStatus,
        setUser: setUserState,
        completeAuth,
        refreshUserState,
        logoutUser,
        settings,
        updateSettings,
        resetAllSettings,
        completedLevels,
        toggleLevelComplete,
        quizResults,
        saveQuizResult,
        favourites,
        toggleFavourite,
        recentTools,
        recordToolVisit,
        calcHistory,
        addCalculation,
        savedProjects,
        saveProject,
        deleteProject,
        generatedChips,
        recordChipGeneration,
        deleteGeneratedChip,
        executionHistory,
        recordExecution,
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
