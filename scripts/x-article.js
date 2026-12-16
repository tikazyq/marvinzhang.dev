#!/usr/bin/env node

/**
 * X Articles export.
 *
 * Turns a blog post into a paste-ready page for X Articles (x.com/compose/articles).
 * X's editor takes rich text, not Markdown, so the output is an HTML page you
 * open in a browser, select, copy and paste into the article body.
 *
 * What X's editor can't take, and what this does instead:
 * - Images: X's editor drops images pasted with the body (tried in #74), so
 *   each image becomes an "[IMAGE n]" marker paragraph. Upload the files
 *   listed in the checklist at each marker (Insert → Media).
 * - SVG uploads: SVGs are rendered to PNG at 2x in static/img/blog/{post}/x/.
 * - Code blocks: become blockquotes (X has no code block).
 * - Tables: each row becomes a bullet ("**first cell**: header value; ...").
 * - H3+ beyond subheading: H2 stays a heading, H3 and deeper become subheadings.
 *
 * Usage:
 *   pnpm x <slug>          # both languages
 *   pnpm x <slug> --en     # English only
 *   pnpm x <slug> --zh     # Chinese only
 *   pnpm x <slug> --en --site <url> # link a public site in the footer
 *
 * Output: static/x/{slug}-{locale}.html, served at marvinzhang.dev/x/... after
 * deploy. Open it in a normal desktop browser (an in-app file viewer may hand
 * X plain text), click Copy body, paste.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const { figureTables } = require('./export-table-figures');
const matter = require('gray-matter');
const glob = require('glob');
const { Marked } = require('marked');
const { verifyArticle } = require('./verify-export-images');
const { undatedSlug, selectEditions, checkOutputPaths, completeExports, exportFailed } = require('./export-edition');

const BLOG_DIRS = { en: 'blog', zh: 'i18n/zh/docusaurus-plugin-content-blog' };
const OUT_DIR = 'static/x';
const BASE_URL = 'https://www.marvinzhang.dev';

const args = process.argv.slice(2);
const helpRequested = args.includes('--help') || args.includes('-h');
const slugArg = args.find((a, i) => {
  if (a.startsWith('-')) return false;
  return args[i - 1] !== '--repo' && args[i - 1] !== '--site';
});
const repoIdx = args.indexOf('--repo');
const repoUrl = repoIdx !== -1 ? args[repoIdx + 1] : null;
const siteIdx = args.indexOf('--site');
const siteUrl = siteIdx !== -1 ? args[siteIdx + 1] : null;
const locales = args.includes('--en') ? ['en'] : args.includes('--zh') ? ['zh'] : ['en', 'zh'];

if (helpRequested) {
  console.log('Usage: pnpm x <slug> [--en|--zh] [--repo <url>|--site <url>]');
  process.exit(0);
}

let siteLabel = null;
if (siteIdx !== -1) {
  if (!siteUrl || siteUrl.startsWith('-')) {
    console.error('Error: --site requires a valid http(s) URL.');
    process.exit(1);
  }
  try {
    const parsed = new URL(siteUrl);
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname) {
      throw new Error('invalid site URL');
    }
    siteLabel = parsed.hostname;
  } catch {
    console.error('Error: --site requires a valid http(s) URL.');
    process.exit(1);
  }
}

if (!slugArg) {
  console.error('Usage: pnpm x <slug> [--en|--zh] [--repo <url>|--site <url>]');
  process.exit(1);
}

const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function findPosts() {
  return Object.entries(BLOG_DIRS).flatMap(([locale, dir]) =>
    glob.sync(`${dir}/*.{md,mdx}`).map(file => {
      const edition = path.parse(file).name;
      const { data, content } = matter.read(file);
      return { edition, locale, data, content, slug: data.slug || undatedSlug(edition) };
    })
  );
}

// Headless Chromium renders SVG → PNG. The browser build in the Playwright
// cache often doesn't match the pinned playwright package, so take any build
// found there; CHROMIUM_PATH overrides.
function chromiumPath() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const cache = path.join(require('os').homedir(), '.cache/ms-playwright');
  return glob.sync(`${cache}/chromium_headless_shell-*/*/chrome-headless-shell`)
    .concat(glob.sync(`${cache}/chromium-*/*/chrome`))[0] || null;
}

function svgToPng(svgPath, pngPath) {
  const svg = fs.readFileSync(svgPath, 'utf8');
  const vb = svg.match(/viewBox="[\d.\s-]*?([\d.]+)\s+([\d.]+)"/);
  const [w, h] = vb ? [Math.ceil(+vb[1]), Math.ceil(+vb[2])] : [1200, 800];
  const exe = chromiumPath();
  if (!exe || !fs.existsSync(exe)) throw new Error('Playwright Chromium not found; set CHROMIUM_PATH');
  const html = path.resolve(pngPath + '.html');
  fs.writeFileSync(html, `<html><body style="margin:0;background:#fff"><img src="file://${path.resolve(svgPath)}" style="width:${w}px;height:${h}px;display:block"></body></html>`);
  try {
    execFileSync(exe, ['--headless', '--no-sandbox', '--hide-scrollbars', '--force-device-scale-factor=2',
      `--window-size=${w},${h}`, `--screenshot=${path.resolve(pngPath)}`, `file://${html}`], { stdio: 'pipe' });
  } finally {
    fs.rmSync(html, { force: true });
  }
}

function preprocess(md, locale) {
  const base = locale === 'zh' ? `${BASE_URL}/zh` : BASE_URL;
  const fences = [];
  const out = [];
  let fence = null;
  const lines = md.split('\n');
  for (const line of lines) {
    const prefix = '^[ \\t]*(?:>[ \\t]*)*';
    const quotePrefix = line.match(new RegExp(prefix));
    const quotes = quotePrefix ? (quotePrefix[0].match(/>/g) || []).length : 0;
    if (fence && fence.quotes > 0 && quotes < fence.quotes) {
      const placeholder = `\u0000X_ARTICLE_FENCE_${fences.length}\u0000`;
      fences.push(fence.lines.join('\n'));
      out.push(placeholder);
      fence = null;
    }
    const marker = line.match(new RegExp(prefix + '(`{3,}|~{3,})'));
    if (!fence && marker) {
      fence = { char: marker[1][0], length: marker[1].length, quotes, lines: [line] };
    } else if (fence) {
      fence.lines.push(line);
      const close = line.match(new RegExp(prefix + '(`+|~+)[ \\t]*\\r?\\n?$'));
      if (close && quotes === fence.quotes && close[1][0] === fence.char && close[1].length >= fence.length) {
        const placeholder = `\u0000X_ARTICLE_FENCE_${fences.length}\u0000`;
        fences.push(fence.lines.join('\n'));
        out.push(placeholder);
        fence = null;
      }
    } else {
      out.push(line);
    }
  }
  if (fence) {
    const placeholder = `\u0000X_ARTICLE_FENCE_${fences.length}\u0000`;
    fences.push(fence.lines.join('\n'));
    out.push(placeholder);
  }
  let unwrapped = figureTables(out.join('\n')).replace(
    /<details(?:\s+open)?>\s*<summary>\s*(?:\{"([^"\n]+)"\}|\{'([^'\n]+)'\}|([^<\n]+?))\s*<\/summary>([\s\S]*?)<\/details>/gi,
    (match, doubleQuoted, singleQuoted, plainText, body) =>
      `\n## ${(doubleQuoted || singleQuoted || plainText).trim()}\n\n${body.trim()}\n`
  );
  unwrapped = unwrapped
    .replace(/^import\s+.*$/gm, '')
    .replace(/^export\s+.*$/gm, '')
    .replace(/<FigureZoomLink\b[^>]*\/>/g, '')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/:::(\w+)(?:[ \t]+(.+))?\n([\s\S]*?)\n:::/g, (m, type, title, body) =>
      `> **${title || type[0].toUpperCase() + type.slice(1)}**\n>\n` + body.split('\n').map((l) => `> ${l}`).join('\n'))
    // zh sources pad bold delimiters; CommonMark won't close `**text **`.
    .replace(/\*\*[ \t]*([^*\n]+?)[ \t]*\*\*/g, '**$1**')
    .replace(/\]\(pathname:\/\/\/([^\s)]+)\)/g, `](${BASE_URL}/$1)`)
    .replace(/\]\(\/blog\//g, `](${base}/blog/`)
    .replace(/^([ \t]*(?:>[ \t]*)*)\u0000X_ARTICLE_FENCE_(\d+)\u0000/gm, (_, prefix, i) => fences[Number(i)].split('\n').map((l) => `${prefix}${l}`).join('\n'))
    .replace(/\u0000X_ARTICLE_FENCE_(\d+)\u0000/g, (_, i) => fences[Number(i)]);
  return unwrapped;
}

function preparePost({ edition: postName, locale, data, content, slug }, stage, assets) {
  const images = [];
  const warnings = [];

  const renderer = {
    heading({ tokens, depth }) {
      const tag = depth <= 2 ? 'h2' : 'h3';
      const text = this.parser.parseInline(tokens).replace(/\s*\{#[^}]+\}\s*$/, '');
      return `<${tag}>${text}</${tag}>\n`;
    },
    image({ href, text }) {
      let local = href.startsWith('/') ? path.join('static', href) : null;
      if (local && local.endsWith('.svg')) {
        const pngDir = path.join('static/img/blog', postName, 'x');
        const png = path.join(pngDir, path.basename(local, '.svg') + '.png');
        const stagedPng = path.join(stage, `${assets.size}-${locale}-${path.basename(png)}`);
        svgToPng(local, stagedPng);
        assets.set(path.resolve(png), stagedPng);
        local = png;
      }
      images.push({ n: images.length + 1, url: local ? `${BASE_URL}/${path.relative('static', local)}` : href, alt: text });
      return `</p><p><strong data-export-marker="${images.length}">[IMAGE ${images.length}]</strong></p><p>`;
    },
    html({ text }) {
      return text.replace(/<img\b[^>]*>/gi, (tag) => {
        const attrs = Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/g)].map((m) => [m[1].toLowerCase(), m[3]]));
        return attrs.src ? this.image({ href: attrs.src, text: attrs.alt || '' }) : tag;
      });
    },
    code({ text, lang }) {
      if (lang === 'mermaid') warnings.push('Mermaid block found: render it to PNG and upload it as an image.');
      const lines = escapeHtml(text).split('\n').join('<br>');
      return `<blockquote>${lines}</blockquote>\n`;
    },
    listitem({ tokens }) {
      // X's editor splits an item at every inner block, so <p> and the
      // blockquote a code block becomes show up as gaps in the list. Keep each
      // item to one block: unwrap <p>, and put code on its own line with <br>.
      const inner = this.parser.parse(tokens)
        .replace(/<\/?p>/g, '')
        .replace(/\s*<blockquote>([\s\S]*?)<\/blockquote>\s*/g, '<br><code>$1</code><br>')
        .replace(/(<br>)+$/, '')
        .trim();
      return `<li>${inner}</li>\n`;
    },
    table({ header, rows }) {
      const heads = header.map((c) => this.parser.parseInline(c.tokens));
      const items = rows.map((row) => {
        const cells = row.map((c) => this.parser.parseInline(c.tokens));
        const rest = cells.slice(1).map((c, i) => `${heads[i + 1]}: ${c}`).join('; ');
        return `<li><strong>${cells[0].replace(/<\/?strong>/g, '')}</strong>: ${rest}</li>`;
      });
      return `<ul>\n${items.join('\n')}\n</ul>\n`;
    },
  };

  const marked = new Marked({ renderer });
  // No whitespace between block tags: X's editor turns each stray newline
  // between blocks into an empty paragraph.
  const body = marked.parse(preprocess(content, locale))
    .replace(/<p>\s*<\/p>/g, '')
    .replace(/>\s*\n\s*</g, '><');

  const postUrl = `${locale === 'zh' ? `${BASE_URL}/zh` : BASE_URL}/blog/${slug}`;
  const footer = locale === 'zh'
    ? repoUrl
      ? `<p>本文首发于 <a href="${postUrl}">marvinzhang.dev</a>，源码与文档见 <a href="${escapeHtml(repoUrl)}">GitHub</a>。</p>`
      : siteUrl
        ? `<p>本文首发于 <a href="${postUrl}">marvinzhang.dev</a>，公开研究库见 <a href="${escapeHtml(siteUrl)}">${escapeHtml(siteLabel)}</a>。</p>`
        : `<p>本文首发于 <a href="${postUrl}">marvinzhang.dev</a>。</p>`
    : repoUrl
      ? `<p>Originally published on <a href="${postUrl}">marvinzhang.dev</a>. Code and documentation on <a href="${escapeHtml(repoUrl)}">GitHub</a>.</p>`
      : siteUrl
        ? `<p>Originally published on <a href="${postUrl}">marvinzhang.dev</a>. Public library at <a href="${escapeHtml(siteUrl)}">${escapeHtml(siteLabel)}</a>.</p>`
        : `<p>Originally published on <a href="${postUrl}">marvinzhang.dev</a>.</p>`;

  const cover = ['x/cover.png', 'wechat/cover.png']
    .map((p) => path.join('static/img/blog', postName, p))
    .find((p) => fs.existsSync(p))
    || (data.image
      ? (data.image.startsWith('/') ? path.join('static', data.image) : data.image)
      : null);
  const existingCover = cover && fs.existsSync(cover) ? cover : null;
  const coverDimensions = existingCover && path.extname(existingCover).toLowerCase() === '.png'
    ? (() => {
      const header = Buffer.alloc(24);
      const fd = fs.openSync(existingCover, 'r');
      fs.readSync(fd, header, 0, header.length, 0);
      fs.closeSync(fd);
      return header.toString('ascii', 1, 4) === 'PNG'
        ? `${header.readUInt32BE(16)}×${header.readUInt32BE(20)}`
        : null;
    })()
    : null;

  const link = (u, placement) => `<a ${placement} href="${escapeHtml(u)}" download>${escapeHtml(path.basename(u))}</a>`;
  const checklist = [
    `<li>Title: <code>${escapeHtml(data.title)}</code></li>`,
    `<li>Cover${coverDimensions ? ` (${coverDimensions})` : ''}: ${existingCover ? link(`${BASE_URL}/${path.relative('static', existingCover)}`, 'data-export-cover') : 'none found, add static/img/blog/' + postName + '/x/cover.png'}</li>`,
    ...images.map((im) => `<li>[IMAGE ${im.n}]: ${link(im.url, `data-export-image="${im.n}"`)}${im.alt ? ` — alt: ${escapeHtml(im.alt)}` : ''}</li>`),
    ...warnings.map((w) => `<li>⚠️ ${escapeHtml(w)}</li>`),
  ].join('\n');

  const page = `<!DOCTYPE html>
<html lang="${locale === 'zh' ? 'zh-CN' : 'en'}" data-export-edition="${escapeHtml(postName)}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>X Article: ${escapeHtml(data.title)}</title>
<style>
body{font:16px/1.6 system-ui,sans-serif;max-width:680px;margin:24px auto;padding:0 16px}
#checklist{background:#f4f4f4;padding:12px 16px;border-radius:8px;margin-bottom:24px;word-break:break-all}
#body{border:1px dashed #bbb;padding:16px}
button{font-size:16px;padding:8px 14px}
</style></head><body>
<section id="checklist"><strong>X Article checklist</strong>
<ol>${checklist}</ol>
<p>Click <em>Copy body</em>, paste into the article body, then upload each image at its marker (Insert → Media) and delete the marker.</p>
<button id="copy">Copy body</button>
</section>
<article id="body">
${body}${footer}
</article>
<script>
// Put the article HTML on the clipboard explicitly. Copying a selection
// carries the page's computed styles, and some viewers hand over plain text
// only; either way X drops headings, bold and links.
document.getElementById('copy').onclick = (ev) => {
  const onCopy = (e) => {
    const article = document.getElementById('body');
    e.clipboardData.setData('text/html', article.innerHTML.trim());
    e.clipboardData.setData('text/plain', article.innerText);
    e.preventDefault();
  };
  document.addEventListener('copy', onCopy, { once: true });
  document.execCommand('copy');
  ev.target.textContent = 'Copied';
};
</script>
</body></html>
`;

  return { html: page, edition: postName, locale, warnings };
}

async function main() {
  const posts = selectEditions(findPosts(), slugArg, locales);
  for (const locale of locales) {
    if (posts.filter(post => post.locale === locale).length !== 1) {
      throw new Error(`Expected exactly one ${locale} post for "${slugArg}"`);
    }
  }
  const paths = posts.map(post => path.join(OUT_DIR, `${post.slug}-${post.locale}.html`));
  checkOutputPaths(paths);

  const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'x-article-'));
  try {
    const assets = new Map();
    const exports = posts.map((post, i) => ({
      ...preparePost(post, stage, assets), outputPath: paths[i],
    }));
    for (const entry of exports) {
      entry.count = await verifyArticle(entry.html, 'x', entry.edition, entry.locale, { assets });
    }
    for (const [outputPath, stagedPath] of assets) {
      fs.mkdirSync(path.dirname(outputPath), { recursive: true });
      fs.copyFileSync(stagedPath, outputPath);
    }
    for (const { locale, warnings } of exports) {
      warnings.forEach(warning => console.log(`⚠️  ${locale}: ${warning}`));
    }
    completeExports(exports);
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}

main().catch(exportFailed);
