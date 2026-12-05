const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { writeFileSync } = require("node:fs");
const path = require("node:path");

const before = "http://127.0.0.1:4175";
const after = process.env.VG_REVIEW_URL || "http://127.0.0.1:4187";

const viewports = [
  { width: 320, height: 740 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 800, height: 900 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
];

async function auditOrigin(browser, url, version) {
  const rows = [];
  for (const viewport of viewports) {
    const page = await browser.newPage({ viewport, reducedMotion: "reduce" });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("response", (response) => {
      if (response.status() >= 400) errors.push(`${response.status()} ${new URL(response.url()).pathname}`);
    });
    try {
      const response = await page.goto(url + "/?intro=1", { waitUntil: "networkidle" });
      assert(response?.ok());
      await page.evaluate(() => document.fonts.ready);
      const proposal = page.getByRole("link", { name: "Begin your proposal" });
      await proposal.waitFor();
      const plan = await proposal.boundingBox();
      const navigation = page.getByRole("navigation", { name: "Primary" });
      const closedNavigationLinks = await page.locator("nav[aria-label='Primary'] a").count();
      const menu = page.getByRole("button", { name: "Menu" });
      const checks = {
        viewport,
        documentWidth: await page.evaluate(() => document.documentElement.scrollWidth),
        proposalInFirstViewport: plan.y + plan.height <= viewport.height,
        menuReachable: await menu.isVisible(),
        closedNavigationLinks: await menu.isVisible() ? closedNavigationLinks : null,
        introWithReducedMotion: await page.getByRole("region", { name: /film introduction/i }).count(),
        controls: {},
        errors,
      };

      if (checks.menuReachable) {
        await menu.focus();
        await page.keyboard.press("Enter");
        await navigation.waitFor();
        const visibleLinks = navigation.getByRole("link");
        checks.openMenuLinkHeights = await visibleLinks.evaluateAll((links) =>
          links.map((link) => Math.round(link.getBoundingClientRect().height)));
        await page.keyboard.press("Tab");
        checks.keyboardEntersMenu = await visibleLinks.first().evaluate((link) => document.activeElement === link);
        if (version === "round06") {
          await page.keyboard.press("Escape");
          checks.escapeReturnsFocus = await menu.evaluate((button) => document.activeElement === button);
        } else {
          await page.getByRole("button", { name: "Close", exact: true }).click();
        }
      }
      if (version === "round06") {
        const control = page.getByRole("button", { name: "Enter the pavilion" });
        const measure = await page.evaluate(() => {
          function luminance(color) {
            const rgb = color.match(/\d+\.?\d*/g).slice(0, 3).map(Number);
            const linear = rgb.map((value) => {
              value /= 255;
              return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
            });
            return linear[0] * .2126 + linear[1] * .7152 + linear[2] * .0722;
          }

          const entries = {};
          for (const selector of [".glass-action", ".glass-threshold__cross", ".glass-mast__nav a", ".glass-mast__plan", ".choice-card"]) {
            const element = document.querySelector(selector);
            if (!element) continue;
            const css = getComputedStyle(element);
            let backdrop = element;
            while (getComputedStyle(backdrop).backgroundColor === "rgba(0, 0, 0, 0)") {
              backdrop = backdrop.parentElement;
            }
            const values = [luminance(css.color), luminance(getComputedStyle(backdrop).backgroundColor)].sort((a, b) => b - a);
            const bounds = element.getBoundingClientRect();
            entries[selector] = {
              contrast: Number(((values[0] + .05) / (values[1] + .05)).toFixed(2)),
              width: Math.round(bounds.width),
              height: Math.round(bounds.height),
            };
          }
          return entries;
        });
        checks.controls = measure;
        await control.click();
        checks.aisleLoaded = await page.locator(".glass-threshold__image--aisle").evaluate(async (image) => {
          await image.decode();
          return image.naturalWidth > 0 && image.getAttribute("aria-hidden") === "false";
        });
        assert(checks.aisleLoaded, "The aisle image did not finish loading");
        assert.equal(checks.documentWidth, viewport.width, "Horizontal overflow");
        assert.equal(checks.introWithReducedMotion, 0);
        assert.equal(checks.errors.length, 0, checks.errors.join("\n"));
        if (viewport.width === 390) assert(checks.proposalInFirstViewport);
        if (checks.menuReachable) {
          assert.equal(checks.closedNavigationLinks, 0);
          assert(checks.keyboardEntersMenu);
          assert(checks.escapeReturnsFocus);
          assert(checks.openMenuLinkHeights.every((height) => height >= 44));
        }
        for (const [selector, control] of Object.entries(checks.controls)) {
          assert(control.height >= 44, `${selector} is shorter than 44px`);
          assert(control.contrast >= 4.5, `${selector} has insufficient contrast`);
        }
      }
      rows.push(checks);
    } finally {
      await page.close();
    }
  }
  return rows;
}

async function run() {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const round05 = await auditOrigin(browser, before, "round05");
    const round06 = await auditOrigin(browser, after, "round06");
    writeFileSync(path.join(__dirname, "homepage-qa.json"), JSON.stringify({ round05, round06 }, null, 2) + "\n");
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
