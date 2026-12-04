import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, isAbsolute } from 'node:path'

const requiredArtifacts = ['index.html', 'blog/index.html', 'zh/blog/index.html', 'projects/index.html', 'about/index.html', 'blog/rss.xml', 'zh/blog/rss.xml', 'img/favicon.svg', 'img/logo.svg']
const allowedKeys = new Set(['buildCommand', 'outputDirectory', 'installCommand', 'framework'])
const edgeReason = 'Vercel edge-routing/runtime directives in vercel.json cannot be verified by local docusaurus serve while Vercel Preview is SSO-protected (HTTP 302).'

export function parseConfig(value, label = 'vercel.json') {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype) throw new Error(`${label}: top-level JSON must be a plain object`)
  const extra = Object.keys(value).filter(key => !allowedKeys.has(key))
  if (extra.length) throw new Error(`${label}: unsupported key(s): ${extra.join(', ')}. ${edgeReason} Remove the directive or extend verifiable Preview coverage before adding it.`)
  if (value.framework !== 'docusaurus') throw new Error(`${label}: framework must equal "docusaurus"`)
  if (!['pnpm install', 'pnpm install --frozen-lockfile'].includes(value.installCommand)) throw new Error(`${label}: installCommand must be "pnpm install" or "pnpm install --frozen-lockfile"`)
  if (typeof value.buildCommand !== 'string' || !value.buildCommand.trim() || /[\r\n]/.test(value.buildCommand)) throw new Error(`${label}: buildCommand must be a non-empty single-line string`)
  if (typeof value.outputDirectory !== 'string' || !value.outputDirectory.trim() || isAbsolute(value.outputDirectory) || value.outputDirectory.split(/[\\/]+/).includes('..')) throw new Error(`${label}: outputDirectory must be a non-empty relative path without .. segments or a leading /`)
  const outputDirectory = value.outputDirectory.split(/[\\/]+/).filter(part => part && part !== '.').join('/')
  if (!outputDirectory) throw new Error(`${label}: outputDirectory must resolve to a directory`)
  return { buildCommand: value.buildCommand, outputDirectory }
}

export function verifyOutputDir(dir) {
  const missing = requiredArtifacts.filter(file => {
    try { const info = statSync(resolve(dir, file)); return !info.isFile() || info.size === 0 } catch { return true }
  })
  if (missing.length) throw new Error(`Missing or empty required site artifact(s) in ${dir}: ${missing.join(', ')}`)
  return true
}

function readConfig(file) { return parseConfig(JSON.parse(readFileSync(file, 'utf8')), file) }
function expectFailure(label, fn, includes) {
  try { fn() } catch (error) { if (!error.message.includes(includes)) throw new Error(`${label}: unexpected error: ${error.message}`); return }
  throw new Error(`${label}: expected failure`)
}

function selfTest() {
  const temp = mkdtempSync(resolve(tmpdir(), 'duhem-vercel-config-'))
  try {
    const validConfig = {
      buildCommand: 'pnpm exec docusaurus build --out-dir dist',
      outputDirectory: 'dist',
      installCommand: 'pnpm install',
      framework: 'docusaurus',
    }
    const resolved = parseConfig(validConfig)
    if (resolved.buildCommand !== validConfig.buildCommand || resolved.outputDirectory !== 'dist') throw new Error('alternate config did not resolve')
    const dist = resolve(temp, 'dist')
    for (const artifact of requiredArtifacts) {
      const file = resolve(dist, artifact)
      mkdirSync(resolve(file, '..'), { recursive: true })
      writeFileSync(file, 'fixture')
    }
    verifyOutputDir(dist)

    const wrongConfig = parseConfig({ ...validConfig, outputDirectory: 'wrong-dir' })
    if (wrongConfig.outputDirectory !== 'wrong-dir') throw new Error('wrong output directory did not resolve')
    mkdirSync(resolve(temp, 'wrong-dir'))
    expectFailure('wrong outputDirectory artifacts', () => verifyOutputDir(resolve(temp, wrongConfig.outputDirectory)), 'Missing or empty required site artifact')

    const validBase = validConfig
    for (const [key, val] of [
      ['rewrites', [{ source: '/a', destination: '/b' }]], ['redirects', []], ['headers', []], ['routes', []],
      ['cleanUrls', true], ['trailingSlash', true], ['functions', {}], ['builds', []], ['crons', []],
      ['regions', []], ['git', {}],
    ]) expectFailure(`${key} fail-closed`, () => parseConfig({ ...validBase, [key]: val }), `${key}`)
    for (const [label, patch, expected] of [
      ['framework', { framework: 'nextjs' }, 'framework'], ['installCommand', { installCommand: 'npm install' }, 'installCommand'],
      ['empty buildCommand', { buildCommand: '' }, 'buildCommand'], ['multiline buildCommand', { buildCommand: 'pnpm build\ntrue' }, 'buildCommand'],
      ['path traversal', { outputDirectory: '../build' }, 'outputDirectory'], ['absolute outputDirectory', { outputDirectory: '/tmp' }, 'outputDirectory'],
    ]) expectFailure(label, () => parseConfig({ ...validBase, ...patch }), expected)
  } finally { rmSync(temp, { recursive: true, force: true }) }
  console.log('PASS check-vercel-config: alternate config, artifact directory, unsupported directives, and invalid values')
}

const args = process.argv.slice(2)
const arg = name => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1] }
try {
  if (args.includes('--self-test')) selfTest()
  else if (args.includes('--verify-output-dir')) verifyOutputDir(arg('--verify-output-dir'))
  else {
    const config = readConfig(arg('--file') ?? 'vercel.json')
    if (args.includes('--print-output-dir')) console.log(config.outputDirectory)
    else if (args.includes('--github-output')) {
      if (!process.env.GITHUB_OUTPUT) throw new Error('GITHUB_OUTPUT is required for --github-output')
      appendFileSync(process.env.GITHUB_OUTPUT, `build_command=${config.buildCommand}\noutput_directory=${config.outputDirectory}\n`)
      console.log(`Validated vercel.json: buildCommand=${config.buildCommand}; outputDirectory=${config.outputDirectory}`)
    } else console.log(`Validated vercel.json: buildCommand=${config.buildCommand}; outputDirectory=${config.outputDirectory}`)
  }
} catch (error) { console.error(error.message); process.exitCode = 1 }
