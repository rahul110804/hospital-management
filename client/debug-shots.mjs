import { chromium } from "playwright";

const browser = await chromium.launch();

// Desktop login & register
for (const [path, name] of [["/login", "login-1280"], ["/register", "register-1280"]]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`http://localhost:5173${path}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${name}.png` });
  await page.close();
}

// Mobile login
const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
await mobile.goto("http://localhost:5173/login", { waitUntil: "networkidle" });
await mobile.waitForTimeout(1500);
await mobile.screenshot({ path: "login-mobile.png", fullPage: true });
await mobile.close();

// Test slide animation: on /login, click Create Account button in curtain, wait, screenshot
const page2 = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page2.goto("http://localhost:5173/login", { waitUntil: "networkidle" });
await page2.waitForTimeout(1000);
await page2.getByRole("button", { name: /create account/i }).first().click();
await page2.waitForTimeout(900);
await page2.screenshot({ path: "after-slide-register.png" });
console.log("URL after click:", page2.url());
await page2.close();

await browser.close();
