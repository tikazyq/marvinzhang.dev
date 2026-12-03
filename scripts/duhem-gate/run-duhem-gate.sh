#!/usr/bin/env bash
set -euo pipefail
root=$(git rev-parse --show-toplevel); cd "$root"
DUHEM_BIN=${DUHEM_BIN:-duhem}; EVIDENCE_DIR=${EVIDENCE_DIR:-duhem-site-evidence}; SCENARIO_FILE=${SCENARIO_FILE:-qa/marvinzhang-site-gate.vd.yml}
mkdir -p "$EVIDENCE_DIR"
work=$(mktemp -d); server_pid=; run_id=; verdict=fail
cleanup() { local status=$?; if [[ -n $server_pid ]]; then kill "$server_pid" 2>/dev/null || true; wait "$server_pid" 2>/dev/null || true; fi; rm -rf "$work"; printf 'duhem_run_id=%s\nduhem_verdict=%s\n' "$run_id" "$verdict" >> "${GITHUB_OUTPUT:-/dev/null}"; exit "$status"; }
trap cleanup EXIT; trap 'exit 130' INT; trap 'exit 143' TERM
for file in index.html blog/index.html zh/blog/index.html projects/index.html about/index.html blog/rss.xml zh/blog/rss.xml img/favicon.svg img/logo.svg; do [[ -s build/$file ]] || { echo "Missing build artifact: build/$file" >&2; exit 1; }; done
port=$(node -e 'const s=require("net").createServer();s.listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')
pnpm exec docusaurus serve --dir build --host 127.0.0.1 --port "$port" --no-open >"$EVIDENCE_DIR/server.log" 2>&1 & server_pid=$!
for _ in $(seq 1 60); do if curl -fsS "http://127.0.0.1:$port/blog" >/dev/null; then break; fi; sleep 1; done
curl -fsS "http://127.0.0.1:$port/blog" >/dev/null
for path in /blog/rss.xml /zh/blog/rss.xml /img/favicon.svg /img/logo.svg; do curl -fsS "http://127.0.0.1:$port$path" >/dev/null; done
status=0
"$DUHEM_BIN" run --file "$SCENARIO_FILE" --no-env-file --db "$work/duhem.db" --reporter json --capture always --inputs "base_url=http://127.0.0.1:$port" >"$EVIDENCE_DIR/verdict.json" 2>"$EVIDENCE_DIR/duhem.stderr.log" || status=$?
node --input-type=module - "$EVIDENCE_DIR/verdict.json" "$status" <<'NODE'
import fs from 'node:fs';
const v=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
if (+process.argv[3] !== 0 || v.verdict !== 'pass' || !v.run_id || v.totals?.total !== 4 || v.totals?.passed !== 4 || v.claim_scope?.checks?.authored !== 4 || v.claim_scope?.checks?.selected !== 4 || v.claim_scope?.checks?.executed !== 4) throw new Error('Duhem verdict or four-claim scope validation failed');
NODE
run_id=$(node -p 'JSON.parse(require("fs").readFileSync(process.argv[1])).run_id' "$EVIDENCE_DIR/verdict.json")
"$DUHEM_BIN" export "$run_id" --db "$work/duhem.db" --out "$work/export"
cp "$work/export/events.jsonl" "$EVIDENCE_DIR/events.jsonl"
node --input-type=module - "$work/export" "$EVIDENCE_DIR" <<'NODE'
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const [bundle,out]=process.argv.slice(2), lines=fs.readFileSync(path.join(bundle,'events.jsonl'),'utf8').trim().split('\n'); let seq=-1, active; const checks=new Set(), hashes=new Map();
for(const line of lines){const e=JSON.parse(line);if(!e.kind||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(e.ts||'')||!Number.isInteger(e.seq)||e.seq<=seq)throw Error('invalid event sequence or timestamp');seq=e.seq;if(e.kind==='step_started')active=e.check_id;if(e.kind==='step_observation'&&['capture/step-screenshot','capture/screenshot'].includes(e.output_name))hashes.set(active,e.blob_sha256);if(e.kind==='check_finished'){if(e.verdict!=='pass')throw Error(`${e.check_id}: check did not pass`);checks.add(e.check_id);active=undefined;}}
if(JSON.stringify([...checks].sort())!==JSON.stringify(['en-blog-desktop','root-and-pages-routing','static-deploy-assets-and-feeds','zh-blog-mobile']))throw Error('expected all four named checks to finish');const screenshots={};fs.mkdirSync(path.join(out,'screenshots'),{recursive:true});
for(const [id,hash] of hashes){if(!/^[a-f0-9]{64}$/.test(hash||''))continue;const b=fs.readFileSync(path.join(bundle,'artifacts',hash));if(b.length<24||b.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error(`${id}: invalid PNG`);if(crypto.createHash('sha256').update(b).digest('hex')!==hash)throw Error(`${id}: hash mismatch`);const name=`${id}.png`;fs.writeFileSync(path.join(out,'screenshots',name),b);screenshots[name]=hash;}
if(Object.keys(screenshots).length!==4)throw Error('expected four screenshots');const v=JSON.parse(fs.readFileSync(path.join(out,'verdict.json'),'utf8'));fs.writeFileSync(path.join(out,'gate-summary.json'),JSON.stringify({run_id:v.run_id,verdict:v.verdict,screenshots},null,2)+'\n');console.log(`run_id=${v.run_id} verdict=${v.verdict}`);for(const [f,h] of Object.entries(screenshots))console.log(`${f} sha256=${h}`);
NODE
verdict=pass
