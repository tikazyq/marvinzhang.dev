# GitHub Copilot Agent Playbook

## Mission Snapshot

**This repository hosts marvinzhang.dev, a Docusaurus 3.8.1 bilingual technical blog. Always use `pnpm`.**

| Aspect              | Details                                                                 |
| ------------------- | ----------------------------------------------------------------------- |
| **Tech Stack**      | Docusaurus 3.8.1, React 19, TypeScript, MDX, Mermaid                    |
| **Content**         | Blog only (no docs section)                                             |
| **Languages**       | English (`blog/`) + Chinese (`i18n/zh/docusaurus-plugin-content-blog/`) |
| **Package Manager** | `pnpm` only—never use `npm` or `yarn`                                   |

## Agent Skills

Composable skills live in `.agents/skills/` (with symlinks at `.skills/` and `.claude/skills/`). See `.agents/skills/README.md` for full catalog.

### Skill Composition Guide

| Task | Skills to Load |
|------|---------------|
| Write analytical article | `blog-common` + `blog-analytical` |
| Write tutorial | `blog-common` + `blog-tutorial` |
| Write experiential article | `blog-common` + `blog-experiential` |
| Write announcement | `blog-common` + `blog-announcement` |
| Start a deep-article draft | `scripts/drafts/scaffold.js` → `drafts/{date-slug}/` three-piece kit |
| Research a technology | `research-technical` |
| Analyze market trends | `research-industry` |
| "Should I write about X?" | `analysis-topic` |
| Review a draft article | `analysis-article` |
| Fix formatting / translate | Load individual `foundation/*` skills |

### Tier Overview

| Tier | Skills | Purpose |
|------|--------|---------|
| **Foundation** | formatting, localization, quality, writing-style, chat-driven | Composable building blocks |
| **Installed** | agent-browser | External skills (via `npx skills`) |
| **Research** | research-technical, research-industry, research-content-gap | Standalone research capabilities |
| **Analysis** | analysis-topic, analysis-article | Standalone analysis capabilities |
| **Workflows** | blog-analytical, blog-tutorial, blog-experiential, blog-announcement | Article pipelines (compose foundation + research) |
| **Bundle** | blog-common | Convenience bundle (all foundation skills) |

## Directory Structure

```
marvinzhang.dev/
├── .agents/skills/          # Agent Skills (canonical location)
│   ├── foundation/          # Tier 1: building blocks
│   ├── research/            # Tier 2a: research capabilities
│   ├── analysis/            # Tier 2b: analysis capabilities
│   ├── articles/            # Tier 3: workflow orchestrators
│   └── blog-common/         # Convenience bundle
├── .skills/ → .agents/skills/   # Symlink for agentskills.io tools
├── .claude/skills/ → ../.agents/skills/  # Symlink for Claude Code
├── blog/                    # Published MDX posts (English)
├── i18n/zh/.../             # Chinese translations
├── drafts/                  # Deep-article draft workspaces
│   └── {date-slug}/         # research.md + outline.md + progress.md (three-piece kit)
├── templates/drafts/        # Templates for the three-piece kit
├── scripts/                 # Active utilities
│   └── drafts/scaffold.js   # Scaffolds a draft workspace + unlisted MDX drafts
├── src/                     # Docusaurus customizations
└── static/                  # Static assets
```

## Operational Directives

### Article Publishing Rule

- Merge each readable draft with `unlisted: true` into `main` as soon as it is ready for live review; do not wait for owner approval to publish an unlisted draft. Push later edits to the live unlisted post through normal PRs to `main`.
- When asking the owner to review a draft, share its live `https://www.marvinzhang.dev/...` unlisted URL, never a Vercel preview link.
- **Public dependency readiness:** Before flipping `unlisted: false`, verify that any linked public product, repository, or website the post announces or depends on is live and ready.
- Making a post listed (`unlisted: false`, visible in the blog index and RSS/Atom feeds) remains an owner decision. Before asking for listing approval, complete the full pre-listing checklist: figures, a Magpie cover (or owner-approved cover), English and Chinese versions, alt text, OG metadata, and green CI.
- Publish at most one listed article per calendar day. Never merge a listed post with a future `date:`; on listing day set `date:` and the matching `YYYY-MM-DD-` filename prefix to that day when setting `unlisted: false`.
- Keep an explicit frontmatter `slug:` so changing `date:` on listing day preserves `/blog/<slug>`, `/zh/blog/<slug>`, canonical links, and `static/img/blog/...` asset paths.
- If a listed post's fixes are not ready on its target day, slide it and subsequent queued posts forward by a day rather than listing two posts on the same date.

### Cover & OG Image Rule

- Every post cover and OG image (`image:` in frontmatter) must be generated with **image gen 2.5 through Magpie** (`magpie tool generate_image`; inspect available models and flags with `magpie tools generate_image`). Never use a rendered HTML text card (`cover*.html`); `html-to-image` remains for inline diagrams, charts, tables, and comparison plates.
- Generate **2–3 candidates** for the owner to pick from before committing to a post.
- Each post's cover uses a distinct theme and palette; don't reuse an earlier post's motif.
- Keep generated images **text-free**, or add any title as a separate overlay afterwards, so CJK text is not garbled.
- Keep the focal subject **centred in the middle vertical band** so both the blog OG image (`1.905:1`) and WeChat 公众号 `2.35:1` center crop frame it cleanly.
- If Magpie or image gen 2.5 is unavailable, report the exact error. Do not switch models or fall back to a rendered text card.

### Writing & Visual Quality Rule

- **Mobile-readable WeChat typography:** WeChat exports use 16px regular-weight body text (`PingFang SC`, never `PingFangSC-light` or 14px body prose) so articles remain comfortable to read on phones and in dark mode.
- **Use existing repo skills directly:** Follow `blog-common` plus the matching `articles/blog-*` and `analysis/analysis-article` skills on every post instead of ad-hoc drafting.
- **Do not delegate creative prose to lightweight workers:** The primary writing agent drafts and revises English and Chinese prose directly in the author's voice, calibrated to the archive's hand-written posts, with scannable bold highlights and natural bilingual phrasing. Delegate only mechanical tasks—Git worktree commits/PRs, research lookups, and isolated HTML-to-PNG figure rendering.
- **Expressive visual diagrams over prose cards:** Inline figures must communicate through visual structure (loops, timelines, comparison gauges, layered diagrams, icons with concise 2–4 word labels), never prose-heavy stacked text boxes.
- **Persist repo-wide policies immediately:** Whenever the author states a standing repo-wide rule or quality policy in chat, commit it to `AGENTS.md`, the matching skill file, or a CI validator in a PR rather than keeping it only in session context.

**Before touching files:**
1. Check `drafts/` for an existing workspace on the topic
2. For a new deep article, scaffold one—never hand-create the workspace: `node scripts/drafts/scaffold.js "Article Title" "YYYY-MM-DD"`
3. Lightweight posts (news, short announcements) can skip the scaffold and be written directly

**During work:**
- Manage tasks via todo list tool (one in-progress at a time)
- Write blog content directly to final MDX paths
- Keep explanations skimmable—share deltas, not full plans
- Routine Vercel deploy webhooks (Building/Ready with no failure) need no reply—stay silent and keep working. Only surface CI *failures*, review comments, or merge-conflict / base-recovered notices. (Codified 2026-07 after a review round produced ~15 "routine, no action" acknowledgements.)

## Drafts Workflow

Deep articles are drafted in `drafts/{date-slug}/` using the three-piece kit (research → outline → progress). Scaffold a new workspace:

```bash
node scripts/drafts/scaffold.js "Article Title" "YYYY-MM-DD"
```

This creates:

| Artifact | Purpose |
| -------- | ------- |
| `drafts/{date-slug}/research.md` | Sources and findings (Stage 1) |
| `drafts/{date-slug}/outline.md`  | Structure and plan (Stage 2) |
| `drafts/{date-slug}/progress.md` | Writing progress tracking |
| `blog/{date-slug}.mdx` + zh counterpart | Unlisted MDX drafts (`unlisted: true`) |

The three-piece kit is the default path for deep articles, not a hard requirement—lightweight posts can be driven directly in chat. Reference example: `drafts/2026-05-12-vsm-cybernetics-system-organization/`. Templates live in `templates/drafts/`.

## AI Behavior: Collaborative Writing

**Never generate full articles autonomously.** All interaction happens in the chat — the AI writes all files. The author never needs to open an editor.

| Stage | AI Does | Author Does (in chat) |
|-------|---------|----------------------|
| **Questionnaire** | Asks 1-2 questions at a time in chat | Answers by voice/text |
| **Research** | Gathers sources, summarizes key findings in chat | Confirms direction |
| **Outline** | Shows proposed structure inline in chat | Approves/adjusts |
| **Writing** | Drafts ONE section, shows in chat | Gives feedback |
| **Refine** | Polishes, translates, shows changes | Final approval |

**Chat-driven principle**: The chat box is the only input surface. AI captures all input from conversation and writes to files on behalf of the author. See `foundation/chat-driven` skill for full protocol.

## Quality Gates

Set `category: essays`, `category: engineering`, or `category: guides` on every English and Chinese blog post. Use the same value for both versions. Essays lead with why the topic matters. Engineering posts lead with the technical problem and finding. Guides lead with what the reader will accomplish. See `foundation/writing-style` for drafting guidance.

| Check              | Command                                | When                                  |
| ------------------ | -------------------------------------- | ------------------------------------- |
| Build              | `pnpm run build`                       | Before committing significant changes |
| Code fence language | `pnpm run validate:code-fences`       | On post commits and in CI              |
| Blog category      | `pnpm run validate:category`          | On post commits and in CI              |
| Chinese formatting | `pnpm run validate:zh-bold-source`     | Before committing Chinese posts       |
| Auto-fix Chinese   | `pnpm run validate:zh-bold-source:fix` | To fix formatting issues              |
| Chinese voice      | `pnpm run validate:zh-voice`           | Automatic — fires on file write, on commit, and in CI |
| Chinese–English spacing | `pnpm run validate:zh-spacing`      | Automatic — fires on commit and in CI |
| Internal links     | `pnpm run validate:internal-links`     | Automatic — fires on commit and in CI (broken slugs + posts citing nothing from the archive) |
| Figure type        | `pnpm run validate:figure-type`        | Automatic — fires on commit and in CI (phone floor + desktop ceiling; one PNG serves both; blocks new `drafts/*/figures/cover*.html` text cards) |
| WeChat export      | `pnpm wechat <slug> --zh -o`           | After Chinese translation complete    |
| Medium export      | `pnpm medium <slug> --en -o`           | After English article complete        |
| X Article export   | `pnpm x <slug>`                        | Before posting to X Articles          |

## Localization Quick Reference

- **形不同而意同**: Chinese must read naturally, not as literal translations
- **Technical terms**: Add English annotations: `可计算性理论（Computability Theory）`
- **Famous people**: Add English names: `艾伦·图灵（Alan Turing）`
- **Punctuation**: Use Chinese ，。：throughout

Full guidelines in `foundation/localization` skill.
