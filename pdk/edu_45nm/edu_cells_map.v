/* Technology map from Yosys internal $_* gate primitives to SiliconLab edu_45nm standard cells */
module \$_NOT_ (input A, output Y);
  INV_X1 _TECHMAP_REPLACE_ (.A(A), .Y(Y));
endmodule

module \$_BUF_ (input A, output Y);
  BUF_X1 _TECHMAP_REPLACE_ (.A(A), .Z(Y));
endmodule

module \$_AND_ (input A, input B, output Y);
  AND2_X1 _TECHMAP_REPLACE_ (.A1(A), .A2(B), .ZN(Y));
endmodule

module \$_OR_ (input A, input B, output Y);
  OR2_X1 _TECHMAP_REPLACE_ (.A1(A), .A2(B), .ZN(Y));
endmodule

module \$_NAND_ (input A, input B, output Y);
  NAND2_X1 _TECHMAP_REPLACE_ (.A1(A), .A2(B), .ZN(Y));
endmodule

module \$_NOR_ (input A, input B, output Y);
  NOR2_X1 _TECHMAP_REPLACE_ (.A1(A), .A2(B), .ZN(Y));
endmodule

module \$_XOR_ (input A, input B, output Y);
  XOR2_X1 _TECHMAP_REPLACE_ (.A(A), .B(B), .Z(Y));
endmodule

module \$_MUX_ (input A, input B, input S, output Y);
  MUX2_X1 _TECHMAP_REPLACE_ (.A(A), .B(B), .S(S), .Z(Y));
endmodule
