import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

export function evaluateDeployments(deployments, statusesById, sha) {
  for (const deployment of deployments) {
    if (deployment.creator?.login !== 'vercel[bot]' || deployment.sha !== sha || deployment.environment !== 'Preview') continue
    const statuses = statusesById.get(String(deployment.id)) ?? []
    const status = statuses[0]
    if (!status) continue
    const record = { repo: '', sha, deployment_id: deployment.id, creator: deployment.creator.login, environment: deployment.environment, state: status.state, environment_url: status.environment_url ?? null, target_url: status.target_url ?? null, created_at: deployment.created_at, verified_at: new Date().toISOString() }
    if (['failure', 'error'].includes(status.state)) return { kind: 'failure', record, reason: `Vercel Preview deployment ${deployment.id} ended in ${status.state}` }
    if (status.state === 'success') {
      try {
        const url = new URL(status.environment_url)
        if (url.protocol !== 'https:') throw new Error()
      } catch { return { kind: 'failure', record, reason: `Vercel Preview deployment ${deployment.id} succeeded without a valid https:// environment_url` } }
      return { kind: 'success', record }
    }
  }
  return { kind: 'pending' }
}

function selfTest() {
  const deploy = { id: 1, creator: { login: 'vercel[bot]' }, sha: 'abc', environment: 'Preview', created_at: 'now' }
  const evaluate = (d, status, sha = 'abc') => evaluateDeployments(d, new Map(status ? [[String(d[0]?.id), [status]]] : []), sha)
  if (evaluate([deploy], { state: 'success', environment_url: 'https://example.vercel.app' }).kind !== 'success') throw new Error('matching vercel[bot] deployment should pass')
  if (evaluate([{ ...deploy, sha: 'other' }], { state: 'success', environment_url: 'https://example.vercel.app' }).kind !== 'pending') throw new Error('wrong SHA should be ignored')
  for (const state of ['failure', 'error']) if (evaluate([deploy], { state }).kind !== 'failure') throw new Error(`${state} should fail closed`)
  if (evaluate([deploy], { state: 'success', environment_url: 'http://example.vercel.app' }).kind !== 'failure') throw new Error('non-https environment_url should fail closed')
  if (evaluate([{ ...deploy, creator: { login: 'someone-else' } }], { state: 'success', environment_url: 'https://example.vercel.app' }).kind !== 'pending') throw new Error('non-Vercel deployment should be ignored')
  console.log('PASS verify-vercel-preview: matching deployment, SHA filtering, terminal failures, and HTTPS URL')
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
