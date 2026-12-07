#!/usr/bin/env node

const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { parse } = require('parse5');

const isUrl = value => /^[a-z][a-z\d+.-]*:\/\//i.test(value);
const SITE = 'https://www.marvinzhang.dev';

function attr(node, name) {
  return node.attrs?.find(attribute => attribute.name === name)?.value;
}

function nodes(root, predicate) {
  return (root.childNodes || []).flatMap(node => [
    ...(predicate(node) ? [node] : []),
    ...nodes(node, predicate),
  ]);
}

function one(root, predicate, label) {
  const matches = nodes(root, predicate);
  if (matches.length !== 1) throw new Error(`unverified: expected exactly one ${label}`);
  return matches[0];
}

function textContent(node) {
  return node.value ?? (node.childNodes || []).map(textContent).join('');
}

function byId(root, id) {
  return one(root, node => attr(node, 'id') === id, id);
}

function articleImages(html, channel, edition, locale) {
  const document = parse(html);
  const root = one(document, node => node.tagName === 'html', 'html element');
  if (attr(root, 'data-export-edition') !== edition || attr(root, 'lang') !== (locale === 'zh' ? 'zh-CN' : 'en')) {
    throw new Error('mismatch: HTML edition or locale');
  }

  if (nodes(root, node => node.tagName === 'base').length) throw new Error('unverified: HTML overrides its base URL');

  const article = byId(root, channel === 'wechat' ? 'wx-article' : 'body');
  const embedded = nodes(article, node => ['img', 'picture', 'source', 'svg', 'canvas', 'object', 'embed', 'iframe', 'video', 'image'].includes(node.tagName));
  if (embedded.some(node => channel === 'x' || node.tagName !== 'img' ||
      !attr(node, 'src') || attr(node, 'srcset') !== undefined || attr(node, 'data-src') !== undefined)) {
    throw new Error('unverified: article contains an unsupported image element or alternate image source');
  }

  const cover = nodes(root, node => attr(node, 'data-export-cover') !== undefined);
  if (cover.length > 1) throw new Error('mismatch: multiple export covers');
  const coverRef = cover[0] ? attr(cover[0], 'href') : null;
  if (cover[0] && !coverRef) throw new Error('unverified: missing cover download URL');
  if (channel === 'wechat') {
    const preview = nodes(root, node => (attr(node, 'class') || '').split(/\s+/).includes('wx-cover-thumb'));
    const actions = nodes(root, node => (attr(node, 'class') || '').split(/\s+/).some(name => ['wx-copy-image', 'wx-link-action', 'wx-cover-url'].includes(name)));
    if (preview.length !== cover.length || (coverRef && (
      attr(preview[0], 'src') !== coverRef || actions.length !== 3 ||
      actions.some(node => (attr(node, 'data-src') ?? attr(node, 'href') ?? attr(node, 'data-copy-text')) !== coverRef)
    ))) throw new Error('mismatch: WeChat cover controls reference different images');
    return { cover: coverRef, body: embedded.map(node => attr(node, 'src')) };
  }

  const links = nodes(byId(root, 'checklist'), node => attr(node, 'data-export-image') !== undefined);
  const markers = nodes(article, node => attr(node, 'data-export-marker') !== undefined);
  if (links.length !== markers.length || links.some((link, i) =>
    attr(link, 'data-export-image') !== String(i + 1) ||
    attr(markers[i], 'data-export-marker') !== String(i + 1) ||
    textContent(markers[i]).trim() !== `[IMAGE ${i + 1}]` || !attr(link, 'href')
  )) throw new Error('mismatch: X image checklist and body markers disagree');
  return { cover: coverRef, body: links.map(link => attr(link, 'href')) };
}

async function approval(plan, channel, edition, locale) {
  const key = `${channel}/${edition}/${locale}`;
  if (!plan) throw new Error('unverified: set APPROVED_EXPORT_IMAGES to the independently approved image plan');
  const entries = JSON.parse(await fs.readFile(plan, 'utf8'));
  if (!Object.hasOwn(entries, key)) throw new Error(`unverified: no approved images for ${key}`);
  const approved = entries[key];
  const isPin = pin => pin && typeof pin.ref === 'string' && pin.ref.length > 0 &&
    typeof pin.sha256 === 'string' && /^[a-f0-9]{64}$/.test(pin.sha256);

  if (!approved || !Array.isArray(approved.body) || !approved.body.every(isPin) ||
      !(approved.cover === null || isPin(approved.cover)) ||
      (channel === 'standalone' && (approved.cover !== null || approved.body.length === 0))) {
    throw new Error(`unverified: invalid approved image inventory for ${key}`);
  }
  return approved;
}

function httpsUrl(ref, base) {
  const url = new URL(ref, base);
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('expected an HTTPS URL');
  url.hash = '';
  return url;
}

async function readUrl(url, { direct = false } = {}) {
  const response = await fetch(url, {
    cache: 'no-store', redirect: direct ? 'error' : 'follow', signal: AbortSignal.timeout(20_000),
  });
  if (direct && response.redirected) throw new Error('unexpected redirect');
  if (response.status !== 200) throw new Error(`HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

async function verifyImages(approved, actual, refFor, read) {
  if (actual.body.length !== approved.body.length || Boolean(actual.cover) !== Boolean(approved.cover)) {
    throw new Error('mismatch: exported cover or image count differs from the approved inventory');
  }

  const slots = [
    ...(actual.cover ? [['cover', approved.cover, actual.cover]] : []),
    ...actual.body.map((ref, i) => [`image ${i + 1}`, approved.body[i], ref]),
  ];
  for (const [slot, pin, candidate] of slots) {
    await verifyImage(slot, pin, candidate, refFor, read);
  }
  return slots.length;
}

async function verifyImage(slot, pin, candidate, refFor, read) {
  let reference;
  try {
    reference = refFor(candidate);
  } catch (error) {
    throw new Error(`unverified: ${slot}: ${error.message}`);
  }
  if (reference !== pin.ref) throw new Error(`mismatch: ${slot} reference differs from the approved placement`);
  await verifyBytes(slot, pin.sha256, () => read(candidate));
}

async function verifyBytes(slot, expectedDigest, read) {
  let bytes;
  try {
    bytes = await read();
  } catch (error) {
    throw new Error(`unverified: ${slot}: ${error.message}`);
  }
  const digest = createHash('sha256').update(bytes).digest('hex');
  if (digest !== expectedDigest) throw new Error(`mismatch: ${slot} SHA-256 differs from the approved original`);
}

async function verifyArticle(html, channel, edition, locale, { assets = new Map() } = {}) {
  const expected = await approval(process.env.APPROVED_EXPORT_IMAGES, channel, edition, locale);
  return verifyArticleImages(html, channel, edition, locale, expected, { assets });
}

async function verifyArticleImages(html, channel, edition, locale, expected, {
  pageUrl, assets = new Map(), attachments = [],
} = {}) {
  const images = articleImages(html, channel, edition, locale);
  const resolve = ref => {
    if (channel === 'wechat' && !/^https:\/\//i.test(ref)) {
      throw new Error('WeChat requires an absolute HTTPS image URL');
    }
    return httpsUrl(ref, pageUrl || SITE);
  };
  const count = await verifyImages(expected, images, ref => resolve(ref).href, ref => {
    const url = resolve(ref);
    if (!pageUrl && url.origin === SITE && url.pathname.startsWith('/img/')) {
      const file = path.resolve('static', '.' + decodeURIComponent(url.pathname));
      if (!file.startsWith(path.resolve('static/img') + path.sep)) throw new Error('image path leaves static/img');
      return fs.readFile(assets.get(file) || file);
    }
    return readUrl(url, { direct: channel === 'wechat' });
  });
  const claimed = new Set();
  for (const attachment of attachments) {
    const match = /^(cover|[1-9]\d*)=(.+)$/.exec(attachment);
    if (!match) throw new Error('unverified: specify each attachment as cover=PATH or N=PATH');
    const [, slot, file] = match;
    const pin = slot === 'cover' ? expected.cover : expected.body[Number(slot) - 1];
    if (!pin || claimed.has(slot)) throw new Error(`mismatch: invalid or repeated attachment placement ${slot}`);
    claimed.add(slot);
    await verifyBytes(`attachment ${slot}`, pin.sha256, () => fs.readFile(file));
  }
  return count;
}

async function readCanonicalPage(candidate, channel, approved) {
  if (!approved.page) throw new Error('hosted handoff requires the approved canonical helper URL in page');
  const url = new URL(candidate);
  if (url.origin !== SITE || url.username || url.password || url.search || url.hash ||
      !url.pathname.startsWith(`/${channel}/`) || !url.pathname.endsWith('.html') ||
      url.href !== approved.page) {
    throw new Error('helper URL differs from the approved canonical page');
  }
  return (await readUrl(url, { direct: true })).toString('utf8');
}

async function main() {
  const [channel, edition, locale, ...candidates] = process.argv.slice(2);
  if (!['wechat', 'x', 'standalone'].includes(channel) || !edition || !['en', 'zh'].includes(locale) ||
      !candidates.length) {
    throw new Error('Usage: node scripts/verify-export-images.js <wechat|x|standalone> <edition> <en|zh> <HTML [cover=PATH] [N=PATH]... | ordered PNG paths or raw URLs>');
  }
  let count;
  if (channel === 'standalone') {
    const approved = await approval(process.env.APPROVED_EXPORT_IMAGES, channel, edition, locale);
    count = await verifyImages(approved, { cover: null, body: candidates }, file => {
      const name = path.basename(isUrl(file) ? decodeURIComponent(httpsUrl(file).pathname) : file);
      if (path.extname(name).toLowerCase() !== '.png') throw new Error('expected a PNG path or raw HTTPS URL');
      return name;
    }, file => isUrl(file) ? readUrl(httpsUrl(file)) : fs.readFile(file));
  } else {
    const [file, ...attachments] = candidates;
    const remote = isUrl(file);
    const expected = await approval(process.env.APPROVED_EXPORT_IMAGES, channel, edition, locale);
    let html;
    try {
      html = remote ? await readCanonicalPage(file, channel, expected) : await fs.readFile(file, 'utf8');
    } catch (error) {
      throw new Error(`unverified: export HTML unavailable: ${error.message}`);
    }
    count = await verifyArticleImages(html, channel, edition, locale, expected, { pageUrl: remote ? file : SITE, attachments });
    console.log(`matched: ${count} referenced image file(s) and ${attachments.length} separate attachment(s) for ${edition} (${locale})`);
  }
  if (channel === 'standalone') console.log(`matched: ${count} standalone PNG(s) for ${edition} (${locale})`);
  if (channel !== 'standalone') console.log('unverified: bytes inside the editor or final platform post');
}

if (require.main === module) main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});

module.exports = { verifyArticle };
