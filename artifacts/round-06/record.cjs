const { chromium } = require("playwright");
const { mkdirSync } = require("node:fs");
const path = require("node:path");

const target = process.env.VG_REVIEW_URL || "http://127.0.0.1:4187";
const folder = path.join(__dirname, "render-temp", "recording");
const captures = path.join(__dirname, "captures");
mkdirSync(folder, { recursive: true });

async function record(browser, name, viewport, journey) {
  const context = await browser.newContext({
    viewport,
    recordVideo: { dir: folder, size: name === "desktop" ? { width: 1280, height: 800 } : viewport },
  });
  const page = await context.newPage();
  const video = page.video();
  try {
    await journey(page);
  } finally {
    await context.close();
  }
  await video.saveAs(path.join(__dirname, `through-the-glass-${name}.webm`));
}

async function run() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    await record(browser, "desktop", { width: 1440, height: 900 }, async (page) => {
      await page.goto(target + "/?intro=1");
      const entry = page.getByRole("region", { name: /film introduction/i });
      const stage = page.locator(".glass-threshold__stage");
      await entry.waitFor();
      await page.waitForTimeout(750);
      await page.screenshot({ path: path.join(captures, "opening-approach.jpg"), quality: 91 });

      await page.waitForFunction(() => document.querySelector(".glass-threshold__stage").dataset.inside === "true");
      await page.waitForTimeout(270);
      await page.screenshot({ path: path.join(captures, "opening-threshold.jpg"), quality: 91 });
      await entry.waitFor({ state: "hidden" });
      await page.screenshot({ path: path.join(captures, "opening-aisle.jpg"), quality: 91 });

      await page.waitForTimeout(800);
      await stage.scrollIntoViewIfNeeded();
      await page.getByRole("button", { name: "Back to the shore" }).click();
      await page.waitForTimeout(1600);
      await page.getByRole("link", { name: "Wedding concierge" }).click();
      await page.waitForTimeout(800);
      await page.getByRole("button", { name: /a single-day wedding/i }).click();
      await page.waitForTimeout(900);
      await page.getByRole("button", { name: "140 guests", exact: true }).click();
      await page.waitForTimeout(900);
      await page.getByRole("button", { name: /all-inclusive/i }).click();
      await page.waitForTimeout(900);
      await page.getByRole("button", { name: "Peak Saturday · 16 October 2027", exact: true }).click();
      await page.getByRole("link", { name: /open this proposal/i }).scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(captures, "concierge-live-estimate.jpg"), quality: 91 });
      await page.waitForTimeout(2300);
      await page.getByRole("link", { name: /open this proposal/i }).click();
      await page.waitForURL("**/proposal?**");
      await page.getByTestId("proposal-total").filter({ hasText: "$34,365.20" }).waitFor();
      await page.waitForTimeout(1800);
    });

    await record(browser, "mobile", { width: 390, height: 844 }, async (page) => {
      await page.goto(target + "/");
      await page.getByRole("button", { name: "Enter the pavilion" }).waitFor();
      await page.waitForTimeout(1500);
      await page.getByRole("button", { name: "Enter the pavilion" }).click();
      await page.waitForTimeout(1900);
      await page.getByRole("link", { name: "Plan a wedding" }).click();
      await page.waitForTimeout(1200);
      await page.getByRole("button", { name: /an intimate ceremony/i }).click();
      await page.getByRole("button", { name: "20 guests", exact: true }).scrollIntoViewIfNeeded();
      await page.waitForTimeout(1500);
    });
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
