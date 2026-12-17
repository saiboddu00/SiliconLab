"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Editor, { type OnMount } from "@monaco-editor/react";
import type * as MonacoType from "monaco-editor";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Columns2,
  Copy,
  Download,
  Info,
  Maximize2,
  Minimize2,
  Play,
  Redo2,
  RotateCcw,
  Rows2,
  Save,
  Square,
  Trash2,
  Undo2,
  Upload,
  Wand2,
  Wrench,
} from "lucide-react";
import {
  extractVerilogPorts,
  formatSdcScript,
  parseSdc,
  type ParsedClock,
  type SdcParseResult,
} from "@/engines/sdc";
import type { ParsedOpenStaSummary } from "@/engines/def-parser";
import { SDC_COMMANDS } from "@/data/sdc-commands";
import { CHIP_PROJECTS } from "@/data/chip-projects";
import { SdcWaveformCanvas } from "@/components/sdc/SdcWaveformCanvas";
import { SdcVisualizations } from "@/components/sdc/SdcVisualizations";
import { useAppStore } from "@/store/useAppStore";
import { formatNum } from "@/lib/utils";
import { Badge, Button, Card, MathFormula, SectionHeader } from "@/components/ui";

const DEFAULT_SDC = `# SiliconLab SDC Constraint Studio
create_clock -name clk -period 10 [get_ports clk]
set_clock_uncertainty -setup 0.25 [get_clocks clk]
set_input_delay -clock clk -max 2.0 [get_ports rst_n]
set_output_delay -clock clk -max 1.5 [get_ports count*]
`;

type ExecutionPhase =
  | "Ready"
  | "Running"
  | "Syntax Valid"
  | "Design Validation Failed"
  | "Execution Successful"
  | "Execution Failed"
  | "Completed with Warnings"
  | "Backend Offline";

interface OpenStaClockResult {
  name: string;
  periodNs: number;
  riseEdgeNs: number;
  fallEdgeNs: number;
  frequencyMHz: number;
  dutyCyclePct: number;
  sourcePorts: string[];
}

interface OpenStaRunResult {
  realOpenStaUsed: boolean;
  workerReached?: boolean;
  backendOffline?: boolean;
  success?: boolean;
  syntaxValid?: boolean;
  designValid?: boolean;
  securityRejected?: boolean;
  timedOut?: boolean;
  engine: string;
  topModule?: string;
  designPorts?: string[];
  effectiveClocks?: OpenStaClockResult[];
  openstaErrors?: string[];
  openstaWarnings?: string[];
  durationMs?: number;
  error?: string;
  stdout?: string;
  stderr?: string;
  message?: string;
  parsedSta?: ParsedOpenStaSummary;
}

export default function SdcStudioPage() {
  const { settings, saveProject, recordExecution } = useAppStore();
  const [sdcSaved, setSdcSaved] = useState(false);
  const [sdcText, setSdcText] = useState(DEFAULT_SDC);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [autoMode, setAutoMode] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const [splitView, setSplitView] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [referenceOpen, setReferenceOpen] = useState(false);
  const [editorHeight, setEditorHeight] = useState(250);
  const [editorFullscreen, setEditorFullscreen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Target hardware design selection + extracted valid Verilog ports
  const seqProjects = useMemo(() => CHIP_PROJECTS.filter((p) => p.sdc.includes("create_clock")), []);
  const [selectedDesignId, setSelectedDesignId] = useState<string>(seqProjects[1]?.id || "counter-4bit");
  const selectedProject = useMemo(
    () => CHIP_PROJECTS.find((p) => p.id === selectedDesignId) ?? CHIP_PROJECTS[4],
    [selectedDesignId]
  );
  const designPorts = useMemo(
    () => extractVerilogPorts(selectedProject.verilog, selectedProject.topModule),
    [selectedProject]
  );

  // Quick Command Builder state (synced cleanly to design ports & on demand from editor)
  const [selectedCmd, setSelectedCmd] = useState(SDC_COMMANDS[0].command);
  const [builderName, setBuilderName] = useState("clk");
  const [builderPeriod, setBuilderPeriod] = useState(10);
  const [builderDuty, setBuilderDuty] = useState(50);
  const [builderOffset, setBuilderOffset] = useState(0);
  const [builderPort, setBuilderPort] = useState(designPorts[0] || "clk");
  const [builderCustomPort, setBuilderCustomPort] = useState("");
  const [insertNotice, setInsertNotice] = useState<string | null>(null);

  // Execution state & stale-request cancellation guards
  const [running, setRunning] = useState(false);
  const [executionPhase, setExecutionPhase] = useState<ExecutionPhase>("Ready");
  const [lastExecutedCode, setLastExecutedCode] = useState<string>(DEFAULT_SDC);
  const [lastExecutedDesignId, setLastExecutedDesignId] = useState<string>(seqProjects[1]?.id || "counter-4bit");
  const [hasExecutedManual, setHasExecutedManual] = useState(false);
  const [executedResult, setExecutedResult] = useState<SdcParseResult>(() =>
    parseSdc(DEFAULT_SDC, extractVerilogPorts(CHIP_PROJECTS[4].verilog, CHIP_PROJECTS[4].topModule))
  );
  const [activeClockIdx, setActiveClockIdx] = useState(0);
  const [openStaResult, setOpenStaResult] = useState<OpenStaRunResult | null>(null);
  const [consoleLogs, setConsoleLogs] = useState<string[]>([
    "Ready. Select a hardware design, edit SDC constraints, and click 'Run Code' (Ctrl+Enter) to validate and execute with OpenSTA.",
  ]);

  const abortRef = useRef<AbortController | null>(null);
  const runSeqRef = useRef(0);
  const editorRef = useRef<MonacoType.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof MonacoType | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Keep default port aligned when switching target hardware design
  useEffect(() => {
    if (designPorts.length > 0 && !designPorts.includes(builderPort)) {
      setBuilderPort(designPorts[0]);
    }
  }, [designPorts, builderPort]);

  const liveParse = useMemo(() => parseSdc(sdcText, designPorts), [sdcText, designPorts]);
  const isOutdated =
    sdcText !== lastExecutedCode || selectedDesignId !== lastExecutedDesignId;

  // Apply inline Monaco markers from live parser + last OpenSTA run
  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;
    const model = editor.getModel();
    if (!model) return;

    const markers: MonacoType.editor.IMarkerData[] = liveParse.diagnostics
      .filter((d) => d.line > 0 && (d.severity === "error" || d.severity === "warning"))
      .map((d) => {
        const lineLen = model.getLineLength(Math.min(d.line, model.getLineCount())) || 1;
        return {
          severity:
            d.severity === "error"
              ? monaco.MarkerSeverity.Error
              : monaco.MarkerSeverity.Warning,
          message: d.suggestion ? `${d.message}\nFix: ${d.suggestion}` : d.message,
          startLineNumber: Math.min(d.line, model.getLineCount()),
          startColumn: 1,
          endLineNumber: Math.min(d.line, model.getLineCount()),
          endColumn: lineLen + 1,
        };
      });

    monaco.editor.setModelMarkers(model, "siliconlab-sdc", markers);
  }, [liveParse]);

  const updateCode = useCallback(
    (next: string) => {
      setUndoStack((u) => [...u.slice(-24), sdcText]);
      setRedoStack([]);
      setSdcText(next);
    },
    [sdcText]
  );

  const runSdcAnalysis = useCallback(
    async (scriptToRun: string, manualTrigger = true) => {
      const runId = ++runSeqRef.current;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const parsed = parseSdc(scriptToRun, designPorts);
      setExecutedResult(parsed);
      setActiveClockIdx(0);
      setLastExecutedCode(scriptToRun);
      setLastExecutedDesignId(selectedProject.id);
      if (manualTrigger) setHasExecutedManual(true);

      const headerLogs = [
        `[Design] Target: '${selectedProject.topModule}' | Ports: ${designPorts.join(", ")}`,
        `[SDC Parser] Evaluated ${parsed.commandsFound.length} command(s), ${parsed.clocks.length} effective clock(s).`,
        ...parsed.clocks.map(
          (c) =>
            `  Active Clock '${c.name}' (L${c.line}): period=${formatNum(c.periodNs, 4)} ns, freq=${formatNum(
              c.frequencyMHz,
              4
            )} MHz, waveform={${formatNum(c.riseEdgeNs, 4)} ${formatNum(c.fallEdgeNs, 4)}}, duty=${formatNum(
              c.dutyCyclePct,
              2
            )}%`
        ),
        ...parsed.diagnostics.map(
          (d) => `[${d.severity.toUpperCase()} - ${d.category}${d.line ? ` L${d.line}` : ""}] ${d.message}`
        ),
      ];

      // Block backend dispatch immediately if syntax, security, or design validation already failed locally
      if (!parsed.valid) {
        setRunning(false);
        setOpenStaResult(null);
        setExecutionPhase(parsed.syntaxValid ? "Design Validation Failed" : "Execution Failed");
        setConsoleLogs([
          ...headerLogs,
          parsed.syntaxValid
            ? "[OpenSTA Skipped] Fix hardware design port/collection errors above before running timing analysis."
            : "[OpenSTA Skipped] Fix SDC syntax or security errors above before running timing analysis.",
        ]);
        if (manualTrigger && autoScroll && resultsRef.current) {
          resultsRef.current.scrollIntoView({ behavior: settings.reduceMotion ? "auto" : "smooth", block: "start" });
        }
        return;
      }

      setRunning(true);
      setOpenStaResult(null);
      setExecutionPhase("Running");
      setConsoleLogs([...headerLogs, `[OpenSTA] Synthesizing '${selectedProject.topModule}' & applying SDC via Docker worker...`]);

      if (manualTrigger && autoScroll && resultsRef.current) {
        resultsRef.current.scrollIntoView({ behavior: settings.reduceMotion ? "auto" : "smooth", block: "start" });
      }

      try {
        const res = await fetch("/api/eda/sdc-sta", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            verilog: selectedProject.verilog,
            sdc: scriptToRun,
            topModule: selectedProject.topModule,
          }),
          signal: controller.signal,
        });
        const data = (await res.json()) as OpenStaRunResult;
        if (runId !== runSeqRef.current) return; // Stale guard

        setOpenStaResult(data);
        const hasWarnings =
          parsed.diagnostics.some((d) => d.severity === "warning") ||
          (data.openstaWarnings?.length ?? 0) > 0;

        if (data.securityRejected || data.timedOut || (data.workerReached && !data.syntaxValid)) {
          setExecutionPhase("Execution Failed");
        } else if (data.workerReached && data.designValid === false) {
          setExecutionPhase("Design Validation Failed");
        } else if (data.realOpenStaUsed && data.success) {
          setExecutionPhase(hasWarnings ? "Completed with Warnings" : "Execution Successful");
        } else if (data.backendOffline || !data.workerReached) {
          setExecutionPhase("Backend Offline");
        } else {
          setExecutionPhase("Execution Failed");
        }

        void recordExecution({
          tool: "sdc-studio",
          language: "sdc",
          summary: `${selectedProject.topModule}: ${parsed.clocks[0]?.periodNs ?? "—"} ns OpenSTA run`,
          success: Boolean(data.success),
        });

        setConsoleLogs([
          ...headerLogs,
          data.realOpenStaUsed
            ? `[OpenSTA Verified] ${data.engine} on '${data.topModule}' (${data.durationMs ?? "—"} ms)`
            : `[OpenSTA Status] ${data.message || data.error || "Verification did not pass."}`,
          ...(data.openstaErrors?.length ? [`[OpenSTA Errors]\n${data.openstaErrors.join("\n")}`] : []),
          ...(data.stdout ? [`[OpenSTA Output]\n${data.stdout}`] : []),
          ...(data.stderr?.trim() ? [`[OpenSTA Stderr]\n${data.stderr}`] : []),
        ]);
      } catch (err) {
        if (runId !== runSeqRef.current) return;
        if ((err as Error).name === "AbortError") {
          setExecutionPhase("Ready");
          setConsoleLogs([...headerLogs, "[CANCELLED] OpenSTA execution stopped by user."]);
        } else {
          setExecutionPhase("Backend Offline");
          setOpenStaResult({
            realOpenStaUsed: false,
            backendOffline: true,
            engine: "Browser Educational SDC Analyzer",
            message: err instanceof Error ? err.message : String(err),
          });
          setConsoleLogs([...headerLogs, `[BACKEND OFFLINE] ${err instanceof Error ? err.message : String(err)}`]);
        }
      } finally {
        if (runId === runSeqRef.current) {
          setRunning(false);
          abortRef.current = null;
        }
      }
    },
    [selectedProject, designPorts, autoScroll, settings.reduceMotion, recordExecution]
  );

  // Stop handler (real cancellation)
  const handleStop = () => {
    runSeqRef.current++;
    abortRef.current?.abort();
    abortRef.current = null;
    setRunning(false);
    setExecutionPhase("Ready");
    setConsoleLogs((prev) => [...prev, "[STOPPED] Execution cancelled cleanly."]);
  };

  // Automatic local parse mode
  useEffect(() => {
    if (!autoMode) return;
    const t = setTimeout(() => {
      const parsed = parseSdc(sdcText, designPorts);
      setExecutedResult(parsed);
      setLastExecutedCode(sdcText);
      setLastExecutedDesignId(selectedProject.id);
      setOpenStaResult(null);
      if (!parsed.syntaxValid) setExecutionPhase("Execution Failed");
      else if (!parsed.designValid) setExecutionPhase("Design Validation Failed");
      else setExecutionPhase("Syntax Valid");
    }, 300);
    return () => clearTimeout(t);
  }, [autoMode, sdcText, designPorts, selectedProject.id]);

  // Synchronize displayed active clocks strictly with verified OpenSTA output when available
  const effectiveClocks: ParsedClock[] = useMemo(() => {
    if (!executedResult.valid) return [];
    if (openStaResult && openStaResult.workerReached && !openStaResult.success) {
      return [];
    }
    if (openStaResult?.realOpenStaUsed && openStaResult.effectiveClocks && openStaResult.effectiveClocks.length > 0) {
      return openStaResult.effectiveClocks.map((oc) => {
        const matched = executedResult.clocks.find((pc) => pc.name === oc.name);
        return {
          name: oc.name,
          periodNs: Number(oc.periodNs.toPrecision(10)),
          frequencyMHz: Number((1000 / oc.periodNs).toPrecision(10)),
          riseEdgeNs: Number(oc.riseEdgeNs.toPrecision(10)),
          fallEdgeNs: Number(oc.fallEdgeNs.toPrecision(10)),
          dutyCyclePct: Number((((oc.fallEdgeNs - oc.riseEdgeNs) / oc.periodNs) * 100).toPrecision(10)),
          target: matched?.target || (oc.sourcePorts[0] ? `[get_ports ${oc.sourcePorts[0]}]` : "virtual_clock"),
          targetPorts: oc.sourcePorts,
          line: matched?.line ?? 1,
          raw: matched?.raw ?? "",
          hasAddFlag: matched?.hasAddFlag,
          isGenerated: matched?.isGenerated,
        };
      });
    }
    return executedResult.clocks;
  }, [executedResult, openStaResult]);

  const primaryClk = effectiveClocks[activeClockIdx] ?? effectiveClocks[0];
  const highTimeNs = primaryClk ? Number((primaryClk.fallEdgeNs - primaryClk.riseEdgeNs).toPrecision(10)) : 0;
  const lowTimeNs = primaryClk ? Number((primaryClk.periodNs - highTimeNs).toPrecision(10)) : 0;

  // Quick Builder logic
  const effectiveBuilderPort = (builderCustomPort.trim() || builderPort || "clk").trim();
  const builderValidPeriod = Number.isFinite(builderPeriod) && builderPeriod > 0;
  const builderValidDuty = Number.isFinite(builderDuty) && builderDuty > 0 && builderDuty < 100;
  const builderRise = Math.max(0, Number(builderOffset) || 0);
  const builderFall = Number((builderRise + (builderPeriod * builderDuty) / 100).toPrecision(8));
  const builderExceedsPeriod = builderFall > builderPeriod;
  const builtCommand = (() => {
    const needsWf = builderDuty !== 50 || builderRise !== 0;
    const wf = needsWf ? ` -waveform {${formatNum(builderRise, 4)} ${formatNum(builderFall, 4)}}` : "";
    return `create_clock -name ${builderName.trim() || "clk"} -period ${formatNum(builderPeriod, 6)}${wf} [get_ports ${effectiveBuilderPort}]`;
  })();

  const handleLoadFromEditor = () => {
    const src = executedResult.clocks[0] || liveParse.clocks[0];
    if (!src) {
      setInsertNotice("No valid create_clock found in the editor to load.");
      return;
    }
    setBuilderName(src.name);
    setBuilderPeriod(src.periodNs);
    setBuilderDuty(Number(src.dutyCyclePct.toFixed(2)));
    setBuilderOffset(src.riseEdgeNs);
    const portToken = src.targetPorts[0] || src.target.replace(/\[get_ports\s+|\]/g, "").trim();
    if (designPorts.includes(portToken)) {
      setBuilderPort(portToken);
      setBuilderCustomPort("");
    } else if (portToken && portToken !== "virtual_clock") {
      setBuilderCustomPort(portToken);
    }
    setInsertNotice(`Loaded '${src.name}' (line ${src.line}) into Builder.`);
  };

  const handleInsertCommand = (replaceMode = false) => {
    if (!builderValidPeriod || !builderValidDuty || builderExceedsPeriod) {
      setInsertNotice("Fix invalid period, duty cycle, or offset inside Builder before inserting.");
      return;
    }
    const cleanName = builderName.trim() || "clk";
    const lines = sdcText.split(/\r?\n/);
    const existingIdx = lines.findIndex(
      (l) => l.trim().startsWith("create_clock") && l.includes(`-name ${cleanName}`)
    );
    if (existingIdx !== -1 || replaceMode) {
      const idxToReplace = existingIdx !== -1 ? existingIdx : lines.findIndex((l) => l.trim().startsWith("create_clock"));
      if (idxToReplace !== -1) {
        lines[idxToReplace] = builtCommand;
        updateCode(lines.join("\n"));
        setInsertNotice(`Updated existing 'create_clock -name ${cleanName}' instead of creating a duplicate. Click 'Run Code' to execute.`);
        return;
      }
    }
    updateCode(`${sdcText.trimEnd()}\n${builtCommand}\n`);
    setInsertNotice(`Inserted '${builtCommand}'. Click 'Run Code' to execute.`);
  };

  // Draggable bottom edge resizer for Monaco editor
  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = editorHeight;
    const onMove = (ev: MouseEvent) => {
      setEditorHeight(Math.max(180, Math.min(620, startH + (ev.clientY - startY))));
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const handleMonacoMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    monaco.languages.registerCompletionItemProvider("tcl", {
      provideCompletionItems: (model: MonacoType.editor.ITextModel, position: MonacoType.Position) => {
        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn,
        };
        return {
          suggestions: SDC_COMMANDS.map((c) => ({
            label: c.command,
            kind: monaco.languages.CompletionItemKind.Function,
            documentation: c.beginnerExplanation,
            insertText: c.example,
            range,
          })),
        };
      },
    });
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      runSdcAnalysis(editor.getValue(), true);
    });
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(sdcText);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard blocked in headless HTTP
    }
  };

  const downloadSdc = () => {
    const blob = new Blob([sdcText], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${selectedProject.topModule}_constraints.sdc`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const handleUploadSdc = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateCode(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const statusBadgeVariant = (() => {
    if (executionPhase === "Execution Successful") return "green";
    if (executionPhase === "Completed with Warnings" || executionPhase === "Backend Offline") return "orange";
    if (executionPhase === "Syntax Valid" || executionPhase === "Running") return "blue";
    if (executionPhase === "Design Validation Failed" || executionPhase === "Execution Failed") return "red";
    return "neutral";
  })();

  const replacedHistory = executedResult.clockHistory.filter((h) => !h.active);
  const cmdInfo = SDC_COMMANDS.find((c) => c.command === selectedCmd) ?? SDC_COMMANDS[0];

  const editorSection = (
    <Card className={`p-0 overflow-hidden flex flex-col ${editorFullscreen ? "fixed inset-3 z-50 shadow-2xl border-[#38BDF8]" : ""}`}>
      {/* Section 3: Execution Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="primary" onClick={() => runSdcAnalysis(sdcText, true)} disabled={running}>
            <Play className="h-3.5 w-3.5" /> {running ? "Running..." : "Run Code"}
          </Button>
          <Button size="sm" variant="danger" onClick={handleStop} disabled={!running}>
            <Square className="h-3.5 w-3.5" /> Stop
          </Button>
          <Button size="sm" variant="outline" onClick={() => updateCode(formatSdcScript(sdcText))} title="Format SDC">
            <Wand2 className="h-3.5 w-3.5" /> Format
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              if (!undoStack.length) return;
              const prev = undoStack[undoStack.length - 1];
              setRedoStack((r) => [sdcText, ...r]);
              setUndoStack((u) => u.slice(0, -1));
              setSdcText(prev);
            }}
            disabled={!undoStack.length}
            title="Undo"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              if (!redoStack.length) return;
              const nxt = redoStack[0];
              setUndoStack((u) => [...u, sdcText]);
              setRedoStack((r) => r.slice(1));
              setSdcText(nxt);
            }}
            disabled={!redoStack.length}
            title="Redo"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="ghost" onClick={copyCode} title="Copy SDC">
            <Copy className="h-3.5 w-3.5" /> {copiedCode ? "Copied" : "Copy"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={async () => {
              await saveProject({
                name: `${selectedProject.topModule}_constraints.sdc`,
                language: "sdc",
                code: sdcText,
              });
              setSdcSaved(true);
              setTimeout(() => setSdcSaved(false), 2000);
            }}
            title="Save SDC to My Projects"
          >
            <Save className="h-3.5 w-3.5" /> {sdcSaved ? "Saved" : "Save SDC"}
          </Button>
          <Button size="sm" variant="ghost" onClick={downloadSdc} title="Download .sdc">
            <Download className="h-3.5 w-3.5" /> Download
          </Button>
          <Button size="sm" variant="ghost" onClick={() => fileInputRef.current?.click()} title="Upload .sdc">
            <Upload className="h-3.5 w-3.5" /> Upload
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".sdc,.tcl,.txt"
            onChange={handleUploadSdc}
            className="hidden"
          />
          <Button size="sm" variant="ghost" onClick={() => updateCode("")} title="Clear Editor">
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              updateCode(DEFAULT_SDC);
              setExecutionPhase("Ready");
            }}
            title="Reset to Default"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-1.5 cursor-pointer" title="Automatically parse locally while typing">
            <input
              type="checkbox"
              checked={autoMode}
              onChange={(e) => setAutoMode(e.target.checked)}
              className="accent-[#22C55E]"
            />
            Auto-parse
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer" title="Automatically scroll to results when clicking Run Code">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
              className="accent-[#38BDF8]"
            />
            Auto-scroll
          </label>
          <Button
            size="sm"
            variant={builderOpen ? "secondary" : "outline"}
            onClick={() => setBuilderOpen((b) => !b)}
          >
            <Wrench className="h-3.5 w-3.5" /> Quick Builder
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setEditorFullscreen((f) => !f)}
            title="Toggle Editor Fullscreen"
          >
            {editorFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </div>

      {/* Collapsible Quick Command Builder */}
      {builderOpen && (
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-bold text-[#22C55E]">Quick `create_clock` Command Builder</span>{" "}
              <span className="text-[var(--text-muted)]">(Builder Preview — separate from executed constraints)</span>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={handleLoadFromEditor}>
                Load from Editor
              </Button>
              <Button size="sm" variant="secondary" onClick={() => handleInsertCommand(false)}>
                Insert Command
              </Button>
              <Button size="sm" variant="outline" onClick={() => handleInsertCommand(true)}>
                Replace Selected
              </Button>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <label className="space-y-1">
              <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">Clock Name (-name)</span>
              <input
                value={builderName}
                onChange={(e) => setBuilderName(e.target.value)}
                aria-label="Builder Clock Name"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-1.5 font-mono-tech"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">Period (ns)</span>
              <input
                type="number"
                step={0.5}
                min={0.1}
                value={builderPeriod}
                onChange={(e) => setBuilderPeriod(Number(e.target.value))}
                aria-label="Builder Period ns"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-1.5 font-mono-tech"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">Duty Cycle (%)</span>
              <input
                type="number"
                min={1}
                max={99}
                value={builderDuty}
                onChange={(e) => setBuilderDuty(Number(e.target.value))}
                aria-label="Builder Duty Cycle"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-1.5 font-mono-tech"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">Rise Offset (ns)</span>
              <input
                type="number"
                step={0.5}
                min={0}
                value={builderOffset}
                onChange={(e) => setBuilderOffset(Number(e.target.value))}
                aria-label="Builder Rise Offset"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-1.5 font-mono-tech"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">Target Port</span>
              <select
                value={builderPort}
                onChange={(e) => {
                  setBuilderPort(e.target.value);
                  setBuilderCustomPort("");
                }}
                aria-label="Builder Target Port"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-2.5 py-1.5 font-mono-tech"
              >
                {designPorts.map((p) => (
                  <option key={p} value={p}>
                    {p} (design port)
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#0B0F19] px-3 py-2 border border-slate-800">
            <code className="font-mono-tech text-[#38BDF8] break-all">{builtCommand}</code>
            {(insertNotice || !builderValidPeriod || !builderValidDuty || builderExceedsPeriod) && (
              <span className={`text-[11px] ${!builderValidPeriod || !builderValidDuty || builderExceedsPeriod ? "text-red-400" : "text-[#22C55E]"}`}>
                {!builderValidPeriod
                  ? "Period must be > 0 ns."
                  : !builderValidDuty
                  ? "Duty cycle must be strictly between 1% and 99%."
                  : builderExceedsPeriod
                  ? "Rise offset + HIGH duration cannot exceed clock period."
                  : insertNotice}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Monaco Editor Surface */}
      <div style={{ height: editorFullscreen ? "calc(100vh - 160px)" : `${editorHeight}px` }}>
        <Editor
          height="100%"
          language="tcl"
          theme={settings.editorTheme}
          value={sdcText}
          onChange={(val) => val !== undefined && setSdcText(val)}
          onMount={handleMonacoMount}
          options={{
            fontSize: settings.editorFontSize,
            minimap: { enabled: false },
            automaticLayout: true,
            lineNumbers: "on",
            wordWrap: "on",
            scrollBeyondLastLine: false,
            padding: { top: 8, bottom: 8 },
          }}
        />
      </div>

      {/* Draggable bottom resize bar + quick status footer */}
      {!editorFullscreen && (
        <div
          onMouseDown={startResize}
          title="Drag vertically to resize editor height"
          className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-1 text-[11px] text-[var(--text-muted)] cursor-ns-resize select-none"
        >
          <span>Shortcut: Ctrl+Enter to Run Code • Drag bottom edge to resize ({editorHeight}px)</span>
          <span>
            Syntax: {liveParse.syntaxValid ? "OK" : "Error"} • Design Ports: {liveParse.designValid ? "Matched" : "Error"}
          </span>
        </div>
      )}
    </Card>
  );

  const resultsSection = (
    <div ref={resultsRef} className="space-y-6 min-w-0">
      {/* Section 4: Execution Status & Clean Metric Cards */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold">Execution Status &amp; Verified Clock Metrics</h2>
            <Badge variant={statusBadgeVariant}>{executionPhase}</Badge>
            {isOutdated && hasExecutedManual && (
              <Badge variant="orange">Results Outdated — Click Run Code</Badge>
            )}
            {openStaResult?.realOpenStaUsed && openStaResult.success && (
              <Badge variant="green">Real OpenSTA Verified</Badge>
            )}
            {executionPhase === "Design Validation Failed" && (
              <Badge variant="red">OpenSTA Constraint Rejected</Badge>
            )}
          </div>
          <div className="text-xs font-mono-tech text-[var(--text-muted)]">
            Design: <strong className="text-[var(--text-primary)]">{selectedProject.topModule}</strong>
            {openStaResult?.durationMs !== undefined && ` • Duration: ${openStaResult.durationMs} ms`}
          </div>
        </div>

        {/* Multi-clock pill selector when multiple active clocks exist */}
        {effectiveClocks.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[var(--text-muted)]">Active Clocks ({effectiveClocks.length}):</span>
            {effectiveClocks.map((c, idx) => (
              <button
                key={`${c.name}-${idx}`}
                onClick={() => setActiveClockIdx(idx)}
                className={`rounded-lg px-2.5 py-1 font-mono-tech cursor-pointer border ${
                  activeClockIdx === idx
                    ? "border-[#22C55E] bg-[#22C55E]/15 text-[#22C55E] font-bold"
                    : "border-[var(--border-subtle)] bg-[var(--bg-primary)]"
                }`}
              >
                {c.name} ({formatNum(c.periodNs, 4)} ns)
              </button>
            ))}
          </div>
        )}

        {/* Duplicate clock replacement explanation banner */}
        {replacedHistory.length > 0 && effectiveClocks.length > 0 && (
          <div className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-3 text-xs flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-[#F59E0B] shrink-0 mt-0.5" />
            <div>
              <strong className="text-[#F59E0B]">Duplicate Clock Semantics Applied:</strong>{" "}
              {replacedHistory.map((r) => `Line ${r.line} ('${r.name}', ${formatNum(r.periodNs, 4)} ns)`).join(", ")}{" "}
              was overwritten by Line {effectiveClocks[0].line}. Active effective clock in OpenSTA is{" "}
              <strong>{effectiveClocks[0].name} = {formatNum(effectiveClocks[0].periodNs, 4)} ns ({formatNum(effectiveClocks[0].frequencyMHz, 4)} MHz)</strong>.{" "}
              Use <code>-add</code> with a distinct clock name if you intentionally want multiple clocks on the same port.
            </div>
          </div>
        )}

        {/* Validation or OpenSTA Error State — NEVER display invalid metrics as verified */}
        {executionPhase === "Design Validation Failed" || executionPhase === "Execution Failed" ? (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-red-400">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {executionPhase === "Design Validation Failed"
                ? `Hardware Design Validation Error on '${selectedProject.topModule}'`
                : openStaResult?.securityRejected
                ? "Security Filter Blocked Unsafe Tcl Command"
                : "SDC Execution / Syntax Validation Error"}
            </div>
            <p className="text-[var(--text-secondary)]">
              Invalid or nonexistent constraints were not applied cleanly to the hardware design, so no clock metrics are presented as verified.
            </p>
            <div className="font-mono-tech text-[11px] space-y-1 text-red-300">
              {executedResult.diagnostics
                .filter((d) => d.severity === "error")
                .map((d, i) => (
                  <div key={i}>
                    {d.line > 0 ? `[Line ${d.line}] ` : ""}
                    {d.message}
                    {d.suggestion && <div className="text-slate-300 ml-3">Suggestion: {d.suggestion}</div>}
                  </div>
                ))}
              {openStaResult?.openstaErrors?.map((e, i) => (
                <div key={`sta-${i}`}>[OpenSTA] {e}</div>
              ))}
            </div>
            <div className="pt-1 text-[11px] text-slate-300">
              Available ports on <code>{selectedProject.topModule}</code>:{" "}
              <span className="font-mono-tech text-[#22C55E]">{designPorts.join(", ")}</span>
            </div>
          </div>
        ) : primaryClk ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2.5 text-xs font-mono-tech">
            <MetricBox label="Clock Name" value={primaryClk.name} />
            <MetricBox label="Clock Period" value={`${formatNum(primaryClk.periodNs, 4)} ns`} />
            <MetricBox label="Frequency" value={`${formatNum(primaryClk.frequencyMHz, 4)} MHz`} highlight="blue" />
            <MetricBox label="Duty Cycle" value={`${formatNum(primaryClk.dutyCyclePct, 2)}%`} />
            <MetricBox label="HIGH Time" value={`${formatNum(highTimeNs, 4)} ns`} />
            <MetricBox label="LOW Time" value={`${formatNum(lowTimeNs, 4)} ns`} />
            <MetricBox label="Rising Edge" value={`${formatNum(primaryClk.riseEdgeNs, 4)} ns`} />
            <MetricBox label="Falling Edge" value={`${formatNum(primaryClk.fallEdgeNs, 4)} ns`} />
            <MetricBox label="Target Port" value={primaryClk.target} highlight="blue" />
            <MetricBox label="Hardware Design" value={selectedProject.topModule} highlight="purple" />
            <MetricBox
              label="Execution Duration"
              value={openStaResult?.durationMs !== undefined ? `${openStaResult.durationMs} ms` : "Browser parse"}
              highlight="neutral"
            />
            <MetricBox
              label="Verification Status"
              value={openStaResult?.realOpenStaUsed ? "OpenSTA Verified" : "Educational Mode"}
              highlight={openStaResult?.realOpenStaUsed ? "green" : "orange"}
            />
          </div>
        ) : (
          <p className="text-xs text-[var(--text-muted)]">
            No active `create_clock` constraint defined yet. Enter one in the editor above and click Run Code.
          </p>
        )}
      </Card>

      {/* Section 5: Full-Width Interactive Waveform */}
      <SdcWaveformCanvas
        clocks={effectiveClocks}
        designValid={executedResult.designValid && (openStaResult?.designValid ?? true)}
        syntaxValid={executedResult.syntaxValid}
        statusLabel={executionPhase}
      />

      {/* Section 6: Engineering Visualization Tabs */}
      <SdcVisualizations
        clocks={effectiveClocks}
        designName={selectedProject.topModule}
        realOpenStaUsed={openStaResult?.realOpenStaUsed}
        wnsNs={openStaResult?.parsedSta?.wnsNs}
        tnsNs={openStaResult?.parsedSta?.tnsNs}
        timingPaths={openStaResult?.parsedSta?.paths}
      />

      {/* Section 7: Step-by-Step Mathematical Calculations */}
      <Card className="space-y-4">
        <h2 className="text-base font-bold">Step-by-Step Engineering Calculations &amp; Unit Scale</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl bg-[var(--bg-primary)] p-3.5 space-y-2.5 text-xs">
            <MathFormula latex="f_{\text{MHz}} = \frac{1000}{T_{\text{ns}}}, \quad T_{\text{high}} = T \times \frac{D}{100}, \quad T_{\text{low}} = T - T_{\text{high}}, \quad D = \frac{T_{\text{high}}}{T} \times 100" />
            {primaryClk ? (
              <div className="font-mono-tech text-[var(--text-secondary)] space-y-1.5 pt-1">
                <div>
                  1. Frequency: 1000 / {formatNum(primaryClk.periodNs, 4)} ns ={" "}
                  <strong className="text-[#38BDF8]">{formatNum(primaryClk.frequencyMHz, 4)} MHz</strong>{" "}
                  ({formatNum(primaryClk.frequencyMHz / 1000, 4)} GHz)
                </div>
                <div>
                  2. HIGH Duration: {formatNum(primaryClk.fallEdgeNs, 4)} − {formatNum(primaryClk.riseEdgeNs, 4)} ={" "}
                  <strong className="text-[#22C55E]">{formatNum(highTimeNs, 4)} ns</strong>{" "}
                  ({formatNum(highTimeNs * 1000, 2)} ps)
                </div>
                <div>
                  3. LOW Duration: {formatNum(primaryClk.periodNs, 4)} − {formatNum(highTimeNs, 4)} ={" "}
                  <strong className="text-[#38BDF8]">{formatNum(lowTimeNs, 4)} ns</strong>
                </div>
                <div>
                  4. Duty Cycle: ({formatNum(highTimeNs, 4)} / {formatNum(primaryClk.periodNs, 4)}) × 100 ={" "}
                  <strong className="text-[#22C55E]">{formatNum(primaryClk.dutyCyclePct, 2)}%</strong>
                </div>
              </div>
            ) : (
              <p className="text-[var(--text-muted)]">Define a valid clock constraint to compute cycle math.</p>
            )}
          </div>

          <div className="rounded-xl bg-[var(--bg-primary)] p-3.5 text-xs space-y-2">
            <div className="font-semibold text-[#38BDF8]">Beginner Reference: Frequency vs. Time Units</div>
            <p className="text-[var(--text-secondary)]">
              In chip timing, 1 nanosecond (1 ns) is one billionth of a second (10⁻⁹ s). Because frequency and time are inverses (f = 1/T), faster clocks have smaller periods:
            </p>
            <div className="grid grid-cols-2 gap-1.5 font-mono-tech text-[11px] text-[var(--text-secondary)]">
              <div>• 1 s = 1,000 ms (10⁻³ s)</div>
              <div>• 1 Hz = 1 cycle/sec</div>
              <div>• 1 ms = 1,000 us (10⁻⁶ s)</div>
              <div>• 1 kHz = 1,000 Hz (T = 1 ms)</div>
              <div>• 1 us = 1,000 ns (10⁻⁹ s)</div>
              <div>• 1 MHz = 10⁶ Hz (T = 1,000 ns)</div>
              <div>• 1 ns = 1,000 ps (10⁻¹² s)</div>
              <div>• 1 GHz = 10⁹ Hz (T = 1 ns)</div>
            </div>
          </div>
        </div>
      </Card>

      {/* Section 8: Beginner-Friendly Command Explanations */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">Beginner-Friendly Command Breakdown (Zero Prior Knowledge)</h2>
          <Badge variant="blue">Constraint Specification Only — Not Clock Hardware</Badge>
        </div>
        {primaryClk ? (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 text-xs">
            <div className="rounded-xl bg-[var(--bg-primary)] p-3 space-y-1">
              <code className="text-[#38BDF8] font-bold">create_clock</code>
              <p className="text-[var(--text-secondary)]">
                Tells the Static Timing Analysis (OpenSTA) engine to measure timing paths relative to a clock rule. Remember: SDC does NOT build or toggle a physical oscillator in silicon or testbench simulation.
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-primary)] p-3 space-y-1">
              <code className="text-[#22C55E] font-bold">-name {primaryClk.name}</code>
              <p className="text-[var(--text-secondary)]">
                Assigns the readable label <strong>{primaryClk.name}</strong> so later rules like <code>set_input_delay</code> can reference it cleanly.
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-primary)] p-3 space-y-1">
              <code className="text-[#8B5CF6] font-bold">-period {formatNum(primaryClk.periodNs, 4)}</code>
              <p className="text-[var(--text-secondary)]">
                Every flip-flop launch-to-capture path must finish within <strong>{formatNum(primaryClk.periodNs, 4)} ns</strong> ({formatNum(primaryClk.frequencyMHz, 4)} MHz).
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-primary)] p-3 space-y-1">
              <code className="text-[#F59E0B] font-bold">
                -waveform {`{${formatNum(primaryClk.riseEdgeNs, 4)} ${formatNum(primaryClk.fallEdgeNs, 4)}}`}
              </code>
              <p className="text-[var(--text-secondary)]">
                Clock transitions 0→1 at <strong>{formatNum(primaryClk.riseEdgeNs, 4)} ns</strong> and 1→0 at{" "}
                <strong>{formatNum(primaryClk.fallEdgeNs, 4)} ns</strong> ({formatNum(primaryClk.dutyCyclePct, 2)}% duty cycle).
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-primary)] p-3 space-y-1">
              <code className="text-[#38BDF8] font-bold">{primaryClk.target}</code>
              <p className="text-[var(--text-secondary)]">
                Attaches this constraint to real port(s) on module <code>{selectedProject.topModule}</code>. If the port does not exist, OpenSTA warns (STA-0366) and paths remain unconstrained.
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-primary)] p-3 space-y-1">
              <strong className="text-[#22C55E]">Try It Exercise</strong>
              <p className="text-[var(--text-secondary)]">
                Change <code>-period 10</code> to <code>-period 10 -waveform {`{0 3}`}</code> and click Run Code to observe 30% duty cycle (3 ns HIGH, 7 ns LOW).
              </p>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[var(--text-muted)]">
            Enter a valid <code>create_clock</code> statement to view a token-by-token explanation.
          </p>
        )}
      </Card>

      {/* Section 9: Diagnostics & Warnings */}
      <Card className="space-y-2.5">
        <h2 className="text-base font-bold">Diagnostics, Design Checks &amp; Warnings</h2>
        <div className="space-y-2">
          {executedResult.diagnostics.map((d, i) => (
            <div
              key={i}
              className={`rounded-lg p-3 text-xs flex items-start gap-2.5 border ${
                d.severity === "error"
                  ? "border-red-500/30 bg-red-500/10 text-red-400"
                  : d.severity === "warning"
                  ? "border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#F59E0B]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)]"
              }`}
            >
              {d.severity === "error" || d.severity === "warning" ? (
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#22C55E]" />
              )}
              <div className="space-y-0.5">
                <div>
                  {d.line > 0 && (
                    <button
                      onClick={() => editorRef.current?.revealLineInCenter(d.line)}
                      className="font-mono-tech mr-1.5 underline cursor-pointer"
                    >
                      [L{d.line}]
                    </button>
                  )}
                  <span className="uppercase font-semibold text-[10px] mr-1.5 opacity-80">[{d.category}]</span>
                  {d.message}
                </div>
                {d.suggestion && <div className="opacity-90 text-[11px]">How to fix: {d.suggestion}</div>}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Section 10: OpenSTA Execution Console */}
      <Card className="bg-[#0B0F19] border-slate-800 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-[#38BDF8]">OpenSTA Execution Console &amp; Logs</span>
          <span className="text-slate-400 font-mono-tech">
            Design: {selectedProject.topModule} • Valid Ports: {designPorts.join(", ")}
          </span>
        </div>
        <pre className="max-h-72 overflow-auto font-mono-tech text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
          {consoleLogs.join("\n")}
        </pre>
      </Card>
    </div>
  );

  return (
    <div className="space-y-5 max-w-full overflow-x-hidden">
      {/* Section 1: Page Title, Hardware Design Selector & Available Ports */}
      <SectionHeader
        badge="SDC Constraint Studio"
        title="SDC Constraint Studio & Real OpenSTA Laboratory"
        subtitle="Validate SDC constraints against real hardware designs, inspect edge-aligned clock waveforms, and verify timing slack with OpenSTA."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedDesignId}
              onChange={(e) => setSelectedDesignId(e.target.value)}
              aria-label="Target hardware design"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs font-semibold"
            >
              {seqProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  Design: {p.topModule}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              variant={splitView ? "secondary" : "outline"}
              onClick={() => setSplitView((s) => !s)}
              title="Toggle optional side-by-side split view"
            >
              {splitView ? <Rows2 className="h-3.5 w-3.5" /> : <Columns2 className="h-3.5 w-3.5" />}
              {splitView ? "Stacked View" : "Split View"}
            </Button>
          </div>
        }
      />

      <Card className="border-[#38BDF8]/30 bg-[#38BDF8]/5 p-3 text-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-2">
          <Info className="h-4 w-4 text-[#38BDF8] shrink-0 mt-0.5" />
          <div>
            <strong>Target Hardware:</strong> <code className="text-[#22C55E]">{selectedProject.topModule}</code>{" "}
            — SDC specifies timing rules for OpenSTA; it never synthesizes physical clock generators.
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[var(--text-muted)]">Valid Ports:</span>
          {designPorts.map((p) => (
            <Badge key={p} variant="green">
              {p}
            </Badge>
          ))}
        </div>
      </Card>

      {/* Default Full-Width Vertical Layout vs Optional Advanced Split View */}
      {splitView ? (
        <div className="grid gap-5 lg:grid-cols-12 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-4 min-w-0">{editorSection}</div>
          <div className="lg:col-span-7 min-w-0">{resultsSection}</div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Section 2 & 3: Full-Width SDC Editor + Toolbar */}
          {editorSection}
          {/* Section 4 - 10: Results Below Editor */}
          {resultsSection}
        </div>
      )}

      {/* Section 11: Collapsible Complete SDC Command Reference */}
      <Card className="space-y-3">
        <button
          onClick={() => setReferenceOpen((o) => !o)}
          className="flex w-full items-center justify-between text-left cursor-pointer"
        >
          <div>
            <h2 className="text-base font-bold">SDC Command Reference ({SDC_COMMANDS.length} Commands)</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Beginner explanations, syntax, arguments, common mistakes, and interview Q&amp;A for every SDC command.
            </p>
          </div>
          <span className="flex items-center gap-1 text-xs font-semibold text-[#38BDF8]">
            {referenceOpen ? "Collapse" : "Expand"}
            {referenceOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        {referenceOpen && (
          <div className="space-y-4 pt-2 border-t border-[var(--border-subtle)]">
            <div className="flex flex-wrap gap-1.5">
              {SDC_COMMANDS.map((c) => (
                <button
                  key={c.command}
                  onClick={() => setSelectedCmd(c.command)}
                  className={`rounded-lg border px-2.5 py-1 font-mono-tech text-xs cursor-pointer ${
                    selectedCmd === c.command
                      ? "border-[#22C55E] bg-[#22C55E]/15 text-[#22C55E]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)]"
                  }`}
                >
                  {c.command}
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-4 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-base font-bold font-mono-tech text-[#38BDF8]">{cmdInfo.command}</span>
                <Badge variant="purple">{cmdInfo.category}</Badge>
              </div>
              <p className="text-[var(--text-secondary)]">{cmdInfo.beginnerExplanation}</p>
              <pre className="rounded-lg bg-[#0B0F19] p-3 font-mono-tech text-[#22C55E] overflow-x-auto">
                {cmdInfo.syntax}
              </pre>
              <div className="grid gap-2 sm:grid-cols-2">
                {cmdInfo.arguments.map((a) => (
                  <div key={a.arg} className="rounded-lg bg-[var(--bg-secondary)] p-2">
                    <code className="text-[#F59E0B]">{a.arg}</code>: {a.desc}
                  </div>
                ))}
              </div>
              <div className="rounded-lg bg-[var(--bg-secondary)] p-2.5">
                <strong>Example:</strong> <code className="text-[#22C55E]">{cmdInfo.example}</code>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-lg bg-[var(--bg-secondary)] p-2.5">
                  <strong className="text-[#38BDF8]">Practical Use:</strong> {cmdInfo.practicalApplication}
                </div>
                <div className="rounded-lg bg-[var(--bg-secondary)] p-2.5">
                  <strong className="text-[#F59E0B]">Common Mistake:</strong> {cmdInfo.commonMistake}
                </div>
              </div>
              <div className="rounded-lg bg-[var(--bg-secondary)] p-2.5">
                <strong>Interview Q:</strong> {cmdInfo.interviewQuestion.q} →{" "}
                <span className="text-[#22C55E]">{cmdInfo.interviewQuestion.a}</span>
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

function MetricBox({
  label,
  value,
  highlight = "green",
}: {
  label: string;
  value: string;
  highlight?: "green" | "blue" | "purple" | "orange" | "neutral";
}) {
  const colorMap = {
    green: "text-[#22C55E]",
    blue: "text-[#38BDF8]",
    purple: "text-[#8B5CF6]",
    orange: "text-[#F59E0B]",
    neutral: "text-[var(--text-primary)]",
  };
  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-2.5">
      <div className="text-[10px] text-[var(--text-muted)] uppercase tracking-wider">{label}</div>
      <div className={`font-bold mt-1 truncate ${colorMap[highlight]}`} title={value}>
        {value}
      </div>
    </div>
  );
}
