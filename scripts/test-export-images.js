const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');

// Public originals from 396541c9ef39829c2052d239e010fc3f694ffcdb.
// These pins are test data and have no effect on article approvals.
const assetDir = 'static/img/blog/2026-11-30-maintaining-our-own-repos-with-tolmap';
const files = [
  ['cover.en.png', 'bdcf88e30b294c0808e75df918d9e7e2c11feb07bea3728d645756e03a6c9803'],
  ['figure-1-semon-debt-and-extractions.en.png', 'b6b4703d7197d1723f7deb639cd06ca55ce15cf56392fef8e3af9cc229190f16'],
  ['figure-2-verification-and-limits.en.png', 'be9a7a33b8d5cc1467d32bc5fbb9924b103233f2f2946ff0a0433dc2c17b30f2'],
];
const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'export-images-'));
const slug = 'export-fixture';
const edition = `2026-01-02-${slug}`;
const older = `2026-01-01-${slug}`;
const site = 'https://www.marvinzhang.dev';
const plan = path.join(fixture, 'approved.json');
const urls = files.map(([name]) => `${site}/img/${name}`);
const pins = files.map(([, sha256], i) => ({ ref: urls[i], sha256 }));

function write(file, contents) {
  const target = path.join(fixture, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, contents);
}

function run(script, args, expected, extraEnv = {}) {
  const result = spawnSync(process.execPath, [path.join(__dirname, script), ...args], {
    cwd: fixture,
    encoding: 'utf8',
    env: { ...process.env, APPROVED_EXPORT_IMAGES: plan, ...extraEnv },
  });
  assert.ifError(result.error);
  const output = result.stdout + result.stderr;
  assert.match(output, expected);
  const ok = /matched|Export verified/.test(expected.source);
  assert.equal(result.status, ok ? 0 : 1, output);
  if (!ok) assert.doesNotMatch(output, /^Export verified:/m);
  const receipt = result.stdout.match(/^Export verified: (.+)$/m);
  return receipt && JSON.parse(receipt[1]);
}

function checkReceipt(receipt, expected) {
  assert.deepEqual(receipt.map(({ edition, locale, path, images }) => [edition, locale, path, images]), expected);
  for (const entry of receipt) {
    const bytes = fs.readFileSync(path.join(fixture, entry.path));
    assert.equal(entry.sha256, createHash('sha256').update(bytes).digest('hex'));
  }
}

function read(file) {
  return fs.readFileSync(path.join(fixture, file), 'utf8');
}

function article(images = urls.slice(1), cover = urls[0]) {
  return `---\nslug: ${slug}\ntitle: Public export fixture\nimage: ${new URL(cover).pathname}\n---\n\n` +
    images.map(url => `![Figure](${new URL(url).pathname})\n`).join('\n');
}

try {
  const mdx = `blog/${edition}.mdx`;
  const wechat = `static/wechat/${slug}-en.html`;
  const x = `static/x/${slug}-en.html`;
  const wechatZh = `static/wechat/${slug}.html`;
  const xZh = `static/x/${slug}-zh.html`;
  const zhDir = 'i18n/zh/docusaurus-plugin-content-blog';
  const mdxZh = `${zhDir}/${edition}.mdx`;
  const canonicalWechat = `${site}/wechat/${slug}-en.html`;
  const canonicalX = `${site}/x/${slug}-en.html`;
  const pngs = files.map(([name]) => `static/img/${name}`);
  files.forEach(([name], i) => write(pngs[i], fs.readFileSync(path.join(__dirname, '..', assetDir, name))));
  const second = { cover: pins[1], body: [pins[2], pins[0]] };
  const approved = {
    [`wechat/${edition}/en`]: { cover: pins[0], body: pins.slice(1), page: canonicalWechat },
    [`x/${edition}/en`]: { cover: pins[0], body: pins.slice(1), page: canonicalX },
    [`wechat/${edition}/zh`]: second,
    [`x/${edition}/zh`]: second,
    [`wechat/${older}/en`]: second,
    [`x/${older}/en`]: second,
    [`wechat/${older}/zh`]: { cover: pins[2], body: [pins[0], pins[1]] },
    [`x/${older}/zh`]: { cover: pins[2], body: [pins[0], pins[1]] },
    [`standalone/${older}/zh`]: {
      cover: null,
      body: [files[2], files[0]].map(([ref, sha256]) => ({ ref, sha256 })),
    },
    [`standalone/${edition}/en`]: {
      cover: null,
      body: files.map(([ref, sha256]) => ({ ref, sha256 })),
    },
  };
  write('approved.json', JSON.stringify(approved));
  write(mdx, article());
  run('wechat.js', [slug, '--en'], /Export verified:/);
  run('x-article.js', [slug, '--en'], /Export verified:/);
  run('x-article.js', [slug, '--en'], /unverified: set APPROVED_EXPORT_IMAGES/, { APPROVED_EXPORT_IMAGES: '' });

  run('wechat.js', [edition, '--zh'], /No matching edition/);
  run('generate-wechat-html.js', [edition, '--zh'], /No matching edition/);
  run('x-article.js', [edition, '--zh'], /No matching edition/);

  const previousWechat = read(wechat);
  const previousX = read(x);
  write(mdxZh, article()); // Wrong locale's image set.
  run('wechat.js', [edition], /mismatch: cover reference/);
  run('x-article.js', [edition], /mismatch: cover reference/);
  assert.equal(read(wechat), previousWechat);
  assert.equal(read(x), previousX);
  assert.ok(!fs.existsSync(path.join(fixture, wechatZh)));
  assert.ok(!fs.existsSync(path.join(fixture, xZh)));
  assert.ok(!fs.existsSync(path.join(fixture, `.temp/wechat/${edition}-zh-wechat.md`)));

  const draftZh = `drafts/${edition}/wechat-zh.md`;
  write(draftZh, 'previous user draft');
  run('wechat.js', [edition], /mismatch: cover reference/);
  assert.equal(read(draftZh), 'previous user draft');
  write(mdxZh, article([urls[2], urls[0]], urls[1]));
  checkReceipt(run('wechat.js', [edition], /Export verified:/), [
    [edition, 'en', wechat, 3], [edition, 'zh', wechatZh, 3],
  ]);
  checkReceipt(run('x-article.js', [edition], /Export verified:/), [
    [edition, 'en', x, 3], [edition, 'zh', xZh, 3],
  ]);

  const draftEn = `drafts/${edition}/wechat-en.md`;
  const cachedEn = `.temp/wechat/${edition}-en-wechat.md`;
  write(draftEn, read(cachedEn) + '\nEdited draft.');
  const zhMarkdown = read(draftZh);
  write(draftZh, zhMarkdown.replace(urls[2], urls[0]));
  run('generate-wechat-html.js', [edition], /mismatch: image 1 reference/);
  assert.equal(read(wechat), previousWechat);
  write(draftZh, zhMarkdown);

  write(`blog/${older}.mdx`, article([urls[2], urls[0]], urls[1]));
  write(`${zhDir}/${older}.mdx`, article([urls[0], urls[1]], urls[2]));
  // A source with a colliding slug is ambiguous even if only its sibling has Markdown.
  run('generate-wechat-html.js', [slug, '--en'], /Ambiguous article/);
  fs.mkdirSync(path.join(fixture, 'drafts', older), { recursive: true });
  checkReceipt(run('wechat.js', [older], /Export verified:/), [
    [older, 'en', wechat, 3], [older, 'zh', wechatZh, 3],
  ]);
  checkReceipt(run('x-article.js', [older], /Export verified:/), [
    [older, 'en', x, 3], [older, 'zh', xZh, 3],
  ]);
  for (const script of ['wechat.js', 'generate-wechat-html.js', 'x-article.js']) {
    run(script, [slug], /Ambiguous article/);
  }
  checkReceipt(run('generate-wechat-html.js', [edition], /Export verified:/), [
    [edition, 'en', wechat, 3], [edition, 'zh', wechatZh, 3],
  ]);
  assert.match(read(wechat), /Edited draft/);
  run('wechat.js', [edition], /Export verified:/);
  run('x-article.js', [edition], /Export verified:/);

  // A cached rendering still checks the current approved inventory and files.
  // Seed the cache as if the Mermaid PNG had already been rendered.
  write(mdx, article() + '\n```mermaid\ngraph TD; A-->B;\n```\n');
  const expiry = fs.statSync(path.join(fixture, mdx)).mtime.toISOString();
  write('.temp/mermaid/.extraction-cache.json', JSON.stringify({ [mdx]: { mtime: expiry } }));
  write(draftEn, read(cachedEn) + '\nKeep cached draft edits.');
  assert.equal(run('wechat.js', ['--en'], /Export verified:/)[0].cached, false);
  assert.equal(run('wechat.js', ['--en'], /Export verified:/)[0].cached, true);
  const otherPng = fs.readFileSync(path.join(fixture, pngs[1]));
  write(pngs[1], fs.readFileSync(path.join(fixture, pngs[2])));
  const previousCached = read(wechat);
  run('wechat.js', ['--en'], /mismatch: image 1 SHA-256/);
  assert.equal(read(wechat), previousCached);
  assert.match(read(draftEn), /Keep cached draft edits/);
  write(pngs[1], otherPng);
  const changedApproval = { ...approved, [`wechat/${edition}/en`]: { ...approved[`wechat/${edition}/en`], body: pins.slice(1).reverse() } };
  write('approved.json', JSON.stringify(changedApproval));
  run('wechat.js', ['--en'], /mismatch: image 1 reference/);
  write('approved.json', JSON.stringify(approved));
  write(mdx, article());

  // Stage renderer bytes before verification and preserve the old deliverable
  // if a newly rendered diagram differs. Stub only the external image renderer.
  const diagram = `static/img/blog/${edition}/wechat/diagram-en-1.png`;
  const diagramPin = { ...pins[1], ref: site + '/' + diagram.slice('static/'.length) };
  const withDiagram = { ...approved, [`wechat/${edition}/en`]: { cover: pins[0], body: [...pins.slice(1), diagramPin] } };
  write('approved.json', JSON.stringify(withDiagram));
  write(mdx, article() + '\n```mermaid\ngraph TD; A-->B;\n```\n');
  write('bin/npx', '#!/bin/sh\nwhile [ "$1" != "-o" ]; do shift; done\ncp "$RENDERED_PNG" "$2"\n');
  fs.chmodSync(path.join(fixture, 'bin/npx'), 0o755);
  const rendererEnv = { PATH: `${path.join(fixture, 'bin')}:${process.env.PATH}` };
  const renderedPng = i => ({ ...rendererEnv, RENDERED_PNG: path.join(fixture, pngs[i]) });
  const diagramReceipt = run('wechat.js', [edition, '--en'], /Export verified:/, renderedPng(1));
  checkReceipt(diagramReceipt, [[edition, 'en', wechat, 4]]);
  const approvedDiagram = fs.readFileSync(path.join(fixture, diagram));
  const approvedHelper = read(wechat);
  run('wechat.js', [edition, '--en'], /mismatch: image 3 SHA-256/, renderedPng(2));
  assert.deepEqual(fs.readFileSync(path.join(fixture, diagram)), approvedDiagram);
  assert.equal(read(wechat), approvedHelper);
  write('approved.json', JSON.stringify(approved));
  write(mdx, article());
  run('wechat.js', [edition, '--en'], /Export verified:/);

  // Direct generation also applies the WeChat importer URL requirement.
  write(draftEn, read(cachedEn).replace(urls[1], new URL(urls[1]).pathname));
  run('generate-wechat-html.js', [edition, '--en'], /requires an absolute HTTPS image URL/);
  write(draftEn, read(cachedEn));

  // Exercise the handoff command with responses for the original URLs. Give
  // these responses a separate filesystem root to model an independent deploy.
  files.forEach(([name], i) => write(`served/${name}`, fs.readFileSync(path.join(fixture, pngs[i]))));
  write('fetch.cjs', `
    const fs = require('node:fs/promises');
    const path = require('node:path');
    global.fetch = async (url, options) => {
      if (process.env.REDIRECT_PATH === new URL(url).pathname) {
        if (options.redirect === 'error') throw new Error('unexpected redirect');
      }
      try {
        return new Response(await fs.readFile(path.join('served', path.basename(new URL(url).pathname))));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
        return new Response('', { status: 404 });
      }
    };
  `);
  const servedEnv = { NODE_OPTIONS: `--require=${path.join(fixture, 'fetch.cjs')}` };
  const verify = 'verify-export-images.js';
  write(`served/${slug}-en.html`, read(wechat));
  run(verify, ['wechat', edition, 'en', canonicalWechat], /matched: 3/, servedEnv);
  run(verify, ['wechat', edition, 'en', canonicalWechat.replace('www.marvinzhang.dev', 'preview.example')], /differs from the approved canonical page/, servedEnv);
  run(verify, ['wechat', edition, 'en', canonicalWechat.replace('/wechat/', '/preview/')], /differs from the approved canonical page/, servedEnv);
  run(verify, ['wechat', edition, 'en', canonicalWechat], /unexpected redirect/, { ...servedEnv, REDIRECT_PATH: new URL(canonicalWechat).pathname });
  run(verify, ['wechat', edition, 'en', canonicalWechat], /unexpected redirect/, { ...servedEnv, REDIRECT_PATH: new URL(urls[1]).pathname });
  write(`served/${slug}-en.html`, read(x));
  run(verify, ['x', edition, 'en', canonicalX], /matched: 3/, servedEnv);
  run(verify, ['x', edition, 'zh', `https://www.marvinzhang.dev/x/${slug}-zh.html`], /requires the approved canonical helper URL/, servedEnv);
  run(verify, ['wechat', edition, 'zh', wechat], /mismatch: HTML edition or locale/, servedEnv);
  run(verify, ['wechat', older, 'en', wechat], /mismatch: HTML edition or locale/, servedEnv);
  run(verify, ['wechat', edition, 'en', wechat, `cover=${pngs[0]}`, `2=${pngs[2]}`], /matched: 3 referenced image file\(s\) and 2 separate attachment/, servedEnv);
  run(verify, ['x', edition, 'en', x], /matched: 3/, servedEnv);
  run(verify, ['wechat', edition, 'en', wechat, `cover=${pngs[1]}`], /mismatch: attachment cover SHA-256/, servedEnv);
  run(verify, ['x', 'wrong-edition', 'en', x], /unverified: no approved images/, servedEnv);
  run(verify, ['standalone', edition, 'en', ...pngs], /matched: 3/);
  run(verify, ['standalone', older, 'zh', pngs[2], pngs[0]], /matched: 2/);
  run(verify, ['standalone', older, 'zh', ...pngs], /mismatch: exported cover or image count/);
  run(verify, ['standalone', older, 'en', pngs[2], pngs[0]], /unverified: no approved images/);
  run(verify, ['standalone', older, 'zh', ...[2, 0].map(i => `https://raw.example/${files[i][0]}`)], /matched: 2/, servedEnv);
  run(verify, ['standalone', edition, 'en', ...[...pngs].reverse()], /mismatch: image 1 reference/);

  // A valid ancillary tEXt chunk changes the bytes without changing pixels
  // or dimensions. Insert before the IEND chunk in the approved PNG.
  const cover = fs.readFileSync(path.join(fixture, pngs[0]));
  const metadata = Buffer.from('00000003744558746e00782a771c7c', 'hex');
  const changed = Buffer.concat([cover.subarray(0, -12), metadata, cover.subarray(-12)]);
  write(`served/${files[0][0]}`, changed);
  run(verify, ['wechat', edition, 'en', wechat], /mismatch: cover SHA-256/, servedEnv);
  fs.unlinkSync(path.join(fixture, 'served', files[0][0]));
  run(verify, ['x', edition, 'en', x], /unverified: cover: HTTP 404/, servedEnv);
  write(pngs[0], changed);
  run(verify, ['standalone', edition, 'en', ...pngs], /mismatch: image 1 SHA-256/);
  run('wechat.js', [edition, '--en'], /mismatch: cover SHA-256/);
  write(pngs[0], cover);

  write(mdx, article(urls.slice(1), urls[1]));
  run('x-article.js', [edition, '--en'], /mismatch: cover reference/);
  write(mdx, article(urls.slice(1).reverse()));
  run('x-article.js', [edition, '--en'], /mismatch: image 1 reference/);
  run('wechat.js', [edition, '--en'], /mismatch: image 1 reference/);
} finally {
  fs.rmSync(fixture, { recursive: true, force: true });
}

console.log('PASS approved image identity at export and handoff');
