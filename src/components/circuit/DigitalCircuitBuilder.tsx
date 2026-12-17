"use client";

import React, { useMemo, useState } from "react";
import { Trash2, Zap } from "lucide-react";
import {
  evaluateCircuit,
  type CircuitNode,
  type CircuitWire,
} from "@/engines/digital";
import { Badge, Button, Card } from "@/components/ui";

const INITIAL_NODES: CircuitNode[] = [
  { id: "in-a", kind: "INPUT", label: "A", x: 40, y: 60, value: "1" },
  { id: "in-b", kind: "INPUT", label: "B", x: 40, y: 150, value: "0" },
  { id: "g-xor", kind: "XOR", label: "XOR1", x: 200, y: 75, value: "X" },
  { id: "g-and", kind: "AND", label: "AND1", x: 200, y: 155, value: "X" },
  { id: "out-sum", kind: "OUTPUT", label: "SUM", x: 370, y: 75, value: "X" },
  { id: "out-cry", kind: "OUTPUT", label: "CARRY", x: 370, y: 155, value: "X" },
];

const INITIAL_WIRES: CircuitWire[] = [
  { id: "w1", fromNodeId: "in-a", toNodeId: "g-xor", toPinIndex: 0 },
  { id: "w2", fromNodeId: "in-b", toNodeId: "g-xor", toPinIndex: 1 },
  { id: "w3", fromNodeId: "in-a", toNodeId: "g-and", toPinIndex: 0 },
  { id: "w4", fromNodeId: "in-b", toNodeId: "g-and", toPinIndex: 1 },
  { id: "w5", fromNodeId: "g-xor", toNodeId: "out-sum", toPinIndex: 0 },
  { id: "w6", fromNodeId: "g-and", toNodeId: "out-cry", toPinIndex: 0 },
];

export function DigitalCircuitBuilder() {
  const [nodes, setNodes] = useState<CircuitNode[]>(INITIAL_NODES);
  const [wires, setWires] = useState<CircuitWire[]>(INITIAL_WIRES);
  const [wireSource, setWireSource] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const sim = useMemo(() => evaluateCircuit(nodes, wires), [nodes, wires]);
  const nodeMap = useMemo(() => new Map(sim.nodes.map((n) => [n.id, n])), [sim.nodes]);

  const toggleInput = (id: string) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === id && n.kind === "INPUT" ? { ...n, value: n.value === "1" ? "0" : "1" } : n))
    );
  };

  const addNode = (kind: CircuitNode["kind"]) => {
    const id = `n-${Date.now().toString().slice(-4)}`;
    const count = nodes.filter((n) => n.kind === kind).length + 1;
    setNodes((prev) => [
      ...prev,
      {
        id,
        kind,
        label: kind === "INPUT" ? `IN${count}` : kind === "OUTPUT" ? `OUT${count}` : `${kind}${count}`,
        x: kind === "INPUT" ? 50 : kind === "OUTPUT" ? 390 : 210,
        y: 220,
        value: kind === "INPUT" ? "0" : "X",
      },
    ]);
  };

  const connectPin = (toNodeId: string, toPinIndex: 0 | 1) => {
    if (!wireSource || wireSource === toNodeId) return;
    setWires((prev) => [
      ...prev.filter((w) => !(w.toNodeId === toNodeId && w.toPinIndex === toPinIndex)),
      { id: `w-${Date.now()}`, fromNodeId: wireSource, toNodeId, toPinIndex },
    ]);
    setWireSource(null);
  };

  const stateColor = (val: string) =>
    val === "1" ? "#22C55E" : val === "0" ? "#38BDF8" : "#EF4444";

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold">Interactive Drag-and-Drop Digital Circuit Builder (Half Adder Preset)</h3>
          <p className="text-xs text-[var(--text-muted)]">
            Click input switches to toggle 0/1, drag gates to move, or click a node&apos;s output dot then an input pin to wire!
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setNodes(INITIAL_NODES);
            setWires(INITIAL_WIRES);
            setWireSource(null);
          }}
        >
          Reset Half-Adder
        </Button>
      </div>

      {/* Component Palette */}
      <div className="flex flex-wrap gap-1.5">
        {(["INPUT", "AND", "OR", "NOT", "NAND", "NOR", "XOR", "XNOR", "OUTPUT"] as const).map((kind) => (
          <Button key={kind} size="sm" variant="secondary" onClick={() => addNode(kind)}>
            + {kind}
          </Button>
        ))}
        <Button size="sm" variant="ghost" onClick={() => { setNodes([]); setWires([]); }}>
          <Trash2 className="h-3.5 w-3.5" /> Clear Canvas
        </Button>
      </div>

      <svg
        viewBox="0 0 460 280"
        className="w-full h-72 rounded-xl border border-slate-800 bg-[#0B0F19] select-none"
        onMouseMove={(e) => {
          if (!draggingId) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const x = Math.max(20, Math.min(410, ((e.clientX - rect.left) / rect.width) * 460 - 30));
          const y = Math.max(20, Math.min(240, ((e.clientY - rect.top) / rect.height) * 280 - 18));
          setNodes((prev) => prev.map((n) => (n.id === draggingId ? { ...n, x, y } : n)));
        }}
        onMouseUp={() => setDraggingId(null)}
      >
        {/* Wires */}
        {wires.map((w) => {
          const from = nodeMap.get(w.fromNodeId);
          const to = nodeMap.get(w.toNodeId);
          if (!from || !to) return null;
          const x1 = from.x + 68;
          const y1 = from.y + 18;
          const x2 = to.x;
          const y2 = to.y + (to.kind === "OUTPUT" || to.kind === "NOT" ? 18 : w.toPinIndex === 0 ? 10 : 26);
          return (
            <path
              key={w.id}
              d={`M ${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`}
              fill="none"
              stroke={stateColor(from.value)}
              strokeWidth={2.2}
            />
          );
        })}

        {/* Nodes */}
        {sim.nodes.map((node) => {
          const c = stateColor(node.value);
          const isSinglePin = node.kind === "OUTPUT" || node.kind === "NOT" || node.kind === "BUF";
          return (
            <g key={node.id} transform={`translate(${node.x}, ${node.y})`}>
              <rect
                width={68}
                height={36}
                rx={6}
                fill="#111827"
                stroke={wireSource === node.id ? "#F59E0B" : c}
                strokeWidth={2}
                className="cursor-move"
                onMouseDown={() => setDraggingId(node.id)}
              />
              <text
                x={34}
                y={15}
                textAnchor="middle"
                fill="#F8FAFC"
                fontSize="10"
                fontWeight="bold"
                onClick={() => node.kind === "INPUT" && toggleInput(node.id)}
                className={node.kind === "INPUT" ? "cursor-pointer" : "pointer-events-none"}
              >
                {node.label}
              </text>
              <text
                x={34}
                y={29}
                textAnchor="middle"
                fill={c}
                fontSize="10"
                fontFamily="monospace"
                onClick={() => node.kind === "INPUT" && toggleInput(node.id)}
                className={node.kind === "INPUT" ? "cursor-pointer" : "pointer-events-none"}
              >
                {node.kind === "INPUT" ? `SW=${node.value}` : node.kind === "OUTPUT" ? `LED=${node.value}` : `${node.kind}→${node.value}`}
              </text>

              {/* Input pins */}
              {node.kind !== "INPUT" && (
                <>
                  <circle
                    cx={0}
                    cy={isSinglePin ? 18 : 10}
                    r={5}
                    fill="#38BDF8"
                    className="cursor-pointer"
                    onClick={() => connectPin(node.id, 0)}
                  />
                  {!isSinglePin && (
                    <circle
                      cx={0}
                      cy={26}
                      r={5}
                      fill="#38BDF8"
                      className="cursor-pointer"
                      onClick={() => connectPin(node.id, 1)}
                    />
                  )}
                </>
              )}

              {/* Output pin */}
              {node.kind !== "OUTPUT" && (
                <circle
                  cx={68}
                  cy={18}
                  r={5}
                  fill={wireSource === node.id ? "#F59E0B" : "#22C55E"}
                  className="cursor-pointer"
                  onClick={() => setWireSource(node.id)}
                />
              )}
            </g>
          );
        })}
      </svg>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Badge variant={sim.hasCycle ? "red" : "green"}>
          <Zap className="h-3 w-3" />
          {sim.hasCycle ? "Combinational Loop Detected" : "4-State Topological Simulation Active (0 / 1 / X / Z)"}
        </Badge>
        {wireSource && <Badge variant="orange">Wiring from {wireSource} — click a blue input pin</Badge>}
        {sim.diagnostics.map((d, idx) => (
          <span key={idx} className="text-[var(--text-muted)]">• {d}</span>
        ))}
      </div>
    </Card>
  );
}
