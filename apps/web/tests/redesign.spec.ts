import { expect, test } from "@playwright/test";

test("the header and footer are typographic wordmarks without a pictorial logo", async ({ page }) => {
  await page.goto("/");
  const headerBrand = page.locator(".site-header .brand");
  const footerBrand = page.locator(".site-footer .brand");
  await expect(headerBrand).toContainText("VoltPath");
  await expect(footerBrand).toContainText("VoltPath");
  await expect(page.locator(".site-header .brand img, .site-footer .brand img")).toHaveCount(0);
  await expect(page.locator(".site-header .brand svg, .site-footer .brand svg")).toHaveCount(0);
  await expect(page.locator(".site-header .wordmark__text--dark")).toBeVisible();
  await expect(page.locator(".site-header .wordmark__text--light")).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#041134");
});

test("header condenses into a slim navy bar after scrolling and returns at the top", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/");
  const header = page.locator(".site-header");
  await expect(header).not.toHaveClass(/is-condensed/);
  const topHeight = await header.evaluate((node) => node.getBoundingClientRect().height);

  await page.evaluate(() => window.scrollTo({ top: 520, behavior: "instant" }));
  await expect(header).toHaveClass(/is-condensed/);
  await expect
    .poll(async () => header.evaluate((node) => getComputedStyle(node).backgroundColor))
    .toContain("4, 17, 52");
  await expect
    .poll(async () => header.evaluate((node) => Math.round(node.getBoundingClientRect().top)))
    .toBe(0);
  const condensedHeight = await header.evaluate((node) => node.getBoundingClientRect().height);
  expect(condensedHeight).toBeLessThan(topHeight - 10);
  await expect(page.locator(".site-header .main-nav a").first()).toBeVisible();
  await expect(page.locator(".site-header .wordmark__text--light")).toBeVisible();

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(header).not.toHaveClass(/is-condensed/);
});

test("desktop hero loads the optimised muted loop, while mobile only shows its poster", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/", { waitUntil: "networkidle" });
  const video = page.locator("video[data-brand-film]");
  await expect(video).toHaveCount(1);
  await expect(video).toHaveAttribute("poster", "/media/brand-film-poster.webp");
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.currentSrc)).toContain(
    "/media/brand-film.mp4"
  );
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.muted)).toBe(true);
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.loop)).toBe(true);
  await expect
    .poll(() => video.evaluate((node: HTMLVideoElement) => node.readyState >= 2 && !node.paused))
    .toBe(true);

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => node.paused)).toBe(true);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => video.evaluate((node: HTMLVideoElement) => !node.paused)).toBe(true);
});

test("mobile does not request the brand film", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const videoRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("brand-film.mp4")) videoRequests.push(request.url());
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  const video = page.locator("video[data-brand-film]");
  await expect(video).toHaveAttribute("poster", "/media/brand-film-poster.webp");
  expect(await video.evaluate((node: HTMLVideoElement) => node.currentSrc)).toBe("");
  expect(await video.evaluate((node: HTMLVideoElement) => node.paused)).toBe(true);
  expect(videoRequests).toEqual([]);
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 1440, height: 1000 } });

  test("does not load the film or keep decorative CSS animations running", async ({ page }) => {
    const videoRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("brand-film.mp4")) videoRequests.push(request.url());
    });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.waitForTimeout(600);
    const video = page.locator("video[data-brand-film]");
    await expect(video).toHaveCount(1);
    expect(await video.evaluate((node: HTMLVideoElement) => node.currentSrc)).toBe("");
    expect(videoRequests).toEqual([]);
    const animations = await page.evaluate(() =>
      [".wordmark__text", ".hero__title em", ".orbit--arc"]
        .flatMap((selector) => [...document.querySelectorAll(selector)])
        .map((node) => getComputedStyle(node).animationName)
        .filter((name) => name && name !== "none")
    );
    expect(animations).toEqual([]);
  });
});

test("homepage contains the Electric Porcelain hero and real calculator and guide links", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Home energy");
  await expect(page.locator("h1 em")).toContainText("considered.");
  await expect(page.locator(".site-header .main-nav a")).toHaveCount(5);
  const tools = page.locator(".tool-card");
  await expect(tools).toHaveCount(4);
  await expect(tools.first()).toHaveAttribute("href", "/tools/battery-runtime-calculator/");
  await expect(page.locator(".essay-card")).toHaveCount(3);
  await expect(page.locator('.essay-card a[href="/guides/"]')).toHaveCount(0);
  const bad = await page
    .locator('a[href^="/"]')
    .evaluateAll((links) =>
      links.map((link) => link.getAttribute("href") ?? "").filter((href) => !href.startsWith("/") || href.startsWith("//"))
    );
  expect(bad).toEqual([]);
});

test("key public pages do not overflow at mobile, tablet and desktop widths", async ({ page }) => {
  const routes = [
    "/",
    "/guides/",
    "/guides/is-a-home-battery-worth-it-uk/",
    "/solar/",
    "/tools/",
    "/tools/solar-payback-calculator/",
    "/about/"
  ];
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of routes) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      const overflow = await page.evaluate(() => ({
        width: document.documentElement.scrollWidth,
        inner: window.innerWidth
      }));
      expect(overflow.width, `${route} @ ${width}px`).toBeLessThanOrEqual(overflow.inner + 1);
    }
  }
});

test("gradient headings fall back to readable solid text when colour/background is constrained", async ({ page }) => {
  await page.goto("/");
  const heading = page.locator("h1 em");

  await page.emulateMedia({ media: "print" });
  const printStyle = await heading.evaluate((node) => {
    const style = getComputedStyle(node);
    return {
      fill: style.getPropertyValue("-webkit-text-fill-color"),
      background: style.backgroundImage
    };
  });
  expect(printStyle.fill).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  expect(printStyle.background).toBe("none");

  await page.emulateMedia({ media: "screen", forcedColors: "active" });
  const forcedStyle = await heading.evaluate((node) => {
    const style = getComputedStyle(node);
    return {
      fill: style.getPropertyValue("-webkit-text-fill-color"),
      background: style.backgroundImage
    };
  });
  expect(forcedStyle.fill).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  expect(forcedStyle.background).toBe("none");
});
