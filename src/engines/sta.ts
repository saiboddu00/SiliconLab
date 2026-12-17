export interface StaPathInput {
  clockPeriodNs: number;
  launchLatencyNs: number;
  captureLatencyNs: number;
  tClkToQNs: number;
  tCombMaxNs: number;
  tCombMinNs: number;
  tSetupNs: number;
  tHoldNs: number;
  uncertaintySetupNs: number;
  uncertaintyHoldNs: number;
  derateEarly: number; // e.g. 0.95 for OCV
  derateLate: number;  // e.g. 1.05 for OCV
  cpprCreditNs: number;
  recoveryTimeNs: number;
  removalTimeNs: number;
  minPulseWidthRequiredNs: number;
  dutyCyclePct: number;
}

export interface StaAnalysisResult {
  valid: boolean;
  error?: string;
  setupArrivalTimeNs: number;
  setupRequiredTimeNs: number;
  setupSlackNs: number;
  setupPass: boolean;
  holdArrivalTimeNs: number;
  holdRequiredTimeNs: number;
  holdSlackNs: number;
  holdPass: boolean;
  clockSkewNs: number;
  minPeriodNs: number;
  maxFrequencyMHz: number;
  recoverySlackNs: number;
  removalSlackNs: number;
  minPulseWidthActualNs: number;
  minPulseWidthSlackNs: number;
  wnsNs: number;
  tnsNs: number;
  fixSuggestions: string[];
  educationalNote: string;
}

/**
 * Educational Single-Cycle Register-to-Register STA Calculator.
 * Explicitly separates textbook/educational OCV-adjusted equations from full OpenSTA Liberty sign-off.
 */
export function analyzeStaPath(input: StaPathInput): StaAnalysisResult {
  if (input.clockPeriodNs <= 0) {
    return emptySta("Clock period must be greater than 0 ns.");
  }
  if (input.dutyCyclePct <= 0 || input.dutyCyclePct >= 100) {
    return emptySta("Duty cycle must be between 0% and 100%.");
  }

  const derateLate = input.derateLate > 0 ? input.derateLate : 1;
  const derateEarly = input.derateEarly > 0 ? input.derateEarly : 1;

  // Setup (Late Launch data vs Early Capture clock)
  const launchClockLate = input.launchLatencyNs * derateLate;
  const dataPathMax = (input.tClkToQNs + input.tCombMaxNs) * derateLate;
  const setupArrivalTimeNs = launchClockLate + dataPathMax;

  const captureClockEarly = input.captureLatencyNs * derateEarly;
  const setupRequiredTimeNs =
    input.clockPeriodNs +
    captureClockEarly -
    input.tSetupNs -
    input.uncertaintySetupNs +
    input.cpprCreditNs;

  const setupSlackNs = setupRequiredTimeNs - setupArrivalTimeNs;
  const setupPass = setupSlackNs >= 0;

  // Hold (Early Launch data vs Late Capture clock)
  const launchClockEarly = input.launchLatencyNs * derateEarly;
  const dataPathMin = (input.tClkToQNs + input.tCombMinNs) * derateEarly;
  const holdArrivalTimeNs = launchClockEarly + dataPathMin;

  const captureClockLate = input.captureLatencyNs * derateLate;
  const holdRequiredTimeNs =
    captureClockLate + input.tHoldNs + input.uncertaintyHoldNs - input.cpprCreditNs;

  const holdSlackNs = holdArrivalTimeNs - holdRequiredTimeNs;
  const holdPass = holdSlackNs >= 0;

  const clockSkewNs = input.captureLatencyNs - input.launchLatencyNs;

  // Minimum feasible clock period ignoring hold
  const minPeriodNs = Math.max(
    0.01,
    setupArrivalTimeNs - captureClockEarly + input.tSetupNs + input.uncertaintySetupNs - input.cpprCreditNs
  );
  const maxFrequencyMHz = 1000 / minPeriodNs;

  // Recovery & Removal (async reset/preset check simplified against same launch/capture model)
  const recoverySlackNs = setupRequiredTimeNs - (launchClockLate + input.tCombMaxNs * derateLate + input.recoveryTimeNs - input.tSetupNs);
  const removalSlackNs = holdArrivalTimeNs - (captureClockLate + input.removalTimeNs + input.uncertaintyHoldNs);

  // Minimum pulse width check
  const highWidth = input.clockPeriodNs * (input.dutyCyclePct / 100);
  const lowWidth = input.clockPeriodNs * ((100 - input.dutyCyclePct) / 100);
  const minPulseWidthActualNs = Math.min(highWidth, lowWidth);
  const minPulseWidthSlackNs = minPulseWidthActualNs - input.minPulseWidthRequiredNs;

  const slacks = [setupSlackNs, holdSlackNs, minPulseWidthSlackNs];
  const negativeSlacks = slacks.filter((s) => s < 0);
  const wnsNs = negativeSlacks.length > 0 ? Math.min(...negativeSlacks) : Math.min(...slacks);
  const tnsNs = negativeSlacks.reduce((sum, s) => sum + s, 0);

  const fixSuggestions: string[] = [];
  if (!setupPass) {
    fixSuggestions.push(
      `Setup violation (${setupSlackNs.toFixed(3)} ns): Reduce combinational delay (${input.tCombMaxNs} ns) by pipelining/gate sizing, increase clock period above ${minPeriodNs.toFixed(3)} ns, or use useful positive clock skew.`
    );
  }
  if (!holdPass) {
    fixSuggestions.push(
      `Hold violation (${holdSlackNs.toFixed(3)} ns): Insert delay buffers in the data path (${input.tCombMinNs} ns is too fast) or reduce capture clock skew/uncertainty.`
    );
  }
  if (minPulseWidthSlackNs < 0) {
    fixSuggestions.push(
      `Minimum pulse width violation (${minPulseWidthSlackNs.toFixed(3)} ns): Clock duty cycle or period produces a pulse narrower than ${input.minPulseWidthRequiredNs} ns.`
    );
  }
  if (fixSuggestions.length === 0) {
    fixSuggestions.push("All timing checks pass! You can test tighter clock periods or PVT derating to observe margins.");
  }

  return {
    valid: true,
    setupArrivalTimeNs,
    setupRequiredTimeNs,
    setupSlackNs,
    setupPass,
    holdArrivalTimeNs,
    holdRequiredTimeNs,
    holdSlackNs,
    holdPass,
    clockSkewNs,
    minPeriodNs,
    maxFrequencyMHz,
    recoverySlackNs,
    removalSlackNs,
    minPulseWidthActualNs,
    minPulseWidthSlackNs,
    wnsNs,
    tnsNs,
    fixSuggestions,
    educationalNote:
      "Educational path-based model: Sign-off tools (OpenSTA / PrimeTime) compute non-linear Liberty NLDM/CCS cell & net delays with slew propagation and graph-based CPPR.",
  };
}

function emptySta(error: string): StaAnalysisResult {
  return {
    valid: false,
    error,
    setupArrivalTimeNs: 0,
    setupRequiredTimeNs: 0,
    setupSlackNs: 0,
    setupPass: false,
    holdArrivalTimeNs: 0,
    holdRequiredTimeNs: 0,
    holdSlackNs: 0,
    holdPass: false,
    clockSkewNs: 0,
    minPeriodNs: 0,
    maxFrequencyMHz: 0,
    recoverySlackNs: 0,
    removalSlackNs: 0,
    minPulseWidthActualNs: 0,
    minPulseWidthSlackNs: 0,
    wnsNs: 0,
    tnsNs: 0,
    fixSuggestions: [],
    educationalNote: "",
  };
}
