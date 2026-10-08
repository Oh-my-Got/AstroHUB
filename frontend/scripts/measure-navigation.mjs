import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ channel: process.env.SHELL_BROWSER || 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 2000, height: 1200 } });
const rows = [];
for (const font of ['system-ui', 'Arial, sans-serif']) {
  for (const account of ['guest', 'authenticated', 'unknown']) {
    await page.goto('http://127.0.0.1:4321/test-fixtures/shell/?account=' + account);
    for (let state = 0; state <= 5; state++) {
      const result = await page.evaluate(({ font, state }) => {
        const layout = document.querySelector('.navigation-layout');
        layout.style.cssText += `;display:flex;gap:0;font-family:${font};--deck-padding:${state < 2 ? '.75rem' : '.5rem'};--deck-font:${state < 5 ? '1rem' : '.875rem'}`;
        document.querySelector('.brand-label').style.display = state < 3 ? 'inline' : 'none';
        document.querySelector('.account-label').style.display = state < 4 ? 'inline' : 'none';
        document.querySelector('.navigation-links').style.cssText = 'display:flex;gap:0';
        const anchors = [...layout.querySelectorAll('a')];
        for (const a of anchors) {
          a.style.cssText = 'flex:none;white-space:nowrap;flex-wrap:nowrap;font-weight:700';
        }
        const widths = anchors.map(a => a.getBoundingClientRect().width);
        const itemGap = state < 1 ? 12 : 8;
        const regionGap = state < 1 ? 24 : 16;
        const center = widths.slice(1, -1).reduce((a, b) => a + b, 0) + 2 * itemGap;
        const wide = center + 2 * Math.max(widths[0], widths.at(-1)) + 2 * regionGap;
        const narrow = 5 * Math.max(...widths) + 4 * itemGap;
        return { widths, wide, narrow, deckHeight: document.querySelector('nav').getBoundingClientRect().height };
      }, { font, state });
      rows.push({ font, locale: 'en', account, state, ...result });
    }
  }
}
mkdirSync('test-results', { recursive: true });
writeFileSync('test-results/navigation-intrinsic.json', JSON.stringify(rows, null, 2));
for (let state = 0; state <= 5; state++) {
  const selected = rows.filter(row => row.state === state);
  console.log(JSON.stringify({ state, wide: Math.max(...selected.map(row => row.wide)), narrow: Math.max(...selected.map(row => row.narrow)), margin: 16 }));
}
await page.screenshot({ path: 'test-results/navigation-measurement.png' });
await browser.close();
