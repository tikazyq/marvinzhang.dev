#!/usr/bin/env node
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from 'playwright'

const VIEWPORT = { width: 390, height: 844 }
const FIXTURES = [
  ['valid.html', true],
  ['table.html', false],
  ['small-text.html', false],
  ['columns.html', false],
  ['overflow.html', false],
  ['contrast.html', false],
]

async function inspect(browser, html, label) {
  const page = await browser.newPage({ viewport: VIEWPORT, colorScheme: 'dark' })
  try {
    await page.setContent(html, { waitUntil: 'load' })
    await page.addStyleTag({ content: 'html, body { background-color: #191919 !important; color-scheme: dark !important; }' })
    return await page.evaluate(({ label }) => {
      const errors = []
      const article = document.querySelector('#wx-article')
      if (!article) return [`${label}: missing #wx-article`]
      const bodySize = parseFloat(getComputedStyle(article).fontSize)
      if (bodySize < 16) errors.push(`${label}: article body font is ${bodySize}px; minimum is 16px`)
      if (article.querySelector('table')) errors.push(`${label}: #wx-article contains a table`)

      for (const el of [article, ...article.querySelectorAll('*')]) {
        const style = getComputedStyle(el)
        const cols = style.gridTemplateColumns.trim().split(/\s+/).filter(Boolean)
        if ((style.display === 'grid' && cols.length > 1) ||
            (style.display === 'flex' && style.flexDirection.startsWith('row')) ||
            (style.columnCount !== 'auto' && Number(style.columnCount) > 1)) {
          errors.push(`${label}: multi-column layout at ${el.tagName.toLowerCase()}`)
          break
        }
      }

      const visible = el => {
        for (let current = el; current && article.contains(current); current = current.parentElement) {
          const style = getComputedStyle(current)
          if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false
        }
        return true
      }
      const textWalker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT)
      while (textWalker.nextNode()) {
        const node = textWalker.currentNode
        if (!node.nodeValue.trim()) continue
        const parent = node.parentElement
        if (!parent || !visible(parent)) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        if (!range.getClientRects().length) continue
        const fontSize = parseFloat(getComputedStyle(parent).fontSize)
        if (fontSize < bodySize || fontSize < 16) {
          errors.push(`${label}: visible text is ${fontSize}px; minimum is ${Math.max(16, bodySize)}px`)
          break
        }
        const color = getComputedStyle(parent).color.match(/[\d.]+/g)?.map(Number)
        let bg = [25, 25, 25]
        for (let ancestor = parent; ancestor && article.contains(ancestor); ancestor = ancestor.parentElement) {
          const match = getComputedStyle(ancestor).backgroundColor.match(/[\d.]+/g)?.map(Number)
          if (match?.length >= 3 && (match.length < 4 || match[3] > 0)) { bg = match; break }
        }
        if (color?.length >= 3) {
          const lum = rgb => rgb.slice(0, 3).map(v => {
            const c = v / 255
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
          }).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0)
          const contrast = (Math.max(lum(color), lum(bg)) + 0.05) / (Math.min(lum(color), lum(bg)) + 0.05)
          if (contrast < 4.5) {
            errors.push(`${label}: text contrast is ${contrast.toFixed(2)}:1; minimum is 4.5:1`)
            break
          }
        }
      }

      const docWidth = document.documentElement.scrollWidth
      const articleWidth = article.scrollWidth
      if (docWidth > 390 || articleWidth > article.clientWidth) {
        errors.push(`${label}: horizontal overflow at 390px (document ${docWidth}px, article ${articleWidth}/${article.clientWidth}px)`)
      }
      for (const figure of article.querySelectorAll('img,svg,canvas,video')) {
        if (figure.getBoundingClientRect().width > 390) {
          errors.push(`${label}: figure exceeds 390px viewport`)
          break
        }
      }
      return errors
    }, { label })
  } finally {
    await page.close()
  }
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
      for (const [name, shouldPass] of FIXTURES) {
        const html = await readFile(path.join('scripts/duhem-gate/fixtures', name), 'utf8')
        const errors = await inspect(browser, html, name)
        if ((errors.length === 0) !== shouldPass) {
          console.error(`${shouldPass ? 'FAIL' : 'FAIL fixture not rejected'} ${name}: ${errors.join('; ') || 'unexpected pass'}`)
          failed = true
        } else {
          console.log(`PASS fixture ${name}${errors.length ? ` rejected: ${errors[0]}` : ''}`)
        }
      }
    }
    for (const file of files) {
      const html = await readFile(file, 'utf8')
      const errors = await inspect(browser, html, file)
      if (errors.length) {
        errors.forEach(error => console.error(`FAIL ${error}`))
        failed = true
      } else console.log(`PASS ${file} at 390px dark theme`)
    }
  } finally {
    await browser.close()
  }
  if (failed) process.exitCode = 1
}

main().catch(error => { console.error(error); process.exitCode = 1 })
