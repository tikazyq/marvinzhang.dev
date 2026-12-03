// Render the four figures in the release-gate article at 2x and check phone legibility.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const outDir = fileURLToPath(new URL(
  '../../../static/img/blog/2026-11-30-gating-releases-on-user-facing-checks-with-duhem/',
  import.meta.url,
));
const canvasWidth = 720;
const phoneColumn = 358;
const screenshotZoom = 4;
const screenshot = readFileSync(join(outDir, 'duhem-dashboard-failing-check.png'));
const screenshotUrl = `data:image/png;base64,${screenshot.toString('base64')}`;
const screenshotWidth = screenshot.readUInt32BE(16);

// Two separate excerpts from the detail panel, in native screenshot pixels.
const excerpts = [
  { x: 330, y: 139, width: 164, height: 27, text: 'AC-2 / AC-2.1, fail' },
  { x: 744, y: 650, width: 161, height: 47, text: 'Observed: "Welcome to nginx!"' },
];

const styles = `
  * { box-sizing: border-box; }
  body { margin: 0; }
  .canvas {
    width: ${canvasWidth}px;
    padding: 34px 28px 28px;
    border: 2px solid #C8C2B6;
    border-radius: 22px;
    background: #F2F0EA;
    color: #18181B;
    font-family: Inter, "Noto Sans", "Noto Sans CJK SC", sans-serif;
    font-size: 30px;
    line-height: 1.4;
  }
  h1, h2, p { margin: 0; }
  h1 {
    margin-bottom: 24px;
    font-size: 44px;
    font-weight: 750;
    line-height: 1.22;
    text-wrap: balance;
  }
  h2 { font-size: 34px; font-weight: 700; line-height: 1.25; }
  h2 + p { margin-top: 5px; }
  .stack { display: grid; gap: 12px; }
  .flow { gap: 18px; margin-bottom: 18px; }
  .flow .card { position: relative; }
  .flow .card:not(:last-child)::after {
    position: absolute;
    bottom: -19px;
    left: 36px;
    width: 2px;
    height: 18px;
    background: #9A9283;
    content: "";
  }
  .card {
    padding: 16px 22px;
    border: 1px solid #D6D0C5;
    border-radius: 12px;
    background: #FAF9F5;
  }
  .teal { border-color: #A9C5B9; background: #E5EFE9; color: #135F50; }
  .rust { border-color: #D7B4A6; background: #F3E6E0; color: #94452F; }
  code { font-family: "IBM Plex Mono", "Noto Mono", monospace; }
  footer {
    margin-top: 20px;
    color: #575249;
    font-size: 27px;
    line-height: 1.35;
  }
  .evidence { margin-bottom: 16px; }
  .excerpt { position: relative; overflow: hidden; border-radius: 10px; }
  .excerpt img { position: absolute; display: block; max-width: none; }
`;

function card(title, body = '', tone = '') {
  return `<section class="card ${tone}"><h2>${title}</h2>${body ? `<p>${body}</p>` : ''}</section>`;
}

function excerpt({ x, y, width, height, text }) {
  return `<div class="excerpt" style="width:${width * screenshotZoom}px;height:${height * screenshotZoom}px">
    <img src="${screenshotUrl}" alt='${text}'
      style="left:-${x * screenshotZoom}px;top:-${y * screenshotZoom}px;width:${screenshotWidth * screenshotZoom}px">
  </div>`;
}

const figures = {
  'flow-release-gate': {
    en: `
      <h1>How CI gates a release</h1>
      <div class="flow stack">
        ${card('1. Built artifact', 'Run the candidate image.')}
        ${card('2. User-facing checks', 'Hit the real URL without mocks.')}
        ${card('3. Release gate', 'CI reads the exit code.')}
      </div>
      <div class="stack">
        ${card('Exit 0 · Release', '', 'teal')}
        ${card('Exit 1 · Block &amp; report', 'Show expected vs. actual.', 'rust')}
      </div>`,
    zh: `
      <h1>CI 如何卡住坏版本</h1>
      <div class="flow stack">
        ${card('1. 构建产物', '启动待发布的镜像。')}
        ${card('2. 用户入口检查', '访问真实 URL，不靠模拟响应。')}
        ${card('3. 发布门禁', 'CI 读取退出码。')}
      </div>
      <div class="stack">
        ${card('退出码 0 · 允许发布', '', 'teal')}
        ${card('退出码 1 · 暂停发布', '报告对照预期和实测结果。', 'rust')}
      </div>`,
  },
  'failing-check-report': {
    en: `
      <h1>Why the title check failed</h1>
      <div class="evidence stack">${excerpts.map(excerpt).join('')}</div>
      <div class="stack">
        ${card('Expected', 'Acme Dashboard')}
        ${card('Actual', 'Welcome to nginx!', 'rust')}
      </div>
      <footer>Real Duhem demo failure report (self-masking fixture)</footer>`,
    zh: `
      <h1>页面标题检查为什么失败</h1>
      <div class="evidence stack">${excerpts.map(excerpt).join('')}</div>
      <div class="stack">
        ${card('预期标题', 'Acme Dashboard')}
        ${card('实际标题', 'Welcome to nginx!', 'rust')}
      </div>
      <footer>Duhem 真实失败报告，截自 self-masking 示例</footer>`,
  },
  'crawlab-before-after': {
    en: `
      <h1>Crawlab Pro caught a 404</h1>
      <div class="stack">
        ${card('Mid-July 2026 · <code>:edge</code>', 'Missing <code>envsubst</code> left <code>nginx.conf</code> empty. Backend health stayed green.')}
        ${card('Without a gate', '<code>:edge</code> could reach <code>:stable</code> and serve users HTTP <code>404</code>.', 'rust')}
        ${card('With Duhem', '<code>AC-1::AC-1.1</code> expected <code>200</code>, got <code>404</code>. The image was held before <code>:stable</code>.', 'teal')}
        ${card('Fix &amp; gate', 'Installed <code>envsubst</code> and swapped the config atomically. The rerun passed. The check now runs on <code>:edge</code>.')}
      </div>
      <footer>Sources: July 17, 2026 write-up &amp; Duhem v0.9.7 README</footer>`,
    zh: `
      <h1>Crawlab Pro 如何发现 404</h1>
      <div class="stack">
        ${card('2026 年 7 月中旬 · <code>:edge</code>', '缺少 <code>envsubst</code>，导致 <code>nginx.conf</code> 为空。后端健康检查仍然通过。')}
        ${card('没有门禁', '<code>:edge</code> 可能升为 <code>:stable</code>，用户打开页面就会收到 HTTP <code>404</code>。', 'rust')}
        ${card('接入 Duhem', '<code>AC-1::AC-1.1</code> 预期 <code>200</code>，实测 <code>404</code>，镜像没有升为 <code>:stable</code>。', 'teal')}
        ${card('修复并接入门禁', '安装 <code>envsubst</code>，原子替换配置。重跑通过后，让检查随 <code>:edge</code> 自动运行。')}
      </div>
      <footer>来源：2026 年 7 月 17 日文章及 Duhem v0.9.7 README</footer>`,
  },
  'check-layers': {
    en: `
      <h1>What each check catches</h1>
      <div class="stack">
        ${card('Unit test', 'Isolated code. Misses packaging and wiring.')}
        ${card('Health check', 'Backend is up. nginx config can be empty.')}
        ${card('User-facing check', 'Real app entry point. Blocks broken releases.', 'teal')}
      </div>`,
    zh: `
      <h1>三类检查，各查什么</h1>
      <div class="stack">
        ${card('单元测试', '单独测代码，查不到打包或集成问题。')}
        ${card('健康检查', '检查后端状态。nginx 配置为空时仍可通过。')}
        ${card('用户入口检查', '访问待发布应用的真实入口，拦下坏版本。', 'teal')}
      </div>`,
  },
};

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
});
try {
  const page = await browser.newPage({
    viewport: { width: canvasWidth, height: 1200 },
    deviceScaleFactor: 2,
  });

  for (const [name, languages] of Object.entries(figures)) {
    for (const [lang, content] of Object.entries(languages)) {
      const file = `figure-${name}.${lang}.png`;
      await page.setContent(`<!doctype html><html lang="${lang === 'zh' ? 'zh-CN' : 'en'}">
        <meta charset="utf-8"><style>${styles}</style><main class="canvas">${content}</main></html>`);

      const canvas = page.locator('.canvas');
      const metrics = await canvas.evaluate(async (element) => {
        await document.fonts.ready;
        await Promise.all(Array.from(element.querySelectorAll('img'), (img) => img.decode()));
        const textNodes = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        const sizes = [];
        while (textNodes.nextNode()) {
          const node = textNodes.currentNode;
          if (!node.textContent.trim()) continue;
          sizes.push(parseFloat(getComputedStyle(node.parentElement).fontSize));
        }
        return {
          canvasWidth: element.getBoundingClientRect().width,
          minFontSize: Math.min(...sizes),
          textNodes: sizes.length,
          overflow: [...element.querySelectorAll('h1, h2, p, footer')].some(
            (label) => label.scrollWidth > label.clientWidth,
          ),
        };
      });
      const minDisplayedPxAt358 = metrics.minFontSize * phoneColumn / metrics.canvasWidth;
      assert.equal(metrics.canvasWidth, canvasWidth, file);
      assert.ok(metrics.textNodes > 0 && metrics.minFontSize >= 27, `${file}: text below 27px`);
      assert.ok(minDisplayedPxAt358 >= 13, `${file}: phone text at ${minDisplayedPxAt358}px`);
      assert.ok(!metrics.overflow, `${file}: text overflow`);

      const png = await canvas.screenshot({ path: join(outDir, file), omitBackground: true });
      assert.equal(png.readUInt32BE(16), canvasWidth * 2, file);
      console.log(JSON.stringify({
        file, ...metrics, minDisplayedPxAt358, height: png.readUInt32BE(20), bytes: png.length,
      }));
    }
  }
} finally {
  await browser.close();
}
