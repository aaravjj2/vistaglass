const { chromium } = require("playwright");
const { writeFileSync } = require("node:fs");
const { join } = require("node:path");

const base = process.env.VG_PERF_URL ?? "http://127.0.0.1:4175";
const routes = ["/", "/estate", "/packages", "/proposal", "/tour", "/model"];
const devices = {
  desktop: { width: 1440, height: 960 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 390, height: 844 },
};

async function measure(browser, path, viewport, isMobile) {
  const page = await browser.newPage({
    viewport,
    isMobile,
    hasTouch: isMobile,
    reducedMotion: "reduce",
  });
  try {
    await page.addInitScript(() => {
      new PerformanceObserver((list) => {
        window.journalLcp = list.getEntries().at(-1)?.startTime ?? null;
      }).observe({ type: "largest-contentful-paint", buffered: true });
      window.journalCls = 0;
      new PerformanceObserver((list) => {
        for (const shift of list.getEntries()) {
          if (!shift.hadRecentInput) window.journalCls += shift.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.bringToFront();
    const response = await page.goto(new URL(path, base).href, { waitUntil: "networkidle" });
    if (!response?.ok()) throw new Error(`Navigation failed for ${path}`);
    const heading = page.getByRole("heading", { level: 1 });
    await heading.waitFor();
    if (path === "/model") {
      await page.getByRole("button", { name: "Roofline", exact: true }).waitFor();
      await page.waitForFunction(() => !document.querySelector(".model-stage__loader"));
    }
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => performance.getEntriesByName("first-contentful-paint").length > 0,
      undefined, { timeout: 3000 }).catch(() => {});
    return await page.evaluate(() => {
      const navigation = performance.getEntriesByType("navigation")[0];
      const resources = performance.getEntriesByType("resource");
      const transfer = (entries) => entries.reduce((sum, item) => sum + item.transferSize, 0);
      const round = (time) => time == null ? null : Math.round(time);
      return {
        transferBytes: navigation.transferSize + transfer(resources),
        fcpMs: round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime),
        lcpMs: round(window.journalLcp),
        cls: Number(window.journalCls.toFixed(3)),
        domContentLoadedMs: round(navigation.domContentLoadedEventEnd),
        resources: resources.length,
      };
    });
  } finally {
    await page.close();
  }
}

async function run() {
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-webgl", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  try {
    const measurements = [];
    for (const [device, viewport] of Object.entries(devices)) {
      for (const route of routes) {
        measurements.push({ device, route, ...await measure(browser, route, viewport, device === "mobile") });
      }
    }
    writeFileSync(join(__dirname, "after", "performance.json"), JSON.stringify({
      target: base,
      conditions: "Production build. Localhost. Chrome headless. One fresh cache context per route. No CPU or network throttling. Reduced motion. Mobile viewport and touch emulation. SwiftShader for WebGL.",
      measurements,
    }, null, 2) + "\n");
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
