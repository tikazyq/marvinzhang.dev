#!/usr/bin/env bash
set -euo pipefail
root=$(git rev-parse --show-toplevel); cd "$root"
: "${DUHEM_BIN:?DUHEM_BIN must point to pinned duhem v0.9.7}"
: "${DUHEM_SIDECAR_DIR:?DUHEM_SIDECAR_DIR must be set}"
EVIDENCE_DIR=${EVIDENCE_DIR:-duhem-site-evidence}; SCENARIO_FILE=${SCENARIO_FILE:-qa/marvinzhang-site-gate.vd.yml}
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
run_validation() {
  local validation_status=0
  run_id=$(node -p 'JSON.parse(require("fs").readFileSync(process.argv[1])).run_id' "$EVIDENCE_DIR/verdict.json" 2>/dev/null || true)
  if [[ $status -ne 0 ]]; then validation_status=$status
  elif [[ ! $run_id =~ ^[0-9A-HJKMNP-TV-Z]{26}$ ]]; then validation_status=1
  else
    "$DUHEM_BIN" export "$run_id" --db "$work/duhem.db" --out "$work/export" || validation_status=$?
    if [[ $validation_status -eq 0 ]]; then
      cp "$work/export/events.jsonl" "$EVIDENCE_DIR/events.jsonl"
      node scripts/duhem-gate/validate-duhem-evidence.mjs "$EVIDENCE_DIR/verdict.json" "$work/export" "$EVIDENCE_DIR" "$status" || validation_status=$?
    fi
  fi
  if [[ $validation_status -ne 0 ]]; then
    echo 'Duhem site gate diagnostics:' >&2
    for file in "$EVIDENCE_DIR/duhem.stderr.log" "$EVIDENCE_DIR/verdict.json"; do
      echo "--- $file" >&2
      if [[ -f $file ]]; then cat "$file" >&2; else echo '(missing)' >&2; fi
    done
    return "$validation_status"
  fi
}
run_validation
verdict=pass
