import React, { useRef, useEffect, useState } from 'react';
import clsx from 'clsx';
import Layout from '@theme/Layout';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import { SiGithub, SiX, SiLinkedin, SiWechat } from 'react-icons/si';
import { HiOutlineMail } from 'react-icons/hi';
import styles from './about.module.css';

function ChineseAbout() {
  const [isWechatActive, setIsWechatActive] = useState(false);
  const wechatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wechatRef.current && !wechatRef.current.contains(event.target as Node)) setIsWechatActive(false);
    }
    if (isWechatActive) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isWechatActive]);

  return (
    <Layout title="关于 Marvin Zhang" description="了解 Marvin Zhang 的工程实践与开源项目。">
      <div className={clsx('hero hero--primary', styles.heroBanner)}>
        <div className="container">
          <h1 className="hero__title">关于 Marvin Zhang</h1>
          <p className="hero__subtitle">工程负责人 · AI 智能体基础设施 · 开源项目作者</p>
        </div>
      </div>
      <main className="container margin-vert--lg">
        <section className={styles.englishSection}>
          <h2>关于</h2>
          <p>我专注于 AI 智能体基础设施和开发者工具，也以资深工程师或技术负责人身份，打造提升软件团队效率的系统。我在全栈工程、数据与分析、AI 产品等领域有十余年经验，也带领过工程团队。</p>
          <p>作为创始人和产品建设者，我创建了 Crawlab 和 Onsager AI 开源工具集。我在 <a href="https://marvinzhang.dev">marvinzhang.dev</a> 分享工程实践与项目经验。</p>
        </section>
        <section className={styles.englishSection}>
          <h2>项目与实践</h2>
          <div className={styles.trackRecord}>
            <article className={styles.trackCard}>
              <h3>Crawlab</h3>
              <p>开源分布式网络爬虫平台，基于 Go、TypeScript 和 Vue 构建，支持 Python、Node.js、Go 和 Java。项目获得超过 12,200 个 GitHub 星标、1,880 次分叉和 100 万次以上 Docker Hub 下载，并被小米、西门子和 Garmin 等团队采用。</p>
              <p><a href="https://github.com/crawlab-team/crawlab">GitHub</a> · <a href="https://www.crawlab.cn">Crawlab</a> · <a href="/zh/blog/crawlab">项目故事</a></p>
            </article>
            <article className={styles.trackCard}>
              <h3>AI 开发者工具与智能体基础设施</h3>
              <p>我用 Rust、TypeScript 和 Go 开发开源工具：<a href="https://github.com/onsager-ai/agent-workbench">Agent Workbench（AWB）</a>提供多智能体工作流与策略钩子，v0.2.62 支持 Linux、macOS 和 Windows；<a href="https://github.com/onsager-ai/tolmap">Tolmap</a>是可在本地命令行与浏览器中使用的确定性代码地图；<a href="https://github.com/onsager-ai/duhem">Duhem</a>以 v0.9.7 提供确定性的用户可见发布验收检查；<a href="https://github.com/onsager-ai/kirzner">Kirzner</a>用于跨平台文章发布与分发；<a href="https://github.com/codervisor/leanspec">LeanSpec</a>支持规格驱动开发；<a href="https://github.com/onsager-ai/semon">Semon</a>记录智能体运行遥测；<a href="https://github.com/onsager-ai/ostrom">Ostrom</a>管理工作流约定。</p>
              <p><a href="/zh/blog/introducing-tolmap">Tolmap 介绍</a> · <a href="/zh/blog/introducing-agent-workbench">Agent Workbench 介绍</a> · <a href="/zh/projects">浏览全部项目</a></p>
            </article>
            <article className={styles.trackCard}>
              <h3>多智能体工程组织实践</h3>
              <p>设计并运行由 12 位 AI 经理组成的工程工作流，跨越多种编程智能体环境，并记录治理审计与实际运行经验。</p>
              <p><a href="/zh/blog/from-five-ai-managers-to-twelve">从五位 AI 经理到十二位</a> · <a href="/zh/blog/managing-managers-a-chief-pm-agent-and-the-coordination-tax">管理经理：首席 PM 智能体与协调成本</a> · <a href="/zh/blog/stop-babysitting-your-agent">如何不再时刻盯着智能体</a> · <a href="/zh/blog/cheap-code-scarce-attention">代码变便宜，注意力仍稀缺</a></p>
            </article>
            <article className={styles.trackCard}>
              <h3>工程管理与全栈系统</h3>
              <p>十余年经验涵盖 Rust、Go、TypeScript 和 Python 全栈工程，以及早期的 C#、Java 企业系统；也包括敏捷与 Scrum 团队管理、数据治理、Power BI 分析平台、ETL 流程，以及基于 AWS、Azure、Docker 和 GitHub Actions 的云端交付与持续集成。</p>
            </article>
          </div>
        </section>
        <section className={styles.englishSection}>
          <h2>联系</h2>
          <div className={styles.contactButtons}>
            <a href="mailto:tikazyq@163.com" className={clsx('button', styles.contactButton)} title="电子邮件" aria-label="电子邮件"><HiOutlineMail className={styles.contactIcon} /></a>
            <a href="https://github.com/tikazyq" className={clsx('button', styles.contactButton)} target="_blank" rel="noopener noreferrer" title="GitHub" aria-label="GitHub"><SiGithub className={styles.contactIcon} /></a>
            <a href="https://x.com/marvinzhang89" className={clsx('button', styles.contactButton)} target="_blank" rel="noopener noreferrer" title="X" aria-label="X"><SiX className={styles.contactIcon} /></a>
            <a href="https://www.linkedin.com/in/marvinzhang89/" className={clsx('button', styles.contactButton)} target="_blank" rel="noopener noreferrer" title="LinkedIn" aria-label="LinkedIn"><SiLinkedin className={styles.contactIcon} /></a>
            <div ref={wechatRef} className={clsx(styles.wechatButton, {[styles.wechatActive]: isWechatActive})} title="微信二维码" onClick={(e) => { e.stopPropagation(); setIsWechatActive(!isWechatActive); }}>
              <SiWechat className={styles.wechatIcon} />
              <div className={styles.wechatTooltip}><img src="/img/contacts/qr.jpg" alt="微信二维码" className={styles.qrImage} /><p>扫码添加我的微信</p><p className={styles.wechatId}>微信号：tikazyq1</p></div>
            </div>
          </div>
        </section>
      </main>
    </Layout>
  );
}

function About() {
  const {i18n} = useDocusaurusContext();
  const isZh = i18n.currentLocale === 'zh';
  const [isWechatActive, setIsWechatActive] = useState(false);
  const wechatRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wechatRef.current && !wechatRef.current.contains(event.target as Node)) setIsWechatActive(false);
    }
    if (isWechatActive) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isWechatActive]);
  if (isZh) return <ChineseAbout />;

  return (
    <Layout title="About Marvin Zhang" description="Engineering leader, AI agent infrastructure builder, and open-source author.">
      <div className={clsx('hero hero--primary', styles.heroBanner)}>
        <div className="container">
          <h1 className="hero__title">About Marvin Zhang</h1>
          <p className="hero__subtitle">Engineering Leader · AI Agent Infrastructure · Open Source Author</p>
        </div>
      </div>
      <main className="container margin-vert--lg">
        <section className={styles.englishSection}>
          <h2>About</h2>
          <p>I build AI agent infrastructure and developer tools, and work as a senior individual contributor or tech lead on systems that make software teams more effective. I also lead engineering teams, drawing on more than 10 years across full-stack engineering, data and analytics, and AI-enabled products.</p>
          <p>As a founder and product builder, I created Crawlab and the Onsager AI open-source suite. I write about engineering and these projects at <a href="https://marvinzhang.dev">marvinzhang.dev</a>.</p>
        </section>
        <section className={styles.englishSection}>
          <h2>Verified Track Record</h2>
          <div className={styles.trackRecord}>
            <article className={styles.trackCard}>
              <h3>Crawlab</h3>
              <p>Creator and maintainer of an open-source distributed web crawler platform built with Go, TypeScript, and Vue, supporting Python, Node.js, Go, and Java. The project has 12,200+ GitHub stars, 1,880+ forks, and 1M+ Docker Hub downloads, and is used by teams including Xiaomi, Siemens, and Garmin.</p>
              <p><a href="https://github.com/crawlab-team/crawlab">GitHub</a> · <a href="https://www.crawlab.cn">Crawlab</a> · <a href="/blog/crawlab">Project story</a></p>
            </article>
            <article className={styles.trackCard}>
              <h3>AI Developer &amp; Agent Infrastructure</h3>
              <p>Author of open-source developer tools across Rust, TypeScript, and Go: <a href="https://github.com/onsager-ai/kirzner">Kirzner</a> (3,100+ stars, cross-platform publishing), <a href="https://github.com/codervisor/leanspec">LeanSpec</a> (300+ stars, spec-driven development), <a href="https://github.com/onsager-ai/agent-workbench">Agent Workbench</a> (multi-agent workflows and policy hooks for Claude Code and Codex; v0.2.62 supports Linux, macOS, and Windows), <a href="https://github.com/onsager-ai/tolmap">Tolmap</a> (deterministic local/CLI and browser code map), <a href="https://github.com/onsager-ai/duhem">Duhem</a> (v0.9.7 deterministic user-facing release acceptance checks), <a href="https://github.com/onsager-ai/semon">Semon</a> (agent telemetry), and <a href="https://github.com/onsager-ai/ostrom">Ostrom</a> (workflow governance).</p>
              <p><a href="/blog/introducing-tolmap">Tolmap project story</a> · <a href="/projects">Browse the projects</a></p>
            </article>
            <article className={styles.trackCard}>
              <h3>Operating a Multi-Agent Engineering Organization</h3>
              <p>Designed and operated a 12-manager AI engineering workflow across coding harnesses, documenting measured governance audits and operational lessons.</p>
              <p><a href="/blog/from-five-ai-managers-to-twelve">From Five AI Managers to Twelve</a> · <a href="/blog/managing-managers-a-chief-pm-agent-and-the-coordination-tax">Managing Managers</a> · <a href="/blog/stop-babysitting-your-agent">How Do I Stop Babysitting My Agent?</a> · <a href="/blog/cheap-code-scarce-attention">Cheap Code, Scarce Attention</a></p>
            </article>
            <article className={styles.trackCard}>
              <h3>Engineering Leadership &amp; Full-Stack Systems</h3>
              <p>More than 10 years spanning full-stack engineering in Rust, Go, TypeScript, and Python, with earlier enterprise systems in C# and Java; Agile/Scrum team leadership; data governance; Power BI analytics platforms; ETL pipelines; and cloud and CI delivery with AWS, Azure, Docker, and GitHub Actions.</p>
            </article>
          </div>
        </section>
        <section className={styles.englishSection}>
          <h2>Connect</h2>
          <div className={styles.contactButtons}>
            <a href="mailto:tikazyq@163.com" className={clsx('button', styles.contactButton)} title="Email" aria-label="Email"><HiOutlineMail className={styles.contactIcon} /></a>
            <a href="https://github.com/tikazyq" className={clsx('button', styles.contactButton)} target="_blank" rel="noopener noreferrer" title="GitHub" aria-label="GitHub"><SiGithub className={styles.contactIcon} /></a>
            <a href="https://x.com/marvinzhang89" className={clsx('button', styles.contactButton)} target="_blank" rel="noopener noreferrer" title="X" aria-label="X"><SiX className={styles.contactIcon} /></a>
            <a href="https://www.linkedin.com/in/marvinzhang89/" className={clsx('button', styles.contactButton)} target="_blank" rel="noopener noreferrer" title="LinkedIn" aria-label="LinkedIn"><SiLinkedin className={styles.contactIcon} /></a>
            <div ref={wechatRef} className={clsx(styles.wechatButton, {[styles.wechatActive]: isWechatActive})} title="WeChat QR code" onClick={(e) => { e.stopPropagation(); setIsWechatActive(!isWechatActive); }}>
              <SiWechat className={styles.wechatIcon} />
              <div className={styles.wechatTooltip}><img src="/img/contacts/qr.jpg" alt="WeChat QR Code" className={styles.qrImage} /><p>Scan to add me on WeChat</p><p className={styles.wechatId}>WeChat ID: tikazyq1</p></div>
            </div>
          </div>
        </section>
      </main>
    </Layout>
  );
}

export default About;
