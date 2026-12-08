import React from 'react';
import clsx from 'clsx';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import styles from './projects.module.css';

const projects = [
  {name: 'Crawlab', stack: 'Go / TypeScript', description: 'Distributed web crawler management platform with 12,200+ GitHub stars.', descriptionZh: '分布式网络爬虫管理平台，支持多种语言和框架，GitHub 星标超过 12,200。', repo: 'https://github.com/crawlab-team/crawlab', live: 'https://www.crawlab.cn', blog: '/blog/crawlab', image: '/img/projects/crawlab.svg'},
  {name: 'Agent Workbench (AWB)', stack: 'JavaScript / Node.js', description: 'Multi-agent workflow and policy-hook toolkit for Claude Code and Codex, supporting Linux, macOS, and Windows (v0.2.62).', descriptionZh: '面向 Claude Code 和 Codex 的多智能体工作流与策略钩子工具集，支持 Linux、macOS 和 Windows（v0.2.62）。', repo: 'https://github.com/onsager-ai/agent-workbench', blog: '/blog/introducing-agent-workbench', image: '/img/blog/2026-11-21-introducing-agent-workbench/how-it-works-light.svg'},
  {name: 'Tolmap', stack: 'Rust / TypeScript', description: 'A deterministic code map for local CLI and browser use, turning Git repositories into named districts, dependency routes, and queries for people and coding agents.', descriptionZh: '供本地命令行和浏览器使用的确定性代码地图，可将 Git 仓库整理为命名区域、依赖路径和查询结果，服务于开发者与编程智能体。', repo: 'https://github.com/onsager-ai/tolmap', blog: '/blog/introducing-tolmap', image: '/img/blog/2026-11-30-introducing-tolmap/01-vite-overview.png'},
  {name: 'Duhem', stack: 'Rust', description: 'Deterministic, user-facing release acceptance checks against real candidate builds (v0.9.7).', descriptionZh: '针对真实候选构建运行确定性的用户可见验收检查，帮助把关发布（v0.9.7）。', repo: 'https://github.com/onsager-ai/duhem', blog: '/blog/introducing-duhem', image: '/img/blog/2026-11-30-gating-releases-on-user-facing-checks-with-duhem/duhem-dashboard-overview.png'},
  {name: 'Kirzner (formerly ArtiPub)', stack: 'Rust', description: 'Cross-platform technical article publishing and distribution, rewritten in Rust; 3,100+ GitHub stars.', descriptionZh: '跨平台技术文章发布与分发工具，已用 Rust 重写，GitHub 星标超过 3,100。', repo: 'https://github.com/onsager-ai/kirzner', blog: '/blog/artipub', image: '/img/projects/artipub.png'},
  {name: 'LeanSpec', stack: 'Rust', description: 'A lightweight Spec-Driven Development framework for AI-assisted engineering; 300+ GitHub stars.', descriptionZh: '轻量级规格驱动开发（Spec-Driven Development）框架，服务于 AI 辅助工程实践，GitHub 星标超过 300。', repo: 'https://github.com/codervisor/leanspec'},
  {name: 'Semon', stack: 'Rust', description: 'Local-first agent harness telemetry for offline analysis of Claude Code and Codex.', descriptionZh: '本地优先的智能体运行环境遥测工具，可离线分析 Claude Code 与 Codex 的运行数据。', repo: 'https://github.com/onsager-ai/semon'},
  {name: 'AI Agent Landscape', stack: 'Research / Interactive', stackZh: '研究 / 交互', description: 'Explore an interactive map of AI agent engineering practices and public research.', descriptionZh: '通过交互式地图了解 AI 智能体工程实践与公开研究。', repo: 'https://github.com/tikazyq/agent-landscape', live: 'https://agent-landscape.vercel.app'},
  {name: 'Ostrom', stack: 'TypeScript', description: 'Commons-style governance for agent workflow conventions, with provenance and falsifiable preconditions.', descriptionZh: '以公地治理思路管理智能体工作流约定，并记录来源与可验证的前置条件。', repo: 'https://github.com/onsager-ai/ostrom'},
];

function Projects() {
  const {i18n} = useDocusaurusContext();
  const isZh = i18n.currentLocale === 'zh';
  return (
    <Layout title={isZh ? '项目' : 'Projects'} description={isZh ? 'Marvin Zhang 的开源软件项目。' : 'Current open-source software projects by Marvin Zhang.'}>
      <div className={clsx('hero hero--primary', styles.heroBanner)}>
        <div className="container">
          <h1 className="hero__title">{isZh ? '项目' : 'Projects'}</h1>
          <p className="hero__subtitle">{isZh ? '面向数据采集、软件开发与 AI 智能体工作流的开源工具' : 'Open-source tools for data collection, software development, and AI agent workflows'}</p>
        </div>
      </div>
      <main className="container margin-vert--lg">
        <div className={styles.englishProjects}>
          {projects.map((project) => (
            <article className={styles.englishProjectCard} key={project.name}>
              {project.image && <img src={project.image} alt={`${project.name} ${project.name === 'Crawlab' ? 'icon' : 'screenshot'}`} className={clsx(styles.englishProjectImage, project.name === 'Crawlab' && styles.englishProjectIcon)} />}
              <div className={styles.englishProjectBody}>
                <p className={styles.englishProjectStack}>{isZh ? (project.stackZh ?? project.stack) : project.stack}</p>
                <h2>{project.name}</h2>
                <p>{isZh ? project.descriptionZh : project.description}</p>
                <div className={styles.englishProjectLinks}>
                  <a href={project.repo} target="_blank" rel="noopener noreferrer">GitHub</a>
                  {project.live && <a href={project.live} target="_blank" rel="noopener noreferrer">{isZh ? '官网' : 'Website'}</a>}
                  {project.blog && <Link to={isZh ? project.blog.replace('/blog/', '/zh/blog/') : project.blog}>{isZh ? '项目文章' : 'Article'}</Link>}
                </div>
              </div>
            </article>
          ))}
        </div>
      </main>
    </Layout>
  );
}

export default Projects;
