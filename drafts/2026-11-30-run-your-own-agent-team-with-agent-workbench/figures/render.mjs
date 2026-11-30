// Render the bilingual Agent Workbench article figures to crisp 2x PNGs under static/img/blog/.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const slug = '2026-11-30-run-your-own-agent-team-with-agent-workbench';
const outDir = resolve(here, '../../../static/img/blog/', slug);
const files = [
  'figure-1-denial-log-breakdown.en.html',
  'figure-1-denial-log-breakdown.zh.html',
  'figure-2-startup-outage-and-setup-flow.en.html',
  'figure-2-startup-outage-and-setup-flow.zh.html',
];
const args = process.argv.slice(2);
const renderFiles = args.length && !args.includes('--crop-covers') ? args : files;
const cropCovers = args.includes('--crop-covers');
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
  } catch (error) { launchError = error; }
}
if (!browser) throw launchError;
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 1800 }, deviceScaleFactor: 2 });
  page.setDefaultNavigationTimeout(45000);
  for (const file of renderFiles) {
    await page.goto(pathToFileURL(resolve(here, file)).href, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1200);
    const output = resolve(outDir, file.replace(/\.html$/, '.png'));
    await page.locator('.canvas').screenshot({ path: output });
    const png = readFileSync(output);
    if (!png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) throw new Error(`Invalid PNG: ${output}`);
    console.log(`rendered ${file} -> ${output} (${png.readUInt32BE(16)}x${png.readUInt32BE(20)}, ${png.length} bytes)`);
  }
  if (cropCovers) {
    const sourceDir = process.env.AWB_COVER_SOURCE_DIR;
    const outputDir = process.env.AWB_COVER_OUTPUT_DIR;
    if (!sourceDir || !outputDir) throw new Error('Set AWB_COVER_SOURCE_DIR and AWB_COVER_OUTPUT_DIR to crop covers.');
    mkdirSync(outputDir, { recursive: true });
    const cropPage = await browser.newPage({ viewport: { width: 1536, height: 806 }, deviceScaleFactor: 1 });
    for (const [input, output] of [
      ['raw-candidate-1.png', 'candidate-1-walnut-ttrack-bench.png'],
      ['raw-candidate-2.png', 'candidate-2-sage-enamel-tracks.png'],
      ['raw-candidate-3.png', 'candidate-3-indigo-watchmaker-tray.png'],
    ]) {
      const data = readFileSync(resolve(sourceDir, input)).toString('base64');
      await cropPage.setContent(`<img src="data:image/png;base64,${data}" style="display:block;width:1536px;height:864px;margin-top:-29px">`);
      const out = resolve(outputDir, output);
      await cropPage.screenshot({ path: out });
      const png = readFileSync(out);
      if (png.readUInt32BE(16) !== 1536 || png.readUInt32BE(20) !== 806) throw new Error(`Wrong crop dimensions: ${out}`);
      console.log(`cropped ${out} (${png.readUInt32BE(16)}x${png.readUInt32BE(20)})`);
    }
  }
} finally { await browser.close(); }
