import { chromium } from "playwright";
const BASE = "http://localhost:5173";
const results = [];
const check = (n, ok, d = "") => { results.push({ n, ok }); console.log(`${ok ? "PASS" : "FAIL"} | ${n}${d ? ` | ${d}` : ""}`); };
const browser = await chromium.launch();

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
await page.waitForTimeout(1000);

const curtainCopy = () =>
  page.evaluate(() => {
    const c = document.querySelector("div.z-30.absolute");
    if (!c) return { text: "", rect: null };
    const cr = c.getBoundingClientRect();
    const inner = c.querySelector(":scope > div:last-child");
    if (!inner) return { text: "(no inner)", rect: null };
    const vis = [...inner.querySelectorAll("h2, p, button")]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return r.left < cr.right - 2 && r.right > cr.left + 2 && r.bottom > cr.top + 2 && r.top < cr.bottom - 2;
      })
      .map((e) => e.textContent.trim().replace(/\s+/g, " "));
    return { text: vis.join(" | "), rect: { l: Math.round(cr.left), r: Math.round(cr.right) } };
  });

// --- phase 1: /login ---
const c0 = await curtainCopy();
check("phase1 /login: 'New to MediSync?' visible", c0.text.includes("New to MediSync?"), c0.text.slice(0, 140));
check("phase1 /login: quote absent", !c0.text.includes("Precision in every record"), c0.text.slice(0, 140));

// click the curtain's Create Account -> /register
await page.locator("div.z-30 button", { hasText: "Create Account" }).first().click();
await page.waitForTimeout(100); // mid-transition, geometry should differ
const cMid = await curtainCopy();
check("phase1a /register mid-transition: geometry differs from /login", cMid.rect && c0.rect && cMid.rect.l !== c0.rect.l, `login ${c0.rect} -> mid ${cMid.rect}`);

await page.waitForTimeout(900); // let the 650ms transition finish
const c1 = await curtainCopy();
check("phase2 /register: quote visible", c1.text.includes("Precision in every record turns scattered visits into continuous care."), c1.text.slice(0, 200));
check("phase2 /register: sub-note visible", c1.text.includes("Multi-branch routing"), c1.text.slice(0, 200));
check("phase2 /register: 'Sign In' toggle visible", c1.text.includes("Sign In"), c1.text.slice(0, 200));
check("phase2 /register: 'New to MediSync?' hidden", !c1.text.includes("New to MediSync?"), c1.text.slice(0, 200));
check("phase2 /register: URL /register", (await page.evaluate(() => location.pathname)) === "/register");

// click the curtain's Sign In -> back to /login
await page.locator("div.z-30 button", { hasText: "Sign In" }).first().click();
await page.waitForTimeout(150);
const cMid2 = await curtainCopy();
check("phase3a /login mid-transition: geometry differs from /register", cMid2.rect && c1.rect && cMid2.rect.l !== c1.rect.l, `register ${c1.rect} -> mid ${cMid2.rect}`);

await page.waitForTimeout(900);
const c2 = await curtainCopy();
check("phase3 /login: 'New to MediSync?' visible again", c2.text.includes("New to MediSync?"), c2.text.slice(0, 160));
check("phase3 /login: quote hidden", !c2.text.includes("Precision in every record"), c2.text.slice(0, 160));
check("phase3 /login: 'Create Account' toggle visible", c2.text.includes("Create Account"), c2.text.slice(0, 160));
check("phase3 /login: URL /login", (await page.evaluate(() => location.pathname)) === "/login");
const real = errors.filter((e) => !/status of 401/.test(e));
check("phase3 /login: zero console errors", real.length === 0, real.join(" | ").slice(0, 200) || "none");

// visual check that both forms are on opposite halves
const halves = await page.evaluate(() => {
  const out = [];
  for (const layer of document.querySelectorAll('div[aria-hidden="false"]')) {
    const r = layer.getBoundingClientRect();
    out.push({ left: Math.round(r.left), right: Math.round(r.right), email: Math.round(layer.querySelector("input[type=email]")?.getBoundingClientRect().left ?? -1) });
  }
  return out;
});
check("phase3 /login: login form inputs on left half", halves.some((h) => h.email !== -1 && h.email < 720), JSON.stringify(halves));

await page.close();
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n=== ${results.length - failed.length}/${results.length} checks passed ===`);
if (failed.length) { console.log("FAILURES:"); failed.forEach((f) => console.log(` - ${f.n}`)); process.exitCode = 1; }