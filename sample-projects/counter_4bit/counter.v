module counter_4bit (
  input  wire       clk,
  input  wire       rst_n,
  input  wire       en,
  output reg  [3:0] count
);
  always @(posedge clk) begin
    if (!rst_n)
      count <= 4'b0000;
    else if (en)
      count <= count + 4'b0001;
  end
endmodule
