export interface ChipProjectTemplate {
  id: string;
  title: string;
  category: "Gates & Arithmetic" | "Sequential" | "Datapath & Memory" | "Control & Processor";
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  topModule: string;
  summaryEn: string;
  verilog: string;
  sdc: string;
  tcl: string;
  beginnerWalkthroughEn: string[];
}

export const CHIP_PROJECTS: ChipProjectTemplate[] = [
  {
    id: "logic-gates",
    title: "1. Basic Logic Gates (AND, OR, XOR, NAND)",
    category: "Gates & Arithmetic",
    difficulty: "Beginner",
    topModule: "logic_gates",
    summaryEn: "Your very first silicon chip: 2 inputs driving 4 standard logic gates.",
    verilog: `module logic_gates(
  input a,
  input b,
  output y_and,
  output y_or,
  output y_xor,
  output y_nand
);
  assign y_and  = a & b;
  assign y_or   = a | b;
  assign y_xor  = a ^ b;
  assign y_nand = ~(a & b);
endmodule

module tb;
  reg a, b;
  wire y_and, y_or, y_xor, y_nand;
  assign y_and  = a & b;
  assign y_or   = a | b;
  assign y_xor  = a ^ b;
  assign y_nand = ~(a & b);

  initial begin
    #0  a = 0; b = 0;
    #5  $display("a=%b b=%b -> AND=%b OR=%b XOR=%b NAND=%b", a, b, y_and, y_or, y_xor, y_nand);
    #5  a = 0; b = 1;
    #5  $display("a=%b b=%b -> AND=%b OR=%b XOR=%b NAND=%b", a, b, y_and, y_or, y_xor, y_nand);
    #5  a = 1; b = 0;
    #5  $display("a=%b b=%b -> AND=%b OR=%b XOR=%b NAND=%b", a, b, y_and, y_or, y_xor, y_nand);
    #5  a = 1; b = 1;
    #5  $display("a=%b b=%b -> AND=%b OR=%b XOR=%b NAND=%b", a, b, y_and, y_or, y_xor, y_nand);
  end
endmodule`,
    sdc: `set_max_delay 2.0 -from [get_ports {a b}] -to [get_ports {y_and y_or y_xor y_nand}]`,
    tcl: `puts "Running combinational delay budget check (2.0 ns max)"\nset budget_ns 2.0\nputs "Budget = $budget_ns ns"`,
    beginnerWalkthroughEn: [
      "Logic gates take 0 or 1 voltages and compute a Boolean decision.",
      "Yosys synthesizes `assign` statements directly into AND2_X1, OR2_X1, XOR2_X1, and NAND2_X1 cells from edu_45nm.lib.",
      "Because there is no clock in this circuit, `set_max_delay` constrains the pure combinational flight time.",
    ],
  },
  {
    id: "full-adder",
    title: "2. 1-Bit Full Adder",
    category: "Gates & Arithmetic",
    difficulty: "Beginner",
    topModule: "full_adder",
    summaryEn: "Adds three 1-bit binary inputs (a + b + cin) to produce sum and carry-out.",
    verilog: `module full_adder(input a, input b, input cin, output sum, output cout);
  assign sum  = a ^ b ^ cin;
  assign cout = (a & b) | (b & cin) | (a & cin);
endmodule

module tb;
  reg a, b, cin;
  wire sum, cout;
  assign sum  = a ^ b ^ cin;
  assign cout = (a & b) | (b & cin) | (a & cin);

  initial begin
    #0  a = 0; b = 1; cin = 0;
    #5  $display("0+1+0 => sum=%b cout=%b", sum, cout);
    #5  a = 1; b = 1; cin = 0;
    #5  $display("1+1+0 => sum=%b cout=%b", sum, cout);
    #5  a = 1; b = 1; cin = 1;
    #5  $display("1+1+1 => sum=%b cout=%b", sum, cout);
  end
endmodule`,
    sdc: `set_max_delay 1.5 -from [get_ports {a b cin}] -to [get_ports {sum cout}]`,
    tcl: `puts "Full Adder RTL-to-GDSII check"\nset stages 3\nputs "Expected combinational logic depth ~ $stages gates"`,
    beginnerWalkthroughEn: [
      "Full adders are chained together inside every CPU ALU to add 32-bit and 64-bit numbers.",
      "`sum` uses XOR parity; `cout` triggers when 2 or more inputs are 1.",
    ],
  },
  {
    id: "mux-4to1",
    title: "3. 4-to-1 Multiplexer",
    category: "Gates & Arithmetic",
    difficulty: "Beginner",
    topModule: "mux4to1",
    summaryEn: "Routes one of 4 input wires onto output `y` using a 2-bit selector.",
    verilog: `module mux4to1(input d0, input d1, input d2, input d3, input [1:0] sel, output y);
  assign y = sel[1] ? (sel[0] ? d3 : d2) : (sel[0] ? d1 : d0);
endmodule

module tb;
  reg d0, d1, d2, d3;
  reg [1:0] sel;
  wire y;
  assign y = sel[1] ? (sel[0] ? d3 : d2) : (sel[0] ? d1 : d0);

  initial begin
    #0  d0 = 1; d1 = 0; d2 = 1; d3 = 0; sel = 2'b00;
    #5  $display("sel=%b -> y=%b", sel, y);
    #5  sel = 2'b01;
    #5  $display("sel=%b -> y=%b", sel, y);
    #5  sel = 2'b10;
    #5  $display("sel=%b -> y=%b", sel, y);
  end
endmodule`,
    sdc: `set_max_delay 1.2 -from [get_ports {d0 d1 d2 d3 sel*}] -to [get_ports y]`,
    tcl: `puts "Synthesizing 4:1 Mux tree into MUX2_X1 standard cells"`,
    beginnerWalkthroughEn: [
      "A 4:1 multiplexer acts like a digital railroad switch selecting 1 of 4 tracks.",
      "Yosys compiles nested ternary `? :` operators into a tree of `MUX2_X1` cells.",
    ],
  },
  {
    id: "d-flip-flop",
    title: "4. D Flip-Flop (Synchronous Reset)",
    category: "Sequential",
    difficulty: "Beginner",
    topModule: "dff_sync",
    summaryEn: "Fundamental 1-bit silicon memory cell capturing `d` on every rising clock edge.",
    verilog: `module dff_sync(input clk, input rst, input d, output reg q);
  always @(posedge clk) begin
    if (rst) q <= 1'b0;
    else     q <= d;
  end
endmodule

module tb;
  reg clk, rst, d;
  reg q;
  always @(posedge clk) begin
    if (rst) q <= 1'b0;
    else     q <= d;
  end

  initial begin
    #0  clk = 0; rst = 1; d = 1;
    #5  clk = 1;
    #5  $display("After reset edge: rst=%b d=%b q=%b", rst, d, q);
    #5  clk = 0; rst = 0; d = 1;
    #5  clk = 1;
    #5  $display("After capture d=1: rst=%b d=%b q=%b", rst, d, q);
  end
endmodule`,
    sdc: `create_clock -name clk -period 5 [get_ports clk]\nset_input_delay -clock clk -max 1.0 [get_ports {rst d}]\nset_output_delay -clock clk -max 1.0 [get_ports q]`,
    tcl: `puts "DFF timing check at 200 MHz (5 ns period)"`,
    beginnerWalkthroughEn: [
      "Notice `create_clock` in SDC sets a 5 ns (200 MHz) timing target for STA — it does NOT toggle the clock in simulation.",
      "Yosys maps `always @(posedge clk)` to a physical `DFF_X1` flip-flop.",
    ],
  },
  {
    id: "counter-4bit",
    title: "5. 4-Bit Synchronous Up Counter",
    category: "Sequential",
    difficulty: "Intermediate",
    topModule: "counter_4bit",
    summaryEn: "Counts 0→15 on rising clock edges with enable and active-low reset.",
    verilog: `module counter_4bit(input clk, input rst_n, input en, output reg [3:0] count);
  always @(posedge clk) begin
    if (!rst_n) count <= 4'b0000;
    else if (en) count <= count + 4'b0001;
  end
endmodule

module tb;
  reg clk, rst_n, en;
  reg [3:0] count;
  always @(posedge clk) begin
    if (!rst_n) count <= 4'b0000;
    else if (en) count <= count + 4'b0001;
  end

  initial begin
    #0  clk = 0; rst_n = 0; en = 1;
    #5  clk = 1; #5 clk = 0;
    #0  rst_n = 1;
    repeat (6) #5 clk = ~clk;
    #1  $display("Counter after 3 clocks: count=%b (%d)", count, count);
  end
endmodule`,
    sdc: `create_clock -name sys_clk -period 4 [get_ports clk]\nset_clock_uncertainty -setup 0.15 [get_clocks sys_clk]`,
    tcl: `set target_mhz 250\nputs "Counter target: $target_mhz MHz"`,
    beginnerWalkthroughEn: [
      "Synthesizes to 4 `DFF_X1` registers + incrementer (`XOR2_X1` / `AND2_X1`) + reset/enable `MUX2_X1` cells.",
      "Total cell area in `edu_45nm.lib` is ~40.4 μm².",
    ],
  },
  {
    id: "shift-register",
    title: "6. 4-Bit Serial-In Parallel-Out Shift Register",
    category: "Sequential",
    difficulty: "Intermediate",
    topModule: "shift_reg4",
    summaryEn: "Shifts serial bits through a 4-stage flip-flop pipeline every clock cycle.",
    verilog: `module shift_reg4(input clk, input rst, input din, output reg [3:0] q);
  always @(posedge clk) begin
    if (rst) q <= 4'b0000;
    else     q <= {q[2:0], din};
  end
endmodule

module tb;
  reg clk, rst, din;
  reg [3:0] q;
  always @(posedge clk) begin
    if (rst) q <= 4'b0000;
    else     q <= {q[2:0], din};
  end

  initial begin
    #0  clk = 0; rst = 1; din = 0;
    #5  clk = 1; #5 clk = 0;
    #0  rst = 0; din = 1;
    #5  clk = 1; #5 clk = 0;
    #0  din = 0;
    #5  clk = 1; #5 clk = 0;
    #1  $display("Shifted bits q=%b", q);
  end
endmodule`,
    sdc: `create_clock -name clk -period 2 [get_ports clk]`,
    tcl: `puts "Shift register has very short Q->D paths: watch hold timing!"`,
    beginnerWalkthroughEn: [
      "Shift registers have almost zero combinational logic between flip-flops — making them classic places to check for hold violations in STA!",
    ],
  },
  {
    id: "alu-4bit",
    title: "7. 4-Bit Arithmetic Logic Unit (ALU)",
    category: "Datapath & Memory",
    difficulty: "Intermediate",
    topModule: "alu4",
    summaryEn: "Computes ADD, SUB, AND, or OR on two 4-bit buses with a zero flag.",
    verilog: `module alu4(
  input  [3:0] a,
  input  [3:0] b,
  input  [1:0] op,
  output reg [3:0] result,
  output zero
);
  assign zero = (result == 4'b0000);
  always @(*) begin
    case (op)
      2'b00: result = a + b;
      2'b01: result = a - b;
      2'b10: result = a & b;
      2'b11: result = a | b;
      default: result = 4'b0000;
    endcase
  end
endmodule`,
    sdc: `set_max_delay 3.0 -from [get_ports {a* b* op*}] -to [get_ports {result* zero}]`,
    tcl: `puts "Synthesizing 4-bit ALU datapath"`,
    beginnerWalkthroughEn: [
      "Notice the critical path runs through the 4-bit ripple carry chain and 4:1 result mux.",
    ],
  },
  {
    id: "sync-fifo",
    title: "8. Synchronous 4-Entry Register FIFO",
    category: "Datapath & Memory",
    difficulty: "Advanced",
    topModule: "mini_fifo",
    summaryEn: "4×4 synchronous FIFO buffer with full/empty status and write/read pointers.",
    verilog: `module mini_fifo(
  input clk, input rst, input wr_en, input rd_en,
  input [3:0] din, output reg [3:0] dout,
  output full, output empty
);
  reg [3:0] mem0, mem1, mem2, mem3;
  reg [1:0] wr_ptr, rd_ptr;
  reg [2:0] count;
  assign full = (count == 3'd4);
  assign empty = (count == 3'd0);

  always @(posedge clk) begin
    if (rst) begin
      wr_ptr <= 0; rd_ptr <= 0; count <= 0; dout <= 0;
      mem0 <= 0; mem1 <= 0; mem2 <= 0; mem3 <= 0;
    end else begin
      if (wr_en && !full) begin
        case (wr_ptr)
          2'd0: mem0 <= din; 2'd1: mem1 <= din;
          2'd2: mem2 <= din; 2'd3: mem3 <= din;
        endcase
        wr_ptr <= wr_ptr + 1'b1;
      end
      if (rd_en && !empty) begin
        case (rd_ptr)
          2'd0: dout <= mem0; 2'd1: dout <= mem1;
          2'd2: dout <= mem2; 2'd3: dout <= mem3;
        endcase
        rd_ptr <= rd_ptr + 1'b1;
      end
      if ((wr_en && !full) && !(rd_en && !empty)) count <= count + 1'b1;
      else if (!(wr_en && !full) && (rd_en && !empty)) count <= count - 1'b1;
    end
  end
endmodule`,
    sdc: `create_clock -name clk -period 5 [get_ports clk]`,
    tcl: `puts "FIFO buffer synthesized to DFF_X1 array + pointer control"`,
    beginnerWalkthroughEn: [
      "FIFOs decouple fast data producers from slower consumers cleanly without losing data.",
    ],
  },
  {
    id: "sequence-fsm",
    title: "9. Sequence Detector FSM (101)",
    category: "Control & Processor",
    difficulty: "Intermediate",
    topModule: "seq_101_fsm",
    summaryEn: "Moore Finite State Machine asserting `detected=1` when serial pattern `101` arrives.",
    verilog: `module seq_101_fsm(input clk, input rst, input din, output detected);
  localparam S_IDLE = 2'b00, S_1 = 2'b01, S_10 = 2'b10, S_101 = 2'b11;
  reg [1:0] state;
  assign detected = (state == S_101);

  always @(posedge clk) begin
    if (rst) state <= S_IDLE;
    else begin
      case (state)
        S_IDLE: state <= din ? S_1 : S_IDLE;
        S_1:    state <= din ? S_1 : S_10;
        S_10:   state <= din ? S_101 : S_IDLE;
        S_101:  state <= din ? S_1 : S_10;
      endcase
    end
  end
endmodule`,
    sdc: `create_clock -name clk -period 3 [get_ports clk]`,
    tcl: `puts "Synthesizing FSM state register and next-state logic"`,
    beginnerWalkthroughEn: [
      "Yosys automatically recognizes and optimizes the FSM states before mapping to 2 `DFF_X1` flip-flops.",
    ],
  },
  {
    id: "simple-processor",
    title: "10. Simple 4-Bit Educational Processor (CPU)",
    category: "Control & Processor",
    difficulty: "Advanced",
    topModule: "mini_cpu4",
    summaryEn: "Minimal 4-bit accumulator CPU supporting NOP, LOAD, ADD, and XOR instructions.",
    verilog: `module mini_cpu4(
  input clk,
  input rst,
  input [1:0] opcode, // 00=NOP, 01=LOAD, 10=ADD, 11=XOR
  input [3:0] imm,
  output reg [3:0] acc,
  output reg [3:0] pc,
  output zero_flag
);
  assign zero_flag = (acc == 4'b0000);

  always @(posedge clk) begin
    if (rst) begin
      acc <= 4'b0000;
      pc  <= 4'b0000;
    end else begin
      pc <= pc + 4'b0001;
      case (opcode)
        2'b01: acc <= imm;
        2'b10: acc <= acc + imm;
        2'b11: acc <= acc ^ imm;
        default: acc <= acc;
      endcase
    end
  end
endmodule

module tb;
  reg clk, rst;
  reg [1:0] opcode;
  reg [3:0] imm;
  reg [3:0] acc, pc;
  wire zero_flag;
  assign zero_flag = (acc == 4'b0000);

  always @(posedge clk) begin
    if (rst) begin
      acc <= 4'b0000; pc <= 4'b0000;
    end else begin
      pc <= pc + 4'b0001;
      if (opcode == 2'b01) acc <= imm;
      else if (opcode == 2'b10) acc <= acc + imm;
      else if (opcode == 2'b11) acc <= acc ^ imm;
    end
  end

  initial begin
    #0  clk = 0; rst = 1; opcode = 2'b00; imm = 4'd0;
    #5  clk = 1; #5 clk = 0;
    #0  rst = 0; opcode = 2'b01; imm = 4'd5; // LOAD 5
    #5  clk = 1; #5 clk = 0;
    #1  $display("After LOAD 5 -> pc=%d acc=%d", pc, acc);
    #0  opcode = 2'b10; imm = 4'd3; // ADD 3
    #5  clk = 1; #5 clk = 0;
    #1  $display("After ADD 3 -> pc=%d acc=%d zero=%b", pc, acc, zero_flag);
  end
endmodule`,
    sdc: `create_clock -name cpu_clk -period 5 [get_ports clk]\nset_clock_uncertainty -setup 0.2 [get_clocks cpu_clk]\nset_input_delay -clock cpu_clk -max 0.8 [get_ports {rst opcode* imm*}]`,
    tcl: `puts "Mini 4-bit CPU RTL-to-GDSII synthesis & timing flow at 200 MHz"`,
    beginnerWalkthroughEn: [
      "This real miniature CPU has a Program Counter (`pc`), Accumulator register (`acc`), Instruction Decoder (`case(opcode)`), and ALU adder/XOR!",
      "Click 'Run Complete Code-to-Chip Flow' to watch Yosys synthesize it into DFFs + gates, check 200 MHz timing, place its silicon rows, and export a real `.gds` layout!",
    ],
  },
];
