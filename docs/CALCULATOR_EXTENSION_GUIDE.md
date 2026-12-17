# Calculator Extension Guide

SiliconLab uses a **schema-driven calculator registry** (`src/engines/calculator-registry.ts`) so new calculators can be added without modifying UI layouts or routing.

## Adding a Calculator in Code
1. Add a pure compute function in `src/engines/` and unit test it in `tests/unit/`.
2. Register a new `computeKey` case in `evaluateRegistryCalculator()` inside `src/engines/calculator-registry.ts`.
3. Add a `CalculatorDefinition` entry to `CALCULATOR_REGISTRY` with:
   - `fields` (type, unit, min/max/step, meaning)
   - `formulaLatex`, `formulaSymbols`, `conceptIntro`, `whyRequired`, `whereUsed`
   - `presets`, `commonMistakes`, `interviewQuestions`, `practiceProblems`
4. Visit `/calculators/<id>` — `UniversalCalculatorShell` renders all 21 educational sections and 11 controls automatically.

## Adding via Admin Dashboard
Administrators can register safe variants bound to reviewed compute kernels directly at `/admin`. Arbitrary unsafe `eval` code execution is never permitted.
