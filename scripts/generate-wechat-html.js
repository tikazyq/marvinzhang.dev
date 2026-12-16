#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { Marked } = require('marked');
const matter = require('gray-matter');
const glob = require('glob');
const { Prism, themes } = require('prism-react-renderer');
const { verifyArticle } = require('./verify-export-images');
const { undatedSlug, selectEditions, checkOutputPaths, completeExports, exportFailed } = require('./export-edition');

/**
 * Generate WeChat-compatible HTML from WeChat markdown files.
 * Outputs styled HTML with inline styles to static/wechat/<slug>.html
 *
 * Usage:
 *   node scripts/generate-wechat-html.js                # Process all
 *   node scripts/generate-wechat-html.js agent-landscape # Process specific slug
 */

const WECHAT_DIR = '.temp/wechat';
const DRAFTS_DIR = 'drafts';
const OUTPUT_DIR = 'static/wechat';
const BLOG_DIRS = { en: 'blog', zh: 'i18n/zh/docusaurus-plugin-content-blog' };
const BASE_URL = 'https://www.marvinzhang.dev';

// WeChat inline styles — mdnice 风格，匹配已发布微信公众号文章样式
// Primary accent: rgb(53, 148, 247) / #3594F7
const S = {
  // NOTE: no quotes inside style values — nested double quotes terminate the
  // HTML style="..." attribute early and silently drop every declaration
  // after them. CSS allows unquoted multi-word font family names.
  // No horizontal padding — WeChat's editor already adds page margins; the
  // 10px here only ever "worked" while the quote-truncation bug silently
  // dropped it, so adding it back doubled the gutters.
  body: 'font-family:Optima,PingFangSC-light,PingFangTC-light,PingFang SC,Hiragino Sans GB,Source Han Sans CN,Source Han Sans SC,serif;font-size:14px;line-height:1.5em;color:#000;word-break:break-word;overflow-wrap:break-word;text-align:left;padding:0;',
  h1: 'font-size:24px;font-weight:600;margin:30px 0 15px;padding-bottom:10px;border-bottom:4px solid rgb(64,184,250);color:rgb(64,184,250);',
  h2: 'font-size:20px;font-weight:bold;margin:30px 0 15px;padding:0;color:rgb(64,184,250);background-color:transparent;border-bottom:4px solid rgb(64,184,250);line-height:1.5em;',
  h3: 'font-size:18px;font-weight:bold;margin:30px 0 15px;padding:0;color:rgb(43,43,43);line-height:1.5em;text-align:center;',
  h4: 'font-size:16px;font-weight:600;margin:20px 0 10px;color:rgb(43,43,43);',
  p: 'font-size:14px;line-height:1.8em;letter-spacing:0.02em;color:rgb(43,43,43);text-align:left;text-indent:0;margin:0;padding:8px 0;',
  strong: 'font-weight:bold;color:rgb(53,148,247);',
  em: 'font-style:italic;',
  img: 'max-width:100%;width:100%;height:auto;display:block;margin:0;',
  blockquote: 'margin:20px 0;padding:10px 10px 10px 20px;background-color:rgba(64,184,250,0.1);border:1px solid rgba(64,184,255,0.4);border-radius:8px;color:rgb(43,43,43);',
  blockquotep: 'margin:0;font-size:14px;line-height:1.8em;letter-spacing:0.02em;color:rgb(43,43,43);',
  code: 'background-color:rgba(27,31,35,0.05);padding:2px 4px;border-radius:3px;font-size:14px;font-family:Operator Mono,Consolas,Monaco,Menlo,monospace;color:rgb(53,148,247);letter-spacing:0;',
  // Long lines scroll horizontally (overflow-x on <pre>) instead of wrapping
  // — mid-token wrapping reads badly on phones. nowrap stops CJK comments
  // from wrapping between characters; the <br/> line breaks baked in by
  // hardenCodeWhitespace still apply.
  pre: 'display:block;background-color:rgb(30,30,30);padding:15px;border-radius:5px;overflow-x:auto;-webkit-overflow-scrolling:touch;margin:10px 0;',
  // 13px is the intended dense code-block size; a global minimum makes code
  // blocks too large and causes long lines to clip on phones.
  precode: 'background:none;padding:0;border-radius:0;font-size:13px;line-height:1.6;font-family:Operator Mono,Consolas,Monaco,Menlo,monospace;color:#abb2bf;white-space:nowrap;',
  tablewrap: 'overflow-x:auto;-webkit-overflow-scrolling:touch;margin:10px 0;',
  table: 'width:100%;min-width:max-content;border-collapse:collapse;margin:0;font-size:14px;',
  th: 'padding:5px 10px;text-align:left;border:1px solid rgba(204,204,204,0.4);background:rgba(128,128,128,0.12);color:rgb(89,89,89);font-weight:bold;font-size:14px;line-height:1.5em;letter-spacing:0.02em;min-width:85px;',
  td: 'padding:5px 10px;text-align:left;border:1px solid rgba(204,204,204,0.4);font-size:14px;line-height:1.5em;letter-spacing:0.02em;color:rgb(89,89,89);min-width:85px;',
  // padding-left:0 with outside discs breaks hanging indent in WeChat —
  // wrapped li lines flow back under the marker. The left padding reserves
  // room for the (still CSS-outside) markers so continuation lines hang-align
  // under the first line's text.
  ul: 'padding-left:1.4em;margin:8px 0;list-style:disc outside;',
  // Same trap, and ol was missed when ul was fixed in 2026-07: at padding-left:0
  // the numbers sit in the margin and WeChat clips them, so a numbered list
  // publishes with no numbers at all. Wider than ul because digits take more
  // room than a disc.
  ol: 'padding-left:1.9em;margin:8px 0;list-style:decimal outside;',
  li: 'margin-bottom:4px;font-size:14px;line-height:1.8em;letter-spacing:0.02em;color:rgb(43,43,43);',
  hr: 'border:none;border-top:2px solid rgba(64,184,250,0.4);margin:10px 0;',
  // Info box (for ℹ️ blocks)
  infobox: 'margin:20px 0;padding:10px 10px 10px 20px;background-color:rgba(64,184,250,0.1);border:1px solid rgba(64,184,255,0.4);border-radius:8px;color:rgb(43,43,43);',
  // Real anchors are emitted ONLY for WeChat-internal (mp.weixin.qq.com)
  // links — WeChat rejects <a> tags pointing outside WeChat.
  a: 'color:rgb(53,148,247);text-decoration:none;',
  // Reference label (former external in-text link) + its superscript [n]
  // marker — link-blue text, no anchor.
  ref: 'color:rgb(53,148,247);',
  // Keep true superscript sizing: baseline alignment or a 16px floor defeats it.
  sup: 'color:rgb(53,148,247);font-size:11px;',
};

// --- Syntax highlighting (inline styles only — WeChat strips classes/CSS) ---
// Token colors come from prism-react-renderer's oneDark theme, which matches
// the code block's rgb(30,30,30) background and #abb2bf base color.

function hslToRgb(value) {
  // WeChat clients handle rgb() more reliably than hsl(); convert eagerly.
  return value.replace(/hsl\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*\)/g, (m, h, s, l) => {
    h = +h / 360; s = +s / 100; l = +l / 100;
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const f = (t) => {
      t = ((t % 1) + 1) % 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const [r, g, b] = [f(h + 1 / 3), f(h), f(h - 1 / 3)].map((x) => Math.round(x * 255));
    return `rgb(${r},${g},${b})`;
  });
}

const TOKEN_STYLES = (() => {
  const map = {};
  for (const { types, style } of themes.oneDark.styles) {
    const css = Object.entries(style)
      .map(([k, v]) => `${k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}:${hslToRgb(String(v))}`)
      .join(';');
    for (const t of types) map[t] = css;
  }
  return map;
})();

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttribute(s) {
  return escapeHtml(s).replace(/"/g, '&quot;');
}

function renderPrismTokens(tokens) {
  let out = '';
  for (const tok of tokens) {
    if (typeof tok === 'string') {
      out += escapeHtml(tok);
      continue;
    }
    const inner = Array.isArray(tok.content)
      ? renderPrismTokens(tok.content)
      : escapeHtml(String(tok.content));
    const aliases = [].concat(tok.alias || []);
    const css = [tok.type, ...aliases].map((t) => TOKEN_STYLES[t]).find(Boolean);
    out += css ? `<span style="${css}">${inner}</span>` : inner;
  }
  return out;
}

function hardenCodeWhitespace(html) {
  // WeChat's editor collapses raw newlines and space runs inside <pre> when
  // the HTML is pasted (they become whitespace-only text nodes between the
  // highlight spans), gluing all code onto one line. Bake the line structure
  // into markup instead: \n → <br/>, space → &nbsp; — but only in text,
  // never inside tags.
  return html
    .split(/(<[^>]+>)/g)
    .map((part) =>
      part.startsWith('<') ? part : part.replace(/\n/g, '<br/>').replace(/ /g, '&nbsp;')
    )
    .join('');
}

function highlightCode(code, lang) {
  // The Prism build vendored by prism-react-renderer covers js/ts/jsx/tsx,
  // go, rust, python, c/cpp, css, yaml, sql, json, md… — but NOT bash or
  // csharp; unsupported languages fall back to unhighlighted text.
  const grammar = Prism.languages[(lang || '').trim().toLowerCase()];
  let html;
  if (!grammar) {
    html = escapeHtml(code);
  } else {
    try {
      html = renderPrismTokens(Prism.tokenize(code, grammar));
    } catch {
      html = escapeHtml(code);
    }
  }
  return hardenCodeWhitespace(html);
}

function createRenderer() {
  const renderer = {
    heading({ tokens, depth }) {
      const text = this.parser.parseInline(tokens).replace(/\s*\{#[a-zA-Z0-9_-]+\}\s*$/, '');
      const style = S[`h${depth}`] || S.h4;
      return `<h${depth} style="${style}">${text}</h${depth}>\n`;
    },
    paragraph({ tokens }) {
      const text = this.parser.parseInline(tokens);
      return `<p style="${S.p}">${text}</p>\n`;
    },
    strong({ tokens }) {
      const text = this.parser.parseInline(tokens);
      return `<strong style="${S.strong}">${text}</strong>`;
    },
    em({ tokens }) {
      const text = this.parser.parseInline(tokens);
      return `<em style="${S.em}">${text}</em>`;
    },
    link({ href, tokens }) {
      const text = this.parser.parseInline(tokens);
      // WeChat rejects <a> tags pointing outside WeChat but allows internal
      // ones, so mp.weixin.qq.com links stay real anchors. Everything else:
      // raw URLs that GFM autolinked (label === href) become plain copyable
      // text; labeled links keep the link-blue pseudo-link look.
      if (/^https?:\/\/mp\.weixin\.qq\.com\//.test(href)) {
        return `<a style="${S.a}" href="${href}">${text}</a>`;
      }
      if (text === href) return text;
      return `<span style="${S.ref}">${text}</span>`;
    },
    image({ href, text }) {
      // Attribute-escape alt: it goes inside a "-delimited attribute, so a raw
      // ASCII " in the alt (common in ZH figure captions like "在场") would
      // terminate the attribute and break WeChat/browser parsing. escapeHtml
      // covers &<>; add " → &quot; for the attribute context.
      const alt = escapeAttribute(text || '');
      return `<img style="${S.img}" src="${escapeAttribute(href)}" alt="${alt}" />\n`;
    },
    blockquote({ tokens }) {
      const body = this.parser.parse(tokens);
      // Only replace <p> styles inside blockquotes, preserve other element styles (links, strong, etc.)
      const tightBody = body.replace(/<p style="[^"]*">/g, `<p style="${S.blockquotep}">`);
      return `<blockquote style="${S.blockquote}">${tightBody}</blockquote>\n`;
    },
    code({ text, lang }) {
      return `<pre style="${S.pre}"><code style="${S.precode}">${highlightCode(text, lang)}</code></pre>\n`;
    },
    codespan({ text }) {
      return `<code style="${S.code}">${text}</code>`;
    },
    table({ header, rows }) {
      // Tables stay swipeable on phones; stacked cards change the source layout.
      let html = `<section style="${S.tablewrap}"><table style="${S.table}">\n<thead>\n<tr>\n`;
      for (const cell of header) {
        const text = this.parser.parseInline(cell.tokens);
        html += `<th style="${S.th}">${text}</th>\n`;
      }
      html += '</tr>\n</thead>\n<tbody>\n';
      for (const row of rows) {
        html += '<tr>\n';
        for (const cell of row) {
          const text = this.parser.parseInline(cell.tokens);
          html += `<td style="${S.td}">${text}</td>\n`;
        }
        html += '</tr>\n';
      }
      html += '</tbody>\n</table></section>\n';
      return html;
    },
    list({ ordered, items }) {
      const tag = ordered ? 'ol' : 'ul';
      const style = ordered ? S.ol : S.ul;
      let body = '';
      for (const item of items) {
        body += this.listitem(item);
      }
      return `<${tag} style="${style}">${body}</${tag}>\n`;
    },
    listitem({ tokens }) {
      // Use parseInline-like approach: parse block tokens but strip wrapping <p> tags
      // to avoid double spacing (published WeChat articles use <section> inside <li>, not <p>)
      let text = this.parser.parse(tokens);
      // Remove wrapping <p> tags and their styles, keep inner content.
      // Exception: an item holding a code block keeps its lead text in a block
      // <section>. A bare text node followed by <pre> inside <li> is rendered by
      // 公众号 with the dark code box overlapping the text lines above and below
      // (seen 2026-11 on the Agent Workbench post's install steps).
      // Tight-list items yield bare text (no <p>), so wrap the text around the
      // <pre> blocks rather than relying on the <p> replacement.
      text = text.replace(/<p style="[^"]*">([\s\S]*?)<\/p>/g, '$1').trim();
      if (/<pre[\s>]/.test(text)) {
        text = text
          .split(/(<pre[\s\S]*?<\/pre>)/)
          .map((part) => (part.startsWith('<pre') || !part.trim() ? part : `<section style="margin:0;">${part.trim()}</section>`))
          .join('');
      } else if (text && !/^<section\b[\s\S]*<\/section>$/.test(text)) {
        // Bare <li><strong>Title</strong>：body</li> lets WeChat's paste sanitizer split
        // the leading <strong> from the following text node. Published WeChat/mdnice
        // markup wraps list inline content in a marginless section, keeping it flowing.
        text = `<section style="margin:0;">${text}</section>`;
      }
      return `<li style="${S.li}">${text}</li>\n`;
    },
    hr() {
      return `<hr style="${S.hr}" />\n`;
    },
  };
  return renderer;
}

function findWeChatMarkdownFiles() {
  const files = new Map();
  for (const file of glob.sync(`${WECHAT_DIR}/*-wechat.md`)) {
    const match = path.basename(file).match(/^(.+)-(zh|en)-wechat\.md$/);
    if (!match) continue;
    const [, edition, locale] = match;
    files.set(`${edition}/${locale}`, { path: file, edition, slug: undatedSlug(edition), locale });
  }

  // A manually edited draft wins only over the cache for the same edition and locale.
  for (const file of glob.sync(`${DRAFTS_DIR}/*/wechat-*.md`)) {
    const match = path.basename(file).match(/^wechat-(zh|en)\.md$/);
    if (!match) continue;
    const [, locale] = match;
    const edition = path.basename(path.dirname(file));
    files.set(`${edition}/${locale}`, { path: file, edition, slug: undatedSlug(edition), locale });
  }
  return [...files.values()];
}

function selectMarkdown(query, locales) {
  const files = findWeChatMarkdownFiles();
  if (!query) return selectEditions(files, query, locales);
  // Include source editions that have no Markdown export yet. A short slug
  // must not silently select an older draft when the source was redated.
  const candidates = new Map(files.map(file => [`${file.edition}/${file.locale}`, file]));
  for (const [locale, dir] of Object.entries(BLOG_DIRS)) {
    for (const source of glob.sync(`${dir}/**/*.{md,mdx}`)) {
      const edition = path.parse(source).name;
      const key = `${edition}/${locale}`;
      if (!candidates.has(key)) candidates.set(key, { edition, locale, slug: undatedSlug(edition) });
    }
  }
  const selected = selectEditions([...candidates.values()], query, locales);
  return selected.filter(file => file.path);
}

function fixBoldMarkers(md) {
  // Fix spaces inside bold markers: `** text **`, `**text **`, `** text**` → `**text**`.
  // Content is restricted to non-asterisk chars so the regex consumes one balanced
  // pair at a time, left to right. The previous two-pass version required a space
  // after the opening ** and therefore skipped well-formed pairs — the engine then
  // matched from a CLOSING ** across to the NEXT pair's opening **, gluing the
  // space after bold (`。** 这`→`。**这`) and scrambling every following pair.
  return md.replace(/\*\*[ \t]*([^*\n]+?)[ \t]*\*\*/g, '**$1**');
}

function convertMarkdownToWeChatHTML(mdContent) {
  const fixed = fixBoldMarkers(mdContent);
  const marked = new Marked({ renderer: createRenderer() });
  let html = marked.parse(fixed);
  // wechat.js marks former in-text links with class="wx-ref"; WeChat strips
  // classes, so swap in inline styles here (same for the [n] superscripts).
  html = html
    .replace(/<span class="wx-ref">/g, `<span style="${S.ref}">`)
    .replace(/<sup>/g, `<sup style="${S.sup}">`);
  return `<section style="${S.body}">${html}</section>`;
}

// Defense-in-depth: catch any attribute value that emitted a raw ASCII " and
// broke its "-delimited attribute (the 2026-07 image-alt bug, where ZH figure
// captions like "在场" terminated alt=""). For every start tag, strip the
// well-formed name="value" pairs and boolean attrs; a leftover " means a value
// contained an unescaped quote. Throw loudly rather than ship invalid HTML.
function assertWellFormedTags(html, label) {
  const bad = [];
  for (const tag of html.match(/<[a-zA-Z][^>]*>/g) || []) {
    const stripped = tag
      .replace(/\s+[a-zA-Z_:][-\w:.]*\s*=\s*"[^"]*"/g, '') // attr="value"
      .replace(/\s+[a-zA-Z_:][-\w:.]*(?=[\s/>])/g, '');     // boolean attrs
    if (stripped.includes('"')) bad.push(tag.slice(0, 140));
  }
  if (bad.length) {
    throw new Error(
      `[wechat] Malformed HTML in ${label}: ${bad.length} tag(s) contain an unescaped " ` +
      `inside an attribute (a custom renderer likely skipped escaping). First offender:\n${bad[0]}`
    );
  }
}

function readPostFrontmatter({ locale, edition }) {
  const files = glob.sync(`${BLOG_DIRS[locale]}/**/*.{md,mdx}`)
    .filter(file => path.parse(file).name === edition);
  if (files.length > 1) throw new Error(`Multiple ${locale} sources for "${edition}"`);
  return files.length ? matter.read(files[0]).data : {};
}

function readMetadata(wechatFile) {
  const { slug, locale } = wechatFile;
  const frontmatter = readPostFrontmatter(wechatFile);
  const authorsPath = path.join(BLOG_DIRS.en, 'authors.yml');
  const authors = fs.existsSync(authorsPath)
    ? matter.engines.yaml.parse(fs.readFileSync(authorsPath, 'utf-8')) || {}
    : {};
  const authorNames = [].concat(frontmatter.authors || []).map((author) =>
    typeof author === 'string' ? authors[author]?.name : author.name || authors[author.key]?.name
  ).filter(Boolean);

  const configuredCover = frontmatter.wechat_cover
    ? new URL(frontmatter.wechat_cover.replace(/^static\//, '/'), BASE_URL)
    : null;
  const imageCover = frontmatter.image
    ? new URL(frontmatter.image.replace(/^static\//, '/'), BASE_URL)
    : null;
  // An edition can retain its image directory after the source filename is redated.
  const imageDir = imageCover?.origin === BASE_URL && imageCover.pathname.startsWith('/img/blog/')
    ? path.dirname(imageCover.pathname)
    : null;
  const coverDirs = [`/img/blog/${wechatFile.edition}`];
  if (imageDir && undatedSlug(path.basename(imageDir)) === slug) coverDirs.push(imageDir);
  const coverFile = coverDirs.flatMap(dir =>
    glob.sync(`static${glob.escape(dir)}/cover-wechat*.png`).sort()).at(0);
  const cover = configuredCover?.origin === BASE_URL && configuredCover.pathname.startsWith('/img/')
    ? configuredCover.href
    : coverFile
      ? new URL(coverFile.slice('static'.length), BASE_URL).href
      : imageCover?.origin === BASE_URL && imageCover.pathname.startsWith('/img/')
        ? imageCover.href
        : null;

  return {
    title: frontmatter.title || slug,
    author: authorNames.join(', ') || 'Marvin Zhang',
    summary: frontmatter.wechat_digest || frontmatter.description || '',
    original: `${BASE_URL}${locale === 'zh' ? '/zh' : ''}/blog/${slug}`,
    cover,
  };
}

function renderMetadata({ title, author, summary, original, cover }, slug) {
  const fields = [
    { label: '原文链接', value: original, warning: "set before publishing; can't be added afterwards" },
    { label: '标题', value: title },
    { label: '作者', value: author },
    { label: '摘要', value: summary, count: Array.from(summary).length },
  ];
  const coverUrl = cover && escapeAttribute(cover);
  const coverRow = coverUrl ? `
  <div class="wx-field wx-cover">
    <dt id="wx-cover-label">封面图</dt>
    <dd>
      <img class="wx-cover-thumb" src="${coverUrl}" alt="封面图预览" />
      <span class="wx-field-actions">
        <a class="wx-btn-secondary" data-export-cover href="${coverUrl}" download="${escapeAttribute(slug)}-cover.png">Download</a>
        <button type="button" class="wx-copy-image" data-src="${coverUrl}" aria-live="polite">Copy Image</button>
        <a class="wx-link-action" href="${coverUrl}" target="_blank" rel="noopener">Open</a>
        <button type="button" class="wx-copy-field wx-cover-url" data-copy-text="${coverUrl}" aria-describedby="wx-cover-label" aria-live="polite">Copy URL</button>
      </span>
    </dd>
  </div>` : '';

  return `<dl class="wx-meta">
${fields.map(({ label, value, count, warning }, index) => `  <div class="wx-field">
    <dt id="wx-label-${index}">${label}${warning === undefined ? '' : ` <span class="wx-warning">${warning}</span>`}${count === undefined ? '' : ` <span class="wx-count${count > 120 ? ' wx-count-over' : ''}">${count}/120</span>`}</dt>
    <dd>
      <span class="wx-value">${value ? escapeHtml(value) : '—'}</span>
      <span class="wx-field-actions">
        ${value ? `<button type="button" class="wx-copy-field" aria-describedby="wx-label-${index}">Copy</button>` : ''}
      </span>
    </dd>
  </div>`).join('\n')}${coverRow}
</dl>`;
}

const PREVIEW_STYLES = `
body { margin: 0; }
.wx-preview { width: min(677px, calc(100% - 32px)); margin: 0 auto 32px; }
.wx-toolbar, .wx-meta {
  font: 15px/1.45 system-ui, -apple-system, sans-serif;
  color: #20314a;
}
.wx-toolbar, .wx-field dt, .wx-field-actions {
  -webkit-user-select: none;
  user-select: none;
}
.wx-toolbar {
  position: sticky;
  top: 0;
  z-index: 100;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  padding: 12px 0;
  background: #fff;
  border-bottom: 1px solid #dce4ef;
}
.wx-status { margin: 0; }
.wx-status:empty { display: none; }
.wx-toolbar button, .wx-field-actions button, .wx-field-actions .wx-btn-secondary {
  font: inherit;
  font-weight: 600;
  border: 1px solid transparent;
  border-radius: 7px;
  cursor: pointer;
}
.wx-toolbar button {
  min-height: 44px;
  padding: 8px 16px;
  color: #fff;
  background: #1355c3;
}
.wx-toolbar button:hover { background: #1046a1; }
.wx-meta {
  margin: 16px 0 24px;
  padding: 0 14px;
  border: 1px solid #dce4ef;
  border-radius: 10px;
  background: #f6f8fc;
}
.wx-field { padding: 10px 0; }
.wx-field + .wx-field { border-top: 1px solid #dce4ef; }
.wx-field dt { font-weight: 650; }
.wx-field dd {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 4px 12px;
  align-items: center;
  margin: 4px 0 0;
}
.wx-value { overflow-wrap: anywhere; }
.wx-count { margin-left: 5px; color: #4b5e77; font-weight: 400; font-variant-numeric: tabular-nums; }
.wx-count-over { color: #a32620; font-weight: 650; }
.wx-warning { margin-left: 5px; color: #a32620; font-size: 13px; font-weight: 650; overflow-wrap: anywhere; }
.wx-field-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.wx-field-actions button, .wx-field-actions .wx-btn-secondary {
  min-height: 34px;
  padding: 4px 9px;
  color: #1046a1;
  background: #fff;
  border-color: #cbd9ed;
}
.wx-field-actions button:hover, .wx-field-actions .wx-btn-secondary:hover { background: #eaf0fa; }
.wx-field-actions a { color: #1046a1; text-underline-offset: 2px; }
.wx-cover dd { grid-template-columns: minmax(0, 1fr); gap: 8px; }
.wx-cover-thumb {
  box-sizing: border-box;
  width: 100%;
  max-width: 320px;
  aspect-ratio: 2.35 / 1;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid #d0d7de;
  display: block;
}
.wx-cover .wx-field-actions { flex-wrap: wrap; gap: 6px; }
.wx-field-actions .wx-btn-secondary {
  display: inline-flex;
  align-items: center;
  box-sizing: border-box;
  text-decoration: none;
}
.wx-link-action { padding: 6px 4px; }
#wx-article { scroll-margin-top: 120px; }
`;

const PREVIEW_SCRIPT = String.raw`
const article = document.querySelector('#wx-article');
const articleButton = document.querySelector('#wx-copy-article');
const status = document.querySelector('.wx-status');
const resetTimers = new WeakMap();

function showFeedback(button, label, message = 'Copied ✓') {
  clearTimeout(resetTimers.get(button));
  button.textContent = message;
  resetTimers.set(button, setTimeout(() => {
    button.textContent = label;
  }, 2500));
}

function execCopy() {
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  }
}

function copyRichText(html, text) {
  let copied = false;
  function onCopy(event) {
    if (!event.clipboardData) return;
    event.clipboardData.setData('text/html', html);
    event.clipboardData.setData('text/plain', text);
    event.preventDefault();
    copied = true;
  }
  document.addEventListener('copy', onCopy, { once: true });
  try {
    return execCopy() && copied;
  } finally {
    document.removeEventListener('copy', onCopy);
  }
}

function copyPlainText(text, button) {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.readOnly = true;
  textarea.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px;';
  document.body.append(textarea);
  try {
    textarea.focus({ preventScroll: true });
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    return execCopy();
  } finally {
    textarea.remove();
    button.focus({ preventScroll: true });
  }
}

function selectContents(node, message) {
  const range = document.createRange();
  range.selectNodeContents(node);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  status.textContent = message;
  node.scrollIntoView({ block: 'start' });
}

articleButton.addEventListener('click', async () => {
  status.textContent = '';
  const html = article.innerHTML.trim();
  const text = article.innerText.trim().replace(/\u00a0/g, ' ');
  if (navigator.clipboard?.write && typeof ClipboardItem === 'function') {
    try {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([text], { type: 'text/plain' }),
      });
      // Call write within the click's activation window in Safari.
      await navigator.clipboard.write([item]);
      showFeedback(articleButton, 'Copy for WeChat');
      return;
    } catch {
      // Clipboard access can be denied even when the API exists.
    }
  }
  if (copyRichText(html, text)) {
    showFeedback(articleButton, 'Copy for WeChat');
  } else {
    clearTimeout(resetTimers.get(articleButton));
    articleButton.textContent = 'Copy for WeChat';
    selectContents(article, 'Selected — press Cmd+C / Ctrl+C or tap Copy.');
  }
});

for (const button of document.querySelectorAll('.wx-copy-field')) {
  const label = button.textContent;
  const field = button.closest('dd').querySelector('.wx-value');
  button.addEventListener('click', async () => {
    status.textContent = '';
    const text = button.dataset.copyText ?? field.textContent;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        showFeedback(button, label);
        return;
      } catch {
        // The text selection below can still work in a restricted context.
      }
    }
    if (copyPlainText(text, button)) {
      showFeedback(button, label);
    } else if (field) {
      clearTimeout(resetTimers.get(button));
      button.textContent = label;
      selectContents(field, 'Selected — copy the highlighted field.');
    } else {
      showFeedback(button, label, 'Copy unavailable');
    }
  });
}

for (const button of document.querySelectorAll('.wx-copy-image')) {
  button.addEventListener('click', async () => {
    status.textContent = '';
    if (navigator.clipboard?.write && typeof ClipboardItem === 'function') {
      try {
        const png = fetch(button.dataset.src).then(response => {
          if (!response.ok) throw new Error('Could not load the cover image.');
          return response.blob();
        });
        // Pass WebKit the pending blob before the click's activation expires.
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
        showFeedback(button, 'Copy Image');
        return;
      } catch {
        // The Open link still works when clipboard access or fetch is denied.
      }
    }
    showFeedback(button, 'Copy Image', 'Tap Open to save');
  });
}
`;

function wechatOutputPath({ slug, locale }) {
  return path.join(OUTPUT_DIR, locale === 'zh' ? `${slug}.html` : `${slug}-${locale}.html`);
}

async function prepareWechatHTML(wechatFile, content, assets) {
  // Strip frontmatter if present
  const { content: mdContent } = matter(content);
  const htmlBody = convertMarkdownToWeChatHTML(mdContent.trim());

  const outputPath = wechatOutputPath(wechatFile);
  assertWellFormedTags(htmlBody, outputPath);

  // Keep the preview controls outside the inline-styled section copied to WeChat.
  const metadata = readMetadata(wechatFile);
  const lang = wechatFile.locale === 'zh' ? 'zh-CN' : 'en';
  const fullDoc = `<!DOCTYPE html>
<html lang="${lang}" data-export-edition="${escapeAttribute(wechatFile.edition)}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<link rel="icon" type="image/svg+xml" href="../img/favicon.svg" />
<title>${escapeHtml(metadata.title)}</title>
<style>${PREVIEW_STYLES}</style>
</head>
<body>
<main class="wx-preview">
  <header class="wx-toolbar">
    <button type="button" id="wx-copy-article" aria-live="polite">Copy for WeChat</button>
    <p class="wx-status" role="status"></p>
  </header>
  ${renderMetadata(metadata, wechatFile.slug)}
  <div id="wx-article">${htmlBody}</div>
</main>
<script>${PREVIEW_SCRIPT}</script>
</body>
</html>
`;

  const { edition, locale } = wechatFile;
  const count = await verifyArticle(fullDoc, 'wechat', edition, locale, { assets });
  const cached = fs.existsSync(outputPath) && fs.readFileSync(outputPath, 'utf8') === fullDoc;
  return { outputPath, count, html: fullDoc, edition, locale, cached };
}

async function main() {
  const args = process.argv.slice(2);
  const query = args.find(arg => !arg.startsWith('-'));
  const locales = args.includes('--zh') ? ['zh'] : args.includes('--en') ? ['en'] : ['en', 'zh'];
  const files = selectMarkdown(query, locales).sort((a, b) => a.locale.localeCompare(b.locale));
  if (!files.length) throw new Error('No matching WeChat markdown files found.');
  checkOutputPaths(files.map(wechatOutputPath));

  const exports = [];
  for (const file of files) {
    exports.push(await prepareWechatHTML(file, fs.readFileSync(file.path, 'utf8')));
  }
  completeExports(exports);
}

if (require.main === module) main().catch(exportFailed);
module.exports = { prepareWechatHTML, wechatOutputPath };
