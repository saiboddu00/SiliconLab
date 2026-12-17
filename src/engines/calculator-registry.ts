export interface CalculatorFieldSchema {
  key: string;
  label: string;
  unit?: string;
  type: "number" | "select";
  defaultValue: number | string;
  min?: number;
  max?: number;
  step?: number;
  options?: { label: string; value: string }[];
  meaning: string;
}

export interface CalculatorDefinition {
  id: string;
  title: string;
  category: "Clock & Timing" | "Electronics" | "Digital" | "CMOS & Semiconductor" | "Physical Design" | "Math & Units";
  shortDescription: string;
  conceptIntro: string;
  whyRequired: string;
  whereUsed: string;
  formulaLatex: string;
  formulaSymbols: { symbol: string; meaning: string }[];
  assumptions: string[];
  commonMistakes: string[];
  interviewQuestions: { q: string; a: string }[];
  practiceProblems: { prompt: string; answer: string }[];
  relatedIds: string[];
  fields: CalculatorFieldSchema[];
  presets: { name: string; values: Record<string, number | string> }[];
  routeOverride?: string;
  computeKey:
    | "ohms-law"
    | "rc-filter"
    | "voltage-divider"
    | "led-resistor"
    | "adc-resolution"
    | "cmos-power"
    | "pd-floorplan"
    | "clock-freq";
}

export const CALCULATOR_REGISTRY: CalculatorDefinition[] = [
  {
    id: "clock-frequency",
    title: "Clock Period & Frequency Calculator",
    category: "Clock & Timing",
    shortDescription: "Convert frequency to period, compute HIGH/LOW times, and generate SDC create_clock.",
    conceptIntro: "A clock signal is the heartbeat of a digital chip. Every flip-flop updates on a clock edge.",
    whyRequired: "Timing engineers convert MHz/GHz targets into nanosecond periods for SDC constraints and STA.",
    whereUsed: "RTL synthesis, SDC timing constraints, PLL configuration, and microcontroller clock trees.",
    formulaLatex: "T = \\frac{1}{f}, \\quad T_{\\text{high}} = T \\cdot \\frac{D}{100}",
    formulaSymbols: [
      { symbol: "T", meaning: "Clock period (time for one complete cycle)" },
      { symbol: "f", meaning: "Clock frequency (cycles per second in Hz)" },
      { symbol: "D", meaning: "Duty cycle percentage (typically 50%)" },
    ],
    assumptions: ["Ideal square wave without cycle-to-cycle jitter unless uncertainty is added."],
    commonMistakes: ["Mixing up MHz (10^6) and GHz (10^9), or forgetting that 1 ns = 1000 ps."],
    interviewQuestions: [
      { q: "What is the period of a 500 MHz clock?", a: "T = 1 / 500e6 = 2 ns (2000 ps)." },
    ],
    practiceProblems: [
      { prompt: "Calculate HIGH time for a 250 MHz clock with 40% duty cycle.", answer: "T = 4 ns; HIGH = 1.6 ns." },
    ],
    relatedIds: ["ohms-law", "rc-filter"],
    routeOverride: "/calculators/clock",
    computeKey: "clock-freq",
    fields: [
      { key: "freqMhz", label: "Frequency", unit: "MHz", type: "number", defaultValue: 500, min: 0.001, max: 10000, step: 10, meaning: "Number of million cycles per second." },
      { key: "duty", label: "Duty Cycle", unit: "%", type: "number", defaultValue: 50, min: 1, max: 99, step: 1, meaning: "Percentage of period spent HIGH." },
    ],
    presets: [
      { name: "50 MHz FPGA", values: { freqMhz: 50, duty: 50 } },
      { name: "500 MHz SoC", values: { freqMhz: 500, duty: 50 } },
      { name: "1 GHz Core", values: { freqMhz: 1000, duty: 50 } },
    ],
  },
  {
    id: "ohms-law",
    title: "Ohm's Law & Power Calculator",
    category: "Electronics",
    shortDescription: "Compute current, voltage, resistance, and dissipated electrical power.",
    conceptIntro: "Ohm's Law connects voltage (electrical push), current (electron flow), and resistance (opposition).",
    whyRequired: "Prevents over-current damage, sizes pull-up resistors, and estimates static I²R losses.",
    whereUsed: "PCB pull-ups, LED limiting, I/O pin drive strength, and power grid resistance drops.",
    formulaLatex: "I = \\frac{V}{R}, \\quad P = V \\cdot I",
    formulaSymbols: [
      { symbol: "V", meaning: "Voltage across the resistor (Volts)" },
      { symbol: "I", meaning: "Current flowing through (Amperes)" },
      { symbol: "R", meaning: "Resistance (Ohms)" },
      { symbol: "P", meaning: "Power dissipated as heat (Watts)" },
    ],
    assumptions: ["Linear ohmic resistor at constant temperature."],
    commonMistakes: ["Forgetting to convert kΩ to Ω (5V / 1 kΩ = 5 mA, not 5 A)."],
    interviewQuestions: [
      { q: "What current flows when 5 V is applied across 1 kΩ?", a: "I = 5 / 1000 = 0.005 A = 5 mA." },
    ],
    practiceProblems: [
      { prompt: "Find power dissipated in a 2 kΩ resistor with 3.3 V across it.", answer: "P = V²/R = 10.89 / 2000 = 5.445 mW." },
    ],
    relatedIds: ["voltage-divider", "led-resistor", "rc-filter"],
    computeKey: "ohms-law",
    fields: [
      { key: "voltage", label: "Voltage (V)", unit: "V", type: "number", defaultValue: 5, min: 0, max: 100, step: 0.1, meaning: "Electrical potential difference." },
      { key: "resistance", label: "Resistance (R)", unit: "Ω", type: "number", defaultValue: 1000, min: 1, max: 1000000, step: 10, meaning: "Opposition to current flow." },
    ],
    presets: [
      { name: "5V across 1 kΩ", values: { voltage: 5, resistance: 1000 } },
      { name: "3.3V I/O Pull-up (10 kΩ)", values: { voltage: 3.3, resistance: 10000 } },
    ],
  },
  {
    id: "voltage-divider",
    title: "Resistive Voltage Divider",
    category: "Electronics",
    shortDescription: "Scale down a voltage using two series resistors R1 and R2.",
    conceptIntro: "Two resistors in series divide the input voltage in proportion to their resistances.",
    whyRequired: "Generates reference voltages, sensor scaling, and level-sensing networks.",
    whereUsed: "Analog ADC front-ends, LDO feedback networks, and reset threshold detectors.",
    formulaLatex: "V_{\\text{out}} = V_{\\text{in}} \\cdot \\frac{R_2}{R_1 + R_2}",
    formulaSymbols: [
      { symbol: "V_in", meaning: "Input supply voltage (V)" },
      { symbol: "R_1", meaning: "Top series resistor connected to Vin (Ω)" },
      { symbol: "R_2", meaning: "Bottom resistor connected to GND (Ω)" },
    ],
    assumptions: ["Output node has negligible load current (high-impedance ADC/op-amp input)."],
    commonMistakes: ["Attaching a heavy load to Vout, which pulls Vout lower than the formula predicts."],
    interviewQuestions: [
      { q: "What happens if R1 = R2?", a: "Vout is exactly half of Vin." },
    ],
    practiceProblems: [
      { prompt: "With Vin = 5 V, R1 = 3 kΩ, R2 = 2 kΩ, find Vout.", answer: "Vout = 5 × 2/(3+2) = 2.0 V." },
    ],
    relatedIds: ["ohms-law", "rc-filter"],
    computeKey: "voltage-divider",
    fields: [
      { key: "vin", label: "Input Voltage (Vin)", unit: "V", type: "number", defaultValue: 5, min: 0, max: 50, step: 0.1, meaning: "Supply voltage at top of R1." },
      { key: "r1", label: "Top Resistor (R1)", unit: "Ω", type: "number", defaultValue: 1000, min: 1, max: 1000000, step: 100, meaning: "Upper resistor." },
      { key: "r2", label: "Bottom Resistor (R2)", unit: "Ω", type: "number", defaultValue: 1000, min: 1, max: 1000000, step: 100, meaning: "Lower resistor to ground." },
    ],
    presets: [
      { name: "5V to 2.5V Equal", values: { vin: 5, r1: 1000, r2: 1000 } },
      { name: "5V to 3.3V Scale", values: { vin: 5, r1: 1700, r2: 3300 } },
    ],
  },
  {
    id: "rc-filter",
    title: "RC Time Constant & Cutoff Frequency",
    category: "Electronics",
    shortDescription: "Compute RC delay τ = R·C and -3 dB low-pass cutoff frequency.",
    conceptIntro: "Every wire on a silicon chip has resistance R and capacitance C, forming an RC delay network.",
    whyRequired: "Determines signal rise/fall speed, interconnect delay, and filter bandwidth.",
    whereUsed: "VLSI interconnect Elmore delay, reset debounce, and analog low-pass filters.",
    formulaLatex: "\\tau = R \\cdot C, \\quad f_c = \\frac{1}{2\\pi R C}",
    formulaSymbols: [
      { symbol: "\\tau", meaning: "Time constant to reach 63.2% of step voltage (seconds)" },
      { symbol: "f_c", meaning: "-3 dB cutoff frequency (Hz)" },
    ],
    assumptions: ["Lumped single-pole RC model driven by an ideal voltage step."],
    commonMistakes: ["Confusing 1τ (63.2%) with 5τ (99.3% full settling) or 0.69·RC (50% digital delay)."],
    interviewQuestions: [
      { q: "Why does doubling wire length quadruple RC delay?", a: "Both R and C double with length, so R×C grows by 2×2 = 4×." },
    ],
    practiceProblems: [
      { prompt: "Find τ for R = 1 kΩ and C = 1 pF.", answer: "τ = 1000 × 1e-12 = 1 ns." },
    ],
    relatedIds: ["ohms-law", "cmos-power"],
    computeKey: "rc-filter",
    fields: [
      { key: "r", label: "Resistance (R)", unit: "Ω", type: "number", defaultValue: 1000, min: 1, max: 1000000, step: 10, meaning: "Driver/wire resistance." },
      { key: "cPf", label: "Capacitance (C)", unit: "pF", type: "number", defaultValue: 10, min: 0.001, max: 1000000, step: 1, meaning: "Load + wire capacitance in picofarads." },
    ],
    presets: [
      { name: "1 kΩ · 1 pF (1 ns)", values: { r: 1000, cPf: 1 } },
      { name: "Audio Filter (10 kΩ · 10 nF)", values: { r: 10000, cPf: 10000 } },
    ],
  },
  {
    id: "cmos-power",
    title: "CMOS Dynamic Power & Energy",
    category: "CMOS & Semiconductor",
    shortDescription: "Compute dynamic switching power P = α · C · V² · f and switching energy.",
    conceptIntro: "Every time a CMOS gate switches 0→1, it pulls charge CV from VDD, dissipating energy.",
    whyRequired: "Explains why lowering supply voltage VDD dramatically saves chip battery and heat.",
    whereUsed: "DVFS (Dynamic Voltage & Frequency Scaling), low-power SoC architecture, and thermal design.",
    formulaLatex: "P_{\\text{dyn}} = \\alpha \\cdot C_L \\cdot V_{DD}^2 \\cdot f",
    formulaSymbols: [
      { symbol: "\\alpha", meaning: "Switching activity factor (0 to 1, typically 0.1–0.5)" },
      { symbol: "C_L", meaning: "Load capacitance (F)" },
      { symbol: "V_{DD}", meaning: "Supply voltage (V)" },
      { symbol: "f", meaning: "Clock frequency (Hz)" },
    ],
    assumptions: ["Educational capacitive dynamic power only; total chip power also includes static leakage and short-circuit power."],
    commonMistakes: ["Assuming power scales linearly with voltage — it scales quadratically (V²)!"],
    interviewQuestions: [
      { q: "If VDD drops by 20% (from 1.0 V to 0.8 V), how much does dynamic power drop?", a: "0.8² = 0.64, a 36% reduction in dynamic power!" },
    ],
    practiceProblems: [
      { prompt: "Compute dynamic power for α=0.2, C=100 fF, VDD=1.0 V, f=1 GHz.", answer: "0.2 × 1e-13 × 1 × 1e9 = 20 μW." },
    ],
    relatedIds: ["rc-filter", "pd-floorplan"],
    computeKey: "cmos-power",
    fields: [
      { key: "alpha", label: "Activity Factor (α)", unit: "", type: "number", defaultValue: 0.2, min: 0.01, max: 1, step: 0.05, meaning: "Fraction of cycles node switches." },
      { key: "cFf", label: "Load Capacitance (CL)", unit: "fF", type: "number", defaultValue: 100, min: 1, max: 100000, step: 10, meaning: "Total gate + wire capacitance in femtofarads." },
      { key: "vdd", label: "Supply Voltage (VDD)", unit: "V", type: "number", defaultValue: 1.0, min: 0.3, max: 5, step: 0.05, meaning: "Core supply rail." },
      { key: "freqMhz", label: "Clock Frequency", unit: "MHz", type: "number", defaultValue: 1000, min: 1, max: 10000, step: 50, meaning: "Operating clock frequency." },
    ],
    presets: [
      { name: "5nm Core (0.75V @ 2 GHz)", values: { alpha: 0.2, cFf: 50, vdd: 0.75, freqMhz: 2000 } },
      { name: "Legacy 1.8V @ 100 MHz", values: { alpha: 0.25, cFf: 500, vdd: 1.8, freqMhz: 100 } },
    ],
  },
];

export function evaluateRegistryCalculator(
  def: CalculatorDefinition,
  values: Record<string, number | string>
): { valid: boolean; resultText: string; steps: string[]; explanation: string; error?: string } {
  const num = (k: string) => Number(values[k] ?? 0);

  switch (def.computeKey) {
    case "clock-freq": {
      const f = num("freqMhz");
      const d = num("duty");
      if (f <= 0 || d <= 0 || d >= 100) return { valid: false, resultText: "", steps: [], explanation: "", error: "Frequency > 0 and 0 < duty < 100 required." };
      const periodNs = 1000 / f;
      const highNs = periodNs * (d / 100);
      return {
        valid: true,
        resultText: `T = ${periodNs.toFixed(4)} ns (HIGH: ${highNs.toFixed(4)} ns, LOW: ${(periodNs - highNs).toFixed(4)} ns)`,
        steps: [`T = 1000 / ${f} MHz = ${periodNs.toFixed(4)} ns`, `T_high = ${periodNs.toFixed(4)} × ${d}% = ${highNs.toFixed(4)} ns`],
        explanation: `At ${f} MHz, each cycle finishes in ${periodNs.toFixed(4)} ns. Generated SDC: create_clock -name clk -period ${Number(periodNs.toFixed(4))} [get_ports clk]`,
      };
    }
    case "ohms-law": {
      const v = num("voltage");
      const r = num("resistance");
      if (r <= 0) return { valid: false, resultText: "", steps: [], explanation: "", error: "Resistance must be > 0 Ω." };
      const iMa = (v / r) * 1e3;
      const pMw = v * (v / r) * 1e3;
      return {
        valid: true,
        resultText: `I = ${iMa.toFixed(4)} mA | P = ${pMw.toFixed(4)} mW`,
        steps: [`I = ${v} V / ${r} Ω = ${(v / r).toFixed(6)} A (${iMa.toFixed(4)} mA)`, `P = ${v} × ${(v / r).toFixed(6)} = ${pMw.toFixed(4)} mW`],
        explanation: `With ${v} V across ${r} Ω, ${iMa.toFixed(3)} mA flows and ${pMw.toFixed(3)} mW is dissipated as heat.`,
      };
    }
    case "voltage-divider": {
      const vin = num("vin");
      const r1 = num("r1");
      const r2 = num("r2");
      if (r1 < 0 || r2 < 0 || r1 + r2 <= 0) return { valid: false, resultText: "", steps: [], explanation: "", error: "R1 + R2 must be > 0." };
      const vout = vin * (r2 / (r1 + r2));
      return {
        valid: true,
        resultText: `Vout = ${vout.toFixed(4)} V`,
        steps: [`Vout = ${vin} × (${r2} / (${r1} + ${r2})) = ${vout.toFixed(4)} V`],
        explanation: `The divider outputs ${((r2 / (r1 + r2)) * 100).toFixed(1)}% of ${vin} V, giving ${vout.toFixed(4)} V.`,
      };
    }
    case "rc-filter": {
      const r = num("r");
      const cF = num("cPf") * 1e-12;
      if (r <= 0 || cF <= 0) return { valid: false, resultText: "", steps: [], explanation: "", error: "R and C must be > 0." };
      const tauNs = r * cF * 1e9;
      const fcMhz = 1 / (2 * Math.PI * r * cF * 1e6);
      return {
        valid: true,
        resultText: `τ = ${tauNs.toFixed(4)} ns | fc = ${fcMhz >= 1 ? fcMhz.toFixed(4) + " MHz" : (fcMhz * 1e6).toFixed(2) + " Hz"}`,
        steps: [`τ = ${r} × ${cF.toExponential(2)} = ${tauNs.toFixed(4)} ns`, `fc = 1 / (2πRC) = ${(fcMhz * 1e6).toFixed(2)} Hz`],
        explanation: `Signals reach 63.2% in ${tauNs.toFixed(3)} ns and 50% digital threshold in ~${(0.69 * tauNs).toFixed(3)} ns.`,
      };
    }
    case "cmos-power": {
      const alpha = num("alpha");
      const cF = num("cFf") * 1e-15;
      const vdd = num("vdd");
      const fHz = num("freqMhz") * 1e6;
      if (alpha < 0 || cF < 0 || vdd <= 0 || fHz < 0) return { valid: false, resultText: "", steps: [], explanation: "", error: "Check positive inputs." };
      const pUw = alpha * cF * vdd * vdd * fHz * 1e6;
      const eFj = 0.5 * cF * vdd * vdd * 1e15;
      return {
        valid: true,
        resultText: `P_dyn = ${pUw.toFixed(3)} μW | E_switch = ${eFj.toFixed(3)} fJ`,
        steps: [`P = ${alpha} × ${cF.toExponential(2)} × ${vdd}² × ${fHz.toExponential(2)} = ${pUw.toFixed(3)} μW`],
        explanation: `Switching at ${num("freqMhz")} MHz at ${vdd} V consumes ${pUw.toFixed(3)} μW dynamically.`,
      };
    }
    default:
      return { valid: false, resultText: "", steps: [], explanation: "", error: "Unsupported compute key." };
  }
}
