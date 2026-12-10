# Kirzner 0.1.0 — Dec 10 promo pack

## X single long post (EN)

Every post and reply waits for your approval. Kirzner v0.1.0 keeps publishing decisions in one local workspace.
One local Rust binary and a SQLite queue put human approval before every post or reply; external agents handle drafting and execution.

Keep business records, approvals, and publishing history together while external AI agents handle drafting and execution. Prepare manual handoffs for publishing platforms, or use approval-first workflows for Bluesky and GitHub Releases. Kirzner runs on your machine by default; its web service listens on `127.0.0.1`, so add authentication before exposing it beyond your machine.

Read the X Article: <X_ARTICLE_URL>

## WeChat Official Account bundle (ZH)

**标题**

Kirzner 0.1.0：把发布前后的决定放在同一处

**摘要**

Kirzner 帮助集中管理业务记录、审批和发布历史，由外部 AI 代理负责起草与执行。

**原文链接**

https://www.marvinzhang.dev/zh/blog/kirzner-v0-1-0

**正文**

发布不只是写稿。还要决定写什么，检查外部工具准备的材料，批准发布，并记下之后发生了什么。Kirzner 0.1.0 是一个本地优先的工作空间，帮助独立创业者和小团队把这些记录放在一起。

Kirzner 默认把业务记录、审批和发布历史保存在自己的电脑上。你可以通过本地网页界面和命令行准备内容、检查返回的材料并记录结果。外部 AI 代理仍负责自己的起草和执行；Kirzner 不会运行这些代理，也不会自动重试外部写入操作。

你可以用 Kirzner 为掘金、知乎、CSDN、思否、博客园、V2EX、简书和开源中国准备手动交接包。Bluesky 发布和 GitHub Releases 则通过带审批步骤的工作流完成，并在发布后检查内容是否已公开可见。X 和微信公众号可以之后再连接。

工作区使用 SQLite 保存本地数据，并使用 AES-256-GCM 加密保存的服务商凭据。网页服务默认只监听 `127.0.0.1`，也就是只能从本机访问的地址。这个边界不等于身份验证；没有增加身份验证前，不要把服务直接暴露到公网。

Kirzner 延续了 ArtiPub 项目。核心代码采用 MIT 许可，移植的发布逻辑保留 BSD-3-Clause 许可说明。更多产品信息请查看 https://github.com/onsager-ai/kirzner/releases/tag/kirzner-v0.1.0 。

## Notes

- The four-post Bluesky launch thread was published on Dec 8 and directly links to the [Kirzner v0.1.0 GitHub Release notes](https://github.com/onsager-ai/kirzner/releases/tag/kirzner-v0.1.0). Post 3 mentions the self-hosting guide, which readers can reach from the release notes; this pack does not duplicate the thread.
- Cover: `static/img/blog/kirzner-v0-1-0/cover.png` (1672×941, SHA-256 `38ee021f960386791ed809c515bab62f516733c5b1c90232c41c47aa9e253a7f`, zero internal names).
- WeChat paste page [中文](https://www.marvinzhang.dev/wechat/kirzner-v0-1-0.html), SHA-256 `d760ae16f068c6095ad2ce3570ab78ca7fdb75e4f299b817147b5b325f7aed30`.
- X Article paste helper [English](https://www.marvinzhang.dev/x/kirzner-v0-1-0-en.html), SHA-256 `c852f40a0d6eff113bcd7823021fb3c6c8a6ae5f2835e988454fa224a68b62bb`.
