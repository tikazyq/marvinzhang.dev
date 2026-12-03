#!/usr/bin/env node
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'

const [verdictPath, bundleDir, outputDir, exitCodeText] = process.argv.slice(2)
assert.ok(verdictPath && bundleDir && outputDir, 'usage: validate-duhem-evidence.mjs verdict.json exported-bundle output-dir [exit-code]')
const expected = ['en-blog-desktop', 'zh-blog-mobile', 'root-and-pages-routing', 'static-deploy-assets-and-feeds']
const verdict = JSON.parse(await readFile(verdictPath, 'utf8'))
assert.equal(Number(exitCodeText ?? 0), 0, 'Duhem failed')
assert.equal(verdict.schema_version, '2')
assert.match(verdict.run_id ?? '', /^[0-9A-HJKMNP-TV-Z]{26}$/)
assert.equal(verdict.verdict, 'pass')
assert.equal(verdict.totals?.failed, 0)
assert.equal(verdict.totals?.inconclusive, 0)
assert.equal(verdict.totals?.total, 4)
assert.equal(verdict.totals?.passed, 4)
for (const field of ['authored', 'selected', 'executed']) {
  assert.equal(verdict.claim_scope?.checks?.[field], 4)
}

const events = (await readFile(path.join(bundleDir, 'events.jsonl'), 'utf8'))
  .trimEnd().split('\n').map(line => JSON.parse(line))
const finished = new Set()
const screenshots = new Map()
let previousSeq = -1
let prevTsMs = -Infinity
let active
let starts = new Set()
for (const event of events) {
  assert.equal(typeof event.kind, 'string')
  assert.ok(Number.isInteger(event.seq) && event.seq > previousSeq, 'invalid/non-monotonic Duhem event seq')
  previousSeq = event.seq
  assert.match(event.ts ?? '', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/, 'invalid v0.9.7 event timestamp')
  const tsMs = Date.parse(event.ts)
  assert.ok(Number.isFinite(tsMs) && tsMs >= prevTsMs, 'invalid/non-monotonic Duhem event timestamp')
  prevTsMs = tsMs
  if (event.kind === 'step_started') {
    assert.ok(expected.includes(event.check_id) && !finished.has(event.check_id))
    assert.ok(active === undefined || active === event.check_id, 'interleaved checks')
    active = event.check_id
    assert.ok(Number.isInteger(event.step_index))
    starts.add(event.step_index)
  } else if (event.kind === 'step_observation') {
    assert.ok(active && starts.has(event.step_index), 'observation without enclosing step_started')
    if (['capture/step-screenshot', 'capture/screenshot'].includes(event.output_name)) {
      assert.match(event.blob_sha256 ?? '', /^[a-f0-9]{64}$/)
      screenshots.set(active, event.blob_sha256)
    }
  } else if (event.kind === 'check_finished') {
    assert.equal(event.check_id, active)
    assert.ok(!finished.has(active))
    assert.equal(event.verdict, 'pass')
    finished.add(active)
    active = undefined
    starts = new Set()
  }
}
assert.equal(active, undefined)
assert.deepEqual([...finished].sort(), [...expected].sort())

const screenshotDir = path.join(outputDir, 'screenshots')
await mkdir(screenshotDir, { recursive: true })
const screenshotHashes = {}
for (const id of expected) {
  const hash = screenshots.get(id)
  assert.match(hash ?? '', /^[a-f0-9]{64}$/)
  const file = path.join(bundleDir, 'artifacts', hash)
  const info = await stat(file)
  assert.ok(info.isFile() && info.size > 0, `${id}: missing screenshot`)
  const bytes = await readFile(file)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), hash, `${id}: screenshot hash mismatch`)
  assert.ok(bytes.length > 24 && bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')), `${id}: screenshot is not PNG`)
  await writeFile(path.join(screenshotDir, `${id}.png`), bytes)
  screenshotHashes[`${id}.png`] = hash
}
await writeFile(path.join(outputDir, 'gate-summary.json'), JSON.stringify({
  run_id: verdict.run_id,
  verdict: 'pass',
  checks: expected,
  screenshots: screenshotHashes,
}, null, 2) + '\n')
console.log(`PASS ${expected.length}/4 checks; screenshots=${Object.keys(screenshotHashes).length}`)
