import { chromium } from "playwright";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto("http://localhost:5173/register", { waitUntil: "networkidle" });
await page.waitForTimeout(2000);

await page.screenshot({ path: "register-1280.png" });
console.log("register screenshot saved");

await browser.close();
