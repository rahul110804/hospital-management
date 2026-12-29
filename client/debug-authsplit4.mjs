import { chromium } from "playwright";
const browser = await chromium.launch();

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("http://localhost:5173/login", { waitUntil: "networkidle" });
await page.waitForTimeout(1000);
const infoLogin = await page.evaluate(() => {
  const card = document.querySelector("div.overflow-hidden.rounded-3xl") || document.querySelector("div.rounded-3xl");
  const cardRect = card?.getBoundingClientRect();
  const curtain = document.querySelector("div.z-30.absolute");
  const curRect = curtain?.getBoundingClientRect();
  const inner = curtain?.querySelector(":scope > div:last-child");
  const contents = inner ? [...inner.children].map(c => {
    const r = c.getBoundingClientRect();
    return { text: c.innerText.slice(0, 40).replace(/\n/g, " "), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width) };
  }) : [];
  return {
    card: cardRect ? { l: Math.round(cardRect.left), r: Math.round(cardRect.right), w: Math.round(cardRect.width) } : null,
    curtain: curRect ? { l: Math.round(curRect.left), r: Math.round(curRect.right), w: Math.round(curRect.width) } : null,
    contents,
  };
});
console.log("LOGIN LAYOUT:", JSON.stringify(infoLogin, null, 2));

// which content is visible within the curtain box?
function visibleWithin(inner, curRect) {
  return [...inner.querySelectorAll("h2,p,button")].filter(e => {
    const r = e.getBoundingClientRect();
    return r.left < curRect.right && r.right > curRect.left && r.bottom > curRect.top && r.top < curRect.bottom;
  }).map(e => e.textContent.trim().slice(0, 50));
}
// rerun with helper via evaluate
const visLogin = await page.evaluate(() => {
  const curtain = document.querySelector("div.z-30.absolute");
  const cr = curtain.getBoundingClientRect();
  const inner = curtain.querySelector(":scope > div:last-child");
  const hits = [...inner.querySelectorAll("h2,p,button")].filter(e => {
    const r = e.getBoundingClientRect();
    return r.left < cr.right - 1 && r.right > cr.left + 1 && r.bottom > cr.top + 1 && r.top < cr.bottom - 1;
  }).map(e => e.textContent.trim().replace(/\s+/g, " ").slice(0, 45));
  return { curtain: { l: Math.round(cr.left), r: Math.round(cr.right) }, hits };
});
console.log("LOGIN VISIBLE IN CURTAIN:", JSON.stringify(visLogin));

await page.screenshot({ path: "client/check-login-1440.png" });

// go to register
await page.locator("div.z-30 button", { hasText: "Create Account" }).first().click();
await page.waitForTimeout(1200);
const visReg = await page.evaluate(() => {
  const curtain = document.querySelector("div.z-30.absolute");
  const cr = curtain.getBoundingClientRect();
  const inner = curtain.querySelector(":scope > div:last-child");
  const hits = [...inner.querySelectorAll("h2,p,button")].filter(e => {
    const r = e.getBoundingClientRect();
    return r.left < cr.right - 1 && r.right > cr.left + 1 && r.bottom > cr.top + 1 && r.top < cr.bottom - 1;
  }).map(e => e.textContent.trim().replace(/\s+/g, " ").slice(0, 45));
  const regLayer = [...document.querySelectorAll("div")].find(d => (d.className||"").includes("lg:translate-x-full lg:opacity-100") && (d.className||"").includes("z-20"));
  return { curtain: { l: Math.round(cr.left), r: Math.round(cr.right) }, hits, regLayerVisible: regLayer ? (()=>{ const r = regLayer.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right) }; })() : null };
});
console.log("REGISTER VISIBLE IN CURTAIN:", JSON.stringify(visReg));
await page.screenshot({ path: "client/check-register-1440.png" });

await browser.close();