# Agent Workbench v0.3 campaign pack

## 1. Combined release notes summary

**v0.3.0** shipped December 8, 2026 at 16:07 UTC. It adds per-native-run limits for Antigravity Managers and clarifies native Worker assignment wording. The existing hook continues to enforce Worker queue and schedule rules. [v0.3.0 release notes](https://github.com/onsager-ai/agent-workbench/releases/tag/v0.3.0)

**v0.3.1** shipped December 9, 2026. The `a9c7b54af089b5d1967373a27ee7e7846999c53a` tag is live, and npm `latest` is `0.3.1`. [v0.3.1 release notes](https://github.com/onsager-ai/agent-workbench/releases/tag/v0.3.1)

- Adds Worker presets and a setup guide for Claude Code, Codex, OpenRouter, and the direct DeepSeek API. T3 is optional for local delegation and adds cross-provider delegation. The OpenRouter preset is new, and budget limits may be approximate. [Provider setup guide](https://github.com/onsager-ai/agent-workbench/blob/main/docs/worker-provider-setup.md)
- Clarifies the authority of delegated Worker assignments and reports available updates in `awb status`. Updating removes stock copies of the retired public Storybook review and Expo app-build skills and keeps edited or unverified copies.
- Adds an English and Simplified Chinese docs site with installation, first delegated task, and one-plan guides: [English installation guide](https://awb.onsager.ai/docs/install) and [简体中文安装指南](https://awb.onsager.ai/zh/docs/install). The site deploys separately from npm.
- Adds a UTC ETA to the `WB_MSG` footer contract for `kind=plan` messages that commit to future delivery. A missing or invalid ETA triggers a warning and the message still goes through.

## 2. X long post

Agent Workbench v0.3 gives you Worker presets for the coding tools you already use. A Manager plans and delegates. Workers implement or review a scoped task.

Four changes across v0.3.0 and v0.3.1:

1. Antigravity Managers can set limits per native run. AWB also clarifies native and delegated Worker assignments. The existing hook continues enforcing Worker queue and schedule rules.
2. Pick a preset for Claude Code or Codex. Claude Code also has presets for OpenRouter and the direct DeepSeek API. T3 adds cross-provider delegation and is optional for local use.
3. Check for available updates with `awb status`. The update removes stock copies of the retired public Storybook review and Expo app-build skills and keeps edited or unverified copies.
4. The new English and Simplified Chinese docs cover installation, a first delegation, and running one plan: https://awb.onsager.ai/docs/install and https://awb.onsager.ai/zh/docs/install. Plan messages that commit to delivery now include a UTC ETA in the `WB_MSG` footer. AWB warns if the ETA is missing or invalid and still delivers the message.

The OpenRouter preset is new, and budget limits may be approximate. Details: https://github.com/onsager-ai/agent-workbench/blob/main/docs/worker-provider-setup.md

New setup: `npx @onsager/awb@0.3.1 setup`

Already using AWB: `awb update`

If you installed the CLI globally with npm, run `npm install -g @onsager/awb@0.3.1`, then `awb update`. Restart running sessions after updating.

Announcement: <BLOG_URL>

GitHub Releases: https://github.com/onsager-ai/agent-workbench/releases

Setup: https://awb.onsager.ai/docs/install

Provider options: https://github.com/onsager-ai/agent-workbench/blob/main/docs/worker-provider-setup.md

### Optional line if paired with an X Article

Read the X Article: <X_ARTICLE_URL>

## 3. Existing-user channels and campaign plan

| Surface | Proposed action |
| --- | --- |
| [GitHub Releases](https://github.com/onsager-ai/agent-workbench/releases) | Put the combined summary and upgrade commands in the v0.3.1 release notes. Link to the v0.3.0 notes for readers catching up. |
| [npm](https://www.npmjs.com/package/@onsager/awb) and `awb status` | v0.3.1 is live on npm as `latest`. For existing users, point to `awb status` and `awb update`. |
| Bilingual documentation site | Both localized install pages show the new pin. Link to the [English installation guide](https://awb.onsager.ai/docs/install) and [简体中文安装指南](https://awb.onsager.ai/zh/docs/install); propose setting the GitHub repository’s `homepageUrl` to the English docs root. |
| [skills.sh](https://skills.sh/onsager-ai/agent-workbench) | Link the public skills catalog for discovery. Use the npm setup instructions for the full AWB setup. |
| marvinzhang.dev and X | List the English and Chinese posts on the same day so they appear in the blog and RSS feeds. Share the long post on X with the live announcement URL. GitHub Discussions and WeChat are skipped for this launch. Cover A with the official AWB mark is approved. |
| [GitHub Issues](https://github.com/onsager-ai/agent-workbench/issues) | Route support and bug reports to Issues. GitHub Discussions are skipped for this launch. |

## 4. Proposed dates and release gates

| Date | Proposed post |
| --- | --- |
| Thursday, December 10, 2026 | Kirzner v0.1.0 announcement. |
| Friday, December 11, 2026 | Agent Workbench v0.3 announcement in English and Simplified Chinese. |
| Saturday, December 12, 2026 | Hands-on AWB one-plan walkthrough. Move its date and filename together when listing it. |

- [x] v0.3.1 is live on GitHub Releases and npm as `latest=0.3.1`; release notes match the published tag.
- [x] Cover A with the official AWB mark is approved.
- [x] Post-v0.3.1 docs pin deployment confirmed via [PR #370](https://github.com/onsager-ai/agent-workbench/pull/370) at `1c539fc4eb47bd1ad619dc761d89ca1ebcc639bc`; canonical English and Chinese installation links are in the posts and X long post.
- [ ] List both posts on Friday, December 11 (`unlisted: false`) and complete Duhem QA on the final listed pages. These are the only remaining gates. GitHub Discussions and WeChat are skipped for this launch.
