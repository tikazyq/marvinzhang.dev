# Agent Workbench v0.3 campaign pack

## 1. Combined release notes summary

**v0.3.0** shipped December 8, 2026 at 16:07 UTC. It adds per-native-run limits for Antigravity Managers and clarifies native Worker assignment wording. The existing hook continues to enforce Worker queue and schedule rules. [v0.3.0 release notes](https://github.com/onsager-ai/agent-workbench/releases/tag/v0.3.0)

**v0.3.1** is in preparation. Use these notes after the tag and npm package are live.

- Adds Worker presets and a setup guide for Claude Code, Codex, OpenRouter, and the direct DeepSeek API. T3 is optional for local delegation and adds cross-provider delegation. The Claude Code preset for OpenRouter uses `deepseek/deepseek-v4.1-flash-1017` for both Worker tiers. The launch example uses the same model for the parent session with `CLAUDE_CODE_MAX_OUTPUT_TOKENS=4096`. Live testing exercised L1 through a forwarding proxy. Hosted CI checked the generated L2 configuration. Live verification of direct OpenRouter and L2 is still pending. Claude Code may use estimated pricing for unknown models, so `--max-budget-usd` can stop early or overshoot. [Provider setup guide](https://github.com/onsager-ai/agent-workbench/blob/main/docs/worker-provider-setup.md)
- Clarifies the authority of delegated Worker assignments and reports available updates in `awb status`. Updating removes stock copies of the retired public Storybook review and Expo app-build skills and keeps edited or unverified copies.
- Adds an English and Simplified Chinese docs site with installation, first delegated task, and one-plan guides. The site deploys separately from npm.
- Adds a UTC ETA to the `WB_MSG` footer contract for `kind=plan` messages that commit to future delivery. A missing or invalid ETA triggers a warning and the message still goes through.

## 2. X long post

Agent Workbench v0.3 gives you Worker presets for the coding tools you already use. A Manager plans and delegates. Workers implement or review a scoped task.

Four changes across v0.3.0 and v0.3.1:

1. Antigravity Managers can set limits per native run. AWB also clarifies native and delegated Worker assignments. The existing hook continues enforcing Worker queue and schedule rules.
2. Pick a preset for Claude Code or Codex. Claude Code also has presets for OpenRouter and the direct DeepSeek API. T3 adds cross-provider delegation and is optional for local use.
3. Check for available updates with `awb status`. The update removes stock copies of the retired public Storybook review and Expo app-build skills and keeps edited or unverified copies.
4. The new English and Simplified Chinese docs cover installation, a first delegation, and running one plan. Plan messages that commit to delivery now include a UTC ETA in the `WB_MSG` footer. AWB warns if the ETA is missing or invalid and still delivers the message.

For OpenRouter with Claude Code, both Worker tiers and the parent launch example use `deepseek/deepseek-v4.1-flash-1017`. The example sets `CLAUDE_CODE_MAX_OUTPUT_TOKENS=4096`. Live testing exercised L1 through a forwarding proxy. Hosted CI checked the generated L2 configuration. Live verification of the direct OpenRouter endpoint and L2 is still pending. Claude Code can use estimated prices for unknown models, so `--max-budget-usd` can stop early or overshoot.

New setup: `npx @onsager/awb@0.3.1 setup`

Already using AWB: `awb update`

If you installed the CLI globally with npm, run `npm install -g @onsager/awb@0.3.1`, then `awb update`. Restart running sessions after updating.

Announcement: <BLOG_URL>

GitHub Releases: https://github.com/onsager-ai/agent-workbench/releases

Setup and provider options: https://github.com/onsager-ai/agent-workbench/blob/main/README.md

### Optional line if paired with an X Article

Read the X Article: <X_ARTICLE_URL>

## 3. Existing-user channels and campaign plan

| Surface | Proposed action |
| --- | --- |
| [GitHub Releases](https://github.com/onsager-ai/agent-workbench/releases) | Put the combined summary and upgrade commands in the v0.3.1 release notes. Link to the v0.3.0 notes for readers catching up. |
| [npm](https://www.npmjs.com/package/@onsager/awb) and `awb status` | Verify that npm serves 0.3.1 and that it is the current release before promoting the unpinned command. For existing users, point to `awb status` and `awb update`. |
| Bilingual documentation site | After both localized install pages show the new pin, link the localized docs and propose setting the GitHub repository’s `homepageUrl` to the English docs root. Until then, use the [GitHub repository](https://github.com/onsager-ai/agent-workbench) and [README](https://github.com/onsager-ai/agent-workbench/blob/main/README.md). |
| [skills.sh](https://skills.sh/onsager-ai/agent-workbench) | Link the public skills catalog for discovery. Use the npm setup instructions for the full AWB setup. |
| marvinzhang.dev and X | List the English and Chinese posts on the same day so they appear in the blog and RSS feeds. Share the long post on X with the live announcement URL. A WeChat 公众号 adaptation of the Chinese post is optional. |
| [GitHub Issues](https://github.com/onsager-ai/agent-workbench/issues) | Route support and bug reports to Issues. Discussions were disabled when checked on December 9, 2026. The owner could enable Discussions for Q&A and announcements. |

## 4. Proposed dates and release gates

| Date | Proposed post |
| --- | --- |
| Thursday, December 10, 2026 | Kirzner v0.1.0 announcement. |
| Friday, December 11, 2026 | Agent Workbench v0.3 announcement in English and Simplified Chinese. |
| Saturday, December 12, 2026 | Hands-on AWB one-plan walkthrough. Move its date and filename together when listing it. |

- [ ] Verify the `v0.3.1` GitHub tag and release and the `@onsager/awb@0.3.1` npm package are live. Recheck the release notes against the published tag, update the blog’s release status in both languages, and fill in the live blog URL in the X post before sharing.
- [ ] Confirm the post-v0.3.1 docs deployment pins 0.3.1 on both install pages. Then insert https://awb.onsager.ai/ in the English post and X long post and https://awb.onsager.ai/zh/ in the Chinese post.
- [ ] Get the owner’s cover choice (A, B, or C) and final approval before listing. Cover A is the unlisted draft default.
