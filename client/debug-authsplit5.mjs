import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://localhost:5173/login", { waitUntil: "networkidle" });
await page.waitForTimeout(900);

const info = await page.evaluate(() => {
  const btns = [...document.querySelectorAll("button")].map((b, i) => {
    const r = b.getBoundingClientRect();
    return { i, text: b.innerText.trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height), vis: !!(r.width || r.height), cls: b.className.slice(0, 90) };
  });
  return btns.filter(b => b.vis && (b.text === "Admin" || b.text === "Doctor" || b.text === "Patient" || b.text === "Quick-fill demo accounts" || b.text === "Sign in"));
});
console.log("DEMO/ACTION BUTTONS:", JSON.stringify(info, null, 2));

// All buttons with their text and visibility, scoped to login layer
const layer = await page.evaluate(() => {
  const divs = [...document.querySelectorAll("div")].filter(d => (d.className||"").includes("lg:translate-x-0"));
  return divs.map(d => {
    const r = d.getBoundingClientRect();
    return { txt: d.innerText.slice(0, 80).replace(/\n/g, " | "), l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
  });
});
console.log("LAYER LOGIN:", JSON.stringify(layer, null, 2));

// eye button check - list all password inputs and nearby buttons
const pw = page.locator('input[type="password"]').nth(0);
console.log("pw type:", await pw.getAttribute("type"));
const parent = pw.evaluate((el) => el.parentElement.outerHTML.slice(0, 600));
console.log("PW WRAPPER:", parent);

await browser.close();