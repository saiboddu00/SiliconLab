"use client";

import React from "react";
import Link from "next/link";
import { Calculator } from "lucide-react";
import { CALCULATOR_REGISTRY } from "@/engines/calculator-registry";
import { useAppStore } from "@/store/useAppStore";
import { Badge, Card, SectionHeader } from "@/components/ui";

export default function CalculatorsHubPage() {
  const { customCalculators } = useAppStore();
  const all = [...CALCULATOR_REGISTRY, ...customCalculators];

  const specializedLinks = [
    {
      title: "Clock & Frequency Oscilloscope Lab",
      category: "Clock & Timing",
      desc: "16 clock calculations, interactive digital oscilloscope, and automatic SDC create_clock.",
      href: "/calculators/clock",
    },
    {
      title: "General Electronics Calculators",
      category: "Electronics",
      desc: "Ohm's Law, Power/Energy, Series/Parallel R&C, Voltage/Current Dividers, RC/RL Filters, RLC Resonance, LED, ADC/DAC & dB.",
      href: "/calculators/electronics",
    },
    {
      title: "Scientific Math & SI Unit Converter",
      category: "Math & Units",
      desc: "Scientific calculator, algebra/trig/matrix/stats, SI prefix visual ladder (femto to tera), and 14 unit categories.",
      href: "/calculators/math-units",
    },
  ];

  return (
    <div className="space-y-8">
      <SectionHeader
        badge="Universal Calculator Engine"
        title="Engineering Calculators Hub"
        subtitle="Every calculator explains why it is needed, what every symbol means, step-by-step substitution, common mistakes, and real silicon applications."
      />

      <div className="grid gap-4 md:grid-cols-3">
        {specializedLinks.map((s) => (
          <Link key={s.href} href={s.href}>
            <Card className="h-full border-[#38BDF8]/30 hover:border-[#38BDF8] transition-colors">
              <Badge variant="blue" className="mb-2">{s.category}</Badge>
              <h2 className="text-base font-bold">{s.title}</h2>
              <p className="mt-1.5 text-xs text-[var(--text-muted)]">{s.desc}</p>
            </Card>
          </Link>
        ))}
      </div>

      <div>
        <h2 className="text-lg font-bold mb-4">Schema-Driven Calculator Registry ({all.length} Tools)</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {all.map((calc) => (
            <Link key={calc.id} href={calc.routeOverride || `/calculators/${calc.id}`}>
              <Card className="h-full hover:border-[#22C55E]/60 transition-colors">
                <div className="flex items-center justify-between mb-2">
                  <Badge variant="green">{calc.category}</Badge>
                  <Calculator className="h-4 w-4 text-[var(--text-muted)]" />
                </div>
                <h3 className="font-semibold text-sm">{calc.title}</h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">{calc.shortDescription}</p>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
