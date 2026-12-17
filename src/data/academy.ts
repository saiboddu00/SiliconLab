export interface AcademyQuiz {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AcademyLevel {
  level: number;
  id: string;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  recommendedLabUrl: string;
  beginner: {
    en: string;
    everydayAnalogy: string;
  };
  intermediate: {
    en: string;
    formulaOrCode: string;
  };
  advanced: {
    en: string;
    industryContext: string;
  };
  practicalApplication: string;
  quiz: AcademyQuiz;
}

export const ACADEMY_LEVELS: AcademyLevel[] = [
  {
    level: 0,
    id: "basic-math",
    title: "Basic Mathematics for Silicon",
    subtitle: "Powers of 10, ratios, percentages, and binary counting from zero.",
    estimatedMinutes: 15,
    recommendedLabUrl: "/calculators/math-units",
    beginner: {
      en: "Chips use very big numbers (billions of transistors) and very tiny times (billionths of a second). Scientific notation like 10⁹ simply counts how many zeros follow 1.",
      everydayAnalogy: "Just like 1 km = 1,000 meters so you don't write 1000 m every time, engineers use exponents and prefixes.",
    },
    intermediate: {
      en: "Logarithms base-2 (log₂ N) tell us how many bits are needed to represent N states. Powers of 2 (2⁸ = 256, 2¹⁰ = 1024) govern memory sizes.",
      formulaOrCode: "Bits = ceil(log2(States)) | 2^10 = 1024 | 1/f = T",
    },
    advanced: {
      en: "Decibel scaling (10·log₁₀ for power, 20·log₁₀ for voltage) and matrix RC network equations underpin high-speed SerDes and timing sign-off.",
      industryContext: "Used daily in bus width sizing, PLL divider ratios, and ADC SNR calculations.",
    },
    practicalApplication: "Sizing an address bus: 1,024 memory locations require log₂(1024) = 10 address wires.",
    quiz: {
      question: "How many distinct numbers can 4 binary bits represent?",
      options: ["8", "16", "32", "4"],
      correctIndex: 1,
      explanation: "2⁴ = 16 states (from 0000 to 1111, i.e., 0 to 15).",
    },
  },
  {
    level: 1,
    id: "engineering-units",
    title: "Engineering Units & SI Prefixes",
    subtitle: "Femto to Tera: nanoseconds, picoseconds, megahertz, gigahertz.",
    estimatedMinutes: 15,
    recommendedLabUrl: "/calculators/math-units",
    beginner: {
      en: "A second is huge for a processor! One nanosecond (1 ns) is 1/1,000,000,000 of a second. A picosecond (1 ps) is 1,000 times smaller than 1 ns.",
      everydayAnalogy: "If 1 second were stretched to 31.7 years, then 1 nanosecond would equal just 1 second!",
    },
    intermediate: {
      en: "1 s = 10³ ms = 10⁶ μs = 10⁹ ns = 10¹² ps = 10¹⁵ fs. Frequency uses kilo (10³), mega (10⁶), giga (10⁹), tera (10¹²).",
      formulaOrCode: "1 ns = 1000 ps | 1 GHz = 1000 MHz | T(ns) = 1000 / f(MHz)",
    },
    advanced: {
      en: "Always verify Liberty `.lib` `time_unit` and `capacitive_load_unit` (typically 1ns / 1pf or 1ps / 1ff) before interpreting SDC numbers.",
      industryContext: "Unit mismatches between pF and fF are a classic cause of wrong synthesis/STA results.",
    },
    practicalApplication: "Converting a 500 MHz target frequency into `-period 2` in an SDC file.",
    quiz: {
      question: "How many picoseconds (ps) are in 1 nanosecond (ns)?",
      options: ["10 ps", "100 ps", "1,000 ps", "1,000,000 ps"],
      correctIndex: 2,
      explanation: "Nano is 10⁻⁹ and pico is 10⁻¹², so 1 ns = 1,000 ps.",
    },
  },
  {
    level: 2,
    id: "basic-electronics",
    title: "Basic Electronics",
    subtitle: "Voltage, current, resistance, Ohm's law, RC delay, and power.",
    estimatedMinutes: 20,
    recommendedLabUrl: "/calculators/electronics",
    beginner: {
      en: "Think of electricity like water in a pipe: Voltage is the water pressure, Current is how fast water flows, and Resistance is a narrow squeeze in the pipe.",
      everydayAnalogy: "5 V pushing through a 1 kΩ narrow pipe allows 5 mA of current to flow.",
    },
    intermediate: {
      en: "Ohm's Law: V = I · R. Power P = V · I. Capacitors store charge Q = C · V, creating RC charging time constant τ = R · C.",
      formulaOrCode: "I = V / R | P = V * I | tau = R * C",
    },
    advanced: {
      en: "On-chip metal wires have distributed resistance and capacitance causing Elmore delay ≈ 0.5·R_wire·C_wire and IR voltage drop along the power grid.",
      industryContext: "Used in interconnect delay estimation, I/O termination, and IR-drop sign-off.",
    },
    practicalApplication: "Calculating current through a 1 kΩ pull-up resistor at 5 V (5 mA).",
    quiz: {
      question: "If 5 V is applied across a 1 kΩ resistor, what is the current?",
      options: ["5 A", "5 mA", "0.5 mA", "50 mA"],
      correctIndex: 1,
      explanation: "I = 5 V / 1000 Ω = 0.005 A = 5 mA.",
    },
  },
  {
    level: 3,
    id: "digital-electronics",
    title: "Digital Electronics & Logic",
    subtitle: "Binary numbers, logic gates, K-maps, adders, muxes, flip-flops, FSMs.",
    estimatedMinutes: 30,
    recommendedLabUrl: "/labs/digital",
    beginner: {
      en: "Digital circuits talk using only 1 (HIGH voltage) and 0 (LOW voltage). Logic gates like AND, OR, and NOT combine 1s and 0s to make decisions.",
      everydayAnalogy: "An AND gate is like two security keys: the vault opens (1) ONLY if Key A AND Key B are both turned (1).",
    },
    intermediate: {
      en: "Combinational logic (Mux, Adder, Decoder) depends only on current inputs; Sequential logic (Flip-Flops, Counters, FSMs) stores memory on clock edges.",
      formulaOrCode: "NAND(A,B) = ~(A & B) | 2's Comp = (~X) + 1",
    },
    advanced: {
      en: "Quine-McCluskey and Karnaugh maps minimize sum-of-products logic before technology mapping into standard-cell AOI/OAI/NAND/NOR gates.",
      industryContext: "Foundation of RTL datapaths, control FSMs, and arithmetic units.",
    },
    practicalApplication: "Designing a 2-to-1 multiplexer or 4-bit binary adder.",
    quiz: {
      question: "Which logic gate outputs 1 ONLY when its two inputs are different?",
      options: ["AND", "NOR", "XOR", "XNOR"],
      correctIndex: 2,
      explanation: "XOR (Exclusive-OR) outputs 1 when A ≠ B (0^1=1, 1^0=1).",
    },
  },
  {
    level: 4,
    id: "semiconductor-fundamentals",
    title: "Semiconductor Fundamentals",
    subtitle: "Atoms, silicon doping (P/N), PN junctions, and diodes.",
    estimatedMinutes: 20,
    recommendedLabUrl: "/labs/cmos",
    beginner: {
      en: "Conductors (copper) let electricity pass freely. Insulators (glass) block it. Semiconductors (silicon) sit in between — we can control when they conduct!",
      everydayAnalogy: "Pure silicon is doped with tiny impurities to create N-type (extra electrons) or P-type (electron holes).",
    },
    intermediate: {
      en: "Joining P-type and N-type silicon forms a PN junction diode with a built-in depletion region (~0.7 V barrier in silicon).",
      formulaOrCode: "Forward bias (V > 0.7V) conducts | Reverse bias blocks",
    },
    advanced: {
      en: "Drift and diffusion carrier transport, Fermi-level alignment, and reverse-biased junction capacitance appear as parasitic C_db/C_sb in MOSFETs.",
      industryContext: "Every MOSFET source/drain forms a reverse-biased diode to the silicon substrate/well.",
    },
    practicalApplication: "Understanding ESD protection diodes at chip I/O pads.",
    quiz: {
      question: "Adding Group-V phosphorus atoms (with 5 valence electrons) to silicon creates which type?",
      options: ["P-type", "N-type", "Insulator", "Intrinsic"],
      correctIndex: 1,
      explanation: "Extra free negative electrons make it N-type semiconductor.",
    },
  },
  {
    level: 5,
    id: "cmos-technology",
    title: "CMOS & MOSFETs",
    subtitle: "NMOS, PMOS, CMOS inverter, switching power, and RC delay.",
    estimatedMinutes: 25,
    recommendedLabUrl: "/labs/cmos",
    beginner: {
      en: "A MOSFET transistor is a microscopic electronic tap. Applying voltage to its Gate opens a channel so current flows between Source and Drain.",
      everydayAnalogy: "CMOS pairs a PMOS (pulls output UP to 1) and an NMOS (pulls output DOWN to 0) so almost zero current is wasted while idle!",
    },
    intermediate: {
      en: "Dynamic power P_dyn = α·C_L·V_DD²·f. Propagation delay t_pd ≈ 0.69·R_on·C_L. Transistor sizing (W/L) trades speed for capacitance & leakage.",
      formulaOrCode: "P_dyn = alpha * C_L * VDD^2 * f | t_pd ≈ 0.69 * R_on * C_L",
    },
    advanced: {
      en: "Subthreshold leakage grows exponentially as V_th shrinks; modern FinFET and Gate-All-Around (GAA) nanosheets improve electrostatic gate control.",
      industryContext: "Multi-Vt cell libraries (LVT, SVT, HVT) balance timing closure against leakage power.",
    },
    practicalApplication: "Selecting HVT cells on non-critical paths to cut chip standby leakage.",
    quiz: {
      question: "In a CMOS inverter, when input A = 1 (VDD), which transistor turns ON?",
      options: ["PMOS only", "NMOS only", "Both PMOS and NMOS", "Neither"],
      correctIndex: 1,
      explanation: "NMOS turns ON when Gate = HIGH, pulling output Y down to GND (0).",
    },
  },
  {
    level: 6,
    id: "clock-timing",
    title: "Clock & Timing Fundamentals",
    subtitle: "Period, duty cycle, skew, jitter, latency, and uncertainty.",
    estimatedMinutes: 20,
    recommendedLabUrl: "/calculators/clock",
    beginner: {
      en: "A clock is the orchestra conductor of a chip. All flip-flops take a snapshot of data on the rising tick of the clock.",
      everydayAnalogy: "At 500 MHz, the conductor waves the baton 500 million times per second — once every 2 nanoseconds!",
    },
    intermediate: {
      en: "Duty cycle = T_high / T. Clock skew = T_capture_latency - T_launch_latency. Jitter is cycle-to-cycle edge variation.",
      formulaOrCode: "T = 1 / f | Skew = L_capture - L_launch",
    },
    advanced: {
      en: "Positive skew helps setup slack but hurts hold slack; negative skew hurts setup slack but helps hold slack.",
      industryContext: "Clock Tree Synthesis (CTS) balances insertion delay and skew across thousands of registers.",
    },
    practicalApplication: "Computing period and HIGH/LOW durations for a 500 MHz clock (2 ns period, 1 ns HIGH / 1 ns LOW).",
    quiz: {
      question: "What is the period of a 1 GHz clock?",
      options: ["10 ns", "2 ns", "1 ns", "0.1 ns"],
      correctIndex: 2,
      explanation: "T = 1 / 10⁹ Hz = 10⁻⁹ s = 1 ns.",
    },
  },
  {
    level: 7,
    id: "verilog-rtl",
    title: "Verilog & RTL Design",
    subtitle: "Modules, always blocks, blocking vs non-blocking, FSMs, testbenches.",
    estimatedMinutes: 35,
    recommendedLabUrl: "/labs/rtl",
    beginner: {
      en: "Verilog is not software that runs line-by-line on a CPU — it is a blueprint describing physical wires and gates working simultaneously!",
      everydayAnalogy: "Continuous `assign` acts like a wire directly soldered between two pins.",
    },
    intermediate: {
      en: "Use blocking `=` inside combinational `always @(*)` and non-blocking `<=` inside clocked `always @(posedge clk)` to avoid simulation races.",
      formulaOrCode: "always @(posedge clk) q <= d; // Flip-Flop",
    },
    advanced: {
      en: "Synthesis tools (Yosys/Design Compiler) map RTL into generic logic, optimize Boolean expressions, and bind to `.lib` standard cells.",
      industryContext: "Synthesizable RTL coding style avoids unintended latches and simulation-synthesis mismatches.",
    },
    practicalApplication: "Writing and simulating a synchronous counter and UART transmitter.",
    quiz: {
      question: "Which assignment operator should be used inside `always @(posedge clk)`?",
      options: ["Blocking (=)", "Non-blocking (<=)", "Continuous (assign)", "Equality (==)"],
      correctIndex: 1,
      explanation: "Non-blocking `<=` updates all flip-flops concurrently at the clock edge without race conditions.",
    },
  },
  {
    level: 8,
    id: "tcl-scripting",
    title: "Tcl Scripting for EDA",
    subtitle: "Variables, lists, loops, procedures, and EDA query automation.",
    estimatedMinutes: 20,
    recommendedLabUrl: "/playground",
    beginner: {
      en: "Tcl (Tool Command Language) is the remote control language used to automate chip design software.",
      everydayAnalogy: "Instead of clicking 500 buttons manually, engineers write a 10-line Tcl script.",
    },
    intermediate: {
      en: "Everything in Tcl is a string! `set x 10`, `$x` reads variables, `[expr {...}]` evaluates math, and `foreach` iterates over cell/pin collections.",
      formulaOrCode: "set f 500; set T [expr {1000.0 / $f}]; puts $T",
    },
    advanced: {
      en: "EDA tools extend Tcl with design-object collections (`get_cells`, `foreach_in_collection`, `get_attribute`) for custom timing/DRC reporting.",
      industryContext: "Used in every synthesis, STA, and PnR flow script.",
    },
    practicalApplication: "Automating timing constraint generation across multiple clock frequencies.",
    quiz: {
      question: "In Tcl, how do you evaluate arithmetic like 1000 / 500?",
      options: ["eval 1000/500", "expr {1000 / 500}", "calc(1000/500)", "let x = 1000/500"],
      correctIndex: 1,
      explanation: "Tcl uses the `expr` command, ideally wrapped in `{}` braces for speed and safety.",
    },
  },
  {
    level: 9,
    id: "sdc-constraints",
    title: "SDC Constraints",
    subtitle: "Clocks, generated clocks, I/O delays, false & multicycle paths.",
    estimatedMinutes: 25,
    recommendedLabUrl: "/labs/sdc",
    beginner: {
      en: "SDC is the contract telling the chip builder how fast your design must run and when external signals arrive or leave.",
      everydayAnalogy: "Like setting a speed limit and departure timetable for trains on a track.",
    },
    intermediate: {
      en: "Core constraints: `create_clock`, `create_generated_clock`, `set_input_delay`, `set_output_delay`, `set_clock_uncertainty`, `set_false_path`, `set_multicycle_path`.",
      formulaOrCode: "create_clock -name clk -period 2 [get_ports clk]",
    },
    advanced: {
      en: "Incorrect `set_false_path` or missing `-hold (N-1)` on `set_multicycle_path` can hide fatal silicon bugs until tape-out failure.",
      industryContext: "Constraint verification (`check_timing`) is mandatory before timing closure.",
    },
    practicalApplication: "Constraining a multi-clock SoC with a PLL-divided peripheral clock.",
    quiz: {
      question: "Does `create_clock` generate a physical clock oscillator in silicon?",
      options: ["Yes, it inserts a PLL", "No, it only defines timing rules for EDA tools", "Only in FPGAs", "Only in post-layout"],
      correctIndex: 1,
      explanation: "SDC only defines timing constraints for synthesis, STA, and PnR.",
    },
  },
  {
    level: 10,
    id: "static-timing-analysis",
    title: "Static Timing Analysis (STA)",
    subtitle: "Setup, hold, slack, WNS, TNS, OCV/AOCV/POCV, PVT, CPPR.",
    estimatedMinutes: 35,
    recommendedLabUrl: "/labs/sta",
    beginner: {
      en: "STA checks every race between data and clock without running slow test vectors. Data must arrive BEFORE the next clock edge (Setup) and stay steady AFTER the edge (Hold).",
      everydayAnalogy: "Setup = catching a bus before it leaves. Hold = keeping your bag steady until the bus door fully closes.",
    },
    intermediate: {
      en: "Setup Slack = Required - Arrival = (T + L_cap - T_setup - U) - (L_launch + T_cq + T_comb_max). Hold Slack = Arrival - Required.",
      formulaOrCode: "Slack_setup = (T + Skew - T_su - Unc) - (T_cq + T_comb)",
    },
    advanced: {
      en: "Sign-off STA models On-Chip Variation (OCV/AOCV/POCV), Common Path Pessimism Removal (CPPR), crosstalk SI, and Multi-Mode Multi-Corner (MMMC) PVT corners.",
      industryContext: "OpenSTA and PrimeTime verify zero WNS/TNS violations across all corners before tape-out.",
    },
    practicalApplication: "Diagnosing and fixing setup violations (logic optimization/clock period) vs hold violations (delay buffering).",
    quiz: {
      question: "Does a single-cycle hold check depend on the clock period T?",
      options: ["Yes, proportionally", "No, hold is checked on the same clock edge", "Only at high frequencies", "Yes, inversely"],
      correctIndex: 1,
      explanation: "Single-cycle hold checks that new data launched at edge t=0 does not corrupt data being captured at the same edge t=0.",
    },
  },
  {
    level: 11,
    id: "physical-design",
    title: "Physical Design (RTL-to-GDSII)",
    subtitle: "Floorplan, power grid, placement, CTS, routing, DRC/LVS, GDSII.",
    estimatedMinutes: 35,
    recommendedLabUrl: "/labs/physical",
    beginner: {
      en: "Physical Design turns text Verilog code into an actual microscopic city map of millions of standard cells and multi-layer copper streets.",
      everydayAnalogy: "Floorplanning zones neighborhoods (memories/cores), Placement puts houses on streets, CTS lays water pipes, Routing connects wires.",
    },
    intermediate: {
      en: "Core Area = (StdCell + Macro) / Utilization. Utilization ~65–75% leaves room for buffers, CTS, and routing tracks.",
      formulaOrCode: "Core_Area = Placeable_Area / Utilization | IR_drop = I * R_pdn",
    },
    advanced: {
      en: "Timing-driven placement, useful-skew CTS, congestion-aware global/detailed routing, RC extraction (SPEF), EM/IR drop, and physical DRC/LVS sign-off.",
      industryContext: "Executed using OpenROAD, Innovus, or IC Compiler II.",
    },
    practicalApplication: "Placing SRAM macros around chip edges with halos to avoid routing congestion.",
    quiz: {
      question: "Why do physical designers target ~70% utilization instead of 100%?",
      options: ["To waste silicon", "To leave space for hold buffers, CTS, ECOs, and routing", "Tools fail below 95%", "100% reduces power"],
      correctIndex: 1,
      explanation: "Empty space is needed for clock tree buffers, timing optimization cells, and routing congestion relief.",
    },
  },
  {
    level: 12,
    id: "verification",
    title: "Functional Verification & UVM",
    subtitle: "Self-checking testbenches, assertions (SVA), coverage, UVM concepts.",
    estimatedMinutes: 25,
    recommendedLabUrl: "/labs/rtl",
    beginner: {
      en: "Before spending millions to manufacture a chip, Verification engineers test every corner case in simulation to prove zero functional bugs exist.",
      everydayAnalogy: "Like crash-testing a car in every weather condition inside a simulator before building the factory.",
    },
    intermediate: {
      en: "Self-checking testbenches compare DUT outputs against a golden reference model, while assertions (`assert property`) catch protocol violations immediately.",
      formulaOrCode: "assert property (@(posedge clk) req |-> ##[1:3] ack);",
    },
    advanced: {
      en: "UVM separates Driver, Monitor, Sequencer, Agent, and Scoreboard with constrained-random stimulus and functional coverage closure.",
      industryContext: "Verification often takes 60–70% of total SoC project schedule.",
    },
    practicalApplication: "Writing a self-checking Verilog testbench for an ALU or FIFO.",
    quiz: {
      question: "What is the main purpose of functional coverage?",
      options: ["Measure chip area", "Measure which features/scenarios were actually exercised by tests", "Calculate clock frequency", "Place standard cells"],
      correctIndex: 1,
      explanation: "Functional coverage tracks whether all intended protocol corner cases and states were tested.",
    },
  },
  {
    level: 13,
    id: "advanced-vlsi",
    title: "Advanced VLSI Concepts",
    subtitle: "CDC, low-power UPF, DFT/scan, crosstalk SI, and MMMC.",
    estimatedMinutes: 25,
    recommendedLabUrl: "/labs/sta",
    beginner: {
      en: "Modern chips run different blocks at different speeds and voltages. Special circuits safely pass signals across speed zones (CDC) and turn idle blocks off (UPF).",
      everydayAnalogy: "Transferring a baton between two runners running at completely different rhythms requires a waiting zone (2-flop synchronizer).",
    },
    intermediate: {
      en: "2-FF synchronizers reduce metastability MTBF exponentially; Gray codes ensure only 1 bit changes at a time across async FIFO pointers.",
      formulaOrCode: "MTBF = exp(t_res / tau) / (f_clk * f_data * T_w)",
    },
    advanced: {
      en: "UPF power domains require isolation cells (power-off → power-on) and level shifters (low-V ↔ high-V). DFT inserts scan chains for post-silicon manufacturing testing.",
      industryContext: "Crucial for mobile SoCs, AI accelerators, and automotive chips.",
    },
    practicalApplication: "Constraining scan_enable = 0 with `set_case_analysis` in functional STA.",
    quiz: {
      question: "Why are Gray codes used for asynchronous FIFO pointers?",
      options: ["They use half the wires", "Only 1 bit changes per increment, preventing multi-bit sampling skew errors", "They run twice as fast", "They eliminate clocks"],
      correctIndex: 1,
      explanation: "Single-bit transitions prevent a synchronizer from capturing a corrupted intermediate binary state.",
    },
  },
  {
    level: 14,
    id: "industry-projects",
    title: "Industry Projects (RTL to Sign-off)",
    subtitle: "Complete end-to-end projects: Counter, ALU, FIFO, UART.",
    estimatedMinutes: 40,
    recommendedLabUrl: "/labs/workflow",
    beginner: {
      en: "Put everything together! Take a real hardware block from Verilog code, test it with waveforms, synthesize it to gates, and check timing & floorplan.",
      everydayAnalogy: "Building your own miniature silicon chip from blueprint to city map.",
    },
    intermediate: {
      en: "Follow the 10-step SiliconLab flow: RTL → Testbench → Waveform → Synthesis → Netlist → SDC → STA → Floorplan → Placement/CTS/Routing → Reports.",
      formulaOrCode: "RTL (.v) -> Yosys -> Gate Netlist + SDC -> OpenSTA -> Reports",
    },
    advanced: {
      en: "Compare pre-synthesis RTL behavior against post-synthesis gate netlists and analyze critical path bottlenecks in `.rpt` timing reports.",
      industryContext: "Portfolio-ready ASIC design flow methodology.",
    },
    practicalApplication: "Running the full UART or 4-bit ALU project inside the Interactive Workflow Simulator.",
    quiz: {
      question: "Which file combines with the gate-level netlist and Liberty `.lib` to run Static Timing Analysis?",
      options: [".vcd waveform", ".sdc timing constraints", ".gds polygon stream", ".pdf datasheet"],
      correctIndex: 1,
      explanation: "STA requires the netlist, `.lib` cell timing models, and `.sdc` timing constraints.",
    },
  },
  {
    level: 15,
    id: "interview-prep",
    title: "VLSI Interview & Career Readiness",
    subtitle: "Crack fresher & experienced interviews in RTL, STA, PD, CMOS, and Tcl.",
    estimatedMinutes: 30,
    recommendedLabUrl: "/interview",
    beginner: {
      en: "Employers test whether you truly understand fundamentals—not memorized definitions. Practice explaining setup/hold, CMOS inverters, and small Verilog snippets clearly.",
      everydayAnalogy: "Think out loud step by step, draw timing waveforms, and state your units clearly.",
    },
    intermediate: {
      en: "Master the top interview classics: Setup vs Hold equations, blocking vs non-blocking, latch inference, clock division by 2/3, and RC delay scaling.",
      formulaOrCode: "Practice: Solve 1 numerical + 1 Verilog snippet + 1 STA question daily",
    },
    advanced: {
      en: "Deep dives on ECO timing closure, CPPR, multi-cycle hold adjustments, congestion mitigation, and low-power UPF.",
      industryContext: "Prepares you honestly through skill drills and mock assessments without false guarantees.",
    },
    practicalApplication: "Taking timed MCQ mock tests and solving coding challenges in the Interview Arena.",
    quiz: {
      question: "Which violation is independent of clock frequency and must be fixed even if you slow the clock down?",
      options: ["Setup violation", "Hold violation", "Max frequency limit", "Dynamic power limit"],
      correctIndex: 1,
      explanation: "Hold timing is checked on the same clock edge, so slowing the clock period does NOT fix a hold violation!",
    },
  },
];
