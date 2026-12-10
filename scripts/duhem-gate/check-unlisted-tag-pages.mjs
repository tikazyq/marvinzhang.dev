import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative } from 'node:path'
import { parse } from 'parse5'
import blog from '../blog-category.js'

const { blogPath, localizedPosts, readPosts } = blog
const origin = 'https://marvinzhang.dev'
const siteOrigins = new Set([origin, 'https://www.marvinzhang.dev'])
const locales = ['en', 'zh']
const normalizePath = pathname => pathname.replace(/\/+$/, '')

function unlistedPermalinks(english, chinese) {
  return new Map(locales.flatMap(locale => localizedPosts(locale, english, chinese)
    .filter(({ data }) => data.unlisted === true && data.draft !== true)
    .map(({ file, slug }) => [normalizePath(new URL(blogPath(locale, slug), origin).pathname), file])))
}

function* elements(node, tagName) {
  for (const child of node.childNodes ?? []) {
    if (child.tagName === tagName) yield child
    yield* elements(child, tagName)
  }
}

function textContent(node) {
  return node.nodeName === '#text' ? node.value : (node.childNodes ?? []).map(textContent).join('')
}

function scanTagPages(output, unlisted) {
  const leaks = []
  let pages = 0
  for (const locale of locales) {
    const directory = join(output, blogPath(locale, 'tags'))
    if (!existsSync(directory)) continue
    // Individual tag routes can be built even if the tag index omits them.
    const files = readdirSync(directory, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile() && entry.name.endsWith('.html'))
      .map(entry => join(entry.parentPath, entry.name))
      .sort()
    for (const file of files) {
      pages++
      const route = '/' + relative(output, file).replace(/\/index\.html$/, '/').replace(/\.html$/, '')
      const page = new URL(route, origin)
      const document = parse(readFileSync(file, 'utf8'))
      for (const article of elements(document, 'article')) {
        const header = article.childNodes.find(node => node.tagName === 'header')
        const heading = header?.childNodes.find(node => node.tagName === 'h2')
        if (!heading) continue
        for (const link of elements(heading, 'a')) {
          const href = link.attrs.find(attribute => attribute.name === 'href')?.value
          if (!href) continue
          const target = new URL(href, page)
          const permalink = normalizePath(target.pathname)
          if (siteOrigins.has(target.origin) && unlisted.has(permalink)) {
            leaks.push({ route: normalizePath(page.pathname), permalink, headline: textContent(link).trim(), source: unlisted.get(permalink) })
          }
        }
      }
    }
  }
  return { pages, leaks }
}

function selfTest() {
  const output = mkdtempSync(join(tmpdir(), 'unlisted-tag-pages-'))
  const writePage = (file, html) => {
    const destination = join(output, file)
    mkdirSync(dirname(destination), { recursive: true })
    writeFileSync(destination, html)
  }
  const filename = '2026-12-08-direct.mdx'
  const english = [
    { filename, file: 'en/direct.mdx', slug: 'direct', data: { unlisted: true } },
    { filename: 'listed.mdx', slug: 'listed', data: { unlisted: false } },
  ]
  const chinese = [{ filename, file: 'zh/direct.mdx', slug: 'translated', data: { unlisted: true } }]
  const unlisted = unlistedPermalinks(english, chinese)
  const card = (href, title) => `<article><header><h2><a href="${href}">${title}</a></h2></header></article>`
  try {
    for (const locale of locales) {
      const base = blogPath(locale)
      writePage(`${base}/tags/index.html`, '<main><a href="listed">Listed tag</a></main>')
      writePage(`${base}/tags/listed/index.html`, card(`${base}/listed`, 'Listed post'))
    }
    writePage('blog/direct/index.html', '<article><header><h1>Direct post</h1></header></article>')
    writePage('zh/blog/translated/index.html', '<article><header><h1>中文标题</h1></header></article>')
    assert.deepEqual(scanTagPages(output, unlisted), { pages: 4, leaks: [] })

    // Neither tag index links to the orphan tag. Robots metadata does not hide its article cards.
    writePage('blog/tags/orphan/index.html', '<meta name="robots" content="noindex">' + card('/blog/direct/', 'Direct &amp; unlisted'))
    writePage('zh/blog/tags/orphan/2.html', '<meta name="robots" content="noindex">' + card('/zh/blog/translated', '中文标题'))
    assert.deepEqual(scanTagPages(output, unlisted), {
      pages: 6,
      leaks: [
        { route: '/blog/tags/orphan', permalink: '/blog/direct', headline: 'Direct & unlisted', source: 'en/direct.mdx' },
        { route: '/zh/blog/tags/orphan/2', permalink: '/zh/blog/translated', headline: '中文标题', source: 'zh/direct.mdx' },
      ],
    })
  } finally {
    rmSync(output, { recursive: true, force: true })
  }
  console.log('PASS unlisted tag page fixtures for both locales, orphan routes, pagination, listed cards, and direct permalinks')
}

const [output] = process.argv.slice(2)
if (output === '--self-test') {
  selfTest()
} else {
  if (!output) throw new Error('Usage: node scripts/duhem-gate/check-unlisted-tag-pages.mjs <site-output-directory>')
  const unlisted = unlistedPermalinks(readPosts('en'), readPosts('zh'))
  const { pages, leaks } = scanTagPages(output, unlisted)
  if (leaks.length) {
    console.error(`FAIL unlisted tag pages: ${leaks.length} unlisted article card(s) across ${pages} scanned pages`)
    for (const { route, permalink, headline, source } of leaks) {
      console.error(`${route} renders ${JSON.stringify(headline)} linking to ${permalink} (${relative(process.cwd(), source)})`)
    }
    process.exitCode = 1
  } else {
    console.log(`PASS unlisted tag pages: ${pages} tag pages checked against ${unlisted.size} unlisted permalinks`)
  }
}
