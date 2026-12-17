"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, Pause, Play, RotateCcw, Square, ZoomIn, ZoomOut } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { Button } from "@/components/ui";

interface OscilloscopeProps {
  periodNs: number;
  dutyCyclePct: number;
  dividedPeriodNs: number;
  multipliedPeriodNs: number;
  phaseDelayNs: number;
  skewNs: number;
}

export function DigitalOscilloscope({
  periodNs,
  dutyCyclePct,
  dividedPeriodNs,
  multipliedPeriodNs,
  phaseDelayNs,
  skewNs,
}: OscilloscopeProps) {
  const { settings } = useAppStore();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [slowMo, setSlowMo] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [panNs, setPanNs] = useState(0);
  const [showGrid, setShowGrid] = useState(true);
  const [showEdges, setShowEdges] = useState(true);
  const [cursorNs, setCursorNs] = useState(periodNs * 0.5);
  const animOffsetRef = useRef(0);

  useEffect(() => {
    let raf = 0;
    let lastTs = performance.now();

    const render = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      if (playing && !settings.reduceMotion) {
        const effSpeed = slowMo ? speed * 0.2 : speed;
        animOffsetRef.current += dt * periodNs * 0.5 * effSpeed * settings.animationSpeed;
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          drawScope(ctx, canvas.width, canvas.height);
        }
      }
      raf = requestAnimationFrame(render);
    };

    const drawScope = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      ctx.fillStyle = "#0B0F19";
      ctx.fillRect(0, 0, w, h);

      const totalWindowNs = Math.max(0.1, (periodNs * 4) / zoom);
      const startNs = panNs + animOffsetRef.current;

      if (showGrid) {
        ctx.strokeStyle = "rgba(148,163,184,0.12)";
        ctx.lineWidth = 1;
        for (let i = 0; i <= 10; i++) {
          const x = (i / 10) * w;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
      }

      const channels = [
        {
          label: "CLK (Primary)",
          per: periodNs,
          duty: dutyCyclePct,
          offset: 0,
          color: settings.waveformColors.high,
          yTop: 22,
          yBot: 64,
        },
        {
          label: "CLK_DIV (Divided)",
          per: dividedPeriodNs,
          duty: 50,
          offset: 0,
          color: settings.waveformColors.low,
          yTop: 86,
          yBot: 128,
        },
        {
          label: "CLK_MULT (Multiplied)",
          per: multipliedPeriodNs,
          duty: 50,
          offset: 0,
          color: settings.waveformColors.clk,
          yTop: 150,
          yBot: 192,
        },
        {
          label: "CLK_CAP (Phase+Skew)",
          per: periodNs,
          duty: dutyCyclePct,
          offset: phaseDelayNs + skewNs,
          color: "#F59E0B",
          yTop: 214,
          yBot: 256,
        },
      ];

      channels.forEach((ch) => {
        ctx.fillStyle = "#94A3B8";
        ctx.font = "11px monospace";
        ctx.fillText(ch.label, 8, ch.yTop - 5);

        ctx.strokeStyle = ch.color;
        ctx.lineWidth = 2;
        ctx.beginPath();

        let prevHigh = false;
        for (let px = 0; px < w; px++) {
          const t = startNs + (px / w) * totalWindowNs - ch.offset;
          const mod = ((t % ch.per) + ch.per) % ch.per;
          const isHigh = mod < ch.per * (ch.duty / 100);
          const y = isHigh ? ch.yTop : ch.yBot;

          if (px === 0) {
            ctx.moveTo(px, y);
          } else {
            if (isHigh !== prevHigh) {
              ctx.lineTo(px, prevHigh ? ch.yTop : ch.yBot);
              ctx.lineTo(px, y);
              if (showEdges) {
                ctx.fillStyle = isHigh ? "#22C55E" : "#38BDF8";
                ctx.fillRect(px - 2, (ch.yTop + ch.yBot) / 2 - 2, 4, 4);
              }
            } else {
              ctx.lineTo(px, y);
            }
          }
          prevHigh = isHigh;
        }
        ctx.stroke();

        // HIGH/LOW indicators on right
        ctx.fillStyle = "#64748B";
        ctx.font = "9px monospace";
        ctx.fillText("1", w - 14, ch.yTop + 8);
        ctx.fillText("0", w - 14, ch.yBot);
      });

      // Interactive Time Cursor
      const cursorFrac = ((cursorNs - panNs) % totalWindowNs + totalWindowNs) % totalWindowNs / totalWindowNs;
      const cx = cursorFrac * w;
      ctx.strokeStyle = "#F8FAFC";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, h);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#F8FAFC";
      ctx.font = "11px monospace";
      ctx.fillText(`Cursor: ${cursorNs.toFixed(3)} ns`, Math.min(w - 130, cx + 6), 14);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [periodNs, dutyCyclePct, dividedPeriodNs, multipliedPeriodNs, phaseDelayNs, skewNs, playing, speed, slowMo, zoom, panNs, showGrid, showEdges, cursorNs, settings]);

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = "siliconlab-oscilloscope.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-bold">Interactive Digital Oscilloscope</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant={playing ? "secondary" : "primary"} onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {playing ? "Pause" : "Play"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setPlaying(false);
              animOffsetRef.current = 0;
              setPanNs(0);
            }}
          >
            <Square className="h-3.5 w-3.5" /> Stop & Restart
          </Button>
          <Button size="sm" variant={slowMo ? "secondary" : "outline"} onClick={() => setSlowMo((s) => !s)}>
            Slow-Mo
          </Button>
          <Button size="sm" variant="outline" onClick={() => setZoom((z) => Math.min(8, z * 1.25))} title="Zoom In">
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="outline" onClick={() => setZoom((z) => Math.max(0.25, z / 1.25))} title="Zoom Out">
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="outline" onClick={() => { setZoom(1); setPanNs(0); animOffsetRef.current = 0; }}>
            <RotateCcw className="h-3.5 w-3.5" /> Reset View
          </Button>
          <Button size="sm" variant="outline" onClick={downloadPng}>
            <Download className="h-3.5 w-3.5" /> Download
          </Button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={760}
        height={272}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const frac = (e.clientX - rect.left) / rect.width;
          const totalWin = (periodNs * 4) / zoom;
          setCursorNs(panNs + frac * totalWin);
        }}
        className="w-full rounded-xl border border-slate-800 cursor-crosshair"
      />

      <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
        <label className="flex items-center gap-2">
          Speed: {speed.toFixed(1)}x
          <input type="range" min={0.2} max={3} step={0.2} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="accent-[#38BDF8]" />
        </label>
        <label className="flex items-center gap-2">
          Pan: {panNs.toFixed(2)} ns
          <input type="range" min={-periodNs * 4} max={periodNs * 4} step={periodNs / 10} value={panNs} onChange={(e) => setPanNs(Number(e.target.value))} className="accent-[#8B5CF6]" />
        </label>
        <label className="flex items-center gap-1.5 cursor-pointer">
          <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} /> Grid
        </label>
        <label className="flex items-center gap-1.5 cursor-pointer">
          <input type="checkbox" checked={showEdges} onChange={(e) => setShowEdges(e.target.checked)} /> Edge Markers
        </label>
        <span className="font-mono-tech text-[#22C55E]">
          T={periodNs.toFixed(3)} ns • HIGH={(periodNs * dutyCyclePct / 100).toFixed(3)} ns • LOW={(periodNs * (100 - dutyCyclePct) / 100).toFixed(3)} ns
        </span>
      </div>
    </div>
  );
}
