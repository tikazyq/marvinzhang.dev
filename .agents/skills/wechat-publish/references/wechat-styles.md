# WeChat-Compatible HTML/CSS Styles — mdnice 风格

WeChat's editor strips most CSS classes and external stylesheets. All styles **must be inline**.

**Theme**: mdnice 风格 — accent color `rgb(53, 148, 247)` / `rgb(64, 184, 250)`, matched to published 公众号 article styling.

**Related**: [mp-editor.md](mp-editor.md) for editor DOM structure, [SKILL.md](../SKILL.md) for quick start.

## Contents

- [Style Principles](#style-principles)
- [Typography](#typography)
- [Code Blocks](#code-blocks)
- [Blockquotes & Admonitions](#blockquotes--admonitions)
- [Tables](#tables)
- [Images](#images)
- [Links](#links)
- [Complete Style Map](#complete-style-map)

## Style Principles

1. **All inline** — WeChat strips `<style>` blocks and `class` attributes
2. **Regular-weight font stack** — Use `Optima, PingFang SC, Hiragino Sans GB, Source Han Sans CN, Source Han Sans SC, sans-serif`; avoid light-weight fonts
3. **No flexbox/grid** — WeChat's renderer has limited CSS support
4. **Max width 578px** — WeChat article body width on mobile
5. **Dark mode aware** — WeChat supports dark mode; avoid hardcoded white backgrounds for text

## Typography

The former 14px body with `PingFangSC-light` proved too small and faint for mobile and commuter reading. Use regular-weight 16px body text.

### Headings

```html
<h1 style="font-size: 24px; font-weight: 600; margin: 30px 0 15px; padding-bottom: 10px; border-bottom: 4px solid rgb(64, 184, 250); color: rgb(64, 184, 250);">
  Page Title
</h1>

<h2 style="font-size: 21px; font-weight: bold; margin: 30px 0 15px; padding: 0; color: rgb(64, 184, 250); background-color: transparent; border-bottom: 4px solid rgb(64, 184, 250); line-height: 1.5em;">
  Section Title
</h2>

<h3 style="font-size: 19px; font-weight: bold; margin: 30px 0 15px; padding: 0; color: rgb(43, 43, 43); line-height: 1.5em; text-align: center;">
  Subsection Title
</h3>
```

### Body Text

```html
<p style="font-size: 16px; line-height: 1.75em; letter-spacing: 0.03em; color: rgb(43, 43, 43); text-align: left; text-indent: 0; margin: 0; padding: 8px 0;">
  Paragraph text here.
</p>
```

### Bold & Emphasis

```html
<strong style="font-weight: bold; color: rgb(53, 148, 247);">Bold text</strong>
<em style="font-style: italic;">Italic text</em>
```

### Lists

```html
<ul style="padding-left: 0; margin: 8px 0; list-style: disc;">
  <li style="margin-bottom: 4px; font-size: 16px; line-height: 1.75em; letter-spacing: 0.03em; color: rgb(43, 43, 43);">Item</li>
</ul>

<ol style="padding-left: 0; margin: 8px 0;">
  <li style="margin-bottom: 4px; font-size: 16px; line-height: 1.75em; letter-spacing: 0.03em; color: rgb(43, 43, 43);">Item</li>
</ol>
```

## Code Blocks

### Inline Code

```html
<code style="background-color: rgba(27, 31, 35, 0.05); padding: 2px 4px; border-radius: 3px; font-size: 16px; font-family: 'Operator Mono', Consolas, Monaco, Menlo, monospace; color: rgb(53, 148, 247); letter-spacing: 0;">
  variable_name
</code>
```

### Fenced Code Blocks

Code block text uses 14px.

WeChat does not support syntax highlighting natively — highlighting must be
baked in as inline-styled `<span>`s. `generate-wechat-html.js` does this with
prism-react-renderer's `Prism.tokenize` + the oneDark theme (colors converted
to `rgb()`, matching the `rgb(30,30,30)` background and `#abb2bf` base).
Supported languages: js/ts/jsx/tsx, go, rust, python, c/cpp, css, yaml, sql,
json, md, and more — but NOT bash or csharp (those fall back to unhighlighted
text). Long lines scroll horizontally: `overflow-x: auto` (+
`-webkit-overflow-scrolling: touch`) on `<pre>`, `white-space: nowrap` on
`<code>` — mid-token wrapping (`break-all`) reads badly on phones, and nowrap
also stops CJK comments from wrapping between characters.
CRITICAL: WeChat's paste sanitizer collapses raw newlines and space runs
inside `<pre>` (they are whitespace-only text nodes between highlight spans),
gluing all code onto one line — bake line structure into markup instead:
`\n` → `<br/>`, space → `&nbsp;` (done by `hardenCodeWhitespace`); the
`<br/>` breaks still apply under `nowrap`.
Do NOT put quotes inside style values (e.g. font names) — nested quotes
terminate the style attribute early and silently drop later declarations:

```html
<pre style="background-color: rgb(30, 30, 30); padding: 15px; border-radius: 5px; overflow-x: auto; margin: 10px 0;">
<code style="background: none; padding: 0; border-radius: 0; font-size: 14px; line-height: 1.6; font-family: Operator Mono, Consolas, Monaco, Menlo, monospace; color: #abb2bf; white-space: pre-wrap; word-break: break-all;">
<span style="color:rgb(198,120,221)">def</span> <span style="color:rgb(97,175,239)">hello</span><span style="color:rgb(171,178,191)">():</span>
    <span style="color:rgb(97,175,239)">print</span><span style="color:rgb(171,178,191)">(</span><span style="color:rgb(152,195,121)">"Hello, WeChat!"</span><span style="color:rgb(171,178,191)">)</span>
</code>
</pre>
```

## Blockquotes & Admonitions

### Standard Blockquote

```html
<blockquote style="margin: 20px 0; padding: 10px 10px 10px 20px; background-color: rgba(64, 184, 250, 0.1); border: 1px solid rgba(64, 184, 255, 0.4); border-radius: 8px; color: rgb(43, 43, 43);">
  <p style="margin: 0; font-size: 16px; line-height: 1.75em; letter-spacing: 0.03em; color: rgb(43, 43, 43);">Quote text</p>
</blockquote>
```

### Admonition Variants

The `pnpm wechat` script converts Docusaurus admonitions to emoji-prefixed blockquotes. All use the same blockquote style:

```html
<blockquote style="margin: 20px 0; padding: 10px 10px 10px 20px; background-color: rgba(64, 184, 250, 0.1); border: 1px solid rgba(64, 184, 255, 0.4); border-radius: 8px; color: rgb(43, 43, 43);">
  <p style="margin: 0;">💡 <strong style="font-weight: bold; color: rgb(53, 148, 247);">提示</strong>：Tip content here</p>
</blockquote>
```

## Tables

```html
<table style="width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 15px;">
  <thead>
    <tr>
      <th style="padding: 5px 10px; text-align: left; border: 1px solid rgba(204, 204, 204, 0.4); background: rgb(240, 240, 240); color: rgb(89, 89, 89); font-weight: bold; font-size: 15px; line-height: 1.5em; letter-spacing: 0.02em; min-width: 85px;">Header</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="padding: 5px 10px; text-align: left; border: 1px solid rgba(204, 204, 204, 0.4); font-size: 15px; line-height: 1.5em; letter-spacing: 0.02em; color: rgb(89, 89, 89); min-width: 85px;">Cell</td>
    </tr>
  </tbody>
</table>
```

### Table Styling Known Issues

When using **md2weixin-core** (theme-based rendering via `pnpm wechat:html`), tables have spacing/styling issues that require post-processing:

1. **H3-to-table gap**: The theme's `<h3>` has `margin-bottom: 20px` which creates a visible gap before tables. Post-process with:
   ```js
   html.replace(/<h3 style="([^"]+)">([\s\S]*?)<\/h3><table/g, (match, style, inner) => {
     const newStyle = style.replace('margin-bottom: 20px', 'margin-bottom: 4px');
     return '<h3 style="' + newStyle + '">' + inner + '</h3><table';
   });
   ```

2. **Theme styles override**: md2weixin-core applies its own theme CSS (e.g., `quanzhanlan`), which overrides table/heading margins. These cannot be controlled via markdown — only via HTML post-processing after `getHtml()` returns.

3. **Preferred approach**: Use `generate-wechat-html.js` (custom marked renderer) instead of md2weixin-core for full style control. The custom renderer in `scripts/generate-wechat-html.js` uses the styles defined in this file and gives precise control over all element spacing.

| Rendering Method | Style Control | Table Support |
|---|---|---|
| `generate-wechat-html.js` (custom) | Full — all inline styles customizable | Good — uses styles from this file |
| `md2weixin-core` (theme-based) | Limited — theme dictates styles | Requires post-processing for spacing |

## Images

```html
<img src="https://marvinzhang.dev/img/blog/slug/wechat/diagram.png"
     style="max-width: 100%; width: 100%; height: auto; display: block; margin: 0;"
     alt="Description" />
```

WeChat auto-fetches remote images and re-hosts them on its CDN. Absolute URLs from `marvinzhang.dev` work directly.

## Links

WeChat articles **cannot contain external hyperlinks** — never emit `<a>` tags pointing outside WeChat. Links **within** WeChat (`mp.weixin.qq.com`) are allowed and stay clickable. The pipeline enforces this:

- An article published on the 公众号 declares its permanent URL in MDX frontmatter: `wechat_url: https://mp.weixin.qq.com/s/...` (short links only — signed search URLs expire). `wechat.js` scans all articles' frontmatter and rewrites blog cross-references to real WeChat-internal links when the target has a `wechat_url`.
- All other links are converted to footnote-style references by `wechat.js`, and `generate-wechat-html.js`'s `link()` renderer outputs styled text instead of anchors (raw autolinked URLs stay plain copyable text). The former link label is kept visible in link-blue (accent color) with a superscript marker, so readers can see which phrase the footnote annotates:

```html
<!-- In-text: link label stays visible, colored like a link, with a [n] marker -->
<span style="color:rgb(53,148,247);">label text</span><sup style="color:rgb(53,148,247);font-size:11px;">[1]</sup>

<!-- References section at the end: explicit [n] prefixes as plain paragraphs
     (the ol style's padding-left:0 clips native list markers) -->
<p>[1] Reference title<br/>https://example.com/reference</p>
<p>[2] Repo name<br/>https://github.com/example/repo</p>
```

## Complete Style Map

Summary of markdown element → inline style mapping (mdnice 风格, accent `rgb(53, 148, 247)`):

| Markdown | HTML Tag | Key Inline Styles |
|----------|----------|-------------------|
| `# H1` | `<h1>` | `font-size: 24px; font-weight: 600; border-bottom: 4px solid rgb(64,184,250)` |
| `## H2` | `<h2>` | `font-size: 21px; border-bottom: 4px solid rgb(64,184,250); color: rgb(64,184,250)` |
| `### H3` | `<h3>` | `font-size: 19px; font-weight: bold; color: rgb(43,43,43); text-align: center` |
| `#### H4` | `<h4>` | `font-size: 17px; font-weight: 600` |
| Paragraph | `<p>` | `font-size: 16px; line-height: 1.75em; letter-spacing: 0.03em; padding: 8px 0` |
| `**bold**` | `<strong>` | `font-weight: bold; color: rgb(53, 148, 247)` |
| `` `code` `` | `<code>` | `background: rgba(27,31,35,0.05); color: rgb(53,148,247); font-size: 16px` |
| Code fence | `<pre><code>` | `font-size: 14px; background: rgb(30,30,30); color: #abb2bf` |
| `> quote` | `<blockquote><p>` | `font-size: 16px; line-height: 1.75em; letter-spacing: 0.03em; border: 1px solid rgba(64,184,255,0.4); background: rgba(64,184,250,0.1); border-radius: 8px` |
| `- item` | `<ul><li>` | `font-size: 16px; line-height: 1.75em; letter-spacing: 0.03em` |
| Table | `<table>` | `font-size: 15px; border-collapse: collapse; width: 100%; th: background rgb(240,240,240)` |
| Image | `<img>` | `max-width: 100%; width: 100%; height: auto` |
| Superscript | `<sup>` | `font-size: 12px` |
| Link | `<span>` (never `<a>` — WeChat rejects external anchors) | `color: rgb(53, 148, 247)`; raw URLs stay plain text |
| `---` | `<hr>` | `border: none; border-top: 2px solid rgba(64,184,250,0.4); margin: 10px 0` |
