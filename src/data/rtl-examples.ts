export interface RtlExample {
  id: string;
  title: string;
  category: "Combinational" | "Sequential" | "Arithmetic & Datapath" | "Controller & Protocol";
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  description: string;
  code: string;
  lineByLine: { lineHint: string; explanation: string }[];
}

export const RTL_EXAMPLES: RtlExample[] = [
  {
    id: "logic-gates",
    title: "Basic Logic Gates (AND, OR, XOR)",
    category: "Combinational",
    difficulty: "Beginner",
    description: "Fundamental combinational gates with a 4-combination testbench.",
    code: `module logic_gates(
  input a,
  input b,
  output y_and,
  output y_or,
  output y_xor
);
  assign y_and = a & b;
  assign y_or  = a | b;
  assign y_xor = a ^ b;
endmodule

module tb;
  reg a;
  reg b;
  wire y_and;
  wire y_or;
  wire y_xor;

  // Test stimulus
  assign y_and = a & b;
  assign y_or  = a | b;
  assign y_xor = a ^ b;

  initial begin
    #0  a = 0; b = 0;
    #1  $display("a=%b b=%b -> AND=%b OR=%b XOR=%b", a, b, y_and, y_or, y_xor);
    #9  a = 0; b = 1;
    #1  $display("a=%b b=%b -> AND=%b OR=%b XOR=%b", a, b, y_and, y_or, y_xor);
    #9  a = 1; b = 0;
    #1  $display("a=%b b=%b -> AND=%b OR=%b XOR=%b", a, b, y_and, y_or, y_xor);
    #9  a = 1; b = 1;
    #1  $display("a=%b b=%b -> AND=%b OR=%b XOR=%b", a, b, y_and, y_or, y_xor);
  end
endmodule`,
    lineByLine: [
      { lineHint: "assign y_and = a & b;", explanation: "Continuously drives y_and with bitwise AND of inputs a and b." },
      { lineHint: "assign y_xor = a ^ b;", explanation: "XOR outputs 1 whenever a and b differ." },
      { lineHint: "#10 / $display", explanation: "Advances simulation time and prints genuine evaluated logic outputs." },
    ],
  },
  {
    id: "mux-2to1",
    title: "2-to-1 Multiplexer",
    category: "Combinational",
    difficulty: "Beginner",
    description: "Selects between two inputs using a `sel` control bit.",
    code: `module mux2to1(input sel, input d0, input d1, output y);
  assign y = sel ? d1 : d0;
endmodule

module tb;
  reg sel, d0, d1;
  wire y;
  assign y = sel ? d1 : d0;

  initial begin
    #0  d0 = 1; d1 = 0; sel = 0;
    #5  $display("sel=%b d0=%b d1=%b -> y=%b", sel, d0, d1, y);
    #5  sel = 1;
    #5  $display("sel=%b d0=%b d1=%b -> y=%b", sel, d0, d1, y);
    #5  d1 = 1;
    #5  $display("sel=%b d0=%b d1=%b -> y=%b", sel, d0, d1, y);
  end
endmodule`,
    lineByLine: [
      { lineHint: "assign y = sel ? d1 : d0;", explanation: "Ternary operator builds a 2:1 mux: if sel==1 pick d1, else d0." },
    ],
  },
  {
    id: "full-adder",
    title: "1-Bit Full Adder",
    category: "Arithmetic & Datapath",
    difficulty: "Beginner",
    description: "Adds three 1-bit inputs (a, b, cin) producing sum and cout.",
    code: `module full_adder(input a, input b, input cin, output sum, output cout);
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
    lineByLine: [
      { lineHint: "sum = a ^ b ^ cin", explanation: "Odd parity of the three input bits." },
      { lineHint: "cout = (a&b)|(b&cin)|(a&cin)", explanation: "Carry out is 1 whenever at least two inputs are 1." },
    ],
  },
  {
    id: "d-flip-flop",
    title: "D Flip-Flop (Synchronous Reset)",
    category: "Sequential",
    difficulty: "Beginner",
    description: "Fundamental sequential memory element capturing D on posedge clk.",
    code: `module dff_sync(
  input clk,
  input rst,
  input d,
  output reg q
);
  always @(posedge clk) begin
    if (rst) q <= 1'b0;
    else     q <= d;
  end
endmodule`,
    lineByLine: [
      { lineHint: "always @(posedge clk)", explanation: "Executes only at the rising edge of the clock (0 → 1)." },
      { lineHint: "q <= d;", explanation: "Non-blocking assignment infers a physical D flip-flop." },
    ],
  },
  {
    id: "counter-4bit",
    title: "4-Bit Up Counter",
    category: "Sequential",
    difficulty: "Intermediate",
    description: "Synchronous 4-bit counter incrementing every clock cycle.",
    code: `module counter4(
  input clk,
  input rst,
  input en,
  output reg [3:0] count
);
  always @(posedge clk) begin
    if (rst)      count <= 4'b0000;
    else if (en)  count <= count + 4'b0001;
  end
endmodule`,
    lineByLine: [
      { lineHint: "output reg [3:0] count", explanation: "4-bit wide register holding values 0 through 15." },
      { lineHint: "count <= count + 4'b0001", explanation: "Wraps naturally from 15 (4'b1111) back to 0." },
    ],
  },
  {
    id: "shift-register",
    title: "4-Bit Shift Register (SIPO)",
    category: "Sequential",
    difficulty: "Intermediate",
    description: "Shifts serial input bits across 4 flip-flops on each clock edge.",
    code: `module shift_reg4(
  input clk,
  input rst,
  input din,
  output reg [3:0] q
);
  always @(posedge clk) begin
    if (rst) q <= 4'b0000;
    else     q <= {q[2:0], din};
  end
endmodule`,
    lineByLine: [
      { lineHint: "{q[2:0], din}", explanation: "Concatenation shifts bits left and inserts `din` at bit 0." },
    ],
  },
  {
    id: "alu-4bit",
    title: "4-Bit Arithmetic Logic Unit (ALU)",
    category: "Arithmetic & Datapath",
    difficulty: "Intermediate",
    description: "Supports ADD, SUB, AND, and OR operations via 2-bit opcode.",
    code: `module alu4(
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
    lineByLine: [
      { lineHint: "always @(*)", explanation: "Combinational block re-evaluates whenever a, b, or op changes." },
      { lineHint: "assign zero = (result == 4'b0000);", explanation: "Zero status flag used by CPU conditional branch instructions." },
    ],
  },
  {
    id: "sync-fifo",
    title: "Synchronous FIFO (8x8)",
    category: "Arithmetic & Datapath",
    difficulty: "Advanced",
    description: "8-entry circular buffer with full/empty flags for producer-consumer decoupling.",
    code: `module sync_fifo #(parameter DEPTH=8, WIDTH=8)(
  input clk,
  input rst,
  input wr_en,
  input rd_en,
  input  [WIDTH-1:0] din,
  output reg [WIDTH-1:0] dout,
  output full,
  output empty
);
  reg [WIDTH-1:0] mem [0:DEPTH-1];
  reg [2:0] wr_ptr, rd_ptr;
  reg [3:0] count;

  assign full  = (count == DEPTH);
  assign empty = (count == 0);

  always @(posedge clk) begin
    if (rst) begin
      wr_ptr <= 0; rd_ptr <= 0; count <= 0; dout <= 0;
    end else begin
      if (wr_en && !full) begin
        mem[wr_ptr] <= din;
        wr_ptr <= wr_ptr + 1'b1;
      end
      if (rd_en && !empty) begin
        dout <= mem[rd_ptr];
        rd_ptr <= rd_ptr + 1'b1;
      end
      case ({wr_en && !full, rd_en && !empty})
        2'b10: count <= count + 1'b1;
        2'b01: count <= count - 1'b1;
        default: count <= count;
      endcase
    end
  end
endmodule`,
    lineByLine: [
      { lineHint: "mem [0:DEPTH-1]", explanation: "Synthesizes to registers or SRAM macro depending on depth." },
      { lineHint: "case ({wr_en && !full, rd_en && !empty})", explanation: "Tracks occupancy safely even on simultaneous read+write." },
    ],
  },
  {
    id: "sequence-fsm",
    title: "Moore Sequence Detector FSM (101)",
    category: "Controller & Protocol",
    difficulty: "Intermediate",
    description: "Classic 4-state Moore finite state machine detecting serial pattern `101`.",
    code: `module seq_101_fsm(
  input clk,
  input rst,
  input din,
  output reg detected
);
  localparam S_IDLE = 2'b00, S_1 = 2'b01, S_10 = 2'b10, S_101 = 2'b11;
  reg [1:0] state, next_state;

  always @(posedge clk) begin
    if (rst) state <= S_IDLE;
    else     state <= next_state;
  end

  always @(*) begin
    detected = (state == S_101);
    case (state)
      S_IDLE: next_state = din ? S_1 : S_IDLE;
      S_1:    next_state = din ? S_1 : S_10;
      S_10:   next_state = din ? S_101 : S_IDLE;
      S_101:  next_state = din ? S_1 : S_10;
      default: next_state = S_IDLE;
    endcase
  end
endmodule`,
    lineByLine: [
      { lineHint: "Two-always FSM style", explanation: "Separates sequential state register from combinational next-state logic." },
    ],
  },
  {
    id: "traffic-light",
    title: "Traffic Light Controller FSM",
    category: "Controller & Protocol",
    difficulty: "Intermediate",
    description: "Timed RED → GREEN → YELLOW highway/side-road controller.",
    code: `module traffic_controller(
  input clk,
  input rst,
  input sensor_side,
  output reg [2:0] main_light, // {R, Y, G}
  output reg [2:0] side_light
);
  localparam MAIN_G = 2'd0, MAIN_Y = 2'd1, SIDE_G = 2'd2, SIDE_Y = 2'd3;
  reg [1:0] state;
  reg [3:0] timer;

  always @(posedge clk) begin
    if (rst) begin
      state <= MAIN_G; timer <= 0;
    end else begin
      timer <= timer + 1'b1;
      case (state)
        MAIN_G: if (sensor_side && timer >= 4'd8) begin state <= MAIN_Y; timer <= 0; end
        MAIN_Y: if (timer >= 4'd2) begin state <= SIDE_G; timer <= 0; end
        SIDE_G: if (timer >= 4'd5) begin state <= SIDE_Y; timer <= 0; end
        SIDE_Y: if (timer >= 4'd2) begin state <= MAIN_G; timer <= 0; end
      endcase
    end
  end

  always @(*) begin
    main_light = 3'b100; side_light = 3'b100;
    case (state)
      MAIN_G: begin main_light = 3'b001; side_light = 3'b100; end
      MAIN_Y: begin main_light = 3'b010; side_light = 3'b100; end
      SIDE_G: begin main_light = 3'b100; side_light = 3'b001; end
      SIDE_Y: begin main_light = 3'b100; side_light = 3'b010; end
    endcase
  end
endmodule`,
    lineByLine: [
      { lineHint: "{R, Y, G}", explanation: "One-hot lamp encoding ensures mutually exclusive green phases." },
    ],
  },
  {
    id: "uart-tx",
    title: "UART Serial Transmitter (8N1)",
    category: "Controller & Protocol",
    difficulty: "Advanced",
    description: "Transmits 1 start bit, 8 data bits LSB-first, and 1 stop bit.",
    code: `module uart_tx #(parameter CLKS_PER_BIT = 16)(
  input clk,
  input rst,
  input tx_start,
  input [7:0] tx_data,
  output reg tx_serial,
  output reg tx_busy
);
  localparam IDLE=2'd0, START=2'd1, DATA=2'd2, STOP=2'd3;
  reg [1:0] state;
  reg [4:0] clk_cnt;
  reg [2:0] bit_idx;
  reg [7:0] shift_reg;

  always @(posedge clk) begin
    if (rst) begin
      state <= IDLE; tx_serial <= 1'b1; tx_busy <= 1'b0;
      clk_cnt <= 0; bit_idx <= 0;
    end else begin
      case (state)
        IDLE: begin
          tx_serial <= 1'b1;
          if (tx_start) begin
            shift_reg <= tx_data; tx_busy <= 1'b1;
            clk_cnt <= 0; state <= START;
          end else tx_busy <= 1'b0;
        end
        START: begin
          tx_serial <= 1'b0;
          if (clk_cnt == CLKS_PER_BIT-1) begin clk_cnt <= 0; bit_idx <= 0; state <= DATA; end
          else clk_cnt <= clk_cnt + 1'b1;
        end
        DATA: begin
          tx_serial <= shift_reg[bit_idx];
          if (clk_cnt == CLKS_PER_BIT-1) begin
            clk_cnt <= 0;
            if (bit_idx == 3'd7) state <= STOP;
            else bit_idx <= bit_idx + 1'b1;
          end else clk_cnt <= clk_cnt + 1'b1;
        end
        STOP: begin
          tx_serial <= 1'b1;
          if (clk_cnt == CLKS_PER_BIT-1) begin state <= IDLE; tx_busy <= 1'b0; end
          else clk_cnt <= clk_cnt + 1'b1;
        end
      endcase
    end
  end
endmodule`,
    lineByLine: [
      { lineHint: "tx_serial <= 1'b0 (START)", explanation: "UART idle line is HIGH; pulling LOW for 1 baud period signals start bit." },
      { lineHint: "shift_reg[bit_idx]", explanation: "Streams bit 0 through bit 7 sequentially at baud rate." },
    ],
  },
];
