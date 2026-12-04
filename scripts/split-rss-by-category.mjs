import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {SaxesParser} from 'saxes';
import blog from './blog-category.js';

const {categories, blogPath, localizedPosts, readPosts, root} = blog;
const labels = {
  en: {essays: 'Essays', engineering: 'Engineering', guides: 'Guides'},
  zh: {essays: '思考', engineering: '工程', guides: '实战'},
};

function escapeXml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

function sanitizeXml(xml) {
  return xml.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
}

function postPath(value) {
  const {pathname} = new URL(value, 'https://example.invalid');
  return decodeURIComponent(pathname).replace(/\/+$/, '');
}

// Parse XML for element boundaries and use offsets to preserve the original
// bytes of each retained item, including any markup inside its CDATA.
function splitFeed(input, categoryByPath, locale) {
  const xml = sanitizeXml(input);
  const parser = new SaxesParser({xmlns: true});
  const stack = [];
  const items = [];
  const metadata = new Map();

  parser.on('opentag', tag => {
    const openEnd = parser.position;
    const start = xml.lastIndexOf('<', openEnd - 1);
    stack.push({
      name: tag.name,
      start,
      text: '',
      children: new Map(),
      href: tag.attributes.href?.value,
      rel: tag.attributes.rel?.value,
      uri: tag.uri,
    });
  });
  const text = value => {
    stack.at(-1).text += value;
  };
  parser.on('text', value => {
    if (stack.length) text(value);
  });
  parser.on('cdata', text);
  parser.on('closetag', () => {
    const element = stack.pop();
    const parent = stack.at(-1);
    const end = parser.position;
    const {name, children, start} = element;
    if (stack.length === 3 && parent.name === 'item' && stack[1].name === 'channel' &&
        (name === 'link' || name === 'guid')) {
      parent.children.set(name, element.text.trim());
    }
    if (stack.length !== 2 || parent.name !== 'channel' || stack[0].name !== 'rss') return;

    if (name === 'item') {
      const identifiers = [children.get('link'), children.get('guid')].filter(Boolean);
      let category;
      for (const identifier of identifiers) {
        category = categoryByPath.get(postPath(identifier));
        if (category) break;
      }
      if (!category) throw new Error(`Unmapped RSS item: ${identifiers.join(' / ') || '(no link or GUID)'}`);
      items.push({start, end, category});
    } else if (name === 'title' || name === 'description' || name === 'link' ||
        (element.uri === 'http://www.w3.org/2005/Atom' && element.rel === 'self' && element.href)) {
      metadata.set(element.uri === 'http://www.w3.org/2005/Atom' ? 'self' : name, {...element, end});
    }
  });
  parser.write(xml).close();

  const title = metadata.get('title');
  const description = metadata.get('description');
  const self = metadata.get('self');
  if (!title || !description) throw new Error('RSS channel is missing its title or description');
  const channelLink = metadata.get('link');
  if (!self && !channelLink?.text.trim()) throw new Error('RSS channel is missing its link');

  const feeds = Object.fromEntries(categories.map(category => {
    const label = labels[locale][category];
    const selfLink = self
      ? {
          start: self.start,
          end: self.end,
          value: xml.slice(self.start, self.end).replace(/(\shref\s*=\s*)(["'])(.*?)\2/s,
            (_, attribute, quote) => {
              const href = self.href.replace(/rss\.xml(?=$|[?#])/, `rss-${category}.xml`);
              if (href === self.href) throw new Error(`Unexpected RSS self link: ${self.href}`);
              return `${attribute}${quote}${escapeXml(href)}${quote}`;
            }),
        }
      : {
          // Docusaurus 3.8.1 emits the channel URL but no RSS self link.
          start: description.end,
          end: description.end,
          value: '\n    <atom:link xmlns:atom="http://www.w3.org/2005/Atom" ' +
            `href="${escapeXml(new URL(`rss-${category}.xml`, channelLink.text.trim().replace(/\/?$/, '/')).href)}" ` +
            'rel="self" type="application/rss+xml"/>',
        };
    const edits = [
      {start: title.start, end: title.end, value: `<title>${escapeXml(`${title.text} · ${label}`)}</title>`},
      {
        start: description.start,
        end: description.end,
        value: `<description>${escapeXml(`${description.text} · ${label}`)}</description>`,
      },
      selfLink,
      ...items.filter((item, index) => item.category !== category ||
        items.slice(0, index).filter(previous => previous.category === category).length >= 20)
        .map(item => ({...item, value: ''})),
    ];
    let output = xml;
    for (const {start, end, value} of edits.sort((a, b) => b.start - a.start)) {
      output = output.slice(0, start) + value + output.slice(end);
    }
    return [category, output];
  }));
  let trimmedXml = xml;
  for (const item of items.slice(20).sort((a, b) => b.start - a.start)) {
    trimmedXml = trimmedXml.slice(0, item.start) + trimmedXml.slice(item.end);
  }
  return {feeds, trimmedXml};
}

function trimAtomFeed(xml) {
  const parser = new SaxesParser({xmlns: true});
  const stack = [];
  const entries = [];
  parser.on('opentag', tag => {
    const end = parser.position;
    stack.push({name: tag.name, start: xml.lastIndexOf('<', end - 1), uri: tag.uri});
  });
  parser.on('closetag', () => {
    const element = stack.pop();
    if (element.name === 'entry' && element.uri === 'http://www.w3.org/2005/Atom') {
      entries.push({start: element.start, end: parser.position});
    }
  });
  parser.write(xml).close();

  let trimmedXml = xml;
  for (const entry of entries.slice(20).sort((a, b) => b.start - a.start)) {
    trimmedXml = trimmedXml.slice(0, entry.start) + trimmedXml.slice(entry.end);
  }
  return trimmedXml;
}

function writeSplitFeeds(build, maps) {
  const outputs = [];
  let feedCount = 0;
  for (const locale of ['en', 'zh']) {
    const directory = path.join(build, blogPath(locale));
    const source = path.join(directory, 'rss.xml');
    if (locale === 'zh' && !existsSync(source)) continue;
    const xml = sanitizeXml(readFileSync(source, 'utf8'));
    const {feeds, trimmedXml} = splitFeed(xml, maps[locale], locale);
    outputs.push([source, trimmedXml]);
    for (const [category, content] of Object.entries(feeds)) {
      outputs.push([path.join(directory, `rss-${category}.xml`), content]);
      feedCount++;
    }
    const atom = path.join(directory, 'atom.xml');
    if (existsSync(atom)) {
      const xml = sanitizeXml(readFileSync(atom, 'utf8'));
      outputs.push([atom, trimAtomFeed(xml)]);
    }
  }
  for (const [file, content] of outputs) writeFileSync(file, content);
  return feedCount;
}

function selfTest() {
  const directory = mkdtempSync(path.join(tmpdir(), 'blog-rss-'));
  const maps = {};
  try {
    assert.throws(() => writeSplitFeeds(directory, maps), {code: 'ENOENT'});
    for (const locale of ['en', 'zh']) {
      const base = blogPath(locale);
      const essaysPath = `${base}/2026/10/22/${locale === 'zh' ? '思考文章' : 'essay-post'}`;
      const engineeringPath = `${base}/${locale === 'zh' ? '工程文章' : 'nested/engineering-post'}`;
      const guidesPath = `${base}/guide-post`;
      maps[locale] = new Map([
        [essaysPath, 'essays'],
        [engineeringPath, 'engineering'],
        [guidesPath, 'guides'],
      ]);
      const url = slug => `https://example.test${encodeURI(slug)}`;
      const items = {
        essays: `<item><link>${url(essaysPath)}/</link><description><![CDATA[😀\u0008\u001b <item> & </item>]]></description></item>`,
        engineering: `<item><link>${url('/unknown')}</link><guid>${url(engineeringPath)}</guid></item>`,
        guides: `<item><link>${url(guidesPath)}</link></item>`,
      };
      const header = '<?xml version="1.0"?>\n<?xml-stylesheet type="text/xsl" href="/rss.xsl"?>';
      const xml = `${header}
<rss xmlns:atom="http://www.w3.org/2005/Atom" version="2.0">
  <channel>
    <title>Blog &amp; Notes</title>
    <description><![CDATA[An update & more]]></description>
    <atom:link href="${url(base)}/rss.xml" rel="self" type="application/rss+xml"/>
    ${Object.values(items).join('\n    ')}
  </channel>
</rss>`;
      const folder = path.join(directory, base);
      mkdirSync(folder, {recursive: true});
      writeFileSync(path.join(folder, 'rss.xml'), xml);
      const atomEntries = Array.from({length: 21}, (_, index) => `<entry><id>urn:post:${index + 1}</id></entry>`).join('');
      writeFileSync(path.join(folder, 'atom.xml'), `<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom">${atomEntries}</feed>`);
      maps[locale].fixture = {xml, header, items};
    }
    assert.equal(writeSplitFeeds(directory, maps), 6);
    for (const locale of ['en', 'zh']) {
      const {xml, header, items} = maps[locale].fixture;
      const folder = path.join(directory, blogPath(locale));
      assert.equal(readFileSync(path.join(folder, 'rss.xml'), 'utf8'), sanitizeXml(xml));
      new SaxesParser({xmlns: true}).write(readFileSync(path.join(folder, 'rss.xml'), 'utf8')).close();
      const atom = readFileSync(path.join(folder, 'atom.xml'), 'utf8');
      assert.equal((atom.match(/<entry>/g) || []).length, 20);
      assert.ok(atom.includes('<id>urn:post:1</id>'));
      assert.ok(atom.includes('<id>urn:post:20</id>'));
      assert.ok(!atom.includes('urn:post:21'));
      new SaxesParser({xmlns: true}).write(atom).close();
      for (const category of categories) {
        const output = readFileSync(path.join(folder, `rss-${category}.xml`), 'utf8');
        assert.ok(output.startsWith(header));
        for (const [itemCategory, item] of Object.entries(items)) {
          assert.equal(output.includes(sanitizeXml(item)), itemCategory === category);
        }
        assert.ok(output.includes(`<title>Blog &amp; Notes · ${labels[locale][category]}</title>`));
        assert.ok(output.includes(`<description>An update &amp; more · ${labels[locale][category]}</description>`));
        assert.ok(output.includes(`href="https://example.test${blogPath(locale)}/rss-${category}.xml"`));
        new SaxesParser({xmlns: true}).write(output).close();
      }
    }
    const noSelfLink = maps.en.fixture.xml
      .replace(/<atom:link[^>]+\/>/, '<link>https://example.test/blog</link>')
      .replace(' xmlns:atom="http://www.w3.org/2005/Atom"', '');
    const insertedLink = splitFeed(noSelfLink, maps.en, 'en').feeds.essays;
    assert.ok(insertedLink.includes('href="https://example.test/blog/rss-essays.xml"'));
    new SaxesParser({xmlns: true}).write(insertedLink).close();
    assert.throws(() => splitFeed(maps.en.fixture.xml, new Map(), 'en'), /Unmapped RSS item/);

    const paths = Array.from({length: 21}, (_, index) => `/blog/post-${index + 1}`);
    const longMap = new Map(paths.map((itemPath, index) => [itemPath, index === 20 ? 'guides' : 'essays']));
    const longXml = `${maps.en.fixture.header}\n<rss xmlns:atom="http://www.w3.org/2005/Atom" version="2.0"><channel>` +
      `<title>Blog</title><description>Updates</description><link>https://example.test/blog</link>` +
      paths.map(itemPath => `<item><link>https://example.test${itemPath}</link><description>item</description></item>`).join('') +
      '</channel></rss>';
    const longResult = splitFeed(longXml, longMap, 'en');
    assert.equal((longResult.trimmedXml.match(/<item>/g) || []).length, 20);
    for (const itemPath of paths.slice(0, 20)) {
      assert.ok(longResult.trimmedXml.includes(`<item><link>https://example.test${itemPath}</link><description>item</description></item>`));
    }
    assert.ok(longResult.feeds.guides.includes(`<item><link>https://example.test${paths[20]}</link><description>item</description></item>`));
    assert.equal((longResult.feeds.guides.match(/<item>/g) || []).length, 1);
    assert.ok(!longResult.trimmedXml.includes(paths[20]));
    const emptyCategory = splitFeed(
      maps.en.fixture.xml.replace(/<item><link>https:\/\/example\.test\/blog\/guide-post<\/link><\/item>/, ''),
      new Map([...maps.en].filter(([itemPath]) => itemPath !== '/blog/guide-post')),
      'en',
    ).feeds.guides;
    assert.equal((emptyCategory.match(/<item>/g) || []).length, 0);
    new SaxesParser({xmlns: true}).write(emptyCategory).close();
    console.log('RSS self-test passed for all three categories in both locales, 21-item category and main-feed limits, XML/CDATA sanitization, Atom trimming, empty categories and unmapped items.');
  } finally {
    rmSync(directory, {recursive: true, force: true});
  }
}

if (process.argv.includes('--self-test')) {
  selfTest();
} else {
  const english = readPosts('en');
  const chinese = readPosts('zh');
  const maps = Object.fromEntries(['en', 'zh'].map(locale => [
    locale,
    new Map(localizedPosts(locale, english, chinese)
      .filter(({data}) => data.unlisted !== true && data.draft !== true && categories.includes(data.category))
      .map(({slug, data}) => [postPath(blogPath(locale, slug)), data.category])),
  ]));
  const count = writeSplitFeeds(path.join(root, 'build'), maps);
  console.log(`Wrote ${count} category RSS feeds.`);
}
