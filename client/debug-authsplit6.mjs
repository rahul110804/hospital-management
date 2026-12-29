import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://localhost:5173/login", { waitUntil: "networkidle" });
await page.waitForTimeout(900);

const pw = page.locator('input[type="password"]').nth(0);
const before = await pw.getAttribute("type");
console.log("type before:", before);
const box = await pw.evaluate((el) => {
  const w = el.parentElement;
  const btn = w.querySelector("button");
  return { wrapperHTML: w.outerHTML.slice(0, 400), btnFound: !!btn, btnBox: btn ? btn.getBoundingClientRect().toJSON() : null, inputBox: el.getBoundingClientRect().toJSON() };
});
console.log(JSON.stringify(box, null, 2));
const btn = pw.locator("xpath=parent::div/button").first();
console.log("btn count via xpath parent:", await btn.count());
if ((await btn.count()) === 1) {
  await btn.click();
  await page.waitForTimeout(300);
  console.log("type after:", await pw.getAttribute("type"));
}

// check the whole login layer text for demo section presence
const txt = await page.evaluate(() => document.body.innerText);
console.log("has Quick-fill:", txt.includes("Quick-fill demo accounts"));
console.log("has Admin@12345:", txt.includes("Admin@12345"));
await browser.close();