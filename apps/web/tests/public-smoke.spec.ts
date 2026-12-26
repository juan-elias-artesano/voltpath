import { expect, test, type Page } from "@playwright/test";

const routes = [
  "/",
  "/solar/",
  "/battery-storage/",
  "/backup-power/",
  "/energy-efficiency/",
  "/guides/",
  "/guides/is-a-home-battery-worth-it-uk/",
  "/guides/solar-payback-heat-pump-whole-home-uk/",
  "/tools/",
  "/tools/battery-runtime-calculator/",
  "/tools/backup-battery-sizing-calculator/",
  "/tools/solar-payback-calculator/",
  "/tools/solar-panel-count-calculator/",
  "/tools/home-energy-studio/",
  "/about/",
  "/editorial-policy/",
  "/affiliate-disclosure/",
  "/privacy/",
  "/terms/",
  "/contact/",
  "/authors/voltpath-editorial/"
];

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  return errors;
}

test("every public route has one H1, metadata, canonical and no console errors", async ({ page }) => {
  for (const route of routes) {
    const errors = watchErrors(page);
    const response = await page.goto(route, { waitUntil: "domcontentloaded" });
    expect(response?.status(), route).toBe(200);
    await expect(page.locator("h1"), route).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]'), route).toHaveAttribute(
      "href",
      `http://127.0.0.1:4321${route}`
    );
    await expect(page, route).toHaveTitle(/VoltPath/);
    await expect(page.locator('meta[name="description"]'), route).toHaveAttribute("content", /.+/);
    expect(errors, route).toEqual([]);
    page.removeAllListeners();
  }
});

test("homepage internal links resolve", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const hrefs = await page.locator('a[href^="/"]').evaluateAll((links) =>
    [...new Set(links.map((link) => link.getAttribute("href") ?? "").filter(Boolean))]
  );
  expect(hrefs.length).toBeGreaterThanOrEqual(10);
  for (const href of hrefs) {
    const pathname = new URL(href, "http://127.0.0.1:4321").pathname;
    const response = await page.request.get(pathname);
    expect(response.status(), pathname).toBe(200);
  }
});

test("unknown URL returns a useful 404 with noindex", async ({ page }) => {
  const response = await page.goto("/does-not-exist/");
  expect(response?.status()).toBe(404);
  await expect(page.locator("h1")).toContainText("gone off-grid");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.getByRole("link", { name: "Back to home" })).toHaveAttribute("href", "/");
});

test("static guide has article metadata, breadcrumb links and LinkedIn-parseable JSON-LD", async ({ page }) => {
  await page.goto("/guides/is-a-home-battery-worth-it-uk/");
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "article");
  await expect(page.locator('meta[property="article:published_time"]')).toHaveAttribute(
    "content",
    "2026-12-20T00:00:00.000Z"
  );
  const parsed = await page.locator('script[type="application/ld+json"]').evaluate((node) => JSON.parse(node.textContent ?? "{}"));
  const graph = parsed["@graph"] as Record<string, unknown>[];
  const article = graph.find((item) => item["@type"] === "BlogPosting");
  expect(article?.["headline"]).toBe("Is a home battery worth it in the UK?");
  expect(article?.["datePublished"]).toBe("2026-12-20");
  const crumbs = graph.find((item) => item["@type"] === "BreadcrumbList");
  expect((crumbs?.["itemListElement"] as unknown[])?.length).toBe(3);
  await expect(page.locator(".article-aside .toc-list a").first()).toHaveAttribute("href", /^#/);
  await expect(page.locator(".prose h2").first()).toHaveAttribute("id", /./);
});

test("battery runtime calculator computes, rejects blanks and resets", async ({ page }) => {
  await page.goto("/tools/battery-runtime-calculator/");
  await page.getByRole("button", { name: "Calculate runtime" }).click();
  await expect(page.locator("[data-result-primary]")).toHaveText("16.2 hours");
  await expect(page.locator('[data-result-row="usable"]')).toHaveText("8.1 kWh");
  await expect(page.locator('[data-result-row="days"]')).toHaveText("0.7 days");

  await page.locator('input[name="loadW"]').fill("");
  await page.getByRole("button", { name: "Calculate runtime" }).click();
  await expect(page.locator("[data-result]")).toHaveAttribute("data-state", "error");
  await expect(page.locator("[data-result-content]")).toBeHidden();
  await expect(page.locator('[data-error-for="loadW"]')).toContainText("Enter a finite number");

  await page.getByRole("button", { name: "Reset example" }).click();
  await expect(page.locator('input[name="loadW"]')).toHaveValue("500");
  await expect(page.locator("[data-result]")).toHaveAttribute("data-state", "idle");
  await expect(page.locator('[data-error-for="loadW"]')).toHaveText("");
});

test("backup sizing and solar calculators produce and clear results", async ({ page }) => {
  await page.goto("/tools/backup-battery-sizing-calculator/");
  await page.getByRole("button", { name: "Size the battery" }).click();
  await expect(page.locator("[data-result-primary]")).toHaveText("6.7 kWh");
  await page.locator('input[name="essentialLoadW"]').fill("0");
  await page.getByRole("button", { name: "Size the battery" }).click();
  await expect(page.locator("[data-result-content]")).toBeHidden();
  await expect(page.locator('[data-error-for="essentialLoadW"]')).toContainText("greater than 0");

  await page.goto("/tools/solar-payback-calculator/");
  await page.getByRole("button", { name: "Calculate payback" }).click();
  await expect(page.locator("[data-result-primary]")).toHaveText("11.2 years");
  await expect(page.locator('[data-result-row="benefit"]')).toHaveText("£670");
  await page.locator('input[name="selfConsumptionPct"]').fill("101");
  await page.getByRole("button", { name: "Calculate payback" }).click();
  await expect(page.locator("[data-result-content]")).toBeHidden();
  await expect(page.locator('[data-error-for="selfConsumptionPct"]')).toContainText("no more than 100");
});

test("calculator pages expose WebApplication structured data", async ({ page }) => {
  await page.goto("/tools/solar-payback-calculator/");
  const parsed = await page.locator('script[type="application/ld+json"]').evaluate((node) => JSON.parse(node.textContent ?? "{}"));
  const graph = parsed["@graph"] as Record<string, unknown>[];
  const app = graph.find((item) => item["@type"] === "WebApplication");
  expect(app?.["name"]).toContain("solar");
  expect(app?.["isAccessibleForFree"]).toBe(true);
});

test("key pages do not overflow horizontally on a 390px screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of [
    "/",
    "/solar/",
    "/guides/is-a-home-battery-worth-it-uk/",
    "/tools/solar-payback-calculator/",
    "/about/"
  ]) {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    const overflow = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      inner: window.innerWidth
    }));
    expect(overflow.width, route).toBeLessThanOrEqual(overflow.inner + 1);
  }
});

test("capture desktop and mobile visual review screenshots", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.screenshot({ path: "test-results/visual/home-desktop.png", fullPage: true });
  await page.goto("/tools/solar-payback-calculator/", { waitUntil: "networkidle" });
  await page.screenshot({ path: "test-results/visual/calculator-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.screenshot({ path: "test-results/visual/home-mobile.png", fullPage: true });
});
