export interface PhysicalDesignInput {
  stdCellAreaUm2: number;
  macroAreaUm2: number;
  targetUtilizationPct: number;
  aspectRatioHtoW: number;
  ioRingMarginUm: number;
  wireLengthUm: number;
  rPerUmOhm: number;
  cPerUmFf: number;
  totalPowerMw: number;
  supplyVoltageV: number;
  pdnResistanceOhm: number;
  metalWidthUm: number;
  metalThicknessUm: number;
  numGates: number;
  avgBufferSpacingUm: number;
}

export interface PhysicalDesignResult {
  valid: boolean;
  error?: string;
  coreAreaUm2: number;
  coreWidthUm: number;
  coreHeightUm: number;
  dieWidthUm: number;
  dieHeightUm: number;
  dieAreaUm2: number;
  wireResistanceOhm: number;
  wireCapacitanceFf: number;
  elmoreWireDelayPs: number;
  powerDensityMwPerMm2: number;
  avgCurrentMa: number;
  irDropMv: number;
  currentDensityMaPerUm2: number;
  emRiskLevel: "Low" | "Moderate" | "High (Check EM Rules)";
  estimatedRepeaters: number;
  estimatedClockBuffers: number;
  estimatedCongestionPct: number;
  disclaimer: string;
}

export function analyzePhysicalDesign(input: PhysicalDesignInput): PhysicalDesignResult {
  if (
    input.stdCellAreaUm2 < 0 ||
    input.macroAreaUm2 < 0 ||
    input.targetUtilizationPct <= 0 ||
    input.targetUtilizationPct > 100 ||
    input.aspectRatioHtoW <= 0 ||
    input.supplyVoltageV <= 0 ||
    input.metalWidthUm <= 0 ||
    input.metalThicknessUm <= 0
  ) {
    return {
      valid: false,
      error: "Utilization must be (0, 100]%, aspect ratio > 0, VDD > 0, and metal dimensions > 0.",
      coreAreaUm2: 0,
      coreWidthUm: 0,
      coreHeightUm: 0,
      dieWidthUm: 0,
      dieHeightUm: 0,
      dieAreaUm2: 0,
      wireResistanceOhm: 0,
      wireCapacitanceFf: 0,
      elmoreWireDelayPs: 0,
      powerDensityMwPerMm2: 0,
      avgCurrentMa: 0,
      irDropMv: 0,
      currentDensityMaPerUm2: 0,
      emRiskLevel: "Low",
      estimatedRepeaters: 0,
      estimatedClockBuffers: 0,
      estimatedCongestionPct: 0,
      disclaimer: "",
    };
  }

  const totalPlaceableArea = input.stdCellAreaUm2 + input.macroAreaUm2;
  const coreAreaUm2 = totalPlaceableArea / (input.targetUtilizationPct / 100);
  // CoreHeight / CoreWidth = aspectRatio => Width = sqrt(Area / AR)
  const coreWidthUm = Math.sqrt(coreAreaUm2 / input.aspectRatioHtoW);
  const coreHeightUm = coreWidthUm * input.aspectRatioHtoW;

  const dieWidthUm = coreWidthUm + 2 * Math.max(0, input.ioRingMarginUm);
  const dieHeightUm = coreHeightUm + 2 * Math.max(0, input.ioRingMarginUm);
  const dieAreaUm2 = dieWidthUm * dieHeightUm;

  const wireResistanceOhm = input.wireLengthUm * input.rPerUmOhm;
  const wireCapacitanceFf = input.wireLengthUm * input.cPerUmFf;
  // Distributed RC line Elmore delay = 0.5 * R_wire * C_wire (for lumped 0.5 factor)
  const elmoreWireDelayPs = 0.5 * wireResistanceOhm * (wireCapacitanceFf * 1e-15) * 1e12;

  const dieAreaMm2 = Math.max(1e-6, dieAreaUm2 * 1e-6);
  const powerDensityMwPerMm2 = input.totalPowerMw / dieAreaMm2;

  const avgCurrentMa = input.totalPowerMw / input.supplyVoltageV;
  const irDropMv = avgCurrentMa * input.pdnResistanceOhm;

  const crossSectionUm2 = input.metalWidthUm * input.metalThicknessUm;
  const currentDensityMaPerUm2 = avgCurrentMa / crossSectionUm2;
  const emRiskLevel: "Low" | "Moderate" | "High (Check EM Rules)" =
    currentDensityMaPerUm2 > 5 ? "High (Check EM Rules)" : currentDensityMaPerUm2 > 1.5 ? "Moderate" : "Low";

  const estimatedRepeaters =
    input.avgBufferSpacingUm > 0 ? Math.max(0, Math.floor(input.wireLengthUm / input.avgBufferSpacingUm)) : 0;
  // Rough educational estimate: ~1 clock buffer per ~30 flip-flops (~5% of gates are FFs)
  const estimatedClockBuffers = Math.max(1, Math.ceil((input.numGates * 0.08) / 16));
  const estimatedCongestionPct = Math.min(100, input.targetUtilizationPct * 0.85 + (input.macroAreaUm2 > 0 ? 8 : 0));

  return {
    valid: true,
    coreAreaUm2,
    coreWidthUm,
    coreHeightUm,
    dieWidthUm,
    dieHeightUm,
    dieAreaUm2,
    wireResistanceOhm,
    wireCapacitanceFf,
    elmoreWireDelayPs,
    powerDensityMwPerMm2,
    avgCurrentMa,
    irDropMv,
    currentDensityMaPerUm2,
    emRiskLevel,
    estimatedRepeaters,
    estimatedClockBuffers,
    estimatedCongestionPct,
    disclaimer:
      "First-order educational estimates. Actual sign-off PD metrics require LEF/DEF, foundry RC techfiles, and OpenROAD / Innovus / Voltus runs.",
  };
}
