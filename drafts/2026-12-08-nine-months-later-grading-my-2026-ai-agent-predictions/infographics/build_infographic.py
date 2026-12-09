#!/usr/bin/env python3
"""Build four standalone HTML scorecards. Run with --cjk-text to update the font subset."""
from argparse import ArgumentParser
from base64 import b64encode
from collections import Counter
from html import escape
from pathlib import Path

HERE = Path(__file__).resolve().parent

PREDICTIONS = (
    ("watch", "ACP as universal agent connector", "ACP 成为通用智能体接口"),
    ("early", "A2UI replaces standalone mobile apps", "A2UI 减少独立手机应用"),
    ("early", "Terminals become agent-to-agent interfaces", "终端成为智能体间接口"),
    ("early", "Prompting becomes an ordinary skill", "写提示词成为日常技能"),
    ("early", "One architect directs a much larger team", "一名架构师带出更大团队"),
    ("early", "Software engineering splits into two tracks", "软件工程分成两条职业路线"),
    ("watch", "Team structure shifts with agent autonomy", "团队分工随智能体自主性变化"),
    ("watch", "Agent spend gets its own budget", "智能体支出单独列预算"),
    ("watch", "Standalone AI editors cede their advantage", "独立 AI 编辑器让出原有优势"),
    ("early", "Agent marketplaces emerge", "智能体市场兴起"),
    ("early", "Coding becomes as common as driving", "写代码像开车一样普及"),
    ("early", "Always-on agents change work hours", "全天候智能体改变工作时间"),
    ("early", "Delivery infrastructure captures value", "交付基础设施留下更多价值"),
    ("watch", "Reliability engineers build agent platforms", "运维工程师转向智能体平台"),
    ("good", "Independent review catches silent bugs", "独立复查发现常规检查漏掉的问题"),
    ("watch", "Human attention limits team parallelism", "人的注意力限制团队并行规模"),
    ("watch", "Reliability anchors agent engineering", "可靠性成为智能体工程核心"),
    ("early", "Versioned extensions create workbench stickiness", "有版本承诺的扩展带来长期粘性"),
)

COPY = {
    "en": {
        "title": ("9 Months Later:", "18 AI Agent Predictions"),
        "sections": ("March 2026 Predictions", "Blog Bets"),
        "count": "",
        "grades": ("Right", "Partly right", "Wrong", "Too early"),
        "summary": ("Right", "Partly right", "Wrong", "Too early"),
        "tally": ("Right", "Partly", "Too early"),
    },
    "zh": {
        "title": ("九个月后：", "18 条 AI 智能体预测重评"),
        "sections": ("2026 年 3 月预测", "博客判断"),
        "count": " 条",
        "grades": ("猜对", "部分猜对", "猜错", "还太早"),
        "summary": ("猜对", "部分猜对", "猜错", "还太早"),
        "tally": ("猜对", "部分猜对", "还太早"),
    },
}
GRADES = ("good", "watch", "bad", "early")
SHAPES = {
    "good": '<circle cx="12" cy="12" r="10" fill="currentColor"/>',
    "watch": '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M12 3a9 9 0 0 0 0 18Z" fill="currentColor"/>',
    "bad": '<path d="m5 5 14 14M5 19 19 5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
    "early": '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.5"/>',
}

STYLE = """
* { box-sizing: border-box; }
body { margin: 0; background: var(--onsager-canvas); }
.canvas {
  width: 780px;
  margin: 0 auto;
  background: var(--onsager-canvas);
  color: var(--onsager-ink);
  font: 33px/1.18 "Liberation Sans", "Noto Sans SC", "WenQuanYi Zen Hei", sans-serif;
}
.hero {
  height: 332px;
  padding: 22px 36px 20px;
  display: grid;
  grid-template-rows: 38px auto 16px auto;
  align-content: space-between;
  border-bottom: 1px solid var(--onsager-hairline);
  background: var(--onsager-surface);
}
.masthead, .footer, .brand, .row-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.brand { justify-content: flex-start; gap: 13px; font-weight: 700; }
.wordmark { letter-spacing: .045em; color: var(--onsager-mark); }
.site, time, .tally { color: var(--onsager-muted); }
.site { font-weight: 400; }
.masthead time, .footer time, .index, .scoreboard { font-variant-numeric: tabular-nums; }
.brand svg, .footer svg { flex: none; color: var(--onsager-mark); }
.masthead svg { width: 38px; height: 38px; }
h1, h2, p { margin: 0; }
h1 { font-size: 48px; line-height: 1.1; letter-spacing: -.025em; }
h1 span { color: var(--onsager-chart-1); }
:lang(zh-CN) h1 { letter-spacing: -.015em; }
.grade-bar {
  display: flex;
  height: 16px;
  border-radius: var(--onsager-radius-pill);
  overflow: hidden;
}
.grade-bar > span { background: var(--grade-ink); min-width: 0; }
.grade-bar > span + span { box-shadow: inset 2px 0 var(--onsager-surface); }
.grade-bar > span:last-child { background: var(--onsager-raised); }
.good { --grade-ink: var(--onsager-status-good); --grade-fill: var(--onsager-status-good-fill); }
.watch { --grade-ink: var(--onsager-status-watch); --grade-fill: var(--onsager-status-watch-fill); }
.bad { --grade-ink: var(--onsager-status-bad); --grade-fill: var(--onsager-status-bad-fill); }
.early { --grade-ink: var(--onsager-status-not-measured); --grade-fill: var(--onsager-status-not-measured-fill); }
.scoreboard {
  display: grid;
  grid-template-columns: 1fr 1fr;
  row-gap: 4px;
  font-weight: 700;
  line-height: 1.1;
}
.score, .badge { display: inline-flex; align-items: center; gap: 9px; white-space: nowrap; }
.shape { display: block; flex: none; width: 22px; height: 22px; color: var(--grade-ink); }
.section { padding: 28px 36px 0; }
.section + .section { padding-top: 36px; }
.section-heading { padding-bottom: 18px; }
h2 { font-size: 40px; letter-spacing: -.025em; line-height: 1.15; }
.tally { margin-top: 8px; }
.rows {
  list-style: none;
  margin: 0;
  padding: 0;
  border: 1px solid var(--onsager-border);
  border-radius: var(--onsager-radius-sheet);
  overflow: hidden;
  background: var(--onsager-surface);
}
.row { padding: 10px 22px 11px; min-height: 118px; }
.row + .row { border-top: 1px solid var(--onsager-hairline); }
.row.good {
  box-shadow: inset 5px 0 var(--onsager-status-good);
}
.index { font-weight: 700; color: var(--onsager-muted); }
.good .index { color: var(--onsager-status-good); }
.badge {
  font-weight: 700;
  color: var(--grade-ink);
  background: var(--grade-fill);
  border-radius: var(--onsager-radius-pill);
  padding: 4px 13px;
  line-height: 1.13;
}
.row-title { font-size: 34px; margin-top: 8px; font-weight: 700; }
.footer {
  margin: 30px 36px 0;
  padding: 18px 0 22px;
  border-top: 1px solid var(--onsager-border);
}
.footer svg { width: 32px; height: 32px; }
"""


def shape(grade):
    return f'<svg class="shape" viewBox="0 0 24 24" aria-hidden="true">{SHAPES[grade]}</svg>'


def render_section(locale, name, first, last, labels):
    grades = Counter(row[0] for row in PREDICTIONS[first:last])
    tally = " · ".join(f"{grades[grade]} {label}" for grade, label in
                       zip(("good", "watch", "early"), COPY[locale]["tally"]))
    rows = []
    for index, (grade, en, zh) in enumerate(PREDICTIONS[first:last], start=first + 1):
        title = en if locale == "en" else zh
        rows.append(f"""
        <li class="row {grade}">
          <div class="row-meta"><span class="index">{index:02d}</span>
            <span class="badge">{shape(grade)}{labels[grade]}</span>
          </div>
          <p class="row-title">{escape(title)}</p>
        </li>""")
    return f"""
    <section class="section" aria-labelledby="section-{first}">
      <header class="section-heading">
        <h2 id="section-{first}">{name} · {last - first}{COPY[locale]["count"]}</h2>
        <p class="tally">{tally}</p>
      </header>
      <ol class="rows" start="{first + 1}">{"".join(rows)}
      </ol>
    </section>"""


def render(locale, theme, tokens, mark, font):
    copy = COPY[locale]
    labels = dict(zip(GRADES, copy["grades"]))
    counts = Counter(row[0] for row in PREDICTIONS)
    lead, topic = copy["title"]
    bar = "".join(f'<span class="{grade}" style="flex:{counts[grade]}"></span>'
                  for grade in GRADES if counts[grade])
    scores = "\n".join(f'        <span class="score {grade}">{shape(grade)}{counts[grade]} {label}</span>'
                       for grade, label in zip(GRADES, copy["summary"]))
    sections = (render_section(locale, copy["sections"][0], 0, 12, labels)
                + render_section(locale, copy["sections"][1], 12, 18, labels))
    lang = "zh-CN" if locale == "zh" else "en"
    return f"""<!doctype html>
<html lang="{lang}" data-theme="{theme}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=780">
<title>{lead} {topic}</title>
<style>
{tokens}
{font}
{STYLE}
</style>
</head>
<body>
<main class="canvas">
  <header class="hero">
    <div class="masthead">
      <div class="brand">{mark}<span class="wordmark">ONSAGER</span><span class="site">/ marvinzhang.dev</span></div>
      <time datetime="2026-12">2026-12</time>
    </div>
    <h1>{lead}<br>
      <span>{topic}</span></h1>
    <div class="grade-bar" aria-hidden="true">{bar}</div>
    <div class="scoreboard">
{scores}
    </div>
  </header>
{sections}
  <footer class="footer">
    <div class="brand">{mark}<span>marvinzhang.dev</span></div>
    <time datetime="2026-12-08">2026-12-08</time>
  </footer>
</main>
</body>
</html>
"""


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--brand-dir", type=Path, help="directory containing tokens.css and onsager-mark.svg")
    parser.add_argument("--cjk-text", action="store_true")
    args = parser.parse_args()
    if args.cjk_text:
        copy = "".join(item for value in COPY["zh"].values() for item in value)
        copy += "".join(zh for _, _, zh in PREDICTIONS)
        print("".join(sorted({char for char in copy if ord(char) > 127})))
        return

    if args.brand_dir is None:
        parser.error("--brand-dir is required to generate HTML")

    tokens = (args.brand_dir / "tokens.css").read_text(encoding="utf-8")
    mark = (args.brand_dir / "onsager-mark.svg").read_text(encoding="utf-8").strip()
    cjk = b64encode((HERE / "NotoSansSC-scorecard.woff2").read_bytes()).decode("ascii")
    font = ('@font-face { font-family: "Noto Sans SC"; font-weight: 100 900; '
            f'src: url(data:font/woff2;base64,{cjk}) format("woff2"); }}')
    for locale in COPY:
        for theme in ("light", "dark"):
            html = render(locale, theme, tokens, mark, font if locale == "zh" else "")
            (HERE / f"scorecard-infographic-{locale}-{theme}.html").write_text(html, encoding="utf-8")


if __name__ == "__main__":
    main()
