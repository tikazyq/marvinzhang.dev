#!/usr/bin/env node
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const VIEWPORT = { width: 390, height: 844 }
const SITE_ORIGIN = 'https://www.marvinzhang.dev'
const STATIC_ROOT = fileURLToPath(new URL('../../static', import.meta.url))
const FIXTURES = [
  ['valid.html', []],
  ['table.html', ['table']],
  ['small-text.html', ['font-size']],
  ['columns.html', ['multi-column']],
  ['inline-grid.html', ['multi-column']],
  ['flex-row.html', ['multi-column']],
  ['inline-flex-row.html', ['multi-column']],
  ['column-count.html', ['multi-column']],
  ['column-width.html', ['multi-column']],
  ['css-table.html', ['multi-column']],
  ['css-table-cell.html', ['multi-column']],
  ['float.html', ['multi-column']],
  ['overflow.html', ['horizontal-overflow']],
  ['figure-overflow.html', ['figure-overflow']],
  ['contrast.html', ['contrast']],
  ['opaque-light-card.html', ['opaque-light-background']],
  ['light-on-light.html', ['contrast']],
  ['dark-on-dark.html', ['contrast']],
  ['stacked-backgrounds.html', ['contrast']],
  ['translucent-ink.html', ['contrast']],
  ['contrast-and-size.html', ['contrast', 'font-size']],
]

async function inspect(browser, html, label) {
  // WeChat strips the export page's dark media rules during paste.
  const page = await browser.newPage({ viewport: VIEWPORT, colorScheme: 'light', serviceWorkers: 'block' })
  const exportUrl = `${SITE_ORIGIN}/wechat/${encodeURIComponent(path.basename(label))}`
  const assetErrors = new Map()
  try {
    await page.route('**/*', async route => {
      const url = new URL(route.request().url())
      if (url.origin !== SITE_ORIGIN) return route.abort()
      if (url.href === exportUrl && route.request().isNavigationRequest()) {
        return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
      }

      try {
        const asset = path.resolve(STATIC_ROOT, `.${decodeURIComponent(url.pathname)}`)
        if (!asset.startsWith(STATIC_ROOT + path.sep)) throw new Error('path outside static/')
        await route.fulfill({ path: asset })
      } catch {
        assetErrors.set(url.pathname, { code: 'local-asset', message: `could not serve static${url.pathname}` })
        await route.abort()
      }
    })
    await page.goto(exportUrl, { waitUntil: 'load' })
    const errors = await page.evaluate(({ width }) => {
      const errors = new Map()
      const report = (code, message) => {
        if (!errors.has(code)) errors.set(code, { code, message })
      }

      const article = document.querySelector('#wx-article')
      if (!article) return [{ code: 'missing-article', message: 'missing #wx-article' }]
      const bodySize = parseFloat(getComputedStyle(article).fontSize)
      if (bodySize < 14) report('font-size', `article body font is ${bodySize}px; minimum is 14px`)
      for (const table of article.querySelectorAll('table')) {
        let scrollable = false
        for (let ancestor = table.parentElement; ancestor && article.contains(ancestor); ancestor = ancestor.parentElement) {
          if (['auto', 'scroll'].includes(getComputedStyle(ancestor).overflowX)) {
            scrollable = true
            break
          }
        }
        if (!scrollable) {
          report('table', '#wx-article contains a table without a horizontally scrollable ancestor')
          break
        }
      }

      for (const el of [article, ...article.querySelectorAll('*')]) {
        const style = getComputedStyle(el)
        if (style.display === 'none' || el.closest('table')) continue

        const columns = style.gridTemplateColumns.replace(/\[[^\]]*\]/g, '').trim().split(/\s+/)
        const columnGap = style.columnGap === 'normal' ? parseFloat(style.fontSize) : parseFloat(style.columnGap)
        const contentWidth = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
        const twoColumnsFit = style.columnCount === 'auto' && style.columnWidth !== 'auto' &&
          contentWidth >= 2 * parseFloat(style.columnWidth) + columnGap
        if ((['grid', 'inline-grid'].includes(style.display) && columns.length > 1) ||
            (['flex', 'inline-flex'].includes(style.display) && style.flexDirection.startsWith('row')) ||
            Number(style.columnCount) > 1 || twoColumnsFit ||
            ['table', 'inline-table', 'table-cell'].includes(style.display) ||
            ['left', 'right'].includes(style.cssFloat)) {
          report('multi-column', `multi-column layout at ${el.tagName.toLowerCase()}`)
          break
        }
      }

      const colorSample = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
      const parseColor = value => {
        if (value.startsWith('rgb(') || value.startsWith('rgba(')) {
          const [r, g, b, alpha = 1] = value.slice(value.indexOf('(') + 1, -1).split(',').map(Number)
          return [r, g, b, alpha]
        }
        // Chromium keeps modern CSS color functions in computed styles.
        colorSample.clearRect(0, 0, 1, 1)
        colorSample.fillStyle = value
        colorSample.fillRect(0, 0, 1, 1)
        const [r, g, b, alpha] = colorSample.getImageData(0, 0, 1, 1).data
        return [r, g, b, alpha / 255]
      }
      const composite = ([r, g, b, alpha], background) =>
        [r, g, b].map((channel, i) => channel * alpha + background[i] * (1 - alpha))
      const luminance = rgb => {
        const [r, g, b] = rgb.slice(0, 3).map(value => {
          const channel = value / 255
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
        })
        return r * 0.2126 + g * 0.7152 + b * 0.0722
      }

      const textWalker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT)
      while (textWalker.nextNode()) {
        const node = textWalker.currentNode
        if (!node.nodeValue.trim()) continue
        const parent = node.parentElement
        if (!parent) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        if (!range.getClientRects().length) continue

        const style = getComputedStyle(parent)
        if (style.visibility !== 'visible') continue
        const backgrounds = []
        let hasZeroOpacity = false
        for (let el = parent; el && article.contains(el); el = el.parentElement) {
          const ancestorStyle = getComputedStyle(el)
          if (Number(ancestorStyle.opacity) === 0) hasZeroOpacity = true
          if (ancestorStyle.display !== 'contents') backgrounds.push(parseColor(ancestorStyle.backgroundColor))
        }
        if (hasZeroOpacity) continue

        const fontSize = parseFloat(style.fontSize)
        const minimumSize = parent.closest('sup') ? 11 : (parent.closest('pre') && parent.closest('code')) ? 13 : 14
        if (fontSize < minimumSize) {
          report('font-size', `visible text is ${fontSize}px; minimum is ${minimumSize}px`)
        }

        const hasOpaqueBackground = backgrounds.some(color => color[3] === 1)
        const bg = backgrounds.reverse().reduce((under, layer) => composite(layer, under), [25, 25, 25])
        let ink = parseColor(style.color)
        // WeChat inverts the generator's neutral dark ink on content over the
        // dark canvas. Explicit opaque backgrounds keep their authored colors.
        const [r, g, b, alpha] = ink
        if (!hasOpaqueBackground && r === g && g === b && r <= 89) {
          ink = [255 - r, 255 - g, 255 - b, alpha]
        }
        const textLum = luminance(composite(ink, bg))
        const bgLum = luminance(bg)
        const contrast = (Math.max(textLum, bgLum) + 0.05) / (Math.min(textLum, bgLum) + 0.05)
        if (hasOpaqueBackground && bgLum >= 0.5 && textLum < bgLum) {
          report('opaque-light-background', 'darker text on an opaque light background')
        }
        if (contrast < 4.5) {
          report('contrast', `text contrast is ${contrast.toFixed(2)}:1; minimum is 4.5:1`)
        }
      }

      const docWidth = document.documentElement.scrollWidth
      const articleWidth = article.scrollWidth
      if (docWidth > width || articleWidth > article.clientWidth) {
        report('horizontal-overflow', `horizontal overflow at ${width}px (document ${docWidth}px, article ${articleWidth}/${article.clientWidth}px)`)
      }
      for (const figure of article.querySelectorAll('img,svg,canvas,video')) {
        const rect = figure.getBoundingClientRect()
        if (rect.width > 0 && (rect.left < 0 || rect.right > width)) {
          report('figure-overflow', `figure exceeds ${width}px viewport`)
          break
        }
      }
      return [...errors.values()]
    }, VIEWPORT)
    return [...errors, ...assetErrors.values()]
  } finally {
    await page.close()
  }
}

function describe(errors) {
  return errors.map(({ code, message }) => `[${code}] ${message}`).join('; ')
}

async function main() {
  const args = process.argv.slice(2)
  const selfTest = args.includes('--self-test')
  const files = args.filter(arg => arg !== '--self-test')
  if (!selfTest && !files.length) throw new Error('Usage: node scripts/duhem-gate/check-wechat-export.mjs --self-test | <html-file>...')

  const browser = await chromium.launch({ headless: true })
  let failed = false
  try {
    if (selfTest) {
      for (const [name, expected] of FIXTURES) {
        const html = await readFile(new URL(`fixtures/${name}`, import.meta.url), 'utf8')
        const errors = await inspect(browser, html, name)
        const actual = [...new Set(errors.map(error => error.code))].sort()
        if (actual.join(',') !== [...expected].sort().join(',')) {
          console.error(`FAIL fixture ${name}: expected ${expected.join(', ') || 'no violations'}; got ${describe(errors) || 'no violations'}`)
          failed = true
        } else {
          console.log(`PASS fixture ${name}${errors.length ? ` rejected: ${describe(errors)}` : ''}`)
        }
      }
    }
    for (const file of files) {
      const html = await readFile(file, 'utf8')
      const errors = await inspect(browser, html, file)
      if (errors.length) {
        errors.forEach(error => console.error(`FAIL ${file}: ${describe([error])}`))
        failed = true
      } else console.log(`PASS ${file} at ${VIEWPORT.width}px WeChat dark theme`)
    }
  } finally {
    await browser.close()
  }
  if (failed) process.exitCode = 1
}

main().catch(error => { console.error(error); process.exitCode = 1 })
