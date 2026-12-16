---
name: quality
description: Quality validation standards and checklists for marvinzhang.dev blog articles. Covers content quality gates, technical precision rules, visual content requirements, pre-publish checklists, build/validation commands, and quality scoring. Load this skill for quality audits, pre-publish validation, or CI checks.
metadata:
  author: marvinzhang
  version: "2.0"
  tier: foundation
  platform: "Docusaurus 3.8.1"
  package-manager: "pnpm"
---

# Quality Standards

Validation gates and checklists for marvinzhang.dev articles.

## Content Quality Gates

### All Articles Must Have
- [ ] Clear main point in first paragraph
- [ ] Each paragraph focuses on one idea
- [ ] Technical terms defined at first use
- [ ] Appropriate word count for section type
- [ ] Smooth transitions between sections

### Technical Precision
- Specific numbers: "3x faster" not "significantly faster"
- Named technologies: "React 18" not "modern framework"
- Time-stamped claims: "As of 2026" or "In Python 3.12"
- Inline links: To official docs at first mention
- Source everything: Link to primary sources for claims

### Visual Content
- [ ] Cover / OG image is generated with image gen 2.5 via Magpie, not an HTML text card; the owner picked it from 2–3 candidates
- [ ] Each post's cover uses a distinct theme and palette; don't reuse an earlier post's motif
- [ ] Cover is text-free or uses a separate title overlay, with its focal subject centred for the WeChat 2.35:1 crop and blog OG image
- [ ] Cover is present under the expected `static/img/blog/<date-slug>/` path
- [ ] If Magpie or image gen 2.5 is unavailable, report the exact error; do not substitute another model
- [ ] Mermaid diagrams for processes/architectures
- [ ] Tables for comparisons (no prose lists)
- [ ] **No argument-carrying table left as a bare table** — if the prose points at
      a specific cell ("you're here", "the way out is there"), it must be a
      rendered figure, not markdown (see `foundation/formatting`)
- [ ] Code blocks ≤10 lines
- [ ] All diagrams theme-aware (explicit colors)

### Pre-publish: Listing Date
- [ ] At most one listed article has each calendar-day `date:`; listed posts use past or present dates, never future dates.
- [ ] Apply this date and filename rule to listed posts: on listing day set `date:` and the matching `YYYY-MM-DD-` filename prefix to that day when setting `unlisted: false`.
- [ ] Keep an explicit frontmatter `slug:` so the listing-day date change preserves `/blog/<slug>`, `/zh/blog/<slug>`, canonical links, and `static/img/blog/...` asset paths.
- [ ] If a listed post's fixes are not ready on its target day, slide it and subsequent queued posts forward by a day rather than listing two posts on the same date.

### Unlisted Drafts & Live Review
- Merge each readable `unlisted: true` draft into `main` for live review as soon as it is readable; do not wait for owner approval. Push revisions through normal PRs to `main`.
- Share the live `https://www.marvinzhang.dev/...` unlisted URL for owner review, never a Vercel preview link.
- Setting `unlisted: false` makes a post visible in the blog index and RSS/Atom feeds and remains an owner decision. Before asking for listing approval, complete the pre-listing checklist: figures, a Magpie cover (or owner-approved cover), EN and ZH versions, alt text, OG metadata, and green CI.

## Verification Discipline

Hard rules, each learned from a real incident (2026-07):

1. **The exit code is the only pass signal.** A generated page or artifact
   existing on disk does NOT mean the build passed — Docusaurus emits pages
   before some failures, and a stale `build/` from a previous run looks
   identical to a fresh one. Capture and check `$?` (or `echo "exit: $?"`)
   on every `pnpm build`; never infer success from `ls`.
2. **Re-verify after every edit, not just the big ones.** A one-line
   frontmatter change broke a production deploy after all "significant"
   changes had been verified. If a file changed since the last green build,
   the last green build proves nothing.
3. **YAML frontmatter quoting:** inside a double-quoted `title:`, inner
   quotation marks MUST be CJK curly quotes（""）— an ASCII `"` terminates
   the YAML string early and fails the build (locally *and* on Vercel).
   Sanity check: the title line contains exactly two ASCII double quotes.
4. **Push only what a full local build has verified.** CI is the backstop,
   not the first tester; a red Vercel deploy on a published article is a
   user-visible outage of the preview link.

## Draft Handoff Discipline

Learned from the cheap-code review round (2026-07), where a dozen one-line
Chinese naturalness edits trickled in over as many push cycles:

1. **Run the zh-voice red-line pass BEFORE presenting a ZH draft as done.**
   The checklist lives at `../writing-style/references/zh-voice.md` (relative
   to this skill) — it catches literary-metaphor translationese (承重墙／加冕／量纲／腐蚀／
   投下阴影…), English-calqued phrasing, and "would the author say this out
   loud to a colleague?" failures. Localization already mandates it; treat it
   as a hard gate, not an afterthought. When handing the draft over, list the
   lines you yourself flagged as possibly awkward so the author reviews those
   first instead of finding them one at a time.
2. **Run the AI-句式 check too, and treat a hit as a rewrite, not a swap.**
   `pnpm run validate:zh-voice` catches the drift the eye misses (em dashes went
   0 → 94 per article over eighteen months without anyone deciding to). When it
   fires, don't just delete the character: the sentence usually wants
   restructuring into the author's own connectors. Details and the replacement
   table are in `../writing-style/references/zh-voice.md` 红线三.
3. **Batch author nits, then verify once.** Collect a round of small edits and
   push them together rather than commit-build-push per nit — it cuts
   round-trips and CI/preview churn. Verification Discipline rule 2 still
   holds: run a full `pnpm build` on the batch before pushing (frontmatter and
   MDX-syntax errors don't surface in `validate:zh-bold-source` alone). Only a
   truly trivial single-token ZH prose swap with no MDX-special characters may
   rely on `validate:zh-bold-source` by itself.

## Where the ZH voice check fires (and who sees it)

A check only helps if someone reads it. The Chinese-voice check is wired at three
points, ordered by how early the agent doing the work finds out:

| 层 | 触发时机 | 谁看得见 |
| --- | --- | --- |
| **Claude Code hook** (`.claude/settings.json`, PostToolUse on Write\|Edit) | 写完那一刻 | 写文件的 agent，当场看到行号和原句，同一轮就能改 |
| **git pre-commit** (`.githooks/pre-commit`, installed by `pnpm install`) | `git commit` 时 | 跑 commit 的 agent，在 Bash 结果里看到，改完重试 |
| **CI** (`.github/workflows/validate-zh-formatting.yml`) | 推上去之后 | 盯 PR 的 agent 收到 CI 失败事件；PR 上也会留评论 |

The first tier is the one that matters most: it fires while the paragraph is still
in the agent's head. The other two exist because the first can be skipped (hooks
disabled, a different tool writing the file).

**No auto-fix, by design.** Deleting the character is not the fix; the sentence
wants restructuring into the author's own connectors. The report gives file, line,
the offending sentence, and what to do instead — enough to act on without reading
the rule first.

Escape hatches: `git commit --no-verify` for one commit,
`pnpm run validate:zh-voice:update-baseline` when a hit is genuinely intended.

## Validation Commands

```bash
# Build verification (must succeed before committing)
pnpm run build

# Development preview
pnpm dev

# Chinese formatting validation
pnpm run validate:zh-bold-source
pnpm run validate:zh-bold-source:fix

# Chinese voice: AI sentence-rhythm drift (em dash, 恰恰, 不是…而是 overuse)
pnpm run validate:zh-voice

# Export for distribution
pnpm wechat <slug> --zh -o    # WeChat
pnpm medium <slug> --en -o    # Medium
```

## Pre-Publish Checklist

- [ ] Creative prose authored directly by the primary writing agent using repo skills (not delegated to lightweight workers), with scannable bold highlights matching the author's voice
- [ ] Any linked public product or website the post announces is live and verified ready before removing `unlisted: true`
- [ ] Build succeeds without errors
- [ ] Cover / OG image follows the Magpie image gen 2.5 rule: owner picked from 2–3 candidates, text-free or with a separate title overlay, focal subject centred for WeChat 2.35:1 and blog OG, and present at `static/img/blog/<date-slug>/`; report exact Magpie/model errors without substituting another model
- [ ] Each post's cover uses a distinct theme and palette; don't reuse an earlier post's motif
- [ ] Both EN and ZH files have matching slug and metadata
- [ ] Visual element (diagram/table) in each main section
- [ ] All claims sourced with inline links
- [ ] Chinese bold formatting validated
- [ ] No broken internal or external links
- [ ] Core concepts highlighted with callouts
- [ ] Code blocks ≤10 lines (unless exceptional)

## Quality Scoring (Self-Assessment)

Rate each dimension 1-10 before publishing:

| Dimension          | Score | Notes |
| ------------------ | ----- | ----- |
| Clarity            | /10   |       |
| Technical Accuracy | /10   |       |
| Practical Value    | /10   |       |
| Engagement         | /10   |       |
| Visual Quality     | /10   |       |
| **Overall**        | /10   |       |

**Minimum threshold**: Overall ≥7, no dimension below 5.

## References

- [references/quality-standards.md](references/quality-standards.md) — Full validation checklist with style-specific gates
