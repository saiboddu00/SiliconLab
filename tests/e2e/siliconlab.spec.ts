import { test, expect } from "@playwright/test";

async function setMonacoContent(page: import("@playwright/test").Page, text: string) {
  await page.locator(".monaco-editor").first().click();
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Backspace");
  await page.keyboard.insertText(text);
}

test.describe("SiliconLab Platform Phase 4.1 Complete E2E Verification", () => {
  test("Landing, Dashboard, SDC Studio Bug Fixes & UI Redesign, Waveform, Workflow GDSII, Auth & Mobile", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Landing Page
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /From Zero Knowledge to Silicon Engineering/i })).toBeVisible();

    // 2. Dashboard (exact 1000 ps, tool names)
    await page.goto("/dashboard");
    await expect(page.getByText("SiliconLab Bento Dashboard")).toBeVisible();
    await expect(page.getByText("1 ns = 1000 ps", { exact: true })).toBeVisible();
    await expect(page.getByText("Clock & Frequency Lab", { exact: true }).first()).toBeVisible();

    // 3. Calculators
    await page.goto("/calculators/clock");
    await expect(page.getByText("create_clock -name clk -period 2 [get_ports clk]", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "100 MHz" }).click();
    await expect(page.getByText("create_clock -name clk -period 10 [get_ports clk]", { exact: true })).toBeVisible();

    await page.goto("/calculators/electronics");
    await expect(page.getByText("5.0000 mA", { exact: true })).toBeVisible();

    // 4. STA Lab
    await page.goto("/labs/sta");
    await expect(page.getByText(/Setup Slack:/i).first()).toBeVisible();

    // 5. SDC Studio (Redesigned Full-Width Layout + Real OpenSTA + Bug Fix Verification)
    await page.goto("/labs/sdc");
    await expect(page.getByText("SDC Constraint Studio & Real OpenSTA Laboratory")).toBeVisible();
    // Wait for Monaco editor to mount
    await expect(page.locator(".monaco-editor").first()).toBeVisible({ timeout: 20000 });

    // Case A: Default 10 ns clock -> 100 MHz, Real OpenSTA Verified
    await page.getByRole("button", { name: "Run Code", exact: true }).click();
    await expect(page.getByText("Real OpenSTA Verified")).toBeVisible({ timeout: 45000 });
    await expect(page.getByText("100 MHz").first()).toBeVisible();
    await expect(page.getByText("5 ns", { exact: true }).first()).toBeVisible();

    // Capture Desktop screenshot after valid execution
    await page.screenshot({
      path: "test-results/sdc-studio-desktop.png",
      fullPage: true,
    });

    // Case B: Custom 30% duty cycle (-waveform {0 3}) & Results Outdated check
    await setMonacoContent(page, "create_clock -name clk -period 10 -waveform {0 3} [get_ports clk]");
    await expect(page.getByText(/Results Outdated/i)).toBeVisible();
    await page.getByRole("button", { name: "Run Code", exact: true }).click();
    await expect(page.getByText("Real OpenSTA Verified")).toBeVisible({ timeout: 45000 });
    await expect(page.getByText("30%", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("3 ns", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("7 ns", { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/Rising edges:.*0 ns.*10 ns/i)).toBeVisible();
    await expect(page.getByText(/Falling edges:.*3 ns.*13 ns/i)).toBeVisible();

    // Case C: Invalid port detection (wrong_port must FAIL and NEVER show Real OpenSTA Verified)
    await setMonacoContent(page, "create_clock -name clk -period 10 [get_ports wrong_port]");
    await page.getByRole("button", { name: "Run Code", exact: true }).click();
    await expect(page.getByText("Design Validation Failed").first()).toBeVisible();
    await expect(page.getByText("Real OpenSTA Verified")).toHaveCount(0);
    await expect(page.getByText(/Port 'wrong_port' was not found/i).first()).toBeVisible();

    // Case D: Duplicate clock replacement semantics (10 ns then 5 ns -> active 5 ns / 200 MHz!)
    await setMonacoContent(
      page,
      "create_clock -name clk -period 10 [get_ports clk]\ncreate_clock -name clk -period 5 [get_ports clk]"
    );
    await page.getByRole("button", { name: "Run Code", exact: true }).click();
    await expect(page.getByText("Real OpenSTA Verified")).toBeVisible({ timeout: 45000 });
    await expect(page.getByText(/Duplicate Clock Semantics Applied/i)).toBeVisible();
    await expect(page.getByText("5 ns", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("200 MHz").first()).toBeVisible();

    // Case E: Unsafe Tcl security rejection
    await setMonacoContent(page, "exec ls -la");
    await page.getByRole("button", { name: "Run Code", exact: true }).click();
    await expect(page.getByText("Execution Failed").first()).toBeVisible();
    await expect(page.getByText(/Security policy rejected unsafe Tcl/i).first()).toBeVisible();

    // Reset + Collapsible Quick Builder + Collapsible SDC Reference checks
    await page.getByRole("button", { name: "Reset", exact: true }).first().click();
    await page.getByRole("button", { name: /Quick Builder/i }).click();
    await expect(page.getByText(/Quick `create_clock` Command Builder/i)).toBeVisible();
    await page.getByRole("button", { name: "Load from Editor", exact: true }).click();
    await page.getByRole("button", { name: "Insert Command", exact: true }).click();
    await expect(page.getByText(/Updated existing 'create_clock -name clk'/i)).toBeVisible();

    await page.getByRole("button", { name: /SDC Command Reference/i }).click();
    await expect(page.getByText("create_generated_clock").first()).toBeVisible();

    // Laptop 1280x800 screenshot
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole("button", { name: "Run Code", exact: true }).click();
    await expect(page.getByText("Real OpenSTA Verified")).toBeVisible({ timeout: 45000 });
    await page.screenshot({ path: "test-results/sdc-studio-laptop.png" });

    // Mobile 375x812 responsive & horizontal overflow check on SDC Studio
    await page.setViewportSize({ width: 375, height: 812 });
    const hasOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(hasOverflow).toBe(false);
    await page.screenshot({ path: "test-results/sdc-studio-mobile.png" });
    await page.setViewportSize({ width: 1440, height: 900 });

    // 6. Digital, CMOS & Physical Labs
    await page.goto("/labs/digital");
    await expect(page.getByText("11111011", { exact: true })).toBeVisible();
    await page.goto("/labs/cmos");
    await expect(page.getByText(/MOSFET Operating Region/i).first()).toBeVisible();
    await page.goto("/labs/physical");
    await expect(page.getByText(/14-Stage Clickable RTL-to-GDSII Pipeline/i).first()).toBeVisible();

    // 7. Coding Playground
    await page.goto("/playground");
    await expect(page.getByText("SiliconLab Coding Playground")).toBeVisible();
    await page.getByRole("button", { name: /Run \/ Compile/i }).click();
    await expect(page.getByText(/sum=1 carry=0/i).first()).toBeVisible();

    // 8. Academy, Settings, Admin (no Telugu)
    await page.goto("/academy");
    await expect(page.getByText("SiliconLab VLSI Learning Academy")).toBeVisible();
    await page.goto("/settings");
    await expect(page.getByText("Personalize Learning, Theme, Precision & Data")).toBeVisible();
    await page.goto("/admin");
    await expect(page.getByText("Administration, Content Lifecycle & Feature Flags")).toBeVisible();

    // 9. Complete RTL-to-GDSII Flow Regression (/labs/workflow)
    await page.goto("/labs/workflow");
    await expect(page.getByText("Interactive RTL-to-GDSII Design & Execution Workspace")).toBeVisible();
    await page.getByRole("button", { name: /Run Simulation/i }).click();
    await page.getByRole("button", { name: "Synthesize", exact: true }).click();
    await expect(page.getByText(/40\.432/i).first()).toBeVisible({ timeout: 25000 });
    await page.getByRole("button", { name: "Analyze Timing", exact: true }).click();
    await expect(page.getByText(/WNS:/i).first()).toBeVisible({ timeout: 25000 });
    await page.getByRole("button", { name: "Generate Chip", exact: true }).click();
    await expect(page.getByText(/Synthesized Gate & Flip-Flop Schematic/i)).toBeVisible({ timeout: 60000 });
    await page.getByRole("button", { name: "GDSII Layout", exact: true }).click();
    await expect(page.getByRole("button", { name: /Download \.gds/i })).toBeVisible();

    // 10. User Account Registration & SQLite Persistence
    const uniqueEmail = `student_${Date.now()}@siliconlab.edu`;
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.getByRole("button", { name: /Need an account\? Register here/i }).click();
    await page.getByPlaceholder("Full Name").fill("Test Student");
    await page.getByPlaceholder("Email address").fill(uniqueEmail);
    await page.getByPlaceholder("Password (min 6 chars)").fill("pass1234");
    await page.getByRole("button", { name: "Create Account" }).click();
    await expect(page.getByRole("button", { name: "Test Student" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "Test Student" })).toBeVisible();
  });
});
