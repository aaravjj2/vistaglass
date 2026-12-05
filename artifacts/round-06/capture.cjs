const { chromium } = require("playwright");
const { mkdirSync } = require("node:fs");
const path = require("node:path");

const base = process.env.VG_REVIEW_URL || "http://127.0.0.1:5175";
const mode = process.argv[2] || "prototypes";
const folder = path.join(__dirname, "captures");
const devices = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } };

async function sceneReady(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.allSettled([...document.images].filter((img) => img.loading !== "lazy").map((img) => img.decode()));
  });
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(folder, name + ".jpg"), quality: 91 });
}

async function run() {
  const browser = await chromium.launch({ channel: "chrome" });
  mkdirSync(folder, { recursive: true });
  try {
    for (const [label, viewport] of Object.entries(devices)) {
      const page = await browser.newPage({ viewport, reducedMotion: mode === "prototypes" ? "reduce" : "no-preference" });
      if (mode === "prototypes") {
        await page.goto("http://127.0.0.1:5173/?nointro", { waitUntil: "networkidle" });
        await sceneReady(page);
        await shot(page, "before-" + label);
        for (const version of ["a", "b", "c"]) {
          await page.goto(base + "/round-06-studies/index.html?view=" + version, { waitUntil: "networkidle" });
          await sceneReady(page);
          await shot(page, `prototype-${version}-${label}`);
          const control = version === "c" ? "At the water" : "Enter the pavilion";
          await page.getByRole("button", { name: control }).click();
          await page.waitForLoadState("networkidle");
          await shot(page, `prototype-${version}-${label}-interaction`);
        }
      } else {
        await page.goto(base + "/?nointro", { waitUntil: "networkidle" });
        await sceneReady(page);
        await shot(page, `${mode}-${label}`);
        await page.getByRole("button", { name: /enter the pavilion/i }).click();
        await page.waitForLoadState("networkidle");
        await page.locator(".glass-threshold__image--aisle").evaluate((element) => Promise.allSettled(element.getAnimations().map((animation) => animation.finished)));
        await shot(page, `${mode}-${label}-inside`);
        await page.locator("#concierge").evaluate((element) => element.scrollIntoView({ behavior: "instant", block: "start" }));
        await page.waitForLoadState("networkidle");
        await shot(page, `${mode}-${label}-concierge`);
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
