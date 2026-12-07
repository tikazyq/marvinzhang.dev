const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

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
const edition = `2026-01-01-${slug}`;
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
  assert.equal(result.status, /matched|Done/.test(expected.source) ? 0 : 1, output);
}

function article(images = urls.slice(1), cover = urls[0]) {
  return `---\nslug: ${slug}\ntitle: Public export fixture\nimage: ${new URL(cover).pathname}\n---\n\n` +
    images.map(url => `![Figure](${new URL(url).pathname})\n`).join('\n');
}

try {
  const mdx = `blog/${edition}.mdx`;
  const wechat = `static/wechat/${slug}-en.html`;
  const x = `static/x/${slug}-en.html`;
  const pngs = files.map(([name]) => `static/img/${name}`);
  files.forEach(([name], i) => write(pngs[i], fs.readFileSync(path.join(__dirname, '..', assetDir, name))));
  write('approved.json', JSON.stringify({
    [`wechat/${edition}/en`]: { cover: pins[0], body: pins.slice(1) },
    [`x/${edition}/en`]: { cover: pins[0], body: pins.slice(1) },
    [`standalone/${edition}/en`]: {
      cover: null,
      body: files.map(([ref, sha256]) => ({ ref, sha256 })),
    },
  }));
  write(mdx, article());
  run('wechat.js', [slug, '--en'], /approved image files matched/);
  run('x-article.js', [slug, '--en'], /approved image files matched/);
  run('x-article.js', [slug, '--en'], /unverified: set APPROVED_EXPORT_IMAGES/, { APPROVED_EXPORT_IMAGES: '' });

  // Exercise the handoff command with responses for the original URLs. Give
  // these responses a separate filesystem root to model an independent deploy.
  files.forEach(([name], i) => write(`served/${name}`, fs.readFileSync(path.join(fixture, pngs[i]))));
  write('fetch.cjs', `
    const fs = require('node:fs/promises');
    const path = require('node:path');
    global.fetch = async url => {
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
  run(verify, ['wechat', edition, 'en', wechat, `cover=${pngs[0]}`, `2=${pngs[2]}`], /matched: 3 referenced image file\(s\) and 2 separate attachment/, servedEnv);
  run(verify, ['x', edition, 'en', x], /matched: 3/, servedEnv);
  run(verify, ['wechat', edition, 'en', wechat, `cover=${pngs[1]}`], /mismatch: attachment cover SHA-256/, servedEnv);
  run(verify, ['x', 'wrong-edition', 'en', x], /unverified: no approved images/, servedEnv);
  run(verify, ['standalone', edition, 'en', ...pngs], /matched: 3/);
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
  run('wechat.js', [slug, '--en'], /mismatch: cover SHA-256/);
  write(pngs[0], cover);

  write(mdx, article(urls.slice(1), urls[1]));
  run('x-article.js', [slug, '--en'], /mismatch: cover reference/);
  write(mdx, article(urls.slice(1).reverse()));
  run('x-article.js', [slug, '--en'], /mismatch: image 1 reference/);
  run('wechat.js', [slug, '--en'], /mismatch: image 1 reference/);
} finally {
  fs.rmSync(fixture, { recursive: true, force: true });
}

console.log('PASS approved image identity at export and handoff');
