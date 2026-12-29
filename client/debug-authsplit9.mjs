import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const logs = [];
page.on("console", (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on("pageerror", (e) => logs.push(`[PAGEERROR] ${e.message}`));
await page.goto("http://localhost:5173/login", { waitUntil: "networkidle" });
await page.waitForTimeout(1200);

const snap = () => page.evaluate(() => ({
  allText: document.body.innerText,
  inputs: [...document.querySelectorAll("input")].map(i => ({ type: i.type, value: i.value, ph: i.placeholder })),
}));

console.log("INITIAL:", JSON.stringify(await snap(), null, 1).slice(0, 1500));

// check whether Quick-fill label exists anywhere
console.log("quick-fill label present:", await page.evaluate(() => document.body.innerText.includes("Quick-fill")));

// click demo Admin via DOM
const clicked = await page.evaluate(() => {
  const btns = [...document.querySelectorAll("button")];
  const admin = btns.find(b => b.innerText.trim() === "Admin");
  if (!admin) return { ok: false, why: "no admin btn" };
  admin.click();
  return { ok: true };
});
console.log("click result:", clicked);
await page.waitForTimeout(500);
console.log("AFTER CLICK:", JSON.stringify(await snap(), null, 1).slice(0, 1200));

// now click the eye by DOM
const eye = await page.evaluate(() => {
  const pw = [...document.querySelectorAll('input[type="password"]')];
  // login password is the first password input whose wrapper contains a button
  const el = pw.find(p => p.parentElement.querySelector("button"));
  if (!el) return { ok: false };
  const btn = el.parentElement.querySelector("button");
  btn.click();
  return { ok: true };
});
console.log("eye click:", eye);
await page.waitForTimeout(400);
console.log("TYPES AFTER EYE:", await page.evaluate(() => [...document.querySelectorAll('input[type="password"], input[type="text"]')].map(i => i.type)));
console.log("LOGS:", logs.join("\n"));
await browser.close();