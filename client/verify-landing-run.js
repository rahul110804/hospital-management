const { chromium } = require('playwright');
(async () => {
  for (const w of [1440, 768, 390]) {
    const browser = await chromium.launch();
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://localhost:5174', { waitUntil: 'networkidle' });

    // hero background present
    const bgCount = await page.locator("div[style*='hero-bg']").count();
    // links exist
    const getStarted = await page.getByRole('link', { name: /Get Started/i }).count();
    const signIn = await page.getByRole('link', { name: /Sign In/i }).count();
    // headline & subheading
    const headline = await page.getByText(/Calm, connected care across every branch\./).count();
    const sub = await page.getByText(/Unifying multi-branch operations/).count();
    // cards present (4)
    const cards = await page.locator('.bg-white\\/10.backdrop-blur-md').count();

    // mobile drawer toggle
    let drawer = null;
    if (w < 768) {
      const toggle = page.locator("button[aria-label='Toggle menu']");
      drawer = await toggle.count();
      if (drawer) { await toggle.click(); }
      const drawerSignIn = await page.getByRole('link', { name: /Sign In/i }).count();
      console.log(w, 'drawer-toggle:', drawer, 'drawer-signin:', drawerSignIn);
    }

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    console.log(w, 'bg:', bgCount, 'getStarted:', getStarted, 'signIn:', signIn, 'headline:', headline, 'sub:', sub, 'glass-cards:', cards, 'overflow:', overflow, 'errors:', errors.length, errors.slice(0, 3));
    await page.screenshot({ path: `C:/Users/KIIT0001/Desktop/medisync-hms/client/screenshots/landing-${w}.png`, fullPage: true });
    await browser.close();
  }
  console.log('DONE');
  process.exit(0);
})();
