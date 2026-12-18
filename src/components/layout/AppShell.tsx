"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Award,
  BookOpen,
  Calculator,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Cpu,
  FileCode2,
  FolderGit2,
  Gauge,
  GraduationCap,
  HelpCircle,
  Home,
  Layers,
  LayoutDashboard,
  Maximize2,
  Minimize2,
  Moon,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
  User,
  Wifi,
  WifiOff,
  Workflow,
  X,
  Zap,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { PLATFORM_COPY, ZERO_KNOWLEDGE_GLOSSARY } from "@/data/glossary";
import { CALCULATOR_REGISTRY } from "@/engines/calculator-registry";
import { SDC_COMMANDS } from "@/data/sdc-commands";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: string;
  description?: string;
  flag?: string;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home", icon: Home, group: "Primary", description: "Overview & 10-step beginner roadmap" },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, group: "Primary", description: "Personal learning & EDA summary" },
  { href: "/academy", label: "Learning Academy", icon: GraduationCap, group: "Primary", description: "16 zero-to-engineer guided lessons", flag: "academy" },

  { href: "/calculators", label: "All Calculators", icon: Calculator, group: "Engineering Calculators", description: "Browse every engineering formula" },
  { href: "/calculators/clock", label: "Clock & Frequency Lab", icon: Activity, group: "Engineering Calculators", description: "Period, frequency, duty cycle & oscilloscope" },
  { href: "/calculators/electronics", label: "Electronics Calculators", icon: Zap, group: "Engineering Calculators", description: "Ohm's Law, RC/RL filters, dividers & SNR" },
  { href: "/calculators/math-units", label: "Math & Unit Converter", icon: Scale, group: "Engineering Calculators", description: "Engineering units (fs to THz) & math" },

  { href: "/labs/digital", label: "Digital Electronics Lab", icon: Cpu, group: "VLSI Laboratories", description: "Logic gates, K-maps & circuit builder" },
  { href: "/labs/cmos", label: "CMOS & Semiconductor", icon: Sparkles, group: "VLSI Laboratories", description: "Transistors, switching power & delay" },
  { href: "/labs/sdc", label: "SDC Constraint Studio", icon: Terminal, group: "VLSI Laboratories", description: "Timing constraints & real OpenSTA", flag: "sdcStudio" },
  { href: "/labs/sta", label: "STA Timing Lab", icon: Gauge, group: "VLSI Laboratories", description: "Setup, hold, slack & timing paths", flag: "staLab" },
  { href: "/labs/physical", label: "Physical Design Lab", icon: Layers, group: "VLSI Laboratories", description: "Floorplanning, area & wire RC", flag: "physicalDesign" },
  { href: "/labs/rtl", label: "RTL & Verification", icon: Code2, group: "VLSI Laboratories", description: "Verilog & UVM interactive examples" },
  { href: "/labs/waveform", label: "Waveform Viewer", icon: Activity, group: "VLSI Laboratories", description: "Inspect VCD signal traces" },
  { href: "/files", label: "File Explorer", icon: FileCode2, group: "VLSI Laboratories", description: "Inspect .v, .sdc, .lib, .def & .gds files" },

  { href: "/playground", label: "Coding Playground", icon: Code2, group: "Workspaces", description: "Run Verilog, Tcl, Python, C, C++ & more", flag: "playground" },
  { href: "/labs/workflow", label: "Build Your First Chip", icon: Workflow, group: "Workspaces", description: "Code-to-Chip Studio & Guided 4-Bit Counter" },
  { href: "/projects", label: "My Projects", icon: FolderGit2, group: "Workspaces", description: "Saved code, chips & progress" },
  { href: "/interview", label: "Interview Preparation", icon: Award, group: "Workspaces", description: "VLSI fresher & STA mock questions" },
  { href: "/settings", label: "Settings", icon: Settings, group: "Workspaces", description: "Theme, editor & SQLite account data" },
  { href: "/admin", label: "Admin Console", icon: ShieldCheck, group: "System", description: "Manage modules & announcements" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    storageBackend,
    edaStatus,
    refreshEdaStatus,
    completeAuth,
    logoutUser,
    settings,
    updateSettings,
    recordToolVisit,
    featureFlags,
    assistantOpen,
    setAssistantOpen,
    assistantPrompt,
    askAssistant,
    customCalculators,
  } = useAppStore();

  const [collapsed, setCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(256);
  const [workerModalOpen, setWorkerModalOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    "Engineering Calculators": false,
    "VLSI Laboratories": false,
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [assistantInput, setAssistantInput] = useState("");
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authName, setAuthName] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);

  const t = PLATFORM_COPY;

  useEffect(() => {
    if (pathname && pathname !== "/") {
      recordToolVisit(pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
      if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const visibleNav = useMemo(
    () =>
      NAV_ITEMS.filter(
        (item) =>
          (!item.flag || featureFlags[item.flag] !== false) &&
          (item.group !== "System" || user?.role === "admin")
      ),
    [featureFlags, user?.role]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const pages = visibleNav.map((n) => ({
      title: n.label,
      subtitle: n.group,
      href: n.href,
    }));
    const calcs = [...CALCULATOR_REGISTRY, ...customCalculators].map((c) => ({
      title: c.title,
      subtitle: `Calculator • ${c.category}`,
      href: c.routeOverride || `/calculators/${c.id}`,
    }));
    const sdcs = SDC_COMMANDS.map((s) => ({
      title: s.command,
      subtitle: `SDC Command • ${s.category}`,
      href: `/labs/sdc?cmd=${encodeURIComponent(s.command)}`,
    }));
    const all = [...pages, ...calcs, ...sdcs];
    if (!q) return all.slice(0, 12);
    return all
      .filter((x) => x.title.toLowerCase().includes(q) || x.subtitle.toLowerCase().includes(q))
      .slice(0, 15);
  }, [searchQuery, visibleNav, customCalculators]);

  const [assistantLoading, setAssistantLoading] = useState(false);
  const [assistantReply, setAssistantReply] = useState<{
    mode: string;
    notice: string;
    title: string;
    answer: string;
  } | null>(null);

  const queryAssistantApi = async (question: string) => {
    setAssistantLoading(true);
    try {
      const r = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const d = await r.json();
      if (d?.answer) {
        setAssistantReply(d);
      }
    } catch {
      // keep local fallback
    } finally {
      setAssistantLoading(false);
    }
  };

  useEffect(() => {
    setOpenGroups({
      "Engineering Calculators": settings.mode !== "beginner",
      "VLSI Laboratories": settings.mode !== "beginner",
    });
  }, [settings.mode]);

  const currentNavItem = NAV_ITEMS.find((n) => n.href === pathname);

  const assistantResponse = useMemo(() => {
    const q = (assistantInput || assistantPrompt).toLowerCase();
    if (q.includes("formula")) {
      return {
        title: "Formula Breakdown",
        body: "Every formula connects physical cause and effect: T = 1/f links frequency to cycle duration; Setup Slack = Required - Arrival measures timing safety margin; P_dyn = alpha * C_L * VDD^2 * f measures switching power.",
      };
    }
    if (q.includes("waveform") || q.includes("vcd")) {
      return {
        title: "How to Read Digital Waveforms",
        body: "Time runs left-to-right. A flat top line is HIGH (1), bottom line is LOW (0), red X means unknown/conflict, and middle Z means disconnected high-impedance.",
      };
    }
    if (q.includes("next")) {
      return {
        title: "Recommended Next Learning Path",
        body: "1) Check Clock & Frequency Lab (500 MHz = 2 ns) -> 2) Practice AND/OR/DFF in Digital Lab -> 3) Try `create_clock` in SDC Studio -> 4) Explore Launch->Capture in STA Lab -> 5) Run real synthesis & GDSII in RTL-to-GDSII Studio.",
      };
    }
    if (q.includes("code") || q.includes("verilog")) {
      return {
        title: "Understanding Hardware Code",
        body: "Unlike Python/C which run top-to-bottom, Verilog describes hardware wires (`assign`) and flip-flops (`always @(posedge clk)`) working concurrently in silicon.",
      };
    }
    if (q.includes("error")) {
      return {
        title: "Debugging Common VLSI Errors",
        body: "Check: (1) Units mismatch (MHz vs GHz, ns vs ps), (2) Missing `-clock` in `set_input_delay`, (3) Missing `endmodule` or semicolon in Verilog, (4) Negative setup slack (clock too fast).",
      };
    }
    return {
      title: "Beginner-Friendly Explanation",
      body: ZERO_KNOWLEDGE_GLOSSARY.map((g) => `• ${g.term}: ${g.enBeginner}`).join("\n"),
    };
  }, [assistantInput, assistantPrompt]);

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = sidebarWidth;
    const onMove = (ev: MouseEvent) => {
      const next = Math.min(340, Math.max(200, startW + (ev.clientX - startX)));
      setSidebarWidth(next);
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  return (
    <div className="flex min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)]">
      {/* Sidebar */}
      {!settings.fullScreenLab && (
        <aside
          style={{ width: collapsed ? 72 : sidebarWidth }}
          className={cn(
            "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)] lg:flex relative select-none"
          )}
        >
          <div className="flex h-14 items-center justify-between border-b border-[var(--border-subtle)] px-3">
            <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#22C55E]/15 border border-[#22C55E]/40 text-[#22C55E]">
                <Cpu className="h-4 w-4" />
              </div>
              {!collapsed && (
                <div className="truncate">
                  <div className="text-sm font-bold tracking-tight">SiliconLab</div>
                  <div className="text-[10px] text-[var(--text-muted)]">{t.brandTagline}</div>
                </div>
              )}
            </Link>
            <button
              onClick={() => setCollapsed((c) => !c)}
              aria-label="Toggle sidebar"
              className="rounded-md p-1 text-[var(--text-muted)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]"
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-3">
            {/* Top Primary Navigation: Home, Dashboard, Learning Academy */}
            <div className="space-y-0.5">
              {visibleNav
                .filter((i) => i.group === "Primary")
                .map((item) => {
                  const active = pathname === item.href;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={item.description || item.label}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors",
                        active
                          ? "bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
            </div>

            {/* Expandable Categories: Engineering Calculators & VLSI Laboratories */}
            {["Engineering Calculators", "VLSI Laboratories"].map((group) => {
              const items = visibleNav.filter((i) => i.group === group);
              if (items.length === 0) return null;
              const isOpen = openGroups[group] !== false;
              return (
                <div key={group} className="pt-1 border-t border-[var(--border-subtle)]">
                  {!collapsed && (
                    <button
                      onClick={() => setOpenGroups((g) => ({ ...g, [group]: !isOpen }))}
                      className="flex w-full items-center justify-between px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <span>{group}</span>
                      {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                    </button>
                  )}
                  {(collapsed || isOpen) && (
                    <div className="mt-1 space-y-0.5">
                      {items.map((item) => {
                        const active = pathname === item.href;
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            title={item.description || item.label}
                            className={cn(
                              "flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors",
                              active
                                ? "bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30"
                                : "text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]"
                            )}
                          >
                            <Icon className="h-3.5 w-3.5 shrink-0" />
                            {!collapsed && <span className="truncate">{item.label}</span>}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Core Workspaces: Coding Playground, Code-to-Chip Studio, My Projects, Interview Prep, Settings */}
            <div className="pt-1 border-t border-[var(--border-subtle)] space-y-0.5">
              {visibleNav
                .filter((i) => i.group === "Workspaces" || i.group === "System")
                .map((item) => {
                  const active = pathname === item.href;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={item.description || item.label}
                      className={cn(
                        "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors",
                        active
                          ? "bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
            </div>
          </nav>

          {!collapsed && (
            <div
              onMouseDown={startResize}
              title="Drag to resize sidebar"
              className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-[#38BDF8]/50"
            />
          )}
        </aside>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]/90 px-4 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs lg:hidden"
            >
              Menu
            </button>

            <button
              onClick={() => setCmdOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] px-3 py-1.5 text-xs text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline truncate max-w-[240px]">{t.searchPlaceholder}</span>
              <span className="sm:hidden">Search</span>
              <kbd className="hidden rounded bg-[var(--bg-primary)] px-1.5 py-0.5 text-[10px] font-mono-tech md:inline">
                Ctrl+K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Learning Mode Switcher */}
            <div className="hidden items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] p-0.5 md:flex">
              {(["beginner", "intermediate", "advanced"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => updateSettings({ mode: m })}
                  className={cn(
                    "rounded-md px-2 py-1 text-[11px] font-medium capitalize transition-colors cursor-pointer",
                    settings.mode === m
                      ? "bg-[#22C55E] text-[#0B0F19]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  )}
                >
                  {m}
                </button>
              ))}
            </div>

            {/* Theme Toggle */}
            <button
              onClick={() =>
                updateSettings({
                  theme: settings.theme === "dark" ? "light" : settings.theme === "light" ? "system" : "dark",
                })
              }
              title={`Theme: ${settings.theme}`}
              aria-label="Switch theme"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {settings.theme === "light" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Live Docker EDA Worker Online/Offline Pill */}
            <button
              onClick={() => {
                refreshEdaStatus();
                setWorkerModalOpen(true);
              }}
              title={edaStatus?.message || "Check Docker EDA worker online/offline status"}
              className={cn(
                "hidden sm:flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium cursor-pointer transition-colors",
                edaStatus?.connected
                  ? "border-[#22C55E]/40 bg-[#22C55E]/15 text-[#22C55E]"
                  : "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]"
              )}
            >
              {edaStatus?.connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              <span className="hidden xl:inline">{edaStatus?.connected ? "EDA: Online" : "EDA: Offline"}</span>
            </button>

            {/* Full-screen lab toggle */}
            <button
              onClick={() => updateSettings({ fullScreenLab: !settings.fullScreenLab })}
              title="Toggle Full-Screen Laboratory Mode"
              className="hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] sm:inline-flex cursor-pointer"
            >
              {settings.fullScreenLab ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>

            {/* Contextual Learning Assistant */}
            <button
              onClick={() => setAssistantOpen(!assistantOpen)}
              className="flex items-center gap-1.5 rounded-lg bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 px-2.5 py-1.5 text-xs font-medium text-[#8B5CF6] hover:bg-[#8B5CF6]/30 cursor-pointer"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Assistant</span>
            </button>

            {/* User Account / Auth */}
            {user ? (
              <button
                onClick={logoutUser}
                title={`Signed in as ${user.email} (${user.role}). Click to sign out.`}
                className="flex items-center gap-1.5 rounded-lg border border-[#22C55E]/40 bg-[#22C55E]/15 px-2.5 py-1.5 text-xs font-medium text-[#22C55E] cursor-pointer"
              >
                <User className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{user.name}</span>
              </button>
            ) : (
              <button
                onClick={() => { setAuthError(null); setAuthModalOpen(true); }}
                className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] px-2.5 py-1.5 text-xs font-medium hover:border-[#38BDF8] cursor-pointer"
              >
                <User className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            )}
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 lg:hidden">
            <div className="grid grid-cols-2 gap-1.5">
              {visibleNav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    "rounded-lg px-2.5 py-2 text-xs",
                    pathname === item.href
                      ? "bg-[#38BDF8]/15 text-[#38BDF8]"
                      : "bg-[var(--bg-tertiary)] text-[var(--text-secondary)]"
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Page Content */}
        <main className="flex-1 min-w-0 overflow-x-hidden silicon-grid-bg">
          <div className="mx-auto max-w-[1440px] p-4 sm:p-6 lg:p-8">
            {pathname !== "/" && (
              <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <Link href="/" className="hover:text-[#38BDF8]">Home</Link>
                <span>›</span>
                {currentNavItem ? (
                  <>
                    <span>{currentNavItem.group}</span>
                    <span>›</span>
                    <span className="font-semibold text-[var(--text-primary)]">{currentNavItem.label}</span>
                  </>
                ) : (
                  <span className="font-semibold text-[var(--text-primary)]">{pathname.replace(/^\//, "")}</span>
                )}
              </nav>
            )}
            {children}
          </div>
        </main>
      </div>

      {/* Contextual Learning Assistant Drawer */}
      {assistantOpen && (
        <aside className="fixed right-0 top-14 z-40 flex h-[calc(100vh-3.5rem)] w-full max-w-sm flex-col border-l border-[var(--border-strong)] bg-[var(--bg-secondary)] shadow-2xl">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] p-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#8B5CF6]" />
              <span className="text-sm font-semibold">{t.assistantTitle}</span>
            </div>
            <button onClick={() => setAssistantOpen(false)} className="rounded p-1 hover:bg-[var(--bg-tertiary)]">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {[
                "Explain like I am a beginner",
                "Explain this formula",
                "Explain this code",
                "Explain this waveform",
                "Explain this error",
                "What should I learn next?",
              ].map((preset) => (
                <button
                  key={preset}
                  onClick={() => {
                    setAssistantInput("");
                    askAssistant(preset);
                    void queryAssistantApi(preset);
                  }}
                  className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] px-2.5 py-1 text-[11px] hover:border-[#8B5CF6]/50 cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-[#8B5CF6]/30 bg-[#8B5CF6]/10 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#8B5CF6]">
                  {assistantReply ? assistantReply.title : assistantResponse.title}
                </div>
                <span className="rounded bg-[#0B0F19] px-1.5 py-0.5 text-[10px] font-mono-tech text-[#38BDF8]">
                  {assistantLoading
                    ? "Thinking..."
                    : assistantReply?.mode === "live-ai"
                    ? "Live AI"
                    : "Offline Help"}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[var(--text-secondary)]">
                {assistantReply ? assistantReply.answer : assistantResponse.body}
              </p>
            </div>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-tertiary)] p-3 text-[11px] text-[var(--text-muted)]">
              {assistantReply?.notice ||
                "Offline Educational Help active (reviewed VLSI knowledge base; set server OPENAI_API_KEY to enable live AI responses without exposing keys to the browser)."}
            </div>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (assistantInput.trim()) {
                askAssistant(assistantInput);
                void queryAssistantApi(assistantInput);
              }
            }}
            className="border-t border-[var(--border-subtle)] p-3 flex gap-2"
          >
            <input
              value={assistantInput}
              onChange={(e) => setAssistantInput(e.target.value)}
              placeholder="Ask about clock, setup, SDC, Verilog..."
              className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-1.5 text-xs outline-none focus:border-[#8B5CF6]"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#8B5CF6] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              Ask
            </button>
          </form>
        </aside>
      )}

      {/* Auth Modal (Supabase Cloud & Local SQLite Accounts) */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setAuthModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-secondary)] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">
                {authMode === "login" ? "Sign In to SiliconLab" : "Create SiliconLab Account"}
              </h2>
              <button onClick={() => setAuthModalOpen(false)} className="text-[var(--text-muted)]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setAuthError(null);
                const endpoint = authMode === "login" ? "/api/auth/login" : "/api/auth/register";
                const res = await fetch(endpoint, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ email: authEmail, name: authName, password: authPassword }),
                });
                const data = await res.json();
                if (data?.pendingVerification) {
                  setAuthError(data.message || "Please confirm your email link to complete sign-in.");
                  return;
                }
                if (!res.ok) {
                  setAuthError(data.error || "Authentication failed.");
                  return;
                }
                await completeAuth(data.user, authMode === "register");
                setAuthModalOpen(false);
              }}
              className="space-y-3 text-xs"
            >
              {authMode === "register" && (
                <input
                  required
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2"
                />
              )}
              <input
                required
                type="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="Email address"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2"
              />
              <input
                required
                type="password"
                minLength={6}
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="Password (min 6 chars)"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2"
              />
              {authError && <div className="text-red-400">{authError}</div>}
              <button
                type="submit"
                className="w-full rounded-lg bg-[#22C55E] py-2 font-semibold text-[#0B0F19] cursor-pointer"
              >
                {authMode === "login" ? "Sign In" : "Create Account"}
              </button>
            </form>
            <button
              onClick={() => { setAuthMode(authMode === "login" ? "register" : "login"); setAuthError(null); }}
              className="text-xs text-[#38BDF8] hover:underline cursor-pointer"
            >
              {authMode === "login" ? "Need an account? Register here" : "Already have an account? Sign in"}
            </button>
          </div>
        </div>
      )}

      {/* Local Docker EDA Worker Online/Offline Modal */}
      {workerModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setWorkerModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-secondary)] p-5 shadow-2xl space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {edaStatus?.connected ? (
                  <Wifi className="h-4 w-4 text-[#22C55E]" />
                ) : (
                  <WifiOff className="h-4 w-4 text-[#F59E0B]" />
                )}
                <h2 className="text-sm font-bold">
                  Docker EDA Worker: {edaStatus?.connected ? "Online" : "Offline"}
                </h2>
              </div>
              <button onClick={() => setWorkerModalOpen(false)} className="text-[var(--text-muted)]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-[var(--text-secondary)]">{edaStatus?.message}</p>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3 space-y-1.5">
              <div className="font-semibold text-[#38BDF8]">Always Available (Even When Your PC is Offline)</div>
              <p className="text-[var(--text-muted)]">
                Learning Academy, All Engineering Calculators, Account Login ({storageBackend === "supabase" ? "Supabase Free" : "SQLite"}), Saved Projects &amp; GDSII Downloads, Browser Verilog Simulator, Educational SDC Analyzer, and Pyodide Python.
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3 space-y-1.5">
              <div className="font-semibold text-[#22C55E]">Connect Your PC Docker Worker via Outbound Polling (No Port 8000 Exposed)</div>
              <code className="block rounded bg-[#0B0F19] p-2 font-mono-tech text-[11px] text-slate-200 overflow-x-auto">
                $env:SILICONLAB_POLL_ENABLED=&quot;true&quot;; $env:SILICONLAB_WEB_URL=&quot;https://siliconlab.onrender.com&quot;; docker compose up -d
              </code>
              <p className="text-[var(--text-muted)]">
                <code>eda-gateway</code> polls Render outbound with <code>EDA_BACKEND_TOKEN</code> and runs jobs inside network-disabled <code>eda-sandbox</code> (<code>internal: true</code>). Keep <code>EDA_REQUIRE_AUTH=true</code>, <code>EDA_REQUIRE_ALLOWLIST=true</code>, and <code>EDA_ALLOWED_EMAILS</code> set on Render.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Command Palette (Ctrl+K) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-20 backdrop-blur-sm"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-secondary)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
              <Search className="h-4 w-4 text-[var(--text-muted)]" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to any calculator, lab, SDC command, or lesson..."
                className="w-full bg-transparent text-sm outline-none"
              />
              <button onClick={() => setCmdOpen(false)} className="text-xs text-[var(--text-muted)]">
                ESC
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {searchResults.length === 0 ? (
                <div className="p-6 text-center text-xs text-[var(--text-muted)]">No matching tools or commands.</div>
              ) : (
                searchResults.map((res, idx) => (
                  <button
                    key={`${res.href}-${idx}`}
                    onClick={() => {
                      setCmdOpen(false);
                      setSearchQuery("");
                      router.push(res.href);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs hover:bg-[var(--bg-tertiary)] cursor-pointer"
                  >
                    <span className="font-medium text-[var(--text-primary)]">{res.title}</span>
                    <span className="text-[11px] text-[var(--text-muted)]">{res.subtitle}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
