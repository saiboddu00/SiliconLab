"use client";

import React, { useMemo } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { cn } from "@/lib/utils";

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-5 shadow-sm transition-colors",
        className
      )}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  variant = "blue",
  className,
}: {
  children: React.ReactNode;
  variant?: "green" | "blue" | "purple" | "orange" | "red" | "neutral";
  className?: string;
}) {
  const styles: Record<string, string> = {
    green: "bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30",
    blue: "bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/30",
    purple: "bg-[#8B5CF6]/15 text-[#8B5CF6] border-[#8B5CF6]/30",
    orange: "bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30",
    red: "bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30",
    neutral: "bg-slate-500/15 text-[var(--text-secondary)] border-slate-500/25",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "outline";
  size?: "sm" | "md" | "lg";
}) {
  const variants = {
    primary: "bg-[#22C55E] text-[#0B0F19] hover:bg-[#16A34A] font-semibold",
    secondary: "bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30 hover:bg-[#38BDF8]/25",
    outline: "border border-[var(--border-strong)] bg-transparent text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]",
    ghost: "bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]",
    danger: "bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25",
  };
  const sizes = {
    sm: "px-2.5 py-1.5 text-xs rounded-lg",
    md: "px-3.5 py-2 text-sm rounded-lg",
    lg: "px-5 py-2.5 text-sm rounded-xl",
  };
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function MathFormula({ latex, display = true }: { latex: string; display?: boolean }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode: display,
        throwOnError: false,
      });
    } catch {
      return latex;
    }
  }, [latex, display]);

  return (
    <div
      className="overflow-x-auto py-1 text-[var(--text-primary)]"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function SectionHeader({
  badge,
  title,
  subtitle,
  actions,
}: {
  badge?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {badge && <Badge variant="blue" className="mb-2">{badge}</Badge>}
        <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-3xl text-sm text-[var(--text-muted)]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
