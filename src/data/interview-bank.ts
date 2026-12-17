export interface InterviewQuestion {
  id: string;
  category: "Fresher" | "Digital Electronics" | "CMOS" | "SDC" | "STA" | "Physical Design" | "Verilog" | "Tcl";
  difficulty: "Easy" | "Medium" | "Hard";
  type: "conceptual" | "numerical" | "coding" | "mcq";
  question: string;
  options?: string[];
  correctOptionIndex?: number;
  answer: string;
  explanation: string;
}

export const INTERVIEW_BANK: InterviewQuestion[] = [
  {
    id: "iq-1",
    category: "STA",
    difficulty: "Easy",
    type: "mcq",
    question: "A chip has a setup violation of -0.4 ns at a 10 ns clock period. What is the quickest testbench/constraint way to check if frequency scaling helps?",
    options: [
      "Decrease clock period to 9.5 ns",
      "Increase clock period to at least 10.4 ns",
      "Add hold buffers",
      "Change set_case_analysis to 1",
    ],
    correctOptionIndex: 1,
    answer: "Increase clock period to at least 10.4 ns.",
    explanation: "Setup slack improves 1:1 with clock period T. Increasing T by 0.4 ns brings setup slack from -0.4 ns to 0.0 ns.",
  },
  {
    id: "iq-2",
    category: "STA",
    difficulty: "Medium",
    type: "mcq",
    question: "Does slowing down the clock frequency fix a hold timing violation?",
    options: [
      "Yes, always",
      "No, hold is checked on the same active clock edge",
      "Only if duty cycle is 50%",
      "Only in pre-CTS",
    ],
    correctOptionIndex: 1,
    answer: "No. Single-cycle hold checks happen on the same clock edge, independent of clock period T.",
    explanation: "Hold slack = T_launch_clk + T_cq + T_comb_min - (T_capture_clk + T_hold + U_hold). Notice T does not appear in the equation!",
  },
  {
    id: "iq-3",
    category: "CMOS",
    difficulty: "Medium",
    type: "numerical",
    question: "If supply voltage VDD is reduced from 1.0 V to 0.8 V at the same clock frequency, by what percentage does dynamic switching power drop?",
    options: ["20%", "36%", "50%", "64%"],
    correctOptionIndex: 1,
    answer: "36% reduction (new power is 0.8² = 0.64× original).",
    explanation: "P_dyn = α·C_L·VDD²·f. Since VDD is squared, (0.8 / 1.0)² = 0.64, meaning 1 - 0.64 = 36% power saved.",
  },
  {
    id: "iq-4",
    category: "Digital Electronics",
    difficulty: "Easy",
    type: "mcq",
    question: "What is the 8-bit 2's complement representation of -5?",
    options: ["10000101", "11111010", "11111011", "00000101"],
    correctOptionIndex: 2,
    answer: "11111011 (0xFB).",
    explanation: "+5 = 00000101 → invert (1's comp) = 11111010 → add 1 = 11111011.",
  },
  {
    id: "iq-5",
    category: "Verilog",
    difficulty: "Medium",
    type: "coding",
    question: "What hardware bug occurs if an `if` statement inside `always @(*)` omits an `else` branch and has no default assignment?",
    answer: "Unintentional Latch inference!",
    explanation: "Because Verilog must hold the previous value when the `if` condition is false inside combinational `always @(*)`, synthesis infers a level-sensitive latch.",
  },
  {
    id: "iq-6",
    category: "SDC",
    difficulty: "Hard",
    type: "mcq",
    question: "When you specify `set_multicycle_path 3 -setup -from A -to B`, what companion hold constraint is normally required?",
    options: [
      "set_multicycle_path 3 -hold -from A -to B",
      "set_multicycle_path 2 -hold -from A -to B",
      "set_multicycle_path 0 -hold -from A -to B",
      "No hold constraint is needed",
    ],
    correctOptionIndex: 1,
    answer: "set_multicycle_path 2 -hold -from A -to B",
    explanation: "Default hold check sits 1 cycle before the setup capture edge. Shifting setup to cycle 3 shifts hold to cycle 2 unless pulled back by N-1 = 2.",
  },
  {
    id: "iq-7",
    category: "Physical Design",
    difficulty: "Medium",
    type: "conceptual",
    question: "Why do physical designers place SRAM hard macros around the boundary/corners of the core floorplan rather than scattered in the middle?",
    answer: "To keep a large contiguous standard-cell placement region and avoid narrow congested routing channels between macros.",
    explanation: "Macros act as placement blockages and often block lower metal layers. Grouping them near edges leaves clean central space for datapath cells and CTS.",
  },
  {
    id: "iq-8",
    category: "Tcl",
    difficulty: "Easy",
    type: "coding",
    question: "Write a 3-line Tcl snippet to compute clock period in ns for 250 MHz and print it.",
    answer: "set freq_mhz 250\nset period_ns [expr {1000.0 / $freq_mhz}]\nputs \"Period = $period_ns ns\"",
    explanation: "Using `1000.0` (floating point) avoids Tcl integer division truncation!",
  },
  {
    id: "iq-9",
    category: "Fresher",
    difficulty: "Easy",
    type: "numerical",
    question: "Calculate the clock period and HIGH/LOW duration of a 500 MHz clock with 50% duty cycle.",
    answer: "Period = 2 ns (2000 ps); HIGH = 1 ns; LOW = 1 ns.",
    explanation: "T = 1 / 500e6 = 2 ns. At 50% duty cycle, HIGH = 2 × 0.5 = 1 ns and LOW = 1 ns.",
  },
  {
    id: "iq-10",
    category: "CMOS",
    difficulty: "Hard",
    type: "conceptual",
    question: "Why is PMOS typically sized wider (~2×) than NMOS in a symmetric standard-cell inverter?",
    answer: "Because hole mobility (μp) in silicon is roughly 2×–2.5× lower than electron mobility (μn).",
    explanation: "Making PMOS wider equalizes pull-up and pull-down resistance (R_on), balancing rise/fall propagation delays and centering the switching threshold V_M near VDD/2.",
  },
];
