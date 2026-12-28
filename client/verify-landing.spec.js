import { test, expect } from "@playwright/test";

const base = "http://localhost:5178";

const viewports = [
  { name: "desktop-1440", width: 1440, height: 900 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "mobile-390", width: 390, height: 844 },
];

for (const vp of viewports) {
  test(`landing page ${vp.name}`, async ({ page }) => {
    const errors = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    page.on("pageerror", (e) => errors.push(e.message));

    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto(base, { waitUntil: "networkidle" });

    // hero background present
    await expect(page.locator('img[src="/gemini-bg.png"]')).toHaveCount(1);

    // links exist
    await expect(page.getByRole("link", { name: /Get Started/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Sign In/i })).toBeVisible();

    // nav pill links
    await expect(page.getByRole("button", { name: "Home" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Features" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Security" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Workflow" })).toBeVisible();

    // headline present (left-aligned now)
    await expect(page.getByText(/HEALTHCARE/)).toBeVisible();
    await expect(page.getByText(/DESIGNED/)).toBeVisible();
    await expect(page.getByText(/AROUND YOU/)).toBeVisible();

    // KPI stack present
    await expect(page.getByText(/12\+/)).toBeVisible();
    await expect(page.getByText(/99\.4%/)).toBeVisible();
    await expect(page.getByText(/^0$/)).toBeVisible();
    await expect(page.getByText(/100%/)).toBeVisible();

    // sections present
    await expect(page.locator("#features")).toBeVisible();
    await expect(page.locator("#workflow")).toBeVisible();
    await expect(page.locator("#security")).toBeVisible();
    await expect(page.locator("#cta")).toBeVisible();

    // nav pills anchor-scroll (click Features -> should land on #features)
    await page.getByRole("button", { name: "Features" }).click();
    await expect(page).toHaveURL(/#features/);

    // mobile drawer toggle
    if (vp.width < 768) {
      const toggle = page.locator("button[aria-label='Toggle menu']");
      await expect(toggle).toBeVisible();
      await toggle.click();
      await expect(page.getByRole("link", { name: /Sign In/i })).toBeVisible();
    }

    // no horizontal overflow
    const overflow = await page.evaluate(() =>
      document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);
    expect(errors).toEqual([]);

    await page.screenshot({
      path: `screenshots/landing-${vp.name}.png`,
      fullPage: true,
    });
  });
}
