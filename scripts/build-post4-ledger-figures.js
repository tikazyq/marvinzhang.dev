#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { DIRECTIVE } = require('./export-table-figures');

const ROOT = path.resolve(__dirname, '..');
const POST = '2026-12-08-nine-months-later-grading-my-2026-ai-agent-predictions.mdx';
const OUT = path.join(ROOT, 'drafts/2026-12-04-nine-months-later-grading-my-2026-ai-agent-predictions/export-figures');
const GROUPS = [
  { key: 'march', splits: [4, 4, 4] },
  { key: 'blog', splits: [3, 3] },
  { key: 'outlook', splits: [3, 2] },
];
const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plain = (s) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '$1').trim();
function cells(row) { return row.trim().replace(/^\||\|$/g, '').split('|').map((cell) => plain(cell)); }

for (const locale of ['en', 'zh']) {
  const file = path.join(ROOT, locale === 'en' ? 'blog' : 'i18n/zh/docusaurus-plugin-content-blog', POST);
  const article = fs.readFileSync(file, 'utf8');
  const tables = [...article.matchAll(DIRECTIVE)];
  if (tables.length !== 3) throw new Error(`${locale}: expected three directed tables, got ${tables.length}`);
  tables.forEach(([, directive, table], groupIndex) => {
    const lines = table.trim().split('\n');
    const rows = lines.slice(2).map(cells);
    const group = GROUPS[groupIndex];
    if (rows.length !== group.splits.reduce((sum, size) => sum + size, 0)) throw new Error(`${locale}/${group.key}: unexpected row count`);
    const entries = directive.split(' ; ');
    if (entries.length !== group.splits.length) throw new Error(`${locale}/${group.key}: unexpected figure count`);
    let offset = 0;
    entries.forEach((entry, figureIndex) => {
      const [src] = entry.split(' | ');
      const slice = rows.slice(offset, offset += group.splits[figureIndex]);
      if (slice.some((row) => row.length !== (group.key === 'outlook' ? 3 : 4))) throw new Error(`${locale}/${src}: malformed table row`);
      const title = locale === 'zh'
        ? { march: '三月预测评分表', blog: '博客判断评分表', outlook: '2027 年 12 月 4 日核对清单' }[group.key]
        : { march: 'March prediction ledger', blog: 'Blog bet ledger', outlook: 'Checks due December 4, 2027' }[group.key];
      const grade = (value) => /^(Right|猜对)$/.test(value) ? 'right' : /^(Partly right|部分猜对)$/.test(value) ? 'partly' : 'early';
      const cards = slice.map((row) => {
        const [claim, second, third, fourth] = row;
        const isOutlook = group.key === 'outlook';
        const status = isOutlook ? `${locale === 'zh' ? '信心' : 'Confidence'} ${second}` : third;
        const horizon = isOutlook ? '' : `<span class="horizon">${escape(locale === 'zh' ? '原定期限：' : 'Original horizon: ')}${escape(second)}</span>`;
        return `<article class="card"><h2>${escape(claim)}</h2><div class="meta"><span class="pill ${isOutlook ? 'confidence' : grade(third)}">${escape(status)}</span>${horizon}</div><p>${escape(isOutlook ? third : fourth)}</p></article>`;
      }).join('\n');
      const html = `<!doctype html>\n<html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title><style>\n*{box-sizing:border-box}html,body{margin:0;background:#FAF7F2;color:#1D2733}body{font-family:${locale === 'zh' ? 'PingFang SC,Noto Sans CJK SC,Hiragino Sans GB,system-ui,sans-serif' : 'Inter,system-ui,-apple-system,Segoe UI,sans-serif'};font-size:16.5px;line-height:1.48}.canvas{width:390px;padding:18px 16px;background:#FAF7F2}h1{font-size:22px;line-height:1.2;margin:0 0 14px;letter-spacing:-.02em}.cards{display:grid;gap:12px}.card{background:#fff;border:1px solid #D8D0C6;border-radius:8px;padding:15px}.card h2{font-size:17.5px;line-height:1.36;margin:0 0 10px;font-weight:700}.meta{display:flex;flex-wrap:wrap;align-items:center;gap:7px 10px;margin-bottom:10px;font-size:16.5px;color:#5B6775}.pill{display:inline-block;padding:3px 9px;border-radius:999px;font-size:16.5px;font-weight:650}.pill.right{background:#DDECE8;color:#1F6E66}.pill.partly{background:#F4E7DF;color:#8F4A30}.pill.early{background:#ECE6DE;color:#5B6775}.pill.confidence{background:#DDECE8;color:#1F6E66}.horizon{font-size:16.5px}.card p{margin:0;font-size:16.5px;line-height:1.5;overflow-wrap:anywhere}footer{margin-top:12px;color:#5B6775;font-size:16.5px}\n</style></head><body><main class="canvas"><h1>${escape(title)}</h1><div class="cards">${cards}</div><footer>${escape(locale === 'zh' ? '文字与博客正文表格一致' : 'Text matches the article ledger')}</footer></main></body></html>\n`;
      fs.mkdirSync(OUT, { recursive: true });
      fs.writeFileSync(path.join(OUT, path.basename(src, '.png') + '.html'), html);
    });
  });
}
