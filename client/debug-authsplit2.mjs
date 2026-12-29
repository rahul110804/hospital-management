import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

const reqs = [];
page.on("request", (r) => reqs.push({ method: r.method(), url: r.url() }));
page.on("response", (r) => { if (r.status() >= 400) reqs.push({ status: r.status(), url: r.url() }); });

await page.goto("http://localhost:5173/login", { waitUntil: "networkidle" });
await page.waitForTimeout(800);

// --- 1. find the actual "Create Account" buttons and click the curtain one ---
const buttons = await page.evaluate(() =>
  [...document.querySelectorAll("button")].map((b, i) => ({
    i,
    text: b.innerText.trim(),
    cls: b.className,
    visible: !!(b.offsetWidth || b.offsetHeight),
    display: getComputedStyle(b).display,
    opacity: getComputedStyle(b.closest("div[aria-hidden='true']") || b.parentElement).opacity,
  }))
);
console.log("BUTTONS:\n", JSON.stringify(buttons.filter(b => b.text === "Create Account"), null, 2));

const curtainBtn = page.locator("button", { hasText: "Create Account" }).filter({ hasNot: page.locator('[aria-hidden="true"]') });
console.log("curtainBtn count:", await curtainBtn.count());
if ((await curtainBtn.count()) > 0) {
  // prefer the one inside the curtain (z-30)
  const target = page.locator("div.z-30 button", { hasText: "Create Account" }).first();
  console.log("target count:", await target.count());
  await target.click();
  await page.waitForTimeout(1200);
  console.log("URL after click:", page.url());
}

// --- 2. text presence on /login ---
const text = await page.evaluate(() => document.body.innerText);
console.log("has quote:", text.includes("Precision in every record turns scattered visits into continuous care."));
console.log("has subnote:", text.includes("Multi-branch routing · Doctor-verified OCR · Audit trails"));

// --- 3. eye button in password wrapper ---
const pw = page.locator('input[type="password"]').nth(0);
const eye = pw.locator("xpath=ancestor::div[contains(@class,'relative')][1]").locator("button");
console.log("eye count:", await eye.count());
console.log("pw type before:", await pw.getAttribute("type"));
if ((await eye.count()) === 1) {
  await eye.click();
  await page.waitForTimeout(200);
  console.log("pw type after:", await pw.getAttribute("type"));
}

// --- 4. what are the 401s? ---
console.log("NON-200 REQUESTS:", JSON.stringify(reqs.filter(r => r.status), null, 2));

await browser.close();