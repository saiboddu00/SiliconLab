export type UnitCategory =
  | "time"
  | "frequency"
  | "voltage"
  | "current"
  | "resistance"
  | "capacitance"
  | "inductance"
  | "power"
  | "energy"
  | "temperature"
  | "length"
  | "area"
  | "dataStorage"
  | "dataRate";

export interface UnitDefinition {
  id: string;
  label: string;
  symbol: string;
  /** Factor relative to category base unit (e.g. second, Hz, Volt). Temperature uses special formulas. */
  toBaseFactor: number;
  siPrefix?: string;
}

export interface SIPrefixInfo {
  prefix: string;
  symbol: string;
  exponent: number;
  multiplier: number;
  beginnerExample: string;
  vlsiExample: string;
}

export const SI_PREFIXES: SIPrefixInfo[] = [
  {
    prefix: "femto",
    symbol: "f",
    exponent: -15,
    multiplier: 1e-15,
    beginnerExample: "One quadrillionth (0.000000000000001) of a unit.",
    vlsiExample: "1 fF (femtofarad) is the gate capacitance of a tiny nanometer MOSFET.",
  },
  {
    prefix: "pico",
    symbol: "p",
    exponent: -12,
    multiplier: 1e-12,
    beginnerExample: "One trillionth of a unit. Light travels just 0.3 mm in 1 picosecond.",
    vlsiExample: "Modern chip logic gate delays are 10–50 ps (picoseconds).",
  },
  {
    prefix: "nano",
    symbol: "n",
    exponent: -9,
    multiplier: 1e-9,
    beginnerExample: "One billionth of a unit. Fingernails grow about 1 nanometer per second!",
    vlsiExample: "A 1 GHz processor clock period is 1 ns; transistor nodes are 5 nm, 3 nm.",
  },
  {
    prefix: "micro",
    symbol: "μ",
    exponent: -6,
    multiplier: 1e-6,
    beginnerExample: "One millionth of a unit. A human hair is ~70 micrometers wide.",
    vlsiExample: "Microcontroller clock periods (~1 μs) and chip block dimensions.",
  },
  {
    prefix: "milli",
    symbol: "m",
    exponent: -3,
    multiplier: 1e-3,
    beginnerExample: "One thousandth of a unit (1/1000). A millimeter is 1/1000 of a meter.",
    vlsiExample: "Core supply voltages like 800 mV (0.8 V) and chip die sizes in mm.",
  },
  {
    prefix: "base",
    symbol: "",
    exponent: 0,
    multiplier: 1,
    beginnerExample: "The standard unit with no prefix (1 second, 1 volt, 1 hertz).",
    vlsiExample: "1 V I/O reference or 1 Hz base signal.",
  },
  {
    prefix: "kilo",
    symbol: "k",
    exponent: 3,
    multiplier: 1e3,
    beginnerExample: "One thousand (1,000) units. 1 km = 1,000 meters.",
    vlsiExample: "1 kΩ pull-up resistor or 32 kHz real-time clock.",
  },
  {
    prefix: "mega",
    symbol: "M",
    exponent: 6,
    multiplier: 1e6,
    beginnerExample: "One million (1,000,000) units.",
    vlsiExample: "100 MHz – 500 MHz FPGA and SoC peripheral clocks.",
  },
  {
    prefix: "giga",
    symbol: "G",
    exponent: 9,
    multiplier: 1e9,
    beginnerExample: "One billion (1,000,000,000) units.",
    vlsiExample: "3.5 GHz CPU clock or 16 Gbps high-speed SerDes.",
  },
  {
    prefix: "tera",
    symbol: "T",
    exponent: 12,
    multiplier: 1e12,
    beginnerExample: "One trillion (1,000,000,000,000) units.",
    vlsiExample: "Terabit/s AI interconnect bandwidth and Terahertz optical signals.",
  },
];

export const UNIT_CATEGORIES: Record<
  UnitCategory,
  {
    label: string;
    baseUnit: string;
    beginnerHint: string;
    units: UnitDefinition[];
  }
> = {
  time: {
    label: "Time",
    baseUnit: "s",
    beginnerHint: "How long an event takes. Computers run in nanoseconds (billionths of a second).",
    units: [
      { id: "fs", label: "Femtoseconds", symbol: "fs", toBaseFactor: 1e-15, siPrefix: "f" },
      { id: "ps", label: "Picoseconds", symbol: "ps", toBaseFactor: 1e-12, siPrefix: "p" },
      { id: "ns", label: "Nanoseconds", symbol: "ns", toBaseFactor: 1e-9, siPrefix: "n" },
      { id: "us", label: "Microseconds", symbol: "μs", toBaseFactor: 1e-6, siPrefix: "μ" },
      { id: "ms", label: "Milliseconds", symbol: "ms", toBaseFactor: 1e-3, siPrefix: "m" },
      { id: "s", label: "Seconds", symbol: "s", toBaseFactor: 1 },
      { id: "min", label: "Minutes", symbol: "min", toBaseFactor: 60 },
      { id: "hr", label: "Hours", symbol: "hr", toBaseFactor: 3600 },
    ],
  },
  frequency: {
    label: "Frequency",
    baseUnit: "Hz",
    beginnerHint: "How many times a signal repeats every second (cycles per second).",
    units: [
      { id: "Hz", label: "Hertz", symbol: "Hz", toBaseFactor: 1 },
      { id: "kHz", label: "Kilohertz", symbol: "kHz", toBaseFactor: 1e3, siPrefix: "k" },
      { id: "MHz", label: "Megahertz", symbol: "MHz", toBaseFactor: 1e6, siPrefix: "M" },
      { id: "GHz", label: "Gigahertz", symbol: "GHz", toBaseFactor: 1e9, siPrefix: "G" },
      { id: "THz", label: "Terahertz", symbol: "THz", toBaseFactor: 1e12, siPrefix: "T" },
    ],
  },
  voltage: {
    label: "Voltage",
    baseUnit: "V",
    beginnerHint: "Electrical push (pressure) that moves electrons through a wire.",
    units: [
      { id: "uV", label: "Microvolts", symbol: "μV", toBaseFactor: 1e-6, siPrefix: "μ" },
      { id: "mV", label: "Millivolts", symbol: "mV", toBaseFactor: 1e-3, siPrefix: "m" },
      { id: "V", label: "Volts", symbol: "V", toBaseFactor: 1 },
      { id: "kV", label: "Kilovolts", symbol: "kV", toBaseFactor: 1e3, siPrefix: "k" },
    ],
  },
  current: {
    label: "Current",
    baseUnit: "A",
    beginnerHint: "Amount of electrical charge flowing past a point each second.",
    units: [
      { id: "pA", label: "Picoamperes", symbol: "pA", toBaseFactor: 1e-12, siPrefix: "p" },
      { id: "nA", label: "Nanoamperes", symbol: "nA", toBaseFactor: 1e-9, siPrefix: "n" },
      { id: "uA", label: "Microamperes", symbol: "μA", toBaseFactor: 1e-6, siPrefix: "μ" },
      { id: "mA", label: "Milliamperes", symbol: "mA", toBaseFactor: 1e-3, siPrefix: "m" },
      { id: "A", label: "Amperes", symbol: "A", toBaseFactor: 1 },
    ],
  },
  resistance: {
    label: "Resistance",
    baseUnit: "Ω",
    beginnerHint: "How strongly a material opposes electric current flow.",
    units: [
      { id: "mOhm", label: "Milliohms", symbol: "mΩ", toBaseFactor: 1e-3, siPrefix: "m" },
      { id: "Ohm", label: "Ohms", symbol: "Ω", toBaseFactor: 1 },
      { id: "kOhm", label: "Kilohms", symbol: "kΩ", toBaseFactor: 1e3, siPrefix: "k" },
      { id: "MOhm", label: "Megohms", symbol: "MΩ", toBaseFactor: 1e6, siPrefix: "M" },
    ],
  },
  capacitance: {
    label: "Capacitance",
    baseUnit: "F",
    beginnerHint: "Ability to store electrical charge — like a tiny rechargeable bucket.",
    units: [
      { id: "fF", label: "Femtofarads", symbol: "fF", toBaseFactor: 1e-15, siPrefix: "f" },
      { id: "pF", label: "Picofarads", symbol: "pF", toBaseFactor: 1e-12, siPrefix: "p" },
      { id: "nF", label: "Nanofarads", symbol: "nF", toBaseFactor: 1e-9, siPrefix: "n" },
      { id: "uF", label: "Microfarads", symbol: "μF", toBaseFactor: 1e-6, siPrefix: "μ" },
      { id: "mF", label: "Millifarads", symbol: "mF", toBaseFactor: 1e-3, siPrefix: "m" },
      { id: "F", label: "Farads", symbol: "F", toBaseFactor: 1 },
    ],
  },
  inductance: {
    label: "Inductance",
    baseUnit: "H",
    beginnerHint: "Property of a coil or wire that opposes sudden changes in current.",
    units: [
      { id: "pH", label: "Picohenries", symbol: "pH", toBaseFactor: 1e-12, siPrefix: "p" },
      { id: "nH", label: "Nanohenries", symbol: "nH", toBaseFactor: 1e-9, siPrefix: "n" },
      { id: "uH", label: "Microhenries", symbol: "μH", toBaseFactor: 1e-6, siPrefix: "μ" },
      { id: "mH", label: "Millihenries", symbol: "mH", toBaseFactor: 1e-3, siPrefix: "m" },
      { id: "H", label: "Henries", symbol: "H", toBaseFactor: 1 },
    ],
  },
  power: {
    label: "Power",
    baseUnit: "W",
    beginnerHint: "Rate at which electrical energy is used or turned into heat.",
    units: [
      { id: "nW", label: "Nanowatts", symbol: "nW", toBaseFactor: 1e-9, siPrefix: "n" },
      { id: "uW", label: "Microwatts", symbol: "μW", toBaseFactor: 1e-6, siPrefix: "μ" },
      { id: "mW", label: "Milliwatts", symbol: "mW", toBaseFactor: 1e-3, siPrefix: "m" },
      { id: "W", label: "Watts", symbol: "W", toBaseFactor: 1 },
      { id: "kW", label: "Kilowatts", symbol: "kW", toBaseFactor: 1e3, siPrefix: "k" },
    ],
  },
  energy: {
    label: "Energy",
    baseUnit: "J",
    beginnerHint: "Total work done or electrical energy consumed over time.",
    units: [
      { id: "fJ", label: "Femtojoules", symbol: "fJ", toBaseFactor: 1e-15, siPrefix: "f" },
      { id: "pJ", label: "Picojoules", symbol: "pJ", toBaseFactor: 1e-12, siPrefix: "p" },
      { id: "nJ", label: "Nanojoules", symbol: "nJ", toBaseFactor: 1e-9, siPrefix: "n" },
      { id: "uJ", label: "Microjoules", symbol: "μJ", toBaseFactor: 1e-6, siPrefix: "μ" },
      { id: "mJ", label: "Millijoules", symbol: "mJ", toBaseFactor: 1e-3, siPrefix: "m" },
      { id: "J", label: "Joules", symbol: "J", toBaseFactor: 1 },
      { id: "Wh", label: "Watt-hours", symbol: "Wh", toBaseFactor: 3600 },
      { id: "kWh", label: "Kilowatt-hours", symbol: "kWh", toBaseFactor: 3.6e6 },
    ],
  },
  temperature: {
    label: "Temperature",
    baseUnit: "K",
    beginnerHint: "Chips heat up during switching; PVT analysis checks -40°C to +125°C.",
    units: [
      { id: "C", label: "Celsius", symbol: "°C", toBaseFactor: 1 },
      { id: "F", label: "Fahrenheit", symbol: "°F", toBaseFactor: 1 },
      { id: "K", label: "Kelvin", symbol: "K", toBaseFactor: 1 },
    ],
  },
  length: {
    label: "Length",
    baseUnit: "m",
    beginnerHint: "Physical size — transistors are measured in nanometers (nm).",
    units: [
      { id: "A", label: "Angstroms", symbol: "Å", toBaseFactor: 1e-10 },
      { id: "nm", label: "Nanometers", symbol: "nm", toBaseFactor: 1e-9, siPrefix: "n" },
      { id: "um", label: "Micrometers", symbol: "μm", toBaseFactor: 1e-6, siPrefix: "μ" },
      { id: "mm", label: "Millimeters", symbol: "mm", toBaseFactor: 1e-3, siPrefix: "m" },
      { id: "cm", label: "Centimeters", symbol: "cm", toBaseFactor: 1e-2 },
      { id: "m", label: "Meters", symbol: "m", toBaseFactor: 1 },
    ],
  },
  area: {
    label: "Area",
    baseUnit: "m²",
    beginnerHint: "Chip die size and standard cell footprint area (often in μm² or mm²).",
    units: [
      { id: "nm2", label: "Square Nanometers", symbol: "nm²", toBaseFactor: 1e-18 },
      { id: "um2", label: "Square Micrometers", symbol: "μm²", toBaseFactor: 1e-12 },
      { id: "mm2", label: "Square Millimeters", symbol: "mm²", toBaseFactor: 1e-6 },
      { id: "cm2", label: "Square Centimeters", symbol: "cm²", toBaseFactor: 1e-4 },
      { id: "m2", label: "Square Meters", symbol: "m²", toBaseFactor: 1 },
    ],
  },
  dataStorage: {
    label: "Data Storage",
    baseUnit: "bit",
    beginnerHint: "Digital information size: 1 byte = 8 bits.",
    units: [
      { id: "bit", label: "Bits", symbol: "b", toBaseFactor: 1 },
      { id: "B", label: "Bytes", symbol: "B", toBaseFactor: 8 },
      { id: "KB", label: "Kilobytes (10³ B)", symbol: "KB", toBaseFactor: 8e3 },
      { id: "KiB", label: "Kibibytes (2¹⁰ B)", symbol: "KiB", toBaseFactor: 8 * 1024 },
      { id: "MB", label: "Megabytes (10⁶ B)", symbol: "MB", toBaseFactor: 8e6 },
      { id: "MiB", label: "Mebibytes (2²⁰ B)", symbol: "MiB", toBaseFactor: 8 * 1024 * 1024 },
      { id: "GB", label: "Gigabytes (10⁹ B)", symbol: "GB", toBaseFactor: 8e9 },
      { id: "TB", label: "Terabytes (10¹² B)", symbol: "TB", toBaseFactor: 8e12 },
    ],
  },
  dataRate: {
    label: "Data Transfer Rate",
    baseUnit: "bps",
    beginnerHint: "How many bits travel through a bus or serial link every second.",
    units: [
      { id: "bps", label: "Bits/sec", symbol: "bps", toBaseFactor: 1 },
      { id: "kbps", label: "Kilobits/sec", symbol: "kbps", toBaseFactor: 1e3 },
      { id: "Mbps", label: "Megabits/sec", symbol: "Mbps", toBaseFactor: 1e6 },
      { id: "Gbps", label: "Gigabits/sec", symbol: "Gbps", toBaseFactor: 1e9 },
      { id: "Tbps", label: "Terabits/sec", symbol: "Tbps", toBaseFactor: 1e12 },
      { id: "MBps", label: "Megabytes/sec", symbol: "MB/s", toBaseFactor: 8e6 },
      { id: "GBps", label: "Gigabytes/sec", symbol: "GB/s", toBaseFactor: 8e9 },
    ],
  },
};

export interface ConversionResult {
  valid: boolean;
  value: number;
  baseValue: number;
  formulaText: string;
  steps: string[];
  error?: string;
}

export function convertUnit(
  category: UnitCategory,
  value: number,
  fromUnitId: string,
  toUnitId: string
): ConversionResult {
  if (!Number.isFinite(value)) {
    return { valid: false, value: 0, baseValue: 0, formulaText: "", steps: [], error: "Enter a finite numeric value." };
  }

  const cat = UNIT_CATEGORIES[category];
  const fromU = cat.units.find((u) => u.id === fromUnitId);
  const toU = cat.units.find((u) => u.id === toUnitId);

  if (!fromU || !toU) {
    return { valid: false, value: 0, baseValue: 0, formulaText: "", steps: [], error: "Unsupported unit selected." };
  }

  if (category === "temperature") {
    let kelvin = value;
    if (fromUnitId === "C") kelvin = value + 273.15;
    else if (fromUnitId === "F") kelvin = (value - 32) * (5 / 9) + 273.15;
    if (kelvin < 0) {
      return {
        valid: false,
        value: 0,
        baseValue: kelvin,
        formulaText: "",
        steps: [],
        error: "Temperature cannot be below absolute zero (0 K / -273.15 °C).",
      };
    }
    let out = kelvin;
    if (toUnitId === "C") out = kelvin - 273.15;
    else if (toUnitId === "F") out = (kelvin - 273.15) * (9 / 5) + 32;
    return {
      valid: true,
      value: out,
      baseValue: kelvin,
      formulaText: `${value} ${fromU.symbol} → ${kelvin.toFixed(2)} K → ${out.toFixed(4)} ${toU.symbol}`,
      steps: [
        `Step 1: Convert ${value} ${fromU.symbol} to Kelvin: ${kelvin.toFixed(4)} K.`,
        `Step 2: Convert ${kelvin.toFixed(4)} K to ${toU.label}: ${out.toFixed(4)} ${toU.symbol}.`,
      ],
    };
  }

  const rawBase = value * fromU.toBaseFactor;
  const baseValue = rawBase === 0 ? 0 : Number(rawBase.toPrecision(12));
  const rawResult = rawBase / toU.toBaseFactor;
  const resultValue = rawResult === 0 ? 0 : Number(rawResult.toPrecision(12));
  const ratio = Number((fromU.toBaseFactor / toU.toBaseFactor).toPrecision(12));

  return {
    valid: true,
    value: resultValue,
    baseValue,
    formulaText: `Value_${toU.symbol} = Value_${fromU.symbol} × (${fromU.toBaseFactor} / ${toU.toBaseFactor})`,
    steps: [
      `Step 1: Convert ${value} ${fromU.symbol} to base unit (${cat.baseUnit}): ${value} × ${fromU.toBaseFactor} = ${baseValue} ${cat.baseUnit}.`,
      `Step 2: Convert base unit to ${toU.symbol}: ${baseValue} / ${toU.toBaseFactor} = ${resultValue} ${toU.symbol} (scale factor × ${ratio}).`,
    ],
  };
}
