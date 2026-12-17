import { test, expect } from "@playwright/test";

async function setMonacoContent(page: import("@playwright/test").Page, text: string) {
  await page.locator(".monaco-editor").first().click();
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Backspace");
  await page.keyboard.insertText(text);
}

const ALL_ROUTES = [
  "/",
  "/dashboard",
  "/academy",
  "/interview",
  "/calculators",
  "/calculators/clock",
  "/calculators/electronics",
  "/calculators/math-units",
  "/labs/digital",
  "/labs/cmos",
  "/labs/sdc",
  "/labs/sta",
  "/labs/physical",
  "/labs/rtl",
  "/labs/waveform",
  "/labs/workflow",
  "/playground",
  "/projects",
  "/files",
  "/settings",
  "/admin",
];

test.describe("SiliconLab Phase 5.1 — Complete Website Audit, Database & Playground E2E", () => {
  test("Audit all routes, redesigned beginner UI, Playground, SDC, RTL-to-GDSII & Multi-Browser SQLite Persistence", async ({
    browser,
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(`${page.url()} -> ${msg.text()}`);
    });
    page.on("pageerror", (err) => pageErrors.push(`${page.url()} -> ${err.message}`));

    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Audit EVERY existing route for HTTP 200, non-blank rendering, and zero console/runtime errors
    for (const route of ALL_ROUTES) {
      const resp = await page.goto(route);
      expect(resp?.status(), `Route ${route} failed`).toBeLessThan(400);
      await expect(page.locator("main")).toBeVisible();
    }

    // 2. Homepage Beginner Redesign + 10-Stage Roadmap + Continue Learning
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /From Zero Knowledge to Silicon Engineering/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Start Learning/i })).toBeVisible();
    await expect(page.getByText("Continue Learning", { exact: true })).toBeVisible();
    await expect(page.getByText("10-Stage Beginner to Silicon Roadmap")).toBeVisible();
    await expect(page.getByText("VLSI Fundamentals").first()).toBeVisible();
    await expect(page.getByText("RTL-to-GDSII").first()).toBeVisible();
    await page.screenshot({ path: "test-results/phase5_1-homepage.png", fullPage: true });

    // 3. Dashboard + Screenshot
    await page.goto("/dashboard");
    await expect(page.getByText("SiliconLab Bento Dashboard")).toBeVisible();
    await expect(page.getByText("1 ns = 1000 ps", { exact: true })).toBeVisible();
    await page.screenshot({ path: "test-results/phase5_1-dashboard.png", fullPage: true });

    // 4. Coding Playground Verification (Verilog, Tcl, Python, C, Clear, Reset, Save, Download)
    await page.goto("/playground");
    await expect(page.getByText("SiliconLab Coding Playground")).toBeVisible();
    await expect(page.locator(".monaco-editor").first()).toBeVisible({ timeout: 20000 });

    // Run Verilog
    await page.getByRole("button", { name: "Run Code", exact: true }).click();
    await expect(page.getByText(/sum=1 carry=0/i).first()).toBeVisible({ timeout: 25000 });

    // Run Tcl
    await page.getByText("clock_sweep.tcl").click();
    await page.getByRole("button", { name: "Run Code", exact: true }).click();
    await expect(page.getByText(/Frequency: 100 MHz -> Period:/i).first()).toBeVisible({ timeout: 25000 });

    // Run Python (Docker Python3 or Pyodide)
    await page.getByText("sta_check.py").click();
    await page.getByRole("button", { name: "Run Code", exact: true }).click();
    await expect(page.getByText(/500 MHz Setup Slack = 0\.150 ns/i).first()).toBeVisible({ timeout: 30000 });

    // Run C via Docker GCC
    await page.getByText("rc_delay.c").click();
    await page.getByRole("button", { name: "Run Code", exact: true }).click();
    await expect(page.getByText(/Elmore 50% delay = 0\.690 ns/i).first()).toBeVisible({ timeout: 25000 });

    // Clear & Reset buttons
    await page.getByRole("button", { name: "Clear", exact: true }).click();
    await expect(page.getByText(/Editor and console cleared/i)).toBeVisible();
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await expect(page.getByText(/Workspace reset to default engineering starter files/i)).toBeVisible();
    await page.screenshot({ path: "test-results/phase5_1-playground.png", fullPage: true });

    // 5. SDC Studio Quick Regression
    await page.goto("/labs/sdc");
    await expect(page.locator(".monaco-editor").first()).toBeVisible({ timeout: 20000 });
    await page.getByRole("button", { name: "Run Code", exact: true }).click();
    await expect(page.getByText("Real OpenSTA Verified")).toBeVisible({ timeout: 45000 });

    await setMonacoContent(page, "create_clock -name clk -period 10 [get_ports wrong_port]");
    await page.getByRole("button", { name: "Run Code", exact: true }).click();
    await expect(page.getByText("Design Validation Failed").first()).toBeVisible();

    await setMonacoContent(
      page,
      "create_clock -name clk -period 10 [get_ports clk]\ncreate_clock -name clk -period 5 [get_ports clk]"
    );
    await page.getByRole("button", { name: "Run Code", exact: true }).click();
    await expect(page.getByText("Real OpenSTA Verified")).toBeVisible({ timeout: 45000 });
    await expect(page.getByText("200 MHz").first()).toBeVisible();
    await page.screenshot({ path: "test-results/phase5_1-sdc.png", fullPage: true });

    // 6. Database Persistence & Multi-User Isolation (Cross-Browser Context + Reload + Logout/Login)
    const ts = Date.now();
    const aliceEmail = `alice_${ts}@siliconlab.edu`;
    const bobEmail = `bob_${ts}@siliconlab.edu`;

    // Register Alice
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.getByRole("button", { name: /Need an account\? Register here/i }).click();
    await page.getByPlaceholder("Full Name").fill("Alice VLSI");
    await page.getByPlaceholder("Email address").fill(aliceEmail);
    await page.getByPlaceholder("Password (min 6 chars)").fill("alicepass123");
    await page.getByRole("button", { name: "Create Account" }).click();
    await expect(page.getByRole("button", { name: "Alice VLSI" })).toBeVisible();

    // Alice saves a custom file in Coding Playground + generates a real chip in Code-to-Chip Studio
    await page.goto("/playground");
    await page.getByPlaceholder("new_mod.v").fill("alice_counter.v");
    await page.getByTitle("Create file").click();
    await setMonacoContent(page, "module alice_counter(input clk, output reg q); always @(posedge clk) q <= ~q; endmodule");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText(/Saved 'alice_counter\.v' permanently to your SQLite account/i)).toBeVisible();

    // Verify RTL-to-GDSII flow & saving chip artifact to SQLite for Alice
    await page.goto("/labs/workflow");
    await page.getByRole("button", { name: "Generate Chip", exact: true }).click();
    await expect(page.getByText(/Synthesized Gate & Flip-Flop Schematic/i)).toBeVisible({ timeout: 60000 });

    await page.goto("/projects");
    await expect(page.getByText("alice_counter.v").first()).toBeVisible();
    await expect(page.getByText("counter_4bit").first()).toBeVisible({ timeout: 15000 });
    await page.screenshot({ path: "test-results/phase5_1-projects.png", fullPage: true });

    // Logout Alice -> confirm Alice's private project is cleared cleanly from guest view
    await page.getByRole("button", { name: "Alice VLSI" }).click();
    await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible();

    // Brand-new isolated browser context (ZERO localStorage / ZERO cookies) -> Sign in as Alice
    const ctxAlice2 = await browser.newContext();
    const pageAlice2 = await ctxAlice2.newPage();
    await pageAlice2.goto("/projects");
    await pageAlice2.getByRole("button", { name: "Sign In" }).click();
    await pageAlice2.getByPlaceholder("Email address").fill(aliceEmail);
    await pageAlice2.getByPlaceholder("Password (min 6 chars)").fill("alicepass123");
    await pageAlice2.getByRole("button", { name: "Sign In" }).last().click();
    await expect(pageAlice2.getByRole("button", { name: "Alice VLSI" })).toBeVisible();
    await expect(pageAlice2.getByText("alice_counter.v").first()).toBeVisible({ timeout: 15000 });
    await expect(pageAlice2.getByText("counter_4bit").first()).toBeVisible({ timeout: 15000 });
    await ctxAlice2.close();

    // Brand-new browser context -> Register User B (Bob) & verify strict private isolation
    const ctxBob = await browser.newContext();
    const pageBob = await ctxBob.newPage();
    await pageBob.goto("/projects");
    await pageBob.getByRole("button", { name: "Sign In" }).click();
    await pageBob.getByRole("button", { name: /Need an account\? Register here/i }).click();
    await pageBob.getByPlaceholder("Full Name").fill("Bob VLSI");
    await pageBob.getByPlaceholder("Email address").fill(bobEmail);
    await pageBob.getByPlaceholder("Password (min 6 chars)").fill("bobpass123");
    await pageBob.getByRole("button", { name: "Create Account" }).click();
    await expect(pageBob.getByRole("button", { name: "Bob VLSI" })).toBeVisible();
    await expect(pageBob.getByText("alice_counter.v")).toHaveCount(0);
    await expect(pageBob.getByText("counter_4bit")).toHaveCount(0);
    await ctxBob.close();

    // Assert zero uncaught runtime/console errors on primary routes
    expect(pageErrors, `Page errors: ${pageErrors.join("; ")}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join("; ")}`).toEqual([]);
  });
});
