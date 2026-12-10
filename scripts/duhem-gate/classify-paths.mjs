#!/usr/bin/env node
import { appendFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const allow = [
  /^blog\//,
  /^i18n\/zh\/docusaurus-plugin-content-blog\//,
  /^drafts\//,
  /^static\/img\/blog\//,
  /^static\/wechat\//,
  /^static\/x\//,
  /^docs\//,
  /^templates\//,
  /^\.(agents|claude|skills|vscode)\//,
  /^(AGENTS\.md|README\.md|skills-lock\.json)$/,
  /^scripts\/(validate-.*\.js|.*-baseline\.json|wechat.*\.js|medium.*\.js|x-article\.js|drafts\/.*)$/,
  /^\.github\/workflows\/validate-zh-formatting\.yml$/,
]

const exportTool = /^scripts\/(wechat|generate-wechat-html|screenshot-jsx-components|x-article|export-edition|verify-export-images|test-export-images)\.js$/
const tagPageInput = /^(blog|i18n\/zh\/docusaurus-plugin-content-blog)\/(.+\.mdx?|tags\.ya?ml)$/
const fullGate = { required: true, exportRequired: true, tagsRequired: true }

function classify(files) {
  if (!files.length) return { ...fullGate, reason: 'empty-fail-closed', triggering: [] }
  const triggering = files.filter(file => !allow.some(pattern => pattern.test(file)))
  return {
    required: triggering.length > 0,
    exportRequired: triggering.length > 0 || files.some(file => exportTool.test(file) || /^static\/wechat\/.*\.html$/.test(file)),
    tagsRequired: triggering.length > 0 || files.some(file => tagPageInput.test(file)),
    reason: triggering.length ? 'site-surface-changed' : 'content-only',
    triggering,
  }
}

function check(files, expected) {
  if (classify(files).required !== expected) {
    throw new Error(`classification mismatch: ${files.join(', ')}`)
  }
}

const args = process.argv.slice(2)
if (args.includes('--self-test')) {
  for (const file of [
    'blog/post.mdx',
    'i18n/zh/docusaurus-plugin-content-blog/a.md',
    'static/img/blog/a.png',
    'drafts/a/outline.md',
    'scripts/validate-foo.js',
    'AGENTS.md',
  ]) check([file], false)
  for (const file of [
    'docusaurus.config.ts',
    'vercel.json',
    'src/pages/projects.tsx',
    'src/css/custom.css',
    'i18n/zh/code.json',
    'i18n/zh/docusaurus-theme-classic/navbar.json',
    'static/img/logo.svg',
    'static/_redirects',
    'package.json',
    '.github/workflows/duhem-site-gate.yml',
    'qa/marvinzhang-site-gate.vd.yml',
    'scripts/duhem-gate/run-duhem-gate.sh',
    'scripts/duhem-gate/check-vercel-config.mjs',
    'scripts/duhem-gate/verify-vercel-preview.mjs',
    'middleware.ts',
  ]) check([file], true)
  check(['blog/post.mdx', 'src/css/custom.css'], true)
  for (const file of ['wechat', 'generate-wechat-html', 'x-article', 'screenshot-jsx-components', 'export-edition', 'verify-export-images', 'test-export-images']) {
    if (!classify([`scripts/${file}.js`]).exportRequired) throw new Error(`export tests skipped for ${file}`)
  }
  const wechatHtml = 'static/wechat/post.html'
  check([wechatHtml], false)
  if (!classify([wechatHtml]).exportRequired) throw new Error('export tests skipped for WeChat HTML-only PR')
  if (classify(['blog/post.mdx']).exportRequired) throw new Error('export tests triggered for content-only PR')
  for (const file of ['blog/post.mdx', 'i18n/zh/docusaurus-plugin-content-blog/post/a.md', 'blog/tags.yml']) {
    const scope = classify([file])
    if (!scope.tagsRequired || scope.required || scope.exportRequired) {
      throw new Error(`expected only the tag page check for ${file}`)
    }
  }
  if (classify([wechatHtml]).tagsRequired) throw new Error('tag page check triggered for WeChat HTML-only PR')
  if (!classify(['docusaurus.config.ts']).tagsRequired) throw new Error('tag page check skipped for site changes')
  if (!classify([]).required || !classify([]).tagsRequired) throw new Error('empty input must fail closed')
  console.log('PASS classify-paths: content-only, tag inputs, WeChat HTML, site-surface, mixed, and empty cases')
} else {
  const value = name => {
    const index = args.indexOf(name)
    return index < 0 ? undefined : args[index + 1]
  }
  const event = value('--event')
  let result

  if (event === 'workflow_dispatch') {
    result = { ...fullGate, reason: 'workflow_dispatch', triggering: [] }
  } else if (event === 'pull_request') {
    try {
      const baseSha = value('--base-sha')
      let base = 'HEAD^1'
      if (baseSha) {
        try {
          execFileSync('git', ['rev-parse', '--verify', `${baseSha}^{commit}`], { stdio: 'ignore' })
        } catch {
          execFileSync('git', ['fetch', '--no-tags', '--depth=1', 'origin', baseSha], { stdio: 'inherit' })
          execFileSync('git', ['rev-parse', '--verify', `${baseSha}^{commit}`], { stdio: 'ignore' })
        }
        base = baseSha
      } else {
        execFileSync('git', ['rev-parse', '--verify', `${base}^{commit}`], { stdio: 'ignore' })
      }
      const files = execFileSync('git', ['diff', '--name-only', '--no-renames', '-z', base, 'HEAD'], {
        encoding: 'buffer',
      }).toString().split('\0').filter(Boolean)
      if (!files.length) throw new Error('diff returned no changed paths')
      result = classify(files)
    } catch (error) {
      result = { ...fullGate, reason: `diff-unavailable: ${error.message}`, triggering: [] }
    }
  } else {
    result = { ...fullGate, reason: `unknown-event:${event ?? 'missing'}`, triggering: [] }
  }

  if (process.env.GITHUB_OUTPUT) {
    const reason = result.reason.replace(/[\r\n]/g, ' ').trim()
    appendFileSync(process.env.GITHUB_OUTPUT, `gate_required=${result.required}\nexport_required=${result.exportRequired}\ntags_required=${result.tagsRequired}\nreason=${reason}\n`)
  }
  console.log(`gate_required=${result.required} export_required=${result.exportRequired} tags_required=${result.tagsRequired} reason=${result.reason}`)
  if (result.triggering?.length) {
    console.log(`Triggering paths (first 20):\n${result.triggering.slice(0, 20).map(file => `- ${file}`).join('\n')}`)
  }
}
