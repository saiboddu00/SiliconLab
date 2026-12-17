export type FrequencyUnit = "Hz" | "kHz" | "MHz" | "GHz" | "THz";
export type TimeUnit = "fs" | "ps" | "ns" | "us" | "ms" | "s";

export const FREQ_TO_HZ: Record<FrequencyUnit, number> = {
  Hz: 1,
  kHz: 1e3,
  MHz: 1e6,
  GHz: 1e9,
  THz: 1e12,
};

export const TIME_TO_SEC: Record<TimeUnit, number> = {
  fs: 1e-15,
  ps: 1e-12,
  ns: 1e-9,
  us: 1e-6,
  ms: 1e-3,
  s: 1,
};

export interface ClockAnalysisInput {
  mode: "freq-to-period" | "period-to-freq";
  frequencyValue: number;
  frequencyUnit: FrequencyUnit;
  periodValue: number;
  periodUnit: TimeUnit;
  dutyCyclePct: number;
  dividerRatio: number;
  multiplierRatio: number;
  phaseDegrees: number;
  launchLatencyNs: number;
  captureLatencyNs: number;
  jitterNs: number;
  uncertaintyNs: number;
  riseTimeNs: number;
  fallTimeNs: number;
  clockName: string;
  portName: string;
  windowDurationNs: number;
}

export interface ClockAnalysisResult {
  valid: boolean;
  error?: string;
  frequencyHz: number;
  frequencyMHz: number;
  frequencyGHz: number;
  periodSec: number;
  periodNs: number;
  periodPs: number;
  highTimeNs: number;
  lowTimeNs: number;
  dutyCyclePct: number;
  dividedFreqMHz: number;
  dividedPeriodNs: number;
  multipliedFreqMHz: number;
  multipliedPeriodNs: number;
  phaseDelayNs: number;
  clockSkewNs: number;
  effectivePeriodWithJitterNs: number;
  maxTransitionNs: number;
  cyclesInWindow: number;
  sdcCommand: string;
  sdcWordByWord: { token: string; meaning: string }[];
  beginnerStory: string[];
  stepByStep: string[];
}

export function analyzeClock(input: ClockAnalysisInput): ClockAnalysisResult {
  const duty = Number.isFinite(input.dutyCyclePct) ? input.dutyCyclePct : 50;
  if (duty <= 0 || duty >= 100) {
    return emptyClockError("Duty cycle must be strictly between 0% and 100% (e.g. 50%).");
  }

  let frequencyHz = 0;
  let periodSec = 0;

  if (input.mode === "freq-to-period") {
    if (!Number.isFinite(input.frequencyValue) || input.frequencyValue <= 0) {
      return emptyClockError("Frequency must be greater than 0.");
    }
    frequencyHz = input.frequencyValue * FREQ_TO_HZ[input.frequencyUnit];
    periodSec = 1 / frequencyHz;
  } else {
    if (!Number.isFinite(input.periodValue) || input.periodValue <= 0) {
      return emptyClockError("Clock period must be greater than 0.");
    }
    periodSec = input.periodValue * TIME_TO_SEC[input.periodUnit];
    frequencyHz = 1 / periodSec;
  }

  const periodNs = periodSec * 1e9;
  const periodPs = periodSec * 1e12;
  const frequencyMHz = frequencyHz / 1e6;
  const frequencyGHz = frequencyHz / 1e9;

  const highTimeNs = periodNs * (duty / 100);
  const lowTimeNs = periodNs * ((100 - duty) / 100);

  const div = input.dividerRatio > 0 ? input.dividerRatio : 1;
  const mult = input.multiplierRatio > 0 ? input.multiplierRatio : 1;

  const dividedFreqMHz = frequencyMHz / div;
  const dividedPeriodNs = periodNs * div;
  const multipliedFreqMHz = frequencyMHz * mult;
  const multipliedPeriodNs = periodNs / mult;

  const phaseDelayNs = (input.phaseDegrees / 360) * periodNs;
  const clockSkewNs = input.captureLatencyNs - input.launchLatencyNs;
  const effectivePeriodWithJitterNs = Math.max(0, periodNs - Math.abs(input.jitterNs));
  const maxTransitionNs = Math.max(input.riseTimeNs, input.fallTimeNs);
  const cyclesInWindow = input.windowDurationNs > 0 ? input.windowDurationNs / periodNs : 0;

  const cleanName = (input.clockName || "clk").replace(/[^a-zA-Z0-9_]/g, "_");
  const cleanPort = (input.portName || "clk").replace(/[^a-zA-Z0-9_\[\]]/g, "_");
  const sdcPeriodStr = Number(periodNs.toFixed(4)).toString();
  const waveformStr =
    Math.abs(duty - 50) < 1e-6
      ? ""
      : ` -waveform {0 ${Number(highTimeNs.toFixed(4)).toString()}}`;
  const sdcCommand = `create_clock -name ${cleanName} -period ${sdcPeriodStr}${waveformStr} [get_ports ${cleanPort}]`;

  const sdcWordByWord = [
    { token: "create_clock", meaning: "SDC command that defines an ideal primary clock constraint for timing analysis." },
    { token: `-name ${cleanName}`, meaning: `Assigns the logical clock label '${cleanName}' used by timing reports.` },
    { token: `-period ${sdcPeriodStr}`, meaning: `Sets one full clock cycle duration to ${sdcPeriodStr} ns (= ${Number(frequencyMHz.toFixed(4))} MHz).` },
    ...(waveformStr
      ? [
          {
            token: `-waveform {0 ${Number(highTimeNs.toFixed(4))}}`,
            meaning: `Specifies rising edge at 0 ns and falling edge at ${Number(highTimeNs.toFixed(4))} ns (${duty}% duty cycle).`,
          },
        ]
      : []),
    { token: `[get_ports ${cleanPort}]`, meaning: `Attaches this timing constraint to the chip input port named '${cleanPort}'.` },
  ];

  const cyclesPerSecondFormatted = frequencyHz >= 1e6
    ? Math.round(frequencyHz).toLocaleString("en-US")
    : frequencyHz.toString();

  const beginnerStory = [
    `${Number(frequencyMHz.toFixed(4))} MHz means the clock beats ${cyclesPerSecondFormatted} cycles every single second.`,
    `One complete clock cycle takes ${Number(periodNs.toFixed(4))} ns (${Number(periodPs.toFixed(2))} ps).`,
    `At ${duty}% duty cycle, the signal stays HIGH (logic 1) for ${Number(highTimeNs.toFixed(4))} ns and LOW (logic 0) for ${Number(lowTimeNs.toFixed(4))} ns.`,
  ];

  const stepByStep = [
    `1. Convert frequency to Hz: f = ${frequencyHz.toExponential(4)} Hz.`,
    `2. Calculate period T = 1 / f = 1 / ${frequencyHz.toExponential(4)} = ${periodSec.toExponential(4)} s = ${Number(periodNs.toFixed(6))} ns.`,
    `3. HIGH time = T × (Duty / 100) = ${Number(periodNs.toFixed(4))} × ${duty / 100} = ${Number(highTimeNs.toFixed(4))} ns.`,
    `4. LOW time = T - HIGH = ${Number(periodNs.toFixed(4))} - ${Number(highTimeNs.toFixed(4))} = ${Number(lowTimeNs.toFixed(4))} ns.`,
    `5. Clock skew = Capture latency (${input.captureLatencyNs} ns) - Launch latency (${input.launchLatencyNs} ns) = ${Number(clockSkewNs.toFixed(4))} ns.`,
  ];

  return {
    valid: true,
    frequencyHz,
    frequencyMHz,
    frequencyGHz,
    periodSec,
    periodNs,
    periodPs,
    highTimeNs,
    lowTimeNs,
    dutyCyclePct: duty,
    dividedFreqMHz,
    dividedPeriodNs,
    multipliedFreqMHz,
    multipliedPeriodNs,
    phaseDelayNs,
    clockSkewNs,
    effectivePeriodWithJitterNs,
    maxTransitionNs,
    cyclesInWindow,
    sdcCommand,
    sdcWordByWord,
    beginnerStory,
    stepByStep,
  };
}

function emptyClockError(error: string): ClockAnalysisResult {
  return {
    valid: false,
    error,
    frequencyHz: 0,
    frequencyMHz: 0,
    frequencyGHz: 0,
    periodSec: 0,
    periodNs: 0,
    periodPs: 0,
    highTimeNs: 0,
    lowTimeNs: 0,
    dutyCyclePct: 50,
    dividedFreqMHz: 0,
    dividedPeriodNs: 0,
    multipliedFreqMHz: 0,
    multipliedPeriodNs: 0,
    phaseDelayNs: 0,
    clockSkewNs: 0,
    effectivePeriodWithJitterNs: 0,
    maxTransitionNs: 0,
    cyclesInWindow: 0,
    sdcCommand: "",
    sdcWordByWord: [],
    beginnerStory: [],
    stepByStep: [],
  };
}
