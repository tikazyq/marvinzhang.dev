import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {SaxesParser} from 'saxes';
import blog from './blog-audience.js';

const {audiences, blogPath, localizedPosts, readPosts, root} = blog;
const labels = {
  en: {general: 'General', technical: 'Technical'},
  zh: {general: '通俗', technical: '技术'},
};

function escapeXml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

function postPath(value) {
  const {pathname} = new URL(value, 'https://example.invalid');
  return decodeURIComponent(pathname).replace(/\/+$/, '');
}

// Parse XML for element boundaries and use offsets to preserve the original
// bytes of each retained item, including any markup inside its CDATA.
function splitFeed(xml, audienceByPath, locale) {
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
      let audience;
      for (const identifier of identifiers) {
        audience = audienceByPath.get(postPath(identifier));
        if (audience) break;
      }
      if (!audience) throw new Error(`Unmapped RSS item: ${identifiers.join(' / ') || '(no link or GUID)'}`);
      items.push({start, end, audience});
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

  return Object.fromEntries(audiences.map(audience => {
    const label = labels[locale][audience];
    const selfLink = self
      ? {
          start: self.start,
          end: self.end,
          value: xml.slice(self.start, self.end).replace(/(\shref\s*=\s*)(["'])(.*?)\2/s,
            (_, attribute, quote) => {
              const href = self.href.replace(/rss\.xml(?=$|[?#])/, `rss-${audience}.xml`);
              if (href === self.href) throw new Error(`Unexpected RSS self link: ${self.href}`);
              return `${attribute}${quote}${escapeXml(href)}${quote}`;
            }),
        }
      : {
          // Docusaurus 3.8.1 emits the channel URL but no RSS self link.
          start: description.end,
          end: description.end,
          value: '\n    <atom:link xmlns:atom="http://www.w3.org/2005/Atom" ' +
            `href="${escapeXml(new URL(`rss-${audience}.xml`, channelLink.text.trim().replace(/\/?$/, '/')).href)}" ` +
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
      ...items.filter(item => item.audience !== audience).map(item => ({...item, value: ''})),
    ];
    let output = xml;
    for (const {start, end, value} of edits.sort((a, b) => b.start - a.start)) {
      output = output.slice(0, start) + value + output.slice(end);
    }
    return [audience, output];
  }));
}

function writeSplitFeeds(build, maps) {
  const outputs = [];
  for (const locale of ['en', 'zh']) {
    const directory = path.join(build, blogPath(locale));
    const source = path.join(directory, 'rss.xml');
    if (locale === 'zh' && !existsSync(source)) continue;
    const xml = readFileSync(source, 'utf8');
    for (const [audience, content] of Object.entries(splitFeed(xml, maps[locale], locale))) {
      outputs.push([path.join(directory, `rss-${audience}.xml`), content]);
    }
  }
  for (const [file, content] of outputs) writeFileSync(file, content);
  return outputs.length;
}

function selfTest() {
  const directory = mkdtempSync(path.join(tmpdir(), 'blog-rss-'));
  const maps = {};
  try {
    assert.throws(() => writeSplitFeeds(directory, maps), {code: 'ENOENT'});
    for (const locale of ['en', 'zh']) {
      const base = blogPath(locale);
      const generalPath = `${base}/2026/10/22/${locale === 'zh' ? '通俗文章' : 'general-post'}`;
      const technicalPath = `${base}/${locale === 'zh' ? '技术文章' : 'nested/technical-post'}`;
      maps[locale] = new Map([[generalPath, 'general'], [technicalPath, 'technical']]);
      const url = slug => `https://example.test${encodeURI(slug)}`;
      const generalItem = `<item><link>${url(generalPath)}/</link><description><![CDATA[😀 <item> & </item>]]></description></item>`;
      const technicalItem = `<item><link>${url('/unknown')}</link><guid>${url(technicalPath)}</guid></item>`;
      const header = '<?xml version="1.0"?>\n<?xml-stylesheet type="text/xsl" href="/rss.xsl"?>';
      const xml = `${header}
<rss xmlns:atom="http://www.w3.org/2005/Atom" version="2.0">
  <channel>
    <title>Blog &amp; Notes</title>
    <description><![CDATA[An update & more]]></description>
    <atom:link href="${url(base)}/rss.xml" rel="self" type="application/rss+xml"/>
    ${generalItem}
    ${technicalItem}
  </channel>
</rss>`;
      const folder = path.join(directory, base);
      mkdirSync(folder, {recursive: true});
      writeFileSync(path.join(folder, 'rss.xml'), xml);
      maps[locale].fixture = {xml, header, generalItem, technicalItem};
    }
    assert.equal(writeSplitFeeds(directory, maps), 4);
    for (const locale of ['en', 'zh']) {
      const {xml, header, generalItem, technicalItem} = maps[locale].fixture;
      const folder = path.join(directory, blogPath(locale));
      assert.equal(readFileSync(path.join(folder, 'rss.xml'), 'utf8'), xml);
      for (const [audience, retained, removed] of [
        ['general', generalItem, technicalItem],
        ['technical', technicalItem, generalItem],
      ]) {
        const output = readFileSync(path.join(folder, `rss-${audience}.xml`), 'utf8');
        assert.ok(output.startsWith(header) && output.includes(retained) && !output.includes(removed));
        assert.ok(output.includes(`<title>Blog &amp; Notes · ${labels[locale][audience]}</title>`));
        assert.ok(output.includes(`<description>An update &amp; more · ${labels[locale][audience]}</description>`));
        assert.ok(output.includes(`href="https://example.test${blogPath(locale)}/rss-${audience}.xml"`));
        new SaxesParser({xmlns: true}).write(output).close();
      }
    }
    const noSelfLink = maps.en.fixture.xml
      .replace(/<atom:link[^>]+\/>/, '<link>https://example.test/blog</link>')
      .replace(' xmlns:atom="http://www.w3.org/2005/Atom"', '');
    const insertedLink = splitFeed(noSelfLink, maps.en, 'en').general;
    assert.ok(insertedLink.includes('href="https://example.test/blog/rss-general.xml"'));
    new SaxesParser({xmlns: true}).write(insertedLink).close();
    assert.throws(() => splitFeed(maps.en.fixture.xml, new Map(), 'en'), /Unmapped RSS item/);
    console.log('RSS self-test passed for both locales, original feed bytes, XML/CDATA and unmapped items.');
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
      .filter(({data}) => data.unlisted !== true && data.draft !== true && audiences.includes(data.audience))
      .map(({slug, data}) => [postPath(blogPath(locale, slug)), data.audience])),
  ]));
  const count = writeSplitFeeds(path.join(root, 'build'), maps);
  console.log(`Wrote ${count} audience RSS feeds.`);
}
