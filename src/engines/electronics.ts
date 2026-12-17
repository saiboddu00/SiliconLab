export interface ElectronicsResult {
  valid: boolean;
  error?: string;
  primaryLabel: string;
  primaryValue: number;
  primaryUnit: string;
  secondaryMetrics: { label: string; value: string; note?: string }[];
  steps: string[];
  meaning: string;
}

export function calcOhmsLaw(
  solveFor: "V" | "I" | "R",
  voltageV: number,
  currentA: number,
  resistanceOhm: number
): ElectronicsResult {
  if (solveFor === "I") {
    if (resistanceOhm <= 0) return err("Resistance must be greater than 0 Ω.");
    const i = voltageV / resistanceOhm;
    const p = voltageV * i;
    return {
      valid: true,
      primaryLabel: "Current (I)",
      primaryValue: i,
      primaryUnit: "A",
      secondaryMetrics: [
        { label: "Current in mA", value: `${(i * 1e3).toFixed(4)} mA` },
        { label: "Power Dissipated (P = V×I)", value: `${(p * 1e3).toFixed(4)} mW` },
      ],
      steps: [
        `I = V / R`,
        `I = ${voltageV} V / ${resistanceOhm} Ω = ${i} A (${(i * 1e3).toFixed(4)} mA)`,
        `P = V × I = ${voltageV} × ${i} = ${p} W`,
      ],
      meaning: `Applying ${voltageV} V across ${resistanceOhm} Ω pushes ${(i * 1e3).toFixed(3)} mA of current and dissipates ${(p * 1e3).toFixed(3)} mW of heat.`,
    };
  }
  if (solveFor === "V") {
    if (resistanceOhm < 0) return err("Resistance cannot be negative.");
    const v = currentA * resistanceOhm;
    const p = v * currentA;
    return {
      valid: true,
      primaryLabel: "Voltage (V)",
      primaryValue: v,
      primaryUnit: "V",
      secondaryMetrics: [
        { label: "Voltage in mV", value: `${(v * 1e3).toFixed(3)} mV` },
        { label: "Power (P = I²R)", value: `${p.toFixed(6)} W` },
      ],
      steps: [`V = I × R = ${currentA} A × ${resistanceOhm} Ω = ${v} V`],
      meaning: `${currentA} A flowing through ${resistanceOhm} Ω produces a voltage drop of ${v} V.`,
    };
  }
  if (currentA === 0) return err("Current cannot be 0 A when solving for resistance.");
  const r = voltageV / currentA;
  const p = voltageV * currentA;
  return {
    valid: true,
    primaryLabel: "Resistance (R)",
    primaryValue: r,
    primaryUnit: "Ω",
    secondaryMetrics: [
      { label: "Resistance in kΩ", value: `${(r / 1e3).toFixed(4)} kΩ` },
      { label: "Power (P = V×I)", value: `${p.toFixed(6)} W` },
    ],
    steps: [`R = V / I = ${voltageV} V / ${currentA} A = ${r} Ω`],
    meaning: `To limit current to ${currentA} A at ${voltageV} V, you need ${r.toFixed(3)} Ω of resistance.`,
  };
}

export function calcPowerEnergy(voltageV: number, currentA: number, durationSec: number): ElectronicsResult {
  if (durationSec < 0) return err("Duration must be non-negative.");
  const powerW = voltageV * currentA;
  const energyJ = powerW * durationSec;
  return {
    valid: true,
    primaryLabel: "Electrical Power (P)",
    primaryValue: powerW,
    primaryUnit: "W",
    secondaryMetrics: [
      { label: "Power (mW)", value: `${(powerW * 1e3).toFixed(4)} mW` },
      { label: "Total Energy (E = P×t)", value: `${energyJ.toFixed(6)} J` },
    ],
    steps: [
      `P = V × I = ${voltageV} V × ${currentA} A = ${powerW} W`,
      `E = P × t = ${powerW} W × ${durationSec} s = ${energyJ} J`,
    ],
    meaning: `The circuit consumes ${powerW.toFixed(4)} W instantaneously and uses ${energyJ.toFixed(4)} Joules over ${durationSec} seconds.`,
  };
}

export function calcSeriesParallelResistors(valuesOhm: number[], topology: "series" | "parallel"): ElectronicsResult {
  if (valuesOhm.length === 0) return err("Provide at least one resistor.");
  if (valuesOhm.some((r) => !Number.isFinite(r) || r <= 0)) {
    return err("All resistor values must be strictly positive numbers.");
  }
  if (topology === "series") {
    const total = valuesOhm.reduce((a, b) => a + b, 0);
    return {
      valid: true,
      primaryLabel: "Equivalent Series Resistance",
      primaryValue: total,
      primaryUnit: "Ω",
      secondaryMetrics: [{ label: "In kΩ", value: `${(total / 1e3).toFixed(4)} kΩ` }],
      steps: [`R_eq = ${valuesOhm.join(" + ")} = ${total} Ω`],
      meaning: `In series, resistances simply add up because the same current passes through each resistor.`,
    };
  }
  const invSum = valuesOhm.reduce((a, r) => a + 1 / r, 0);
  const total = 1 / invSum;
  return {
    valid: true,
    primaryLabel: "Equivalent Parallel Resistance",
    primaryValue: total,
    primaryUnit: "Ω",
    secondaryMetrics: [
      { label: "In kΩ", value: `${(total / 1e3).toFixed(4)} kΩ` },
      { label: "Smallest Branch", value: `${Math.min(...valuesOhm)} Ω` },
    ],
    steps: [
      `1/R_eq = ${valuesOhm.map((r) => `1/${r}`).join(" + ")} = ${invSum.toFixed(8)} S`,
      `R_eq = 1 / ${invSum.toFixed(8)} = ${total.toFixed(4)} Ω`,
    ],
    meaning: `Parallel resistors give current extra paths, so equivalent resistance (${total.toFixed(2)} Ω) is always smaller than the smallest branch.`,
  };
}

export function calcSeriesParallelCapacitors(valuesF: number[], topology: "series" | "parallel"): ElectronicsResult {
  if (valuesF.length === 0) return err("Provide at least one capacitor.");
  if (valuesF.some((c) => !Number.isFinite(c) || c <= 0)) {
    return err("All capacitor values must be strictly positive.");
  }
  if (topology === "parallel") {
    const total = valuesF.reduce((a, b) => a + b, 0);
    return {
      valid: true,
      primaryLabel: "Equivalent Parallel Capacitance",
      primaryValue: total,
      primaryUnit: "F",
      secondaryMetrics: [{ label: "In pF", value: `${(total * 1e12).toFixed(4)} pF` }],
      steps: [`C_eq = C1 + C2 + ... = ${total.toExponential(4)} F`],
      meaning: `Parallel capacitors add their plate areas, increasing total charge storage.`,
    };
  }
  const invSum = valuesF.reduce((a, c) => a + 1 / c, 0);
  const total = 1 / invSum;
  return {
    valid: true,
    primaryLabel: "Equivalent Series Capacitance",
    primaryValue: total,
    primaryUnit: "F",
    secondaryMetrics: [{ label: "In pF", value: `${(total * 1e12).toFixed(4)} pF` }],
    steps: [`1/C_eq = Σ(1/Ci) ⇒ C_eq = ${total.toExponential(4)} F`],
    meaning: `Series capacitors behave like resistors in parallel — total capacitance is smaller than the smallest capacitor.`,
  };
}

export function calcVoltageDivider(vinV: number, r1Ohm: number, r2Ohm: number): ElectronicsResult {
  if (r1Ohm < 0 || r2Ohm < 0 || r1Ohm + r2Ohm <= 0) {
    return err("R1 and R2 must be non-negative with R1 + R2 > 0.");
  }
  const vout = vinV * (r2Ohm / (r1Ohm + r2Ohm));
  const i = vinV / (r1Ohm + r2Ohm);
  return {
    valid: true,
    primaryLabel: "Output Voltage (Vout)",
    primaryValue: vout,
    primaryUnit: "V",
    secondaryMetrics: [
      { label: "Divider Ratio", value: `${((r2Ohm / (r1Ohm + r2Ohm)) * 100).toFixed(2)}%` },
      { label: "Static Current", value: `${(i * 1e3).toFixed(4)} mA` },
    ],
    steps: [
      `Vout = Vin × R2 / (R1 + R2)`,
      `Vout = ${vinV} × ${r2Ohm} / (${r1Ohm} + ${r2Ohm}) = ${vout.toFixed(6)} V`,
    ],
    meaning: `The resistive divider scales ${vinV} V down to ${vout.toFixed(4)} V (valid when output load current is negligible).`,
  };
}

export function calcCurrentDivider(iinA: number, r1Ohm: number, r2Ohm: number): ElectronicsResult {
  if (r1Ohm <= 0 || r2Ohm <= 0) return err("Both branch resistors must be > 0 Ω.");
  const i1 = iinA * (r2Ohm / (r1Ohm + r2Ohm));
  const i2 = iinA * (r1Ohm / (r1Ohm + r2Ohm));
  return {
    valid: true,
    primaryLabel: "Branch 1 Current (I1)",
    primaryValue: i1,
    primaryUnit: "A",
    secondaryMetrics: [
      { label: "Branch 2 Current (I2)", value: `${i2.toFixed(6)} A` },
      { label: "Check (I1 + I2)", value: `${(i1 + i2).toFixed(6)} A` },
    ],
    steps: [
      `I1 = I_in × R2 / (R1 + R2) = ${i1.toFixed(6)} A`,
      `I2 = I_in × R1 / (R1 + R2) = ${i2.toFixed(6)} A`,
    ],
    meaning: `More current takes the lower-resistance path: I1 = ${i1.toFixed(4)} A and I2 = ${i2.toFixed(4)} A.`,
  };
}

export function calcRCRLFilter(
  mode: "rc" | "rl",
  resistanceOhm: number,
  reactiveValue: number // Capacitance in F or Inductance in H
): ElectronicsResult {
  if (resistanceOhm <= 0 || reactiveValue <= 0) return err("Resistance and C/L must be > 0.");
  if (mode === "rc") {
    const tau = resistanceOhm * reactiveValue;
    const fc = 1 / (2 * Math.PI * tau);
    return {
      valid: true,
      primaryLabel: "RC Time Constant (τ)",
      primaryValue: tau,
      primaryUnit: "s",
      secondaryMetrics: [
        { label: "τ in ns", value: `${(tau * 1e9).toFixed(4)} ns` },
        { label: "-3 dB Cutoff Frequency (fc)", value: `${fc >= 1e6 ? (fc / 1e6).toFixed(4) + " MHz" : fc.toFixed(2) + " Hz"}` },
        { label: "5τ (99.3% Settling)", value: `${(5 * tau * 1e9).toFixed(4)} ns` },
      ],
      steps: [
        `τ = R × C = ${resistanceOhm} × ${reactiveValue.toExponential(3)} = ${tau.toExponential(4)} s`,
        `fc = 1 / (2πRC) = ${fc.toFixed(3)} Hz`,
      ],
      meaning: `In an RC interconnect or filter, the signal reaches 63.2% in 1τ (${(tau * 1e9).toFixed(3)} ns) and attenuates frequencies above ${fc.toFixed(1)} Hz.`,
    };
  }
  const tau = reactiveValue / resistanceOhm;
  const fc = resistanceOhm / (2 * Math.PI * reactiveValue);
  return {
    valid: true,
    primaryLabel: "RL Time Constant (τ)",
    primaryValue: tau,
    primaryUnit: "s",
    secondaryMetrics: [
      { label: "τ in ns", value: `${(tau * 1e9).toFixed(4)} ns` },
      { label: "-3 dB Cutoff Frequency (fc)", value: `${fc.toFixed(2)} Hz` },
    ],
    steps: [
      `τ = L / R = ${reactiveValue.toExponential(3)} / ${resistanceOhm} = ${tau.toExponential(4)} s`,
      `fc = R / (2πL) = ${fc.toFixed(3)} Hz`,
    ],
    meaning: `Current in the RL loop rises to 63.2% in ${tau.toExponential(3)} s.`,
  };
}

export function calcLCResonanceAndImpedance(
  freqHz: number,
  inductanceH: number,
  capacitanceF: number,
  resistanceOhm: number
): ElectronicsResult {
  if (freqHz <= 0 || inductanceH <= 0 || capacitanceF <= 0 || resistanceOhm < 0) {
    return err("Frequency, L, and C must be > 0, and R >= 0.");
  }
  const xl = 2 * Math.PI * freqHz * inductanceH;
  const xc = 1 / (2 * Math.PI * freqHz * capacitanceF);
  const netX = xl - xc;
  const z = Math.sqrt(resistanceOhm * resistanceOhm + netX * netX);
  const fres = 1 / (2 * Math.PI * Math.sqrt(inductanceH * capacitanceF));
  return {
    valid: true,
    primaryLabel: "Total Impedance |Z|",
    primaryValue: z,
    primaryUnit: "Ω",
    secondaryMetrics: [
      { label: "Inductive Reactance (XL)", value: `${xl.toFixed(3)} Ω` },
      { label: "Capacitive Reactance (XC)", value: `${xc.toFixed(3)} Ω` },
      { label: "Resonant Frequency (f0)", value: `${fres >= 1e6 ? (fres / 1e6).toFixed(4) + " MHz" : fres.toFixed(2) + " Hz"}` },
    ],
    steps: [
      `XL = 2πfL = ${xl.toFixed(3)} Ω, XC = 1/(2πfC) = ${xc.toFixed(3)} Ω`,
      `|Z| = √(R² + (XL - XC)²) = ${z.toFixed(3)} Ω`,
      `f0 = 1 / (2π√(LC)) = ${fres.toFixed(2)} Hz`,
    ],
    meaning: `At ${freqHz} Hz, total RLC series impedance is ${z.toFixed(2)} Ω. Resonance occurs at ${fres.toFixed(2)} Hz where XL = XC.`,
  };
}

export function calcLedResistor(supplyV: number, ledForwardV: number, desiredCurrentMa: number): ElectronicsResult {
  if (desiredCurrentMa <= 0) return err("LED current must be > 0 mA.");
  if (supplyV <= ledForwardV) return err("Supply voltage must exceed LED forward voltage.");
  const iA = desiredCurrentMa / 1000;
  const r = (supplyV - ledForwardV) / iA;
  const p = (supplyV - ledForwardV) * iA;
  return {
    valid: true,
    primaryLabel: "Series Limiting Resistor",
    primaryValue: r,
    primaryUnit: "Ω",
    secondaryMetrics: [
      { label: "Resistor Power", value: `${(p * 1e3).toFixed(2)} mW` },
      { label: "Voltage Across Resistor", value: `${(supplyV - ledForwardV).toFixed(2)} V` },
    ],
    steps: [`R = (Vs - Vf) / I = (${supplyV} - ${ledForwardV}) / ${iA} = ${r.toFixed(2)} Ω`],
    meaning: `Use at least a ${Math.ceil(r)} Ω resistor rated above ${(p * 1e3).toFixed(1)} mW so the LED does not burn out.`,
  };
}

export function calcAdcDacSnrDb(
  bits: number,
  vrefV: number,
  digitalCode: number,
  linearRatio: number
): ElectronicsResult {
  if (bits < 1 || bits > 32 || vrefV <= 0 || linearRatio <= 0) {
    return err("Bit resolution must be 1–32, Vref > 0, and ratio > 0.");
  }
  const levels = Math.pow(2, bits);
  const lsbV = vrefV / levels;
  const clampedCode = Math.max(0, Math.min(levels - 1, Math.floor(digitalCode)));
  const dacOutV = clampedCode * lsbV;
  const idealSnrDb = 6.02 * bits + 1.76;
  const powerDb = 10 * Math.log10(linearRatio);
  const voltageDb = 20 * Math.log10(linearRatio);
  return {
    valid: true,
    primaryLabel: "LSB Step Size (Resolution)",
    primaryValue: lsbV * 1e3,
    primaryUnit: "mV",
    secondaryMetrics: [
      { label: "Quantization Levels (2^N)", value: levels.toLocaleString("en-US") },
      { label: `DAC Out for Code ${clampedCode}`, value: `${dacOutV.toFixed(5)} V` },
      { label: "Ideal ADC SNR (6.02N + 1.76)", value: `${idealSnrDb.toFixed(2)} dB` },
      { label: `Ratio ${linearRatio} in dB`, value: `${powerDb.toFixed(2)} dB (power) / ${voltageDb.toFixed(2)} dB (voltage)` },
    ],
    steps: [
      `LSB = Vref / 2^N = ${vrefV} / ${levels} = ${(lsbV * 1e3).toFixed(4)} mV`,
      `Ideal SNR = 6.02 × ${bits} + 1.76 = ${idealSnrDb.toFixed(2)} dB`,
      `dB (power) = 10×log10(${linearRatio}) = ${powerDb.toFixed(2)} dB`,
    ],
    meaning: `Each 1-bit increase halves the voltage step size (LSB) and adds ~6.02 dB of dynamic range.`,
  };
}

function err(error: string): ElectronicsResult {
  return {
    valid: false,
    error,
    primaryLabel: "",
    primaryValue: 0,
    primaryUnit: "",
    secondaryMetrics: [],
    steps: [],
    meaning: "",
  };
}
