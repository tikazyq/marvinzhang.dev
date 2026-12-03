import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

export function evaluateDeployments(deployments, statusesById, sha) {
  const matching = deployments.filter(deployment => deployment.creator?.login === 'vercel[bot]' && deployment.sha === sha && deployment.environment === 'Preview')
  const newest = matching.reduce((latest, deployment) => {
    if (!latest) return deployment
    if (!deployment.created_at || !latest.created_at) return latest
    const createdAt = Date.parse(deployment.created_at)
    const latestCreatedAt = Date.parse(latest.created_at)
    if (createdAt > latestCreatedAt || (createdAt === latestCreatedAt && Number(deployment.id) > Number(latest.id))) return deployment
    return latest
  }, null)
  if (!newest) return { kind: 'pending' }
  const status = (statusesById.get(String(newest.id)) ?? [])[0]
  if (!status || ['pending', 'queued', 'in_progress'].includes(status.state)) return { kind: 'pending' }
  const record = { repo: '', sha, deployment_id: newest.id, creator: newest.creator.login, environment: newest.environment, state: status.state, environment_url: status.environment_url ?? null, target_url: status.target_url ?? null, created_at: newest.created_at, verified_at: new Date().toISOString() }
  if (['failure', 'error'].includes(status.state)) return { kind: 'failure', record, reason: `Vercel Preview deployment ${newest.id} ended in ${status.state}` }
  if (status.state === 'success') {
    try {
      const url = new URL(status.environment_url)
      if (url.protocol !== 'https:') throw new Error()
    } catch { return { kind: 'failure', record, reason: `Vercel Preview deployment ${newest.id} succeeded without a valid https:// environment_url` } }
    return { kind: 'success', record }
  }
  return { kind: 'pending' }
}

function selfTest() {
  const deploy = { id: 1, creator: { login: 'vercel[bot]' }, sha: 'abc', environment: 'Preview', created_at: 'now' }
  const evaluate = (d, statusesById, sha = 'abc') => evaluateDeployments(d, statusesById, sha)
  const status = (id, state, environment_url) => [String(id), [{ state, environment_url }]]
  if (evaluate([deploy], new Map([status(deploy.id, 'success', 'https://example.vercel.app')])).kind !== 'success') throw new Error('matching vercel[bot] deployment should pass')
  if (evaluate([{ ...deploy, sha: 'other' }], new Map([status(deploy.id, 'success', 'https://example.vercel.app')])).kind !== 'pending') throw new Error('wrong SHA should be ignored')
  for (const state of ['failure', 'error']) if (evaluate([deploy], new Map([status(deploy.id, state)])).kind !== 'failure') throw new Error(`${state} should fail closed`)
  if (evaluate([deploy], new Map([status(deploy.id, 'success', 'http://example.vercel.app')])).kind !== 'failure') throw new Error('non-https environment_url should fail closed')
  if (evaluate([{ ...deploy, creator: { login: 'someone-else' } }], new Map([status(deploy.id, 'success', 'https://example.vercel.app')])).kind !== 'pending') throw new Error('non-Vercel deployment should be ignored')
  const older = { ...deploy, id: 2, created_at: '2026-01-01T00:00:00Z' }
  const newer = { ...deploy, id: 3, created_at: '2026-01-02T00:00:00Z' }
  const inProgress = evaluate([newer, older], new Map([status(newer.id, 'in_progress'), status(older.id, 'success', 'https://example.vercel.app')]))
  if (inProgress.kind !== 'pending') throw new Error('newest in_progress deployment must remain pending despite older success')
  const queued = evaluate([newer, older], new Map([status(newer.id, 'queued'), status(older.id, 'failure')]))
  if (queued.kind !== 'pending') throw new Error('newest queued deployment must remain pending despite older failure')
  console.log('PASS verify-vercel-preview: newest deployment only, SHA filtering, terminal failures, and HTTPS URL')
}

const args = process.argv.slice(2)
const arg = name => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1] }
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
async function main() {
  if (args.includes('--self-test')) return selfTest()
  const repo = arg('--repo'); const sha = arg('--sha'); const out = arg('--out')
  if (!repo || !sha || !out) throw new Error('--repo, --sha, and --out are required')
  if (!process.env.GITHUB_TOKEN) throw new Error('GITHUB_TOKEN is required')
  const timeout = Number(arg('--timeout-sec') ?? 180)
  const api = `https://api.github.com/repos/${repo}`
  const headers = { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' }
  const request = async url => {
    const response = await fetch(url, { headers })
    if (!response.ok) throw new Error(`GitHub API ${response.status} for ${url}`)
    return response.json()
  }
  const started = Date.now()
  while ((Date.now() - started) / 1000 < timeout) {
    const deployments = await request(`${api}/deployments?sha=${encodeURIComponent(sha)}&environment=Preview&per_page=20`)
    const matching = deployments.filter(d => d.creator?.login === 'vercel[bot]' && d.sha === sha && d.environment === 'Preview')
    const statusesById = new Map()
    for (const d of matching) statusesById.set(String(d.id), await request(`${api}/deployments/${d.id}/statuses?per_page=20`))
    const result = evaluateDeployments(matching, statusesById, sha)
    if (result.kind !== 'pending') {
      result.record.repo = repo
      mkdirSync(dirname(out), { recursive: true })
      writeFileSync(out, `${JSON.stringify(result.record, null, 2)}\n`)
      if (result.kind === 'failure') throw new Error(result.reason)
      console.log(`Verified Vercel Preview deployment ${result.record.deployment_id}: ${result.record.environment_url}`)
      return
    }
    await sleep(10_000)
  }
  throw new Error(`Timed out after ${timeout}s waiting for successful Vercel Preview deployment for ${sha}`)
}
main().catch(error => { console.error(error.message); process.exitCode = 1 })
