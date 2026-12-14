# Blog Scripts

This directory contains active utilities for managing blog content.

## Active Scripts

| Script | Purpose | Usage |
|--------|---------|-------|
| `wechat.js` | Export articles for WeChat | `pnpm wechat <slug> --zh -o` |
| `generate-wechat-html.js` | Render WeChat markdown to inline-styled HTML | Called by `wechat.js`; standalone via `pnpm wechat:html` |
| `medium.js` | Export articles for Medium | `pnpm medium <slug>` |
| `x-article.js` | Export articles as paste-ready X Articles (`static/x/`) | `pnpm x <slug> [--en|--zh]` |
| `screenshot-jsx-components.js` | Screenshot JSX/React figures for exports | Called by `wechat.js` / `medium.js` |
| `validate-zh-bold-formatting-source.js` | Validate Chinese formatting | `pnpm run validate:zh-bold-source` |
| `drafts/scaffold.js` | Scaffold a drafts workspace | `node scripts/drafts/scaffold.js "title" "YYYY-MM-DD"` |

## Chinese Bold Formatting Validation

AI coding agents sometimes fail to follow MDX bold formatting rules for Chinese articles. The source validator catches issues before commit (also enforced in CI via `.github/workflows/validate-zh-formatting.yml`):

### Formatting Rules

1. **Multiple bold sections on same line**: Must have space before second `**`
   ```markdown
   ✅ 这与 **语法属性** 形成对比
   ❌ 这与**语法属性**形成对比
   ```

2. **Bold text with quotes**: Must have spaces inside bold markers
   ```markdown
   ✅ ** "所有程序行为" ** 是一个语义属性
   ❌ **"所有程序行为"** 是一个语义属性
   ```

### Source Validator

Fast, static analysis of MDX source files:

```bash
# Validate all Chinese blog posts
pnpm run validate:zh-bold-source

# Auto-fix detected issues
pnpm run validate:zh-bold-source:fix
```

## WeChat Export

See [WECHAT.md](WECHAT.md) for full documentation.

```bash
# Export Chinese article and open output folder
pnpm wechat <slug> --zh -o
```

## Medium Export

See [MEDIUM.md](MEDIUM.md) for full documentation.

## Archived Scripts

One-time migration scripts and superseded utilities are preserved in `archived/` for reference:
- `migrate-blog-structure.js` - Migrated nested to flat blog structure
- `migrate-legacy-articles.js` - Migrated articles/ to blog/
- `backup-blog.js` - Blog backup utility
- `extract-blog-mermaid.js` / `process-blog-for-wechat.js` - Legacy two-step WeChat flow (superseded by `wechat.js`)
- `validate-zh-bold-formatting.js` - Rendered-output validator (superseded by the source validator)
- Others - Various one-time utilities

## Verify approved image bytes

Growth supplies the approved image inventory for each edition. Keep plans in
the existing private approval workspace and set `APPROVED_EXPORT_IMAGES` to
the plan file. Use SHA-256 from an independently approved original or its
immutable Git blob. Record the approved revision and image paths with the
approval. Creating the plan from a fresh export would make the comparison
circular.

Each plan key is `channel/edition/locale`. For WeChat and X, the edition is
the dated source filename without its extension. For a standalone handoff, use
the edition identifier from its approval. `cover` is an approved image entry or
explicitly `null`. `body` lists approved images in article or handoff order.
Each entry has `ref` and `sha256` fields. Use the exact absolute HTTPS image
URL, including any query string, for article entries. Use the approved PNG
filename for standalone entries, with `cover: null`.

Run the normal export commands with the plan set.

```sh
pnpm wechat <slug> --zh
pnpm wechat:html <slug> --zh
pnpm x <slug> --en
```

`wechat:html` is also the completion step after editing WeChat Markdown. Use
the full dated edition if multiple sources or drafts share a slug. Incremental
WeChat runs reuse cached Markdown and diagrams and recheck the current approval
and image bytes.

All selected helpers must pass before the command writes the batch. The export
checks cover selection, image order and the raw bytes in the working tree for
site images. Off-site images are checked at their HTTPS URLs. WeChat requires
absolute HTTPS image URLs that serve the image directly.

Use the zero exit status and the current run's `Export verified:` JSON receipt
together. Each entry gives the edition, locale, helper path, helper SHA-256 and
matched image count. A nonzero exit clears no handoff. A helper left on disk by
an earlier run carries no receipt for the current run.

Immediately before sending or using the handoff, run the same comparison on
the exact HTML attachment or served helper and the exact PNG files being sent.
For a hosted helper, add `page` to its approval entry with the exact canonical
`https://www.marvinzhang.dev/wechat/…html` or
`https://www.marvinzhang.dev/x/…html` URL. The verifier requires that URL to serve
the helper directly. For HTML, it reads the referenced image URLs over HTTPS, so a local
export can pass while a stale deployment at the same URL fails. For separately
attached article images, append `cover=PATH` or `N=PATH` for each actual file,
where N is the one-based body position. The standalone
form checks the actual files selected for attachment or retrieved from the pinned
handoff. For commit-pinned links, pass the raw HTTPS URLs in place of the
local paths. Preserve the approved order on the command line.

```sh
node scripts/verify-export-images.js wechat <edition> zh <HTML-path-or-URL> cover=<cover-path>
node scripts/verify-export-images.js x <edition> en <HTML-path-or-URL>
node scripts/verify-export-images.js standalone <edition> en <first.png> <second.png>
```

Only hand off the verified files or helper when the command succeeds. The
verification covers the bytes at the handoff boundary. The WeChat clipboard,
WeChat importer and X editor can process images themselves. Their resulting
bytes and audience visibility require evidence from the platform. An
unavailable image is unverified, and a changed encoding is a mismatch even
when the image looks identical.

## Duhem WeChat export gate

`qa/wechat-export-gate.vd.yml` records the stable WeChat presentation criteria.
The companion Chromium check enforces a 14px body and prose floor, 13px code
floor, and 11px superscript floor. Tables need a horizontally scrollable
ancestor; bare tables and multi-column layouts are rejected. It also checks
contrast, opaque light backgrounds, figures, local assets, and horizontal
overflow at 390px in dark mode:

```sh
node scripts/duhem-gate/check-wechat-export.mjs --self-test
node scripts/duhem-gate/check-wechat-export.mjs static/wechat/<export>.html
```

The Duhem Site Gate runs the fixtures for export-tool changes and checks only
WeChat HTML files changed by a PR. Post #4 is corrected and smoke-tested in CI,
while other existing exports remain outside the changed-file gate.
