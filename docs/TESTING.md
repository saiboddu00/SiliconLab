# Testing Documentation

## Unit Tests (Vitest)
Located in `tests/unit/engineering-accuracy.test.ts`:
- Clock conversions: 50 MHz = 20 ns, 100 MHz = 10 ns, 500 MHz = 2 ns, 1 GHz = 1 ns.
- Time unit conversions: 1 ns = 1000 ps.
- Duty cycle: 10 ns @ 50% = 5 ns HIGH & 5 ns LOW.
- Ohm's Law: 5 V across 1 kΩ = 5 mA.
- All logic gate truth tables (AND, OR, NOT, NAND, NOR, XOR, XNOR).
- Signed/unsigned & 2's complement conversions.
- STA Setup & Hold slack equations.
- SDC command generation, parsing & warning checks.
- Educational Verilog simulation & VCD parsing.
- Invalid input error handling.

Run with: `npm run test` (or `npm.cmd run test` on restricted PowerShell).

## End-to-End Browser Tests (Playwright)
Located in `tests/e2e/siliconlab.spec.ts`. Verifies navigation, calculator updates, dark/light theme, and interactive laboratories in a real Chromium browser.
