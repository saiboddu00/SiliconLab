import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatNum(value: number, precision = 4): string {
  if (!Number.isFinite(value)) return "Invalid";
  if (value === 0) return "0";
  const abs = Math.abs(value);
  if (abs >= 1e9 || (abs > 0 && abs < 1e-6)) {
    return value.toExponential(Math.min(precision, 6));
  }
  const rounded = Number(value.toPrecision(Math.max(precision + 2, 6)));
  return Number(rounded.toFixed(precision)).toString();
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function safePositive(val: number, fallback = 1): number {
  return Number.isFinite(val) && val > 0 ? val : fallback;
}
