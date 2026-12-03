#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
const allow = [/^blog\//, /^i18n\/zh\/docusaurus-plugin-content-blog\//, /^drafts\//, /^static\/img\/blog\//, /^static\/wechat\//, /^static\/x\//, /^docs\//, /^templates\//, /^\.(agents|claude|skills|vscode)\//, /^(AGENTS\.md|README\.md|skills-lock\.json)$/, /^scripts\/(validate-.*\.js|.*-baseline\.json|wechat.*\.js|medium.*\.js|x-article\.js|drafts\/.*)$/, /^\.github\/workflows\/validate-zh-formatting\.yml$/]
function classify(files, allowEmpty = false) { if (!files.length) return { required: !allowEmpty, reason: allowEmpty ? 'empty-allowed' : 'empty-fail-closed', triggering: [] }; const triggering = files.filter(f => !allow.some(p => p.test(f))); return { required: triggering.length > 0, reason: triggering.length ? 'site-surface-changed' : 'content-only', triggering } }
function check(files, expected) { if (classify(files).required !== expected) throw new Error(`classification mismatch: ${files.join(', ')}`) }
const args = process.argv.slice(2)
if (args.includes('--self-test')) {
  for (const f of ['blog/post.mdx','i18n/zh/docusaurus-plugin-content-blog/a.md','static/img/blog/a.png','drafts/a/outline.md','scripts/validate-foo.js','AGENTS.md']) check([f],false)
  for (const f of ['docusaurus.config.ts','vercel.json','src/pages/projects.tsx','src/css/custom.css','i18n/zh/code.json','i18n/zh/docusaurus-theme-classic/navbar.json','static/img/logo.svg','static/_redirects','package.json','.github/workflows/duhem-site-gate.yml','qa/marvinzhang-site-gate.vd.yml','scripts/duhem-gate/run-duhem-gate.sh','middleware.ts']) check([f],true)
  check(['blog/post.mdx','src/css/custom.css'],true)
  if (!classify([]).required || classify([],true).required) throw Error('empty input must fail closed unless --allow-empty')
  console.log('PASS classify-paths: content-only, site-surface, mixed, and empty cases')
} else {
  const value = k => { const i=args.indexOf(k); return i<0 ? undefined : args[i+1] }, event=value('--event'); let result
  if (event==='workflow_dispatch') result={required:true,reason:'workflow_dispatch',triggering:[]}
  else if (event==='pull_request') try { let base='HEAD^1'; try {execFileSync('git',['rev-parse','--verify',base],{stdio:'ignore'})} catch {base=value('--base-sha');if(!base)throw Error('HEAD^1 missing and --base-sha not provided')} const files=execFileSync('git',['diff','--name-only','-z',base,'HEAD'],{encoding:'buffer'}).toString().split('\0').filter(Boolean);if(!files.length)throw Error('diff returned no changed paths');result=classify(files) } catch(e) {result={required:true,reason:`diff-unavailable: ${e.message}`,triggering:[]}}
  else result={required:true,reason:`unknown-event:${event??'missing'}`,triggering:[]}
  if(process.env.GITHUB_OUTPUT)appendFileSync(process.env.GITHUB_OUTPUT,`gate_required=${result.required}\nreason=${result.reason}\n`)
  console.log(`gate_required=${result.required} reason=${result.reason}`);if(result.triggering?.length)console.log(`Triggering paths (first 20):\n${result.triggering.slice(0,20).map(x=>`- ${x}`).join('\n')}`)
}
