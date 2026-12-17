export interface CmosInput {
  vddV: number;
  vthNmosV: number;
  vthPmosAbsV: number;
  vgsV: number;
  vdsV: number;
  kPrimeUaPerV2: number;
  widthOverLength: number;
  cLoadFf: number;
  rOnOhm: number;
  freqMHz: number;
  alphaActivity: number;
  iLeakageNa: number;
  iShortCircuitMa: number;
}

export interface CmosResult {
  valid: boolean;
  error?: string;
  mosfetRegion: "Cutoff" | "Linear (Triode)" | "Saturation";
  drainCurrentMa: number;
  dynamicPowerMw: number;
  staticLeakagePowerUw: number;
  shortCircuitPowerMw: number;
  totalPowerMw: number;
  rcPropagationDelayPs: number;
  switchingEnergyFj: number;
  noiseMarginHighV: number;
  noiseMarginLowV: number;
  modelDisclaimer: string;
}

/**
 * Educational Level-1 Square-Law MOSFET + Elmore RC + Dynamic/Leakage CMOS Power Model.
 */
export function analyzeCmos(input: CmosInput): CmosResult {
  if (input.vddV <= 0 || input.cLoadFf < 0 || input.rOnOhm <= 0 || input.freqMHz < 0) {
    return {
      valid: false,
      error: "VDD and R_on must be > 0; capacitance and frequency must be >= 0.",
      mosfetRegion: "Cutoff",
      drainCurrentMa: 0,
      dynamicPowerMw: 0,
      staticLeakagePowerUw: 0,
      shortCircuitPowerMw: 0,
      totalPowerMw: 0,
      rcPropagationDelayPs: 0,
      switchingEnergyFj: 0,
      noiseMarginHighV: 0,
      noiseMarginLowV: 0,
      modelDisclaimer: "",
    };
  }

  const k = (input.kPrimeUaPerV2 * 1e-6) * input.widthOverLength;
  const vov = input.vgsV - input.vthNmosV;
  let mosfetRegion: "Cutoff" | "Linear (Triode)" | "Saturation" = "Cutoff";
  let idA = 0;

  if (input.vgsV <= input.vthNmosV) {
    mosfetRegion = "Cutoff";
    idA = 0;
  } else if (input.vdsV < vov) {
    mosfetRegion = "Linear (Triode)";
    idA = k * (vov * input.vdsV - 0.5 * input.vdsV * input.vdsV);
  } else {
    mosfetRegion = "Saturation";
    idA = 0.5 * k * vov * vov;
  }

  const cLoadF = input.cLoadFf * 1e-15;
  const freqHz = input.freqMHz * 1e6;

  // P_dyn = alpha * C_L * V_DD^2 * f
  const pDynW = input.alphaActivity * cLoadF * input.vddV * input.vddV * freqHz;
  // P_static = V_DD * I_leak
  const pStatW = input.vddV * (input.iLeakageNa * 1e-9);
  // Simplified short-circuit estimate
  const pScW = input.alphaActivity * input.vddV * (input.iShortCircuitMa * 1e-3) * 0.05;
  const totalW = pDynW + pStatW + pScW;

  // Elmore first-order 50% propagation delay: t_pd ≈ 0.69 * R_on * C_L
  const rcDelayPs = 0.69 * input.rOnOhm * cLoadF * 1e12;
  const switchingEnergyFj = 0.5 * cLoadF * input.vddV * input.vddV * 1e15;

  // Idealized symmetric CMOS inverter noise margins approximation
  const nmL = Math.max(0, input.vthNmosV + 0.1 * input.vddV);
  const nmH = Math.max(0, input.vthPmosAbsV + 0.1 * input.vddV);

  return {
    valid: true,
    mosfetRegion,
    drainCurrentMa: idA * 1e3,
    dynamicPowerMw: pDynW * 1e3,
    staticLeakagePowerUw: pStatW * 1e6,
    shortCircuitPowerMw: pScW * 1e3,
    totalPowerMw: totalW * 1e3,
    rcPropagationDelayPs: rcDelayPs,
    switchingEnergyFj,
    noiseMarginHighV: nmH,
    noiseMarginLowV: nmL,
    modelDisclaimer:
      "Educational Square-Law (Shichman-Hodges) + 0.69·RC model. Real FinFET/GAA transistors require BSIM-CMG SPICE models for velocity saturation, DIBL, and subthreshold effects.",
  };
}
