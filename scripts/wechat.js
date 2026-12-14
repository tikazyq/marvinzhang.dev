#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execSync, execFileSync } = require('child_process');
const matter = require('gray-matter');
const glob = require('glob');
const { prepareWechatHTML, wechatOutputPath } = require('./generate-wechat-html');
const { figureTables } = require('./export-table-figures');
const { undatedSlug, selectEditions, checkOutputPaths, completeExports, exportFailed } = require('./export-edition');

/**
 * Streamlined WeChat Publishing Tool
 * 
 * Single-command solution for converting blog posts to WeChat-ready format.
 * Handles Mermaid extraction, image generation, and markdown processing in one go.
 * 
 * Usage:
 *   pnpm wechat                     # Process all changed articles
 *   pnpm wechat article-slug        # Process specific article
 *   pnpm wechat --zh                # Process Chinese articles only
 *   pnpm wechat --open              # Open output directory after processing
 *   pnpm wechat --list              # List available articles
 * 
 * Output:
 *   - Mermaid diagrams: static/img/blog/{slug}/wechat/*.png (permanent)
 *   - WeChat markdown: drafts/{date-slug}/wechat-{locale}.md (if a draft workspace exists)
 *   - Fallback output: .temp/wechat/ (for articles without a draft workspace)
 */

const TEMP_DIR = '.temp/mermaid';
const WECHAT_DIR = '.temp/wechat';
const STATIC_IMG_DIR = 'static/img/blog';
const DRAFTS_DIR = 'drafts';
const BLOG_DIRS = ['blog', 'i18n/zh/docusaurus-plugin-content-blog'];
// Canonical host is www (apex 307-redirects to www). WeChat's image importer
// does not follow that redirect, so absolute URLs must point straight at www.
const BASE_URL = 'https://www.marvinzhang.dev';
// Blog cross-references to articles already published on the 公众号 stay
// clickable: an article's permanent WeChat URL lives in its own MDX
// frontmatter as `wechat_url` (set it after publishing). Only permanent
// https://mp.weixin.qq.com/s/... short links belong there — signed search
// URLs (signature=/timestamp=) expire. The zh version wins if both set it.
let _wechatArticleMap;
function loadWechatArticleMap() {
  if (_wechatArticleMap) return _wechatArticleMap;
  const map = {};
  BLOG_DIRS.forEach((blogDir) => { // en first, zh second → zh overrides
    if (!fs.existsSync(blogDir)) return;
    glob.sync(`${blogDir}/**/*.{md,mdx}`).forEach((filePath) => {
      const { data: fm } = matter(fs.readFileSync(filePath, 'utf8'));
      if (!fm.wechat_url) return;
      if (!/^https?:\/\/mp\.weixin\.qq\.com\//.test(fm.wechat_url)) {
        console.warn(`⚠️  ${filePath}: wechat_url is not an mp.weixin.qq.com URL — ignored`);
        return;
      }
      map[fm.slug || path.parse(filePath).name] = fm.wechat_url;
    });
  });
  return (_wechatArticleMap = map);
}
const CACHE_FILE = '.temp/mermaid/.extraction-cache.json';
const DIAGRAM_PATTERN = /```mermaid\n([\s\S]*?)```/g;
const JSX_COMPONENT_PATTERN = /<(ProtocolStack|AutomationSpectrum|ToolEcosystem|ScaleCurveWidget|FigureZoomLink)[^>]*\/>/g;
const JSX_EXPORT_PATTERN = /^export const (C|ProtocolStack|AutomationSpectrum|ToolEcosystem)\b[\s\S]*?^};?\s*$/gm;
const JSX_IMPORT_PATTERN = /^import React from 'react';\s*$/gm;

// Parse command line arguments
const args = process.argv.slice(2);
const options = {
  help: args.includes('--help') || args.includes('-h'),
  list: args.includes('--list') || args.includes('-l'),
  open: args.includes('--open') || args.includes('-o'),
  force: args.includes('--force') || args.includes('-f'),
  zh: args.includes('--zh'),
  en: args.includes('--en'),
  quiet: args.includes('--quiet') || args.includes('-q'),
  verbose: args.includes('--verbose') || args.includes('-v'),
  // Get positional argument (article name)
  article: args.find(arg => !arg.startsWith('-')) || null
};

// Determine locale filter
const localeFilter = options.zh ? 'zh' : (options.en ? 'en' : null);

// Show help message
if (options.help) {
  console.log(`
📱 WeChat Blog Publishing Tool (Streamlined)

Converts Docusaurus blog posts to WeChat-ready markdown with rendered diagrams.

Usage:
  pnpm wechat [article] [options]

Arguments:
  article              Article slug or partial filename to process (optional)

Options:
  -l, --list           List available articles with Mermaid diagrams
  -o, --open           Open output directory after processing
  -f, --force          Force re-process all files (ignore cache)
  --zh                 Only process Chinese articles
  --en                 Only process English articles
  -q, --quiet          Minimal output
  -v, --verbose        Detailed output
  -h, --help           Show this help

Examples:
  pnpm wechat                         # Process all changed articles
  pnpm wechat rice                    # Process article matching "rice"
  pnpm wechat --zh                    # Only Chinese articles
  pnpm wechat fundamental-limits -o   # Process and open output
  pnpm wechat --list                  # Show available articles
  pnpm wechat --force                 # Force full rebuild

Output:
  static/img/blog/{slug}/wechat/      PNG diagrams (permanent, Git LFS tracked)
  drafts/{date-slug}/                 WeChat markdown (if a draft workspace exists)
  .temp/wechat/                       Fallback for articles without a draft workspace
`);
  process.exit(0);
}

// Logging helpers
const log = (msg) => !options.quiet && console.log(msg);
const verbose = (msg) => options.verbose && console.log(msg);
const error = (msg) => console.error(`❌ ${msg}`);
const info = (msg) => console.log(`ℹ️  ${msg}`);

// Ensure directories exist
const ensureDir = (dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
};

// Load cache for incremental processing
const loadCache = () => {
  if (options.force || !fs.existsSync(CACHE_FILE)) {
    return {};
  }
  try {
    return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
  } catch {
    return {};
  }
};

// Save cache
const saveCache = (cache) => {
  ensureDir(path.dirname(CACHE_FILE));
  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));
};

// Find matching draft workspace folder for an article.
// Draft folders are named {YYYY-MM-DD-slug}, identical to the article filename,
// so match strictly on the full date-slug — a slug-only fallback could route
// output to a same-slug workspace from a different date.
const findDraftFolder = (articleFileName) => {
  if (!fs.existsSync(DRAFTS_DIR)) return null;

  const candidate = path.join(DRAFTS_DIR, articleFileName);
  if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
    return candidate;
  }

  return null;
};

// Get the static image directory for an article
const getStaticImageDir = (articleFileName) => {
  // Use the full filename (with date) as the folder name
  return path.join(STATIC_IMG_DIR, articleFileName, 'wechat');
};

// Find all blog articles, with Mermaid/JSX detection metadata attached
const findAllArticles = () => {
  const articles = [];

  BLOG_DIRS.forEach((blogDir) => {
    if (!fs.existsSync(blogDir)) return;

    const markdownFiles = glob.sync(`${blogDir}/**/*.{md,mdx}`);

    markdownFiles.forEach((filePath) => {
      const content = fs.readFileSync(filePath, 'utf8');
      const { data: frontmatter, content: markdownContent } = matter(content);

      const diagrams = [];
      let match;
      const pattern = /```mermaid\n([\s\S]*?)```/g;
      while ((match = pattern.exec(markdownContent)) !== null) {
        diagrams.push(match[1].trim());
      }

      const jsxComponents = [];
      const jsxPattern = /<(ProtocolStack|AutomationSpectrum|ToolEcosystem|ScaleCurveWidget)[^>]*\/>/g;
      while ((match = jsxPattern.exec(markdownContent)) !== null) {
        jsxComponents.push(match[1]);
      }

      const locale = blogDir.includes('/zh/') ? 'zh' : 'en';
      const fileName = path.parse(filePath).name;

      articles.push({
        filePath,
        fileName,
        locale,
        title: frontmatter.title || fileName,
        slug: frontmatter.slug || fileName,
        diagramCount: diagrams.length,
        diagrams,
        jsxComponents,
        frontmatter,
        mtime: fs.statSync(filePath).mtime.toISOString()
      });
    });
  });

  return articles;
};

// Articles with renderable visual content (Mermaid or JSX components).
// Used in the default "process all changed articles" flow.
const findArticlesWithDiagrams = () =>
  findAllArticles().filter(a => a.diagrams.length > 0 || a.jsxComponents.length > 0);

// List available articles
if (options.list) {
  const articles = findArticlesWithDiagrams();
  
  if (articles.length === 0) {
    info('No articles with Mermaid diagrams or JSX components found.');
    process.exit(0);
  }

  console.log('\n📚 Articles with Mermaid Diagrams / JSX Components:\n');

  const enArticles = articles.filter(a => a.locale === 'en');
  const zhArticles = articles.filter(a => a.locale === 'zh');

  const formatArticle = (a) => {
    const parts = [];
    if (a.diagramCount > 0) parts.push(`${a.diagramCount} diagrams`);
    if (a.jsxComponents.length > 0) parts.push(`${a.jsxComponents.length} JSX: ${a.jsxComponents.join(', ')}`);
    return `   ${a.fileName} (${parts.join(', ')})`;
  };

  if (enArticles.length > 0) {
    console.log('🇬🇧 English:');
    enArticles.forEach(a => console.log(formatArticle(a)));
    console.log();
  }

  if (zhArticles.length > 0) {
    console.log('🇨🇳 Chinese:');
    zhArticles.forEach(a => console.log(formatArticle(a)));
  }

  const totalDiagrams = articles.reduce((sum, a) => sum + a.diagramCount, 0);
  const totalJsx = articles.reduce((sum, a) => sum + a.jsxComponents.length, 0);
  console.log(`\n📊 Total: ${articles.length} articles, ${totalDiagrams} diagrams, ${totalJsx} JSX components`);
  process.exit(0);
}

function stripHeadingIdsOutsideFences(content) {
  let fence = null;
  return content.split('\n').map((line) => {
    const quotePrefix = '(?:[ \t]*>(?:[ \t]?))*';
    if (fence) {
      const closing = line.match(new RegExp(`^${quotePrefix}[ \t]*([\\x60]+|~+)[ \t]*$`));
      if (closing && closing[1][0] === fence.character && closing[1].length >= fence.length) {
        fence = null;
      }
      return line;
    }
    const opening = line.match(new RegExp(`^${quotePrefix}[ \t]*(?:(?:[-+*]|\\d+[.)])[ \t]+)?(\\x60{3,}|~{3,})(.*)$`));
    if (opening) {
      const character = opening[1][0];
      const info = opening[2];
      if (character !== '`' || !info.includes('`')) {
        fence = { character, length: opening[1].length };
        return line;
      }
    }
    return line.replace(/^(#{1,6}[ \t]+.*?)[ \t]*\{#[a-zA-Z0-9_-]+\}[ \t]*$/, '$1');
  }).join('\n');
}

// Main processing function
const processArticles = async () => {
  log('\n📱 WeChat Blog Publishing Tool\n');
  
  ensureDir(TEMP_DIR);
  ensureDir(WECHAT_DIR);
  ensureDir(`${WECHAT_DIR}/images`);
  
  const cache = loadCache();
  // When the user targets a specific article by slug, search the full blog set
  // — including articles whose diagrams are already static PNGs and need no
  // rendering. The default (no slug) flow stays scoped to Mermaid/JSX articles
  // so the incremental-cache mode doesn't churn through unchanged content.
  const articles = options.article ? findAllArticles() : findArticlesWithDiagrams();

  const toProcess = selectEditions(
    articles.map(article => ({ ...article, edition: article.fileName })),
    options.article, localeFilter ? [localeFilter] : ['en', 'zh'], { partial: true }
  ).map(article => {
    const draftFolder = findDraftFolder(article.edition);
    const tempOutputPath = `${WECHAT_DIR}/${article.edition}-${article.locale}-wechat.md`;
    const outputPath = draftFolder ? `${draftFolder}/wechat-${article.locale}.md` : tempOutputPath;
    return { ...article, slug: undatedSlug(article.edition), canonicalSlug: article.slug,
      draftFolder, tempOutputPath, outputPath };
  });

  if (!toProcess.length) {
    info('No articles with Mermaid diagrams or JSX components matched.');
    return;
  }
  checkOutputPaths(toProcess.map(wechatOutputPath));

  const stage = fs.mkdtempSync(path.join(TEMP_DIR, 'export-'));
  try {
    await prepareBatch(toProcess, cache, stage);
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
};

async function prepareBatch(toProcess, cache, stage) {
  const results = [];
  const prepared = [];
  const assets = new Map();
  const markdown = new Map();
  const newCache = { ...cache };
  for (const article of toProcess) {
    const { draftFolder, outputPath, tempOutputPath } = article;
    if (!options.force && !options.article && cache[article.filePath]?.mtime === article.mtime &&
        fs.existsSync(outputPath)) {
      verbose(`Verifying cached markdown: ${outputPath}`);
      prepared.push({ article, content: fs.readFileSync(outputPath, 'utf8') });
      continue;
    }

    verbose(`\n📄 ${article.title}`);
    verbose(`   File: ${article.filePath}`);
    verbose(`   Diagrams: ${article.diagramCount}`);
    const staticImageDir = getStaticImageDir(article.edition);
    const stagedImages = path.join(stage, article.edition, article.locale);
    // Ensure directories exist
    ensureDir(stagedImages);

    verbose(`   📁 Images: ${staticImageDir}`);
    if (draftFolder) {
      verbose(`   📁 Draft: ${draftFolder}`);
    }
    
    // Extract and render diagrams to static folder
    const diagramFiles = [];
    
    for (let i = 0; i < article.diagrams.length; i++) {
      const diagramFileName = `diagram-${article.locale}-${i + 1}`;
      const mmdPath = `${TEMP_DIR}/${article.fileName}-${article.locale}-${i + 1}.mmd`;
      const pngPath = path.join(stagedImages, `${diagramFileName}.png`);
      
      // Save .mmd file (temporary)
      fs.writeFileSync(mmdPath, article.diagrams[i]);
      
      // Generate PNG to static folder
      try {
        execSync(
          `npx mmdc -i "${mmdPath}" -o "${pngPath}" -t default -b white --outputFormat png -p puppeteer.config.json`,
          { stdio: 'pipe' }
        );
        
        // Path relative to WeChat markdown location
        const relativePath = `/${staticImageDir.replace(/^static\//, '')}/${diagramFileName}.png`;
        
        assets.set(path.resolve(staticImageDir, `${diagramFileName}.png`), pngPath);
        diagramFiles.push({
          index: i + 1,
          name: diagramFileName,
          staticPath: pngPath,
          relativePath: relativePath
        });
        verbose(`   ✅ Diagram ${i + 1} rendered → ${pngPath}`);
      } catch (err) {
        error(`Failed to render diagram ${i + 1} in ${article.fileName}`);
        verbose(`   Error: ${err.message}`);
      }
    }
    
    // Screenshot JSX components if present
    const jsxImageFiles = [];
    if (article.jsxComponents.length > 0) {
      verbose(`   🖼️  Screenshotting ${article.jsxComponents.length} JSX component(s)...`);
      try {
        execFileSync(process.execPath, [path.join(__dirname, 'screenshot-jsx-components.js'),
          article.canonicalSlug, '--locale', article.locale, '--output-dir', stagedImages],
        { stdio: options.verbose ? 'inherit' : 'pipe' });
      } catch (err) {
        // Script may exit non-zero due to server cleanup — check if PNGs were created
        verbose(`   ⚠️  Screenshot script exited with error (checking if PNGs exist...)`);
      }
      // Collect generated screenshots (regardless of exit code)
      for (const compName of article.jsxComponents) {
        const fileName = `${compName}-${article.locale}.png`;
        const pngPath = path.join(stagedImages, fileName);
        if (fs.existsSync(pngPath)) {
          const relativePath = `/${staticImageDir.replace(/^static\//, '')}/${compName}-${article.locale}.png`;
          assets.set(path.resolve(staticImageDir, fileName), pngPath);
          jsxImageFiles.push({ name: compName, staticPath: pngPath, relativePath });
          verbose(`   ✅ ${compName} → ${pngPath}`);
        } else {
          verbose(`   ⚠️  ${compName} screenshot not found at ${pngPath}`);
        }
      }
    }

    // Process markdown content
    const content = fs.readFileSync(article.filePath, 'utf8');
    const { content: markdownContent } = matter(content);

    // Replace mermaid blocks with image references (using absolute URLs for WeChat)
    let diagramIndex = 0;
    let processedContent = markdownContent.replace(
      /```mermaid\n([\s\S]*?)```/g,
      (match) => {
        const diagram = diagramFiles[diagramIndex];
        diagramIndex++;
        if (diagram) {
          // Use absolute URL for WeChat, no alt text for cleaner output
          const absoluteUrl = `${BASE_URL}${diagram.relativePath}`;
          return `![](${absoluteUrl})`;
        }
        return match;
      }
    );

    // Replace JSX component tags with image references
    processedContent = processedContent.replace(
      /<(ProtocolStack|AutomationSpectrum|ToolEcosystem|ScaleCurveWidget|FigureZoomLink)[^>]*\/>/g,
      (match, compName) => {
        const img = jsxImageFiles.find(f => f.name === compName);
        if (img) {
          const absoluteUrl = `${BASE_URL}${img.relativePath}`;
          return `![${compName}](${absoluteUrl})`;
        }
        return ''; // Remove tag if no screenshot available
      }
    );

    // Remove JSX export blocks and React import (not needed in WeChat markdown)
    processedContent = processedContent.replace(/^import React from 'react';\s*\n/gm, '');
    processedContent = processedContent.replace(/^import .* from '@site\/[^']*';\s*\n/gm, '');
    processedContent = processedContent.replace(/^export const (?:C|ProtocolStack|AutomationSpectrum|ToolEcosystem)\b[\s\S]*?^};\s*\n/gm, '');

    // Save table links before replacing export figures; they belong in References.
    const figureSourceLinks = [];
    markdownContent.replace(/\{\/\* export-table-figures: [^\n]+ \*\/\}\n((?:\|[^\n]*\|\n)+)/g, (_, table) => {
      for (const match of table.matchAll(/(?<!!)\[([^\]]+)\]\(([^)]+)\)/g)) figureSourceLinks.push([match[1], match[2]]);
    });
    processedContent = figureTables(processedContent, BASE_URL);

    // Remove truncate markers and any other MDX/JSX comments. WeChat copy-paste
    // surfaces these literally if they survive — `{/* ... */}` is treated as
    // text once the file leaves the MDX renderer.
    processedContent = processedContent.replace(/\{\/\*[\s\S]*?\*\/\}/g, '');

    // Same for HTML comments. Source posts carry an editorial header here —
    // drafting invariants, voice red lines, notes on decisions the author made —
    // and it is written for whoever edits the post next, not for readers. Only
    // `{/* ... */}` was stripped until 2026-08, so the two posts whose ZH source
    // uses `<!-- -->` shipped their entire header into the paste source.
    processedContent = processedContent.replace(/<!--[\s\S]*?-->/g, '');
    processedContent = stripHeadingIdsOutsideFences(processedContent);

    // Docusaurus pathname links are internal source syntax; exports need public URLs.
    processedContent = processedContent.replace(/\]\(pathname:\/\/\/([^\s)]+)\)/g, `](${BASE_URL}/$1)`);
    
    // Keep the title inside the quote: an unquoted heading becomes a detached paragraph.
    processedContent = processedContent.replace(
      /:::(tip|info|warning|danger|note|caution)(?:\s+(.+?))?\n([\s\S]*?)\n:::/g,
      (match, type, title, body) => {
        const emojis = { tip: '💡', info: 'ℹ️', warning: '⚠️', danger: '🚨', note: '📝', caution: '⚠️' };
        const emoji = emojis[type] || '📌';
        const heading = title ? `${emoji} **${title}**` : `${emoji} **${type.charAt(0).toUpperCase() + type.slice(1)}**`;
        const quotedLines = body.split('\n').map(line => line.trim() ? `> ${line}` : '>').join('\n');
        return `> ${heading}\n>\n${quotedLines}`;
      }
    );
    
    // Convert relative links to absolute
    const baseUrl = article.locale === 'zh' ? `${BASE_URL}/zh` : BASE_URL;
    processedContent = processedContent.replace(
      /\[([^\]]+)\]\(\/blog\/([^)]+)\)/g,
      (match, linkText, postSlug) => `[${linkText}](${baseUrl}/blog/${postSlug})`
    );

    // WeChat strips picture/source and cannot render JSX image styles. Keep
    // the img (including its alt) and let the Markdown renderer style it.
    processedContent = processedContent
      .replace(/<picture>\s*(?:<source\b[^>]*>\s*)*(<img\b[^>]*>)\s*<\/picture>/g, '$1')
      .replace(/<img\s+([^>]+)>/g, (match, attributes) => {
        const src = attributes.match(/(?:^|\s)src="(\/img\/[^"]+)"/);
        if (!src) return match;
        const alt = attributes.match(/(?:^|\s)alt="([^"]*)"/)?.[1] ?? '';
        return `![${alt.replace(/[\\[\]]/g, '\\$&')}](${BASE_URL}${src[1]})`;
      });

    // Convert relative static-image paths to absolute URLs (for pre-rendered
    // PNGs embedded as `![alt](/img/blog/...)` — Mermaid/JSX images are
    // already absolute by this point, so this pass only rewrites static refs)
    processedContent = processedContent.replace(
      /!\[([^\]]*)\]\(\/img\/([^)]+)\)/g,
      (match, alt, imgPath) => `![${alt}](${BASE_URL}/img/${imgPath})`
    );
    
    // URL portion allows one level of balanced parens so Wikipedia-style URLs
    // like https://en.wikipedia.org/wiki/Variety_(cybernetics) are captured
    // intact rather than truncated at the first inner `)`.
    const linkPattern = /(^|[^!])\[([^\]]+)\]\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g;

    // WeChat allows <a> links that stay inside WeChat, so blog cross-references
    // whose article is already published on the 公众号 (with wechat_url in
    // frontmatter) are rewritten to their permanent
    // mp.weixin.qq.com URL and stay clickable instead of degrading to footnotes.
    const wechatArticleMap = loadWechatArticleMap();
    processedContent = processedContent.replace(linkPattern, (match, prefix, label, url) => {
      const slugMatch = url.trim().match(/^https?:\/\/(?:www\.)?marvinzhang\.dev\/(?:zh\/)?blog\/([^/?#]+)/);
      const wxUrl = slugMatch && wechatArticleMap[slugMatch[1]];
      return wxUrl ? `${prefix}[${label}](${wxUrl})` : match;
    });

    // Build a References section from all remaining inline links in the body.
    // WeChat 公众号 renders inline links inconsistently (and strips most
    // external ones for unverified accounts), so a numbered list at the end
    // with the URL printed on its own line lets readers see and copy every
    // source. mp.weixin.qq.com links are exempt — they stay clickable.
    const refs = [];
    const seenUrls = new Set();
    let linkMatch;
    while ((linkMatch = linkPattern.exec(processedContent)) !== null) {
      // Strip markdown emphasis (*italic*, **bold**, `code`) from the label so
      // reference entries read as plain prose, not as raw markdown.
      const text = linkMatch[2].trim().replace(/[\*_`]+/g, '').trim();
      const url = linkMatch[3].trim();
      // Skip anchor-only links, WeChat-internal links, and duplicates
      if (!url || url.startsWith('#') || /^https?:\/\/mp\.weixin\.qq\.com\//.test(url) || seenUrls.has(url)) continue;
      seenUrls.add(url);
      refs.push({ text, url });
    }
    for (const [label, rawUrl] of figureSourceLinks) {
      const url = rawUrl.startsWith('/blog/') ? `${baseUrl}${rawUrl}` : rawUrl;
      if (!url.startsWith('#') && !seenUrls.has(url)) {
        seenUrls.add(url);
        refs.push({ text: label, url });
      }
    }
    if (refs.length > 0) {
      // Replace each in-text link with its label plus a superscript [n] marker
      // pointing at the reference list. WeChat strips external links anyway, so
      // instead of a colored-but-dead anchor the label is wrapped in a
      // `wx-ref` span — the HTML renderer styles it link-blue so readers can
      // see which phrase the superscript annotates.
      const urlIndex = new Map(refs.map((r, i) => [r.url, i + 1]));
      processedContent = processedContent.replace(linkPattern, (match, prefix, label, url) => {
        const n = urlIndex.get(url.trim());
        if (!n) return match; // anchors and other skipped links stay as-is
        return `${prefix}<span class="wx-ref">${label}</span><sup>[${n}]</sup>`;
      });
      const refHeader = article.locale === 'zh' ? '\n\n## 参考资料\n\n' : '\n\n## References\n\n';
      // Explicit [n] prefixes as plain paragraphs — the HTML renderer's <ol>
      // style (padding-left:0) clips native list markers in WeChat, so ordered
      // markdown lists would lose their numbers.
      const refList = refs.map((r, i) => `[${i + 1}] ${r.text}  \n${r.url}`).join('\n\n');
      processedContent += refHeader + refList;
    }

    // Add footer
    const postUrl = `${baseUrl}/blog/${article.canonicalSlug}`;
    const footer = article.locale === 'zh'
      ? `\n\n---\n\n📝 **本文同步发布于我的个人技术博客** marvinzhang.dev\n\n🔗 **完整文章链接：** ${postUrl}\n\n💬 **欢迎访问我的博客了解更多技术文章！**`
      : `\n\n---\n\n📝 **Originally published on my personal blog** marvinzhang.dev\n\n🔗 **Full article link:** ${postUrl}\n\n💬 **Visit my blog for more tech articles!**`;

    processedContent += footer;
    
    const outputLocation = draftFolder ? 'draft' : 'temp';
    markdown.set(outputPath, processedContent);
    markdown.set(tempOutputPath, processedContent);
    prepared.push({ article, content: processedContent });

    // Update cache
    newCache[article.filePath] = {
      mtime: article.mtime,
      processedAt: new Date().toISOString(),
      diagramCount: article.diagramCount,
      staticImageDir,
      draftFolder: draftFolder || null
    };

    results.push({
      title: article.title,
      locale: article.locale,
      output: outputPath,
      outputLocation,
      draftFolder,
      staticImageDir,
      diagrams: diagramFiles.length,
      jsxScreenshots: jsxImageFiles.length
    });

    const parts = [];
    if (diagramFiles.length > 0) parts.push(`${diagramFiles.length} diagrams`);
    if (jsxImageFiles.length > 0) parts.push(`${jsxImageFiles.length} JSX`);
    if (parts.length === 0) parts.push('text + static images');
    const locationEmoji = outputLocation === 'draft' ? '📋' : '📁';
    verbose(`Prepared ${article.locale.toUpperCase()}: ${article.fileName} (${parts.join(', ')}) ${locationEmoji}`);
  }
  
  const exports = [];
  for (const { article, content } of prepared) {
    exports.push(await prepareWechatHTML(article, content, assets));
  }

  // All selected helpers have matched. Keep previously written files intact on
  // verification failure, including manually edited cached drafts.
  for (const [outputPath, stagedPath] of assets) {
    ensureDir(path.dirname(outputPath));
    fs.copyFileSync(stagedPath, outputPath);
  }
  for (const [outputPath, content] of markdown) fs.writeFileSync(outputPath, content);

  // Save cache
  saveCache(newCache);
  
  // Summary
  console.log('\n' + '─'.repeat(50));
  
  const draftResults = results.filter(r => r.outputLocation === 'draft');
  const tempResults = results.filter(r => r.outputLocation === 'temp');

  console.log(`📦 Static Images: ${path.resolve(STATIC_IMG_DIR)}`);
  console.log(`📄 Markdown rebuilt: ${results.length}; helpers verified: ${exports.length}`);
  console.log(`🖼️  Diagrams: ${results.reduce((sum, r) => sum + r.diagrams, 0)}, JSX Screenshots: ${results.reduce((sum, r) => sum + r.jsxScreenshots, 0)}`);

  if (draftResults.length > 0) {
    console.log(`\n📋 Saved to draft folders (${draftResults.length}):`);
    draftResults.forEach(r => {
      console.log(`   ${r.draftFolder}/wechat-${r.locale}.md`);
    });
  }

  if (tempResults.length > 0) {
    console.log(`\n📁 Saved to temp (no draft found) (${tempResults.length}):`);
    tempResults.forEach(r => {
      console.log(`   ${path.basename(r.output)}`);
    });
  }
  
  if (results.length > 0) {
    console.log(`\n🖼️  Image folders created:`);
    const uniqueDirs = [...new Set(results.map(r => r.staticImageDir))];
    uniqueDirs.forEach(dir => {
      console.log(`   ${dir}`);
    });
  }
  
  // Open output directory if requested
  completeExports(exports);

  if (options.open) {
    // Open the first draft folder if available, otherwise temp
    const openDir = draftResults.length > 0
      ? path.resolve(draftResults[0].draftFolder)
      : path.resolve(toProcess[0].draftFolder || WECHAT_DIR);
    
    console.log(`\n📂 Opening ${openDir}...`);
    
    try {
      const platform = process.platform;
      if (platform === 'darwin') {
        execSync(`open "${openDir}"`);
      } else if (platform === 'win32') {
        execSync(`explorer "${openDir}"`);
      } else {
        execSync(`xdg-open "${openDir}"`);
      }
    } catch {
      info(`Could not open directory automatically. Path: ${openDir}`);
    }
  }
}

if (require.main === module) processArticles().catch(exportFailed);

module.exports = { stripHeadingIdsOutsideFences };
