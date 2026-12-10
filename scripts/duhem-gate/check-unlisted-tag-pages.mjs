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

function listedTagRoutes(directory, indexPath) {
  const routes = new Set()
  const file = join(directory, 'index.html')
  if (!existsSync(file)) return routes
  const index = new URL(`${indexPath}/`, origin)
  const document = parse(readFileSync(file, 'utf8'))
  for (const main of elements(document, 'main')) {
    for (const link of elements(main, 'a')) {
      const href = link.attrs.find(attribute => attribute.name === 'href')?.value
      if (!href) continue
      const target = new URL(href, index)
      const route = normalizePath(target.pathname)
      if (siteOrigins.has(target.origin) && route.startsWith(index.pathname)) routes.add(route)
    }
  }
  return routes
}

function scanTagPages(output, unlisted) {
  const leaks = []
  const missingCards = []
  const emptyIndexes = []
  let pages = 0
  for (const locale of locales) {
    const indexPath = blogPath(locale, 'tags')
    const directory = join(output, indexPath)
    if (!existsSync(directory)) continue
    const listed = listedTagRoutes(directory, indexPath)
    if (listed.size === 0) emptyIndexes.push(`${indexPath}/index.html`)
    // Individual tag routes can be built even if the tag index omits them.
    const files = readdirSync(directory, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile() && entry.name.endsWith('.html'))
      .map(entry => join(entry.parentPath, entry.name))
      .sort()
    for (const file of files) {
      pages++
      const page = new URL('/' + relative(output, file).replace(/\/index\.html$/, '/').replace(/\.html$/, ''), origin)
      const route = normalizePath(page.pathname)
      const document = parse(readFileSync(file, 'utf8'))
      let hasCard = false
      for (const article of elements(document, 'article')) {
        const header = article.childNodes.find(node => node.tagName === 'header')
        const heading = header?.childNodes.find(node => node.tagName === 'h2')
        if (!heading) continue
        for (const link of elements(heading, 'a')) {
          const href = link.attrs.find(attribute => attribute.name === 'href')?.value
          if (!href) continue
          hasCard = true
          const target = new URL(href, page)
          const permalink = normalizePath(target.pathname)
          if (siteOrigins.has(target.origin) && unlisted.has(permalink)) {
            leaks.push({ route, permalink, headline: textContent(link).trim(), source: unlisted.get(permalink) })
          }
        }
      }
      const tagRoute = route.replace(/\/page\/\d+$/, '')
      if (!hasCard && (listed.has(route) || listed.has(tagRoute))) missingCards.push(route)
    }
  }
  return { pages, leaks, missingCards, emptyIndexes }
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
    writePage('blog/tags/listed/page/2/index.html', card('/blog/listed', 'Listed post on page 2'))
    writePage('blog/tags/orphan/index.html', '<meta name="robots" content="noindex"><main><h1>Orphan tag</h1></main>')
    assert.deepEqual(scanTagPages(output, unlisted), { pages: 6, leaks: [], missingCards: [], emptyIndexes: [] })

    // The indexes still list these tags, but the card headings no longer match.
    const changedCard = href => `<article><header><h3><a href="${href}">Listed post</a></h3></header></article>`
    writePage('blog/tags/listed/page/2/index.html', changedCard('/blog/listed'))
    writePage('zh/blog/tags/listed/index.html', changedCard('/zh/blog/listed'))
    assert.deepEqual(scanTagPages(output, unlisted), {
      pages: 6,
      leaks: [],
      missingCards: ['/blog/tags/listed/page/2', '/zh/blog/tags/listed'],
      emptyIndexes: [],
    })
    writePage('blog/tags/listed/page/2/index.html', card('/blog/listed', 'Listed post on page 2'))
    writePage('zh/blog/tags/listed/index.html', card('/zh/blog/listed', 'Listed post'))

    // Neither tag index links to the orphan tag. Robots metadata does not hide its article cards.
    writePage('blog/tags/orphan/index.html', '<meta name="robots" content="noindex">' + card('/blog/direct/', 'Direct &amp; unlisted'))
    writePage('zh/blog/tags/orphan/2.html', '<meta name="robots" content="noindex">' + card('/zh/blog/translated', '中文标题'))
    assert.deepEqual(scanTagPages(output, unlisted), {
      pages: 7,
      leaks: [
        { route: '/blog/tags/orphan', permalink: '/blog/direct', headline: 'Direct & unlisted', source: 'en/direct.mdx' },
        { route: '/zh/blog/tags/orphan/2', permalink: '/zh/blog/translated', headline: '中文标题', source: 'zh/direct.mdx' },
      ],
      missingCards: [],
      emptyIndexes: [],
    })

    // The English index still works. The Chinese tag directory still has pages.
    const chineseIndex = 'zh/blog/tags/index.html'
    writePage(chineseIndex, '<main><a href="/zh/blog/">Blog</a></main>')
    assert.deepEqual(scanTagPages(output, unlisted).emptyIndexes, [`/${chineseIndex}`])
    rmSync(join(output, chineseIndex))
    assert.deepEqual(scanTagPages(output, unlisted).emptyIndexes, [`/${chineseIndex}`])
  } finally {
    rmSync(output, { recursive: true, force: true })
  }
  console.log('PASS unlisted tag page fixtures for both locales, orphan routes, pagination, missing listed cards, empty tag indexes, and direct permalinks')
}

const [output] = process.argv.slice(2)
if (output === '--self-test') {
  selfTest()
} else {
  if (!output) throw new Error('Usage: node scripts/duhem-gate/check-unlisted-tag-pages.mjs <site-output-directory>')
  const unlisted = unlistedPermalinks(readPosts('en'), readPosts('zh'))
  const { pages, leaks, missingCards, emptyIndexes } = scanTagPages(output, unlisted)
  if (leaks.length || missingCards.length || emptyIndexes.length) {
    console.error(`FAIL unlisted tag pages: ${leaks.length} unlisted article card(s), ${missingCards.length} listed tag page(s) without recognized article cards, and ${emptyIndexes.length} tag index(es) without listed routes across ${pages} scanned pages`)
    for (const index of emptyIndexes) console.error(`No listed tag routes found in ${index}`)
    for (const { route, permalink, headline, source } of leaks) {
      console.error(`${route} renders ${JSON.stringify(headline)} linking to ${permalink} (${relative(process.cwd(), source)})`)
    }
    for (const route of missingCards) console.error(`${route} is listed in the tag index but has no recognized article cards`)
    process.exitCode = 1
  } else {
    console.log(`PASS unlisted tag pages: ${pages} tag pages checked against ${unlisted.size} unlisted permalinks`)
  }
}
