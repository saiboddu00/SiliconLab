export type LearningMode = "beginner" | "intermediate" | "advanced";

export const PLATFORM_COPY = {
  brandTagline: "Zero to VLSI Engineer",
  heroHeadline: "From Zero Knowledge to Silicon Engineering.",
  heroSubtitle:
    "Learn, calculate, code, simulate and understand every stage of semiconductor design in one interactive platform.",
  startFromZero: "Start From Zero",
  exploreCalculators: "Explore Calculators",
  openPlayground: "Open Coding Playground",
  modeBeginner: "Beginner Mode",
  modeIntermediate: "Intermediate Mode",
  modeAdvanced: "Advanced Mode",
  searchPlaceholder: "Search calculators, labs, SDC commands, lessons... (Ctrl+K)",
  assistantTitle: "SiliconLab Learning Assistant",
};

export interface GlossaryItem {
  term: string;
  enBeginner: string;
  enIntermediate: string;
  enAdvanced: string;
}

export const ZERO_KNOWLEDGE_GLOSSARY: GlossaryItem[] = [
  {
    term: "Time & Second",
    enBeginner: "Time measures how long something takes to happen. One second is about the duration of one calm heartbeat.",
    enIntermediate: "Base SI unit of time (s). Digital circuits operate on sub-nanosecond timescales (10⁻⁹ s).",
    enAdvanced: "Timing paths in STA are evaluated in ns or ps as defined by library `time_unit` in `.lib` and `set_units` in SDC.",
  },
  {
    term: "Nanosecond (ns)",
    enBeginner: "A nanosecond is one-billionth of a second! In 1 nanosecond, light travels only 30 centimeters (about one ruler length).",
    enIntermediate: "1 ns = 10⁻⁹ s = 1,000 ps. A 1 GHz clock completes one full cycle every 1 ns.",
    enAdvanced: "Standard cell gate delays are typically 10–60 ps, allowing dozens of logic stages within a 1 ns (1 GHz) clock period.",
  },
  {
    term: "Frequency & Hertz (Hz)",
    enBeginner: "Frequency counts how many times an action repeats in 1 second. If a light blinks 5 times a second, its frequency is 5 Hz.",
    enIntermediate: "f = 1 / T. 500 MHz means 500,000,000 cycles per second, giving period T = 2 ns.",
    enAdvanced: "Maximum operating frequency f_max = 1 / (T_clk_to_q + T_comb_max + T_setup - T_skew + T_uncertainty).",
  },
  {
    term: "Digital Signal (HIGH & LOW)",
    enBeginner: "A digital signal works like a light switch with only two clear states: ON (HIGH / 1, e.g. 1.0 V or 5 V) and OFF (LOW / 0, 0 V).",
    enIntermediate: "Binary voltage levels mapped to logic '1' (VDD) and logic '0' (GND), immune to small electrical noise within noise margins.",
    enAdvanced: "4-state HDL simulation adds X (unknown/contention) and Z (high-impedance/tri-state) alongside 0 and 1.",
  },
  {
    term: "Clock Cycle",
    enBeginner: "A clock cycle is one complete heartbeat of a chip: going from LOW to HIGH and back to LOW before the next beat.",
    enIntermediate: "Measured from one rising edge to the next rising edge (T = T_high + T_low).",
    enAdvanced: "Launch edge launches data from source FF; capture edge samples data at destination FF one period later (default single-cycle path).",
  },
  {
    term: "RTL Synthesis",
    enBeginner: "Synthesis automatically translates human-written Verilog code into a real circuit of standard logic gates and flip-flops.",
    enIntermediate: "Maps RTL constructs (`always`, `+`, `?:`) onto Liberty standard cells (`DFF_X1`, `AND2_X1`, `MUX2_X1`) while optimizing area and delay.",
    enAdvanced: "Executed by Yosys (`proc; opt; fsm; techmap; dfflibmap`) producing gate-level `.v` and JSON netlists.",
  },
  {
    term: "Placement, CTS & Routing",
    enBeginner: "Placement puts logic gates in neat rows like houses; CTS wires the clock evenly to every flip-flop; Routing connects all copper metal wires.",
    enIntermediate: "Standard cells align to site rows (`NangateOpenCellLibrary`), H-tree buffers balance clock skew, and M1/M2/M3 tracks carry signals without shorts.",
    enAdvanced: "Sign-off PnR uses OpenROAD/Innovus with LEF/DEF/SPEF parasitic extraction.",
  },
  {
    term: "GDSII Layout",
    enBeginner: "GDSII is the final microscopic 2D blueprint file sent to a semiconductor factory (foundry) to print real silicon chips.",
    enIntermediate: "Calma GDSII binary stream encoding exact polygons per mask layer (Diffusion, Poly, Metal1/2/3, Vias).",
    enAdvanced: "Binary stream inspected in KLayout/Calibre for DRC/LVS tape-out sign-off.",
  },
];
