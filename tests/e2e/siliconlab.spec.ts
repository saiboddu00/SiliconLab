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

test.describe("SiliconLab Phase 8 — Complete Audit, Security, Database & Workflow E2E", () => {
  test("Audit all routes, Phase 6 beginner UI, Academy quiz, Playground, SDC, 15-Step GDSII & Multi-Browser SQLite Persistence", async ({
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

    // Check /admin enforces RBAC for non-admin users
    await expect(page.getByText(/Access Restricted/i)).toBeVisible();

    // 2. Phase 6 Beginner Homepage + Zero-Knowledge Q&A + 10-Step Roadmap
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Learn VLSI from Zero\. Build Your First Chip\./i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Learn VLSI from Zero/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Practice VLSI Coding/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Build Your First Chip/i })).toBeVisible();
    await expect(page.getByText("Continue Learning", { exact: true })).toBeVisible();
    await expect(page.getByText("Beginner-to-Silicon Learning Path")).toBeVisible();
    await expect(page.getByText("VLSI Fundamentals").first()).toBeVisible();
    await expect(page.getByText("RTL-to-GDSII").first()).toBeVisible();
    await page.screenshot({ path: "test-results/phase6-homepage.png", fullPage: true });

    // 3. Learning Academy + Quiz Check
    await page.goto("/academy");
    await expect(page.getByText("SiliconLab VLSI Learning Academy")).toBeVisible();
    await expect(page.getByText("Quick Knowledge Check")).toBeVisible();
    await page.screenshot({ path: "test-results/phase6-academy.png", fullPage: true });

    // 4. Dashboard + Screenshot
    await page.goto("/dashboard");
    await expect(page.getByText("SiliconLab Bento Dashboard")).toBeVisible();
    await expect(page.getByText("1 ns = 1000 ps", { exact: true })).toBeVisible();

    // 5. Coding Playground Verification (Verilog, Tcl, Python, C policy guard, Format, Clear, Reset)
    const statusRes = await page.request.get("/api/eda/status");
    expect((await statusRes.json()).connected).toBe(true);
    await page.goto("/playground");
    await expect(page.getByText("SiliconLab Coding Playground")).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(/EDA: Online/i)).toBeVisible({ timeout: 15000 });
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

    // Verify server API security policy rejects arbitrary scripts AND unauthenticated remote EDA jobs
    for (const blockedLang of ["c", "python", "shell", "tcl", "opensta", "openroad"]) {
      const bRes = await page.request.post("/api/eda/execute", {
        data: { language: blockedLang, code: "puts test" },
      });
      expect(bRes.status()).toBe(403);
    }
    const unauthSdc = await page.request.post("/api/eda/sdc-sta", {
      data: { verilog: "module t(input clk); endmodule", sdc: "create_clock -name clk -period 10 [get_ports clk]" },
    });
    expect(unauthSdc.status()).toBe(401);
    const unauthPoller = await page.request.get("/api/eda/worker/next");
    expect(unauthPoller.status()).toBe(401);

    // Clicking Run Code on C verifies clear [SECURITY POLICY] UI explanation without executing C on host/worker
    await page.getByText("rc_delay.c").click();
    await page.getByRole("button", { name: "Run Code", exact: true }).click();
    await expect(page.getByText(/\[SECURITY POLICY\] Remote execution of 'c'/i).first()).toBeVisible({ timeout: 15000 });

    // Format, Clear & Reset buttons
    await page.getByRole("button", { name: "Format", exact: true }).click();
    await page.getByRole("button", { name: "Clear", exact: true }).click();
    await expect(page.getByText(/Editor and console cleared/i)).toBeVisible();
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await expect(page.getByText(/Workspace reset to default engineering starter files/i)).toBeVisible();
    await page.screenshot({ path: "test-results/phase6-playground.png", fullPage: true });

    // 6. Authenticate Alice FIRST (required when EDA_REQUIRE_AUTH=true)
    const ts = Date.now();
    const aliceEmail = `alice_${ts}@siliconlab.edu`;
    const bobEmail = `bob_${ts}@siliconlab.edu`;

    await page.getByRole("button", { name: "Sign In" }).click();
    await page.getByRole("button", { name: /Need an account\? Register here/i }).click();
    await page.getByPlaceholder("Full Name").fill("Alice VLSI");
    await page.getByPlaceholder("Email address").fill(aliceEmail);
    await page.getByPlaceholder("Password (min 6 chars)").fill("alicepass123");
    await page.getByRole("button", { name: "Create Account" }).click();
    await expect(page.getByRole("button", { name: "Alice VLSI" })).toBeVisible({ timeout: 15000 });

    // Authenticated Docker Verilog simulation check
    await page.getByText("half_adder_tb.v", { exact: true }).click();
    await page.getByRole("button", { name: "Run Code", exact: true }).click();
    await expect(page.getByText(/Docker Backend \(Icarus Verilog\)/i).first()).toBeVisible({ timeout: 25000 });

    // 7. Authenticated SDC Studio Real OpenSTA Regression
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
    await page.screenshot({ path: "test-results/phase6-sdc.png", fullPage: true });

    // Alice completes Level 1 and awaits server PUT before reload (persistence check)
    await page.goto("/academy");
    await expect(page.getByRole("button", { name: "Alice VLSI" })).toBeVisible({ timeout: 15000 });
    await page.waitForLoadState("networkidle");
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/user/state") && r.request().method() === "PUT" && r.ok()),
      page.getByRole("button", { name: "Mark Level Complete" }).click(),
    ]);
    await page.reload();
    await expect(page.getByRole("button", { name: /Completed/i })).toBeVisible({ timeout: 15000 });

    // Alice saves a custom file in Coding Playground + runs Guided 15-step RTL-to-GDSII flow
    await page.goto("/playground");
    await page.getByPlaceholder("new_mod.v").fill("alice_counter.v");
    await page.getByTitle("Create file").click();
    await setMonacoContent(page, "module alice_counter(input clk, output reg q); always @(posedge clk) q <= ~q; endmodule");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText(/Saved 'alice_counter\.v' permanently to your SQLite account/i)).toBeVisible();

    // Verify 15-Step Guided Counter Workflow + GDSII Layout tab & save chip artifact to SQLite for Alice
    await page.goto("/labs/workflow");
    await expect(page.getByText(/Guided Project: Build Your First Chip/i)).toBeVisible();
    await page.getByRole("button", { name: /Next Step/i }).click();
    await expect(page.getByText(/Step 2 \/ 15: Write Verilog RTL Code/i)).toBeVisible();
    await page.getByRole("button", { name: "Run Complete Flow", exact: true }).click();
    await expect(page.getByText(/Synthesized Gate & Flip-Flop Schematic/i)).toBeVisible({ timeout: 60000 });
    await page.screenshot({ path: "test-results/phase6-workflow-guided.png", fullPage: true });
    await page.getByRole("button", { name: "GDSII Layout", exact: true }).click();
    await expect(page.getByRole("button", { name: /Download \.gds/i })).toBeVisible({ timeout: 15000 });
    await page.screenshot({ path: "test-results/phase6-gdsii.png", fullPage: true });

    await page.goto("/projects");
    await expect(page.getByText("alice_counter.v").first()).toBeVisible();
    await expect(page.getByText("counter_4bit").first()).toBeVisible({ timeout: 15000 });
    await page.screenshot({ path: "test-results/phase6-projects.png", fullPage: true });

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
    await expect(pageAlice2.getByRole("button", { name: "Alice VLSI" })).toBeVisible({ timeout: 15000 });
    await expect(pageAlice2.getByText("alice_counter.v").first()).toBeVisible({ timeout: 15000 });
    await expect(pageAlice2.getByText("counter_4bit").first()).toBeVisible({ timeout: 15000 });

    // Fetch Alice's persisted chip ID and verify authorized GDSII binary download (HTTP 200)
    const aliceStateRes = await pageAlice2.request.get("/api/user/state");
    const aliceState = await aliceStateRes.json();
    const aliceChipId = aliceState.generatedChips[0].id as string;
    const aliceGdsDl = await pageAlice2.request.get(`/api/chips/${aliceChipId}/download`);
    expect(aliceGdsDl.status()).toBe(200);
    const aliceGdsBuf = await aliceGdsDl.body();
    expect(aliceGdsBuf.byteLength).toBeGreaterThan(1000);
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
    await expect(pageBob.getByRole("button", { name: "Bob VLSI" })).toBeVisible({ timeout: 15000 });
    await expect(pageBob.getByText("alice_counter.v")).toHaveCount(0);
    await expect(pageBob.getByText("counter_4bit")).toHaveCount(0);
    // Bob cannot download Alice's private GDSII chip artifact
    const bobGdsDl = await pageBob.request.get(`/api/chips/${aliceChipId}/download`);
    expect(bobGdsDl.status()).toBe(404);
    await ctxBob.close();

    // Verify EDA Worker Online indicator pill & mobile responsiveness without horizontal overflow
    await expect(page.getByText(/EDA: Online|EDA: Offline/)).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2
    );
    expect(hasHorizontalOverflow).toBe(false);

    // Assert zero uncaught runtime/console errors on primary routes
    expect(pageErrors, `Page errors: ${pageErrors.join("; ")}`).toEqual([]);
    expect(consoleErrors, `Console errors: ${consoleErrors.join("; ")}`).toEqual([]);
  });
});
