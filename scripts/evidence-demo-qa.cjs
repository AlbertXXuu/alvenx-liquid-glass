const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.ALVENX_PLAYWRIGHT_MODULE || 'playwright');

const [origin = 'http://127.0.0.1:5461', out] = process.argv.slice(2);
const cases = [
  ['browser-agent-regression', 3],
  ['physgauge', 2],
  ['openmultimodallab', 2],
];

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const result = { browser: browser.version(), origin, cases: [] };
  try {
    for (const [slug, count] of cases) {
      for (const width of [1366, 390]) {
        const narrow = width === 390;
        const page = await browser.newPage({
          viewport: { width, height: narrow ? 740 : 590 },
          reducedMotion: narrow ? 'reduce' : 'no-preference',
        });
        try {
          const errors = [];
          page.on('pageerror', error => errors.push(error.message));
          const publicUrl = new URL(`/demos/${slug}/`, origin);
          if (narrow) publicUrl.searchParams.set('lang', 'zh-CN');
          assert.equal((await page.goto(publicUrl.href)).status(), 200);
          await page.locator('#view:not([hidden])').waitFor();
          await page.evaluate(() => document.fonts.ready);
          const buttons = page.locator('#choices button');
          assert.equal(await buttons.count(), count);
          const first = await page.locator('#view-title').textContent();
          const bottom = buttons.last();
          const bounds = await bottom.boundingBox();
          await bottom.press('Space');
          assert.equal(await bottom.getAttribute('aria-pressed'), 'true');
          assert.notEqual(await page.locator('#view-title').textContent(), first);
          assert.ok(await page.locator('tbody tr').count() > 0);
          const geometry = await bottom.boundingBox();
          assert.ok(Math.abs(geometry.x - bounds.x) < .1 && Math.abs(geometry.width - bounds.width) < 1, 'Selection moves the target');
          const read = () => page.evaluate(() => {
            const header = document.querySelector('.ax-product-header');
            const button = document.querySelector('#choices button[aria-pressed="true"]');
            const headerRim = getComputedStyle(header, '::after');
            const selectedRim = getComputedStyle(button, '::after');
            return {
              documentWidth: document.documentElement.scrollWidth,
              wordmarkWidth: header.querySelector('img').getBoundingClientRect().width,
              headerPath: headerRim.clipPath,
              actionPath: selectedRim.clipPath,
              gradient: headerRim.backgroundImage,
              actionGradient: selectedRim.backgroundImage,
            };
          });
          const early = await read();
          await page.waitForTimeout(300);
          const late = await read();
          assert.equal(early.wordmarkWidth, 160);
          assert.ok(early.documentWidth <= width + 1, 'Page has horizontal overflow');
          assert.equal(early.headerPath.match(/\bcurve\b/g)?.length, 16);
          assert.equal(early.actionPath.match(/\bcurve\b/g)?.length, 8);
          assert.equal(early.gradient === late.gradient, narrow, 'Header light phase');
          assert.equal(early.actionGradient === late.actionGradient, narrow, 'Control light phase');
          const nav = page.locator('#all-demos');
          await page.mouse.move(1, 1);
          const idle = await nav.evaluate(link => getComputedStyle(link, '::before').opacity);
          assert.equal(idle, '0');
          const beforeHover = await nav.boundingBox();
          await nav.hover();
          await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('#all-demos'), '::before').opacity) >= .98);
          const afterHover = await nav.boundingBox();
          assert.equal(beforeHover.x, afterHover.x);
          assert.equal(beforeHover.width, afterHover.width);
          await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
          const mark = page.locator('[data-alvenx-home]');
          await mark.press('Enter');
          await page.waitForFunction(() => scrollY === 0);
          assert.equal(page.url(), publicUrl.href);
          assert.equal(await bottom.getAttribute('aria-pressed'), 'true');
          assert.deepEqual(errors, []);
          if (out) await page.screenshot({ path: path.join(out, `${slug}-${width}.png`) });
          result.cases.push({ slug, width, views: count, rows: await page.locator('tbody tr').count(), movingLight: !narrow, hoverStable: true, nativeHome: true });
        } finally {
          await page.close();
        }
      }
    }
    console.log(JSON.stringify(result, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
