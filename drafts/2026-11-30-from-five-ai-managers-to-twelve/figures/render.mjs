// Render the bilingual article figures to crisp 2x PNGs under static/img/blog/.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const slug = '2026-11-30-from-five-ai-managers-to-twelve';
const outDir = resolve(here, '../../../static/img/blog/', slug);
const files = [
  'figure-1-scale-and-governance.zh.html',
  'figure-1-scale-and-governance.en.html',
  'figure-2-human-touchpoints.zh.html',
  'figure-2-human-touchpoints.en.html',
  'figure-3-org-and-collaboration.zh.html',
  'figure-3-org-and-collaboration.en.html',
  'figure-4-ops-telemetry.zh.html',
  'figure-4-ops-telemetry.en.html',
];

const args = process.argv.slice(2);
const renderFiles = args.length ? args : files;

mkdirSync(outDir, { recursive: true });
let browser;
let launchError;
for (const executablePath of [
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  resolve(homedir(), '.cache/ms-playwright/chromium-1243/chrome-linux64/chrome'),
  undefined,
]) {
  try {
    browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), args: ['--no-sandbox'] });
    console.log(`using Chromium${executablePath ? ` at ${executablePath}` : ' from Playwright'}`);
    break;
  } catch (error) {
    launchError = error;
  }
}
if (!browser) throw launchError;
const page = await browser.newPage({ viewport: { width: 1360, height: 1800 }, deviceScaleFactor: 2 });
page.setDefaultNavigationTimeout(45000);

try {
  for (const file of renderFiles) {
    await page.goto(pathToFileURL(resolve(here, file)).href, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200);
    const canvas = page.locator('.canvas');
    const output = resolve(outDir, file.replace(/\.html$/, '.png'));
    await canvas.screenshot({ path: output });

    const png = readFileSync(output);
    const validSignature = png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    if (!validSignature || png.length <= 8) throw new Error(`Invalid or empty PNG: ${output}`);
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    console.log(`rendered ${file} -> ${output} (${width}x${height}, ${png.length} bytes)`);
  }
} finally {
  await browser.close();
}
