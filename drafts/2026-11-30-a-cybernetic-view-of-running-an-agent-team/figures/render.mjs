// Render the localized inline figures from the 390px layout at 2×.
import { chromium } from 'playwright';
import { readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, '../../../static/img/blog/2026-11-30-a-cybernetic-view-of-running-an-agent-team');
const files = readdirSync(here).filter((file) => /^figure-[1-4]-.*\.(en|zh)\.html$/.test(file)
  && file.startsWith('figure-2-feedback-loops-and-audit.') === false);
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
});
const page = await browser.newPage({ viewport: { width: 390, height: 850 }, deviceScaleFactor: 2 });

try {
  for (const file of files) {
    await page.goto(pathToFileURL(resolve(here, file)).href);
    await page.evaluate(() => document.fonts.ready);
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) {
      throw new Error(`Horizontal overflow in ${file}`);
    }
    const canvas = page.locator('.canvas');
    const width = await canvas.evaluate((element) => element.getBoundingClientRect().width);
    if (width !== 390) throw new Error(`Expected a 390px canvas for ${file}, got ${width}`);
    const path = resolve(out, file.replace(/\.html$/, '.png'));
    await canvas.screenshot({ path, animations: 'disabled' });
    console.log(path);
  }
} finally {
  await browser.close();
}
