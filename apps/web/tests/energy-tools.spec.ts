import { expect, test } from "@playwright/test";

test("solar panel count calculator rounds up, shows the real array and resets", async ({ page }) => {
  await page.goto("/tools/solar-panel-count-calculator/");
  await expect(page.locator("h1")).toContainText("panels");

  await page.getByRole("button", { name: "Count the panels" }).click();
  await expect(page.locator("[data-result-primary]")).toHaveText("14 panels");
  await expect(page.locator('[data-result-row="actual"]')).toHaveText("6.3 kWp");
  await expect(page.locator('[data-result-row="area"]')).toHaveText("26.6 m²");
  await expect(page.locator('[data-result-row="strings"]')).toHaveText("7 + 7");

  await page.locator('input[name="targetKwp"]').fill("5.85");
  await page.getByRole("button", { name: "Count the panels" }).click();
  await expect(page.locator("[data-result-primary]")).toHaveText("13 panels");
  await expect(page.locator('[data-result-row="actual"]')).toHaveText("5.85 kWp");
  await expect(page.locator('[data-result-row="strings"]')).toHaveText("7 + 6");

  await page.locator('input[name="targetKwp"]').fill("");
  await page.getByRole("button", { name: "Count the panels" }).click();
  await expect(page.locator("[data-result]")).toHaveAttribute("data-state", "error");
  await expect(page.locator("[data-result-content]")).toBeHidden();
  await expect(page.locator('[data-error-for="targetKwp"]')).toContainText("Enter a finite number");

  await page.getByRole("button", { name: "Reset example" }).click();
  await expect(page.locator('input[name="targetKwp"]')).toHaveValue("6");
  await expect(page.locator("[data-result]")).toHaveAttribute("data-state", "idle");
});

test("the panel count page links onward to the Home Energy Studio and renders a result without overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/solar-panel-count-calculator/");
  await expect(page.locator('a[href="/tools/home-energy-studio/"]').first()).toBeVisible();
  const overflow = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    inner: window.innerWidth
  }));
  expect(overflow.width).toBeLessThanOrEqual(overflow.inner + 1);
});

test("Home Energy Studio turns the example inputs into an architecture sketch and updates it", async ({ page }) => {
  await page.goto("/tools/home-energy-studio/");
  await expect(page.locator("h1")).toHaveCount(1);

  const metric = (key: string) => page.locator(`.studio-metric [data-plan="${key}"]`);
  await expect(metric("panelCount")).toHaveText("14 panels");
  await expect(metric("panelSub")).toContainText("6.3 kWp actual");
  await expect(metric("generation")).toHaveText("5,985 kWh");
  await expect(metric("battery")).toHaveText("13.5 kWh");
  await expect(metric("heating")).toContainText("Saves £51/yr");
  await expect(page.locator("[data-studio-diagram]")).toContainText("14 × 450 W");
  await expect(page.locator("[data-heat-pump-node]")).not.toHaveClass(/is-hidden/);

  await page.locator('input[name="targetKwp"]').fill("8");
  await page.getByRole("button", { name: "Draw the system" }).click();
  await expect(metric("panelCount")).toHaveText("18 panels");
  await expect(metric("panelSub")).toContainText("8.1 kWp actual");
  await expect(page.locator("[data-studio-diagram]")).toContainText("18 × 450 W");
  await expect(page.locator("[data-studio-status]")).toContainText("Plan updated");

  await page.locator('input[name="annualGasKwh"]').fill("");
  await page.locator('input[name="electrifyHeating"]').uncheck();
  await expect(page.locator('input[name="annualGasKwh"]')).toBeDisabled();
  await page.getByRole("button", { name: "Draw the system" }).click();
  await expect(metric("heating")).toHaveText("Not modelled");
  await expect(page.locator("[data-heat-pump-node]")).toHaveClass(/is-hidden/);
  await expect(page.locator("[data-studio-status]")).toContainText("Plan updated");

  await page.getByRole("button", { name: "Reset example" }).click();
  await expect(page.locator('input[name="targetKwp"]')).toHaveValue("6");
  await expect(page.locator('input[name="electrifyHeating"]')).toBeChecked();
  await expect(page.locator('input[name="annualGasKwh"]')).toBeEnabled();
  await expect(metric("panelCount")).toHaveText("14 panels");
  await expect(metric("heating")).toContainText("Saves £51/yr");
});

test("Home Energy Studio reports invalid fields instead of a fresh-looking plan", async ({ page }) => {
  await page.goto("/tools/home-energy-studio/");
  await page.locator('input[name="targetKwp"]').fill("");
  await page.locator('input[name="heatPumpScop"]').fill("0");
  await page.getByRole("button", { name: "Draw the system" }).click();
  await expect(page.locator('[data-error-for="targetKwp"]')).toContainText("Enter a finite number");
  await expect(page.locator('[data-error-for="heatPumpScop"]')).toBeVisible();
  await expect(page.locator("[data-studio-status]")).toContainText("Check the highlighted fields");
});

test("Home Energy Studio is usable at phone width and moves focus to the result", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/home-energy-studio/");
  const overflow = await page.evaluate(() => ({
    width: document.documentElement.scrollWidth,
    inner: window.innerWidth
  }));
  expect(overflow.width).toBeLessThanOrEqual(overflow.inner + 1);
  await page.locator('input[name="targetKwp"]').fill("6");
  await page.getByRole("button", { name: "Draw the system" }).click();
  await expect(page.locator("[data-studio-result]")).toBeFocused();
  await expect(page.locator(".studio-metric [data-plan='panelCount']")).toHaveText("14 panels");
});

test("new tool and guide pages only link to public routes that resolve", async ({ page }) => {
  for (const route of [
    "/tools/home-energy-studio/",
    "/tools/solar-panel-count-calculator/",
    "/guides/solar-payback-heat-pump-whole-home-uk/",
    "/tools/"
  ]) {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    const hrefs = await page.locator('a[href^="/"]').evaluateAll((links) =>
      [...new Set(links.map((link) => link.getAttribute("href") ?? "").filter(Boolean))]
    );
    expect(hrefs.length, route).toBeGreaterThan(4);
    for (const href of hrefs) {
      const pathname = new URL(href, "http://127.0.0.1:4321").pathname;
      const response = await page.request.get(pathname);
      expect(response.status(), `${route} -> ${pathname}`).toBe(200);
    }
  }
});
