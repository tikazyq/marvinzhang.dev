import React from 'react';
import clsx from 'clsx';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import { SiGithub } from 'react-icons/si';
import { HiOutlineExternalLink, HiOutlineBookOpen, HiOutlineMail } from 'react-icons/hi';
import GitHubStarsBadge from '../components/GitHubStarsBadge';
import styles from './projects.module.css';

interface ProjectContent {
  title: string;
  description: string;
}

interface Project {
  id: string;
  content: {
    en: ProjectContent;
    zh: ProjectContent;
  };
  image?: string;
  tags: string[];
  githubUrl?: string;
  githubStars?: number;
  liveUrl?: string;
  blogUrl?: string;
}

const projects: Project[] = [
  // Open Source Projects
  {
    id: 'crawlab',
    content: {
      en: {
        title: 'Crawlab',
        description: 'Distributed web scraping management platform supporting multiple programming languages and frameworks. A comprehensive solution for large-scale data collection with advanced scheduling, monitoring, and team collaboration features.',
      },
      zh: {
        title: 'Crawlab',
        description: '分布式网络爬虫管理平台，支持多种编程语言和框架。为大规模数据收集提供全面解决方案，具有高级调度、监控和团队协作功能。',
      },
    },
    image: '/img/projects/crawlab.svg',
    tags: ['Open Source', 'Go', 'Web Scraping'],
    githubUrl: 'https://github.com/crawlab-team/crawlab',
    liveUrl: 'https://www.crawlab.cn',
    blogUrl: '/blog/crawlab',
  },
  {
    id: 'artipub',
    content: {
      en: {
        title: 'Kirzner (formerly ArtiPub)',
        description: 'Cross-platform article publishing and content distribution tool, rewritten in Rust (formerly ArtiPub). Helps technical writers publish and sync articles across WeChat, Zhihu, Juejin, and other platforms. Legacy Node.js ArtiPub remains archived on legacy/artipub.',
      },
      zh: {
        title: 'Kirzner（原 ArtiPub）',
        description: '跨平台文章发布与内容分发工具，现已用 Rust 重写（原 ArtiPub）。帮助技术作者将文章同步发布到微信、知乎、掘金等多个平台，初代 Node.js 版源码归档在 legacy/artipub 分支。',
      },
    },
    image: '/img/projects/artipub.png',
    tags: ['Open Source', 'Rust', 'Content Management'],
    githubUrl: 'https://github.com/onsager-ai/kirzner',
    blogUrl: '/blog/artipub',
  },
  {
    id: 'devlog',
    content: {
      en: {
        title: 'Devlog',
        description: 'Persistent memory system for AI-assisted development. Solves the critical problem of AI memory loss during extended development sessions by maintaining structured, searchable logs of tasks, decisions, and progress across conversations.',
      },
      zh: {
        title: 'Devlog',
        description: '面向AI辅助开发的持久化内存系统。通过维护任务、决策和进度的结构化可搜索日志，解决AI在长期开发会话中的内存丢失关键问题。',
      },
    },
    image: '/img/projects/devlog.svg',
    tags: ['Open Source', 'AI', 'MCP', 'TypeScript'],
    githubUrl: 'https://github.com/codervisor/devlog',
  },
  
  // AI Projects
  {
    id: 'crawlab-ai',
    content: {
      en: {
        title: 'Crawlab AI',
        description: 'Next-generation intelligent web crawler powered by Large Language Models (LLM). Automatically extracts structured data from websites without manual rule configuration, revolutionizing data collection workflows.',
      },
      zh: {
        title: 'Crawlab AI',
        description: '由大型语言模型（LLM）驱动的下一代智能网络爬虫。无需手动规则配置即可自动从网站提取结构化数据，革命性地改变数据收集工作流程。',
      },
    },
    image: '/img/projects/crawlab.svg',
    tags: ['AI', 'Python', 'Web Scraping'],
    blogUrl: '/blog/crawlab-ai',
  },
  {
    id: 'sread',
    content: {
      en: {
        title: 'SRead',
        description: 'Intelligent reading assistant powered by AI. Provides smart summarization, Q&A capabilities, and mind mapping for articles and documents. Available as web app and Chrome extension for enhanced reading experience.',
      },
      zh: {
        title: 'SRead (思阅)',
        description: 'AI驱动的智能阅读助手。为文章和文档提供智能摘要、问答功能和思维导图。提供网页应用和Chrome扩展，增强阅读体验。',
      },
    },
    image: '/img/projects/sread.svg',
    tags: ['AI', 'JavaScript', 'Reading Assistant'],
    blogUrl: '/blog/sread',
  },
  {
    id: 'webspot',
    content: {
      en: {
        title: 'WebSpot',
        description: 'Intelligent web service to automatically detect web content and extract information from HTML pages. Uses advanced algorithms to identify meaningful elements, tables, and structured data for automated web scraping and content analysis.',
      },
      zh: {
        title: 'WebSpot',
        description: '智能网络服务，自动检测网页内容并从HTML页面提取信息。使用先进算法识别有意义的元素、表格和结构化数据，用于自动化网页抓取和内容分析。',
      },
    },
    tags: ['Open Source', 'Python', 'Web Content Detection'],
    githubUrl: 'https://github.com/crawlab-team/webspot',
  },
];

// Generate alphabet avatar URL
function generateAlphabetAvatar(title: string): string {
  const firstLetter = title.charAt(0).toUpperCase();
  const colors = [
    '3498db', // blue
    'e74c3c', // red
    '2ecc71', // green
    'f39c12', // orange
    '9b59b6', // purple
    '1abc9c', // turquoise
    'e67e22', // carrot
    '34495e', // wet asphalt
  ];
  const colorIndex = title.charCodeAt(0) % colors.length;
  const bgColor = colors[colorIndex];
  
  return `https://ui-avatars.com/api/?name=${firstLetter}&background=${bgColor}&color=ffffff&size=128&format=svg&bold=true`;
}

function ProjectCard({project}: {project: Project; key?: string}) {
  const {i18n} = useDocusaurusContext();
  const currentLocale = i18n.currentLocale as 'en' | 'zh';
  const content = project.content[currentLocale];
  const imageUrl = project.image || generateAlphabetAvatar(content.title);

  return (
    <div className={clsx('col col--6', styles.projectCard)}>
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <img src={imageUrl} alt={content.title} className={styles.projectImage} />
          <div className={styles.projectInfo}>
            {(project.liveUrl || project.blogUrl || project.githubUrl) ? (
              <Link
                to={project.liveUrl || project.blogUrl || project.githubUrl}
                className={styles.projectTitleLink}
                target={project.liveUrl || project.githubUrl ? "_blank" : undefined}
                rel={project.liveUrl || project.githubUrl ? "noopener noreferrer" : undefined}
              >
                <h3 className={styles.projectTitle}>{content.title}</h3>
              </Link>
            ) : (
              <h3 className={styles.projectTitle}>{content.title}</h3>
            )}
            {project.githubUrl && (
              <GitHubStarsBadge 
                githubUrl={project.githubUrl}
                showLoading={false}
              />
            )}
          </div>
        </div>
        <p className={styles.projectDescription}>{content.description}</p>
        <div className={styles.projectTags}>
          {project.tags.map((tag) => (
            <span 
              key={tag} 
              className={styles.tag}
              data-category={tag === 'Open Source' || tag === 'AI' ? tag : undefined}
            >
              {tag}
            </span>
          ))}
        </div>
        <div className={styles.projectLinks}>
          {project.githubUrl && (
            <Link
              to={project.githubUrl}
              className={clsx('button button--sm button--outline button--primary', styles.projectLink)}
              target="_blank"
              rel="noopener noreferrer">
              <SiGithub className={styles.buttonIcon} />
              <Translate id="projects.github">GitHub</Translate>
            </Link>
          )}
          {project.liveUrl && (
            <Link
              to={project.liveUrl}
              className={clsx('button button--sm button--primary', styles.projectLink)}
              target="_blank"
              rel="noopener noreferrer">
              <HiOutlineExternalLink className={styles.buttonIcon} />
              <Translate id="projects.live">Live Demo</Translate>
            </Link>
          )}
          {project.blogUrl && (
            <Link
              to={project.blogUrl}
              className={clsx('button button--sm button--secondary', styles.projectLink)}>
              <HiOutlineBookOpen className={styles.buttonIcon} />
              <Translate id="projects.blog">Read More</Translate>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

function ChineseProjects() {
  return (
    <Layout
      title={translate({
        id: 'projects.title',
        message: 'Projects',
        description: 'The title of the projects page'
      })}
      description={translate({
        id: 'projects.description',
        message: 'Explore Marvin Zhang\'s portfolio of open-source projects, AI applications, and technical innovations in web scraping, data analysis, and machine learning.',
        description: 'The description of the projects page'
      })}>
      
      <div className={clsx('hero hero--primary', styles.heroBanner)}>
        <div className="container">
          <h1 className="hero__title">
            <Translate id="projects.hero.title">My Projects</Translate>
          </h1>
          <p className="hero__subtitle">
            <Translate id="projects.hero.subtitle">
              Open-source projects, AI applications, and technical innovations
            </Translate>
          </p>
        </div>
      </div>

      <main>
        <div className="container margin-vert--lg">
          
          {/* All Projects */}
          <section className="margin-bottom--xl">
            <div className="text--center margin-bottom--lg">
              <h2 className={styles.sectionTitle}>
                <Translate id="projects.all.title">Featured Projects</Translate>
              </h2>
              <p className={styles.sectionDescription}>
                <Translate id="projects.all.description">
                  A collection of my work spanning open-source development, AI applications, and technical innovations
                </Translate>
              </p>
            </div>
            <div className={clsx('row', styles.projectsRow)}>
              {projects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          </section>

          {/* Call to Action */}
          <section className={styles.ctaSection}>
            <div className="text--center">
              <h2>
                <Translate id="projects.cta.title">Interested in Collaboration?</Translate>
              </h2>
              <p className={styles.ctaDescription}>
                <Translate id="projects.cta.description">
                  I'm always open to discussing new projects, opportunities, and innovative ideas.
                </Translate>
              </p>
              <div className={styles.ctaButtons}>
                <Link
                  to="https://github.com/tikazyq"
                  className="button button--primary button--lg margin-right--md"
                  target="_blank"
                  rel="noopener noreferrer">
                  <SiGithub className={styles.buttonIcon} />
                  <Translate id="projects.cta.github">View All Repositories</Translate>
                </Link>
                <Link
                  to="/about"
                  className="button button--secondary button--lg">
                  <HiOutlineMail className={styles.buttonIcon} />
                  <Translate id="projects.cta.contact">Get in Touch</Translate>
                </Link>
              </div>
            </div>
          </section>

        </div>
      </main>
    </Layout>
  );
}

const englishProjects = [
  {name: 'Crawlab', stack: 'Go / TypeScript', description: 'Distributed web crawler management platform with 12,200+ GitHub stars.', repo: 'https://github.com/crawlab-team/crawlab', live: 'https://www.crawlab.cn', blog: '/blog/crawlab', image: '/img/projects/crawlab.svg'},
  {name: 'Agent Workbench (awb)', stack: 'JavaScript / Node', description: 'Skills and policy hooks for running Claude Code and Codex agents as one Manager + Worker team.', repo: 'https://github.com/onsager-ai/agent-workbench', blog: '/blog/introducing-agent-workbench', image: '/img/blog/2026-11-21-introducing-agent-workbench/how-it-works-light.svg'},
  {name: 'Tolmap', stack: 'Rust / TypeScript', description: 'A deterministic code map that turns Git repositories into named districts, dependency routes, and CLI queries for humans and coding agents.', repo: 'https://github.com/onsager-ai/tolmap', image: '/img/blog/2026-11-30-introducing-tolmap/01-vite-overview.png'},
  {name: 'Duhem', stack: 'Rust', description: 'Deterministic acceptance verification that gates releases on user-facing checks against real candidate builds.', repo: 'https://github.com/onsager-ai/duhem', blog: '/blog/introducing-duhem', image: '/img/blog/2026-11-30-gating-releases-on-user-facing-checks-with-duhem/duhem-dashboard-overview.png'},
  {name: 'Kirzner (formerly ArtiPub)', stack: 'Rust', description: 'Cross-platform technical article publishing and distribution, rewritten in Rust; 3,100+ GitHub stars.', repo: 'https://github.com/onsager-ai/kirzner', blog: '/blog/artipub', image: '/img/projects/artipub.png'},
  {name: 'LeanSpec', stack: 'Rust', description: 'A lightweight Spec-Driven Development framework for AI-assisted engineering; 300+ GitHub stars.', repo: 'https://github.com/codervisor/leanspec'},
  {name: 'Semon', stack: 'Rust', description: 'Local-first agent harness telemetry for offline analysis of Claude Code and Codex.', repo: 'https://github.com/onsager-ai/semon'},
  {name: 'Ostrom', stack: 'TypeScript', description: 'Commons-style governance for agent workflow conventions, with provenance and falsifiable preconditions.', repo: 'https://github.com/onsager-ai/ostrom'},
];

function EnglishProjects() {
  return (
    <Layout title="Projects" description="Current open-source software projects by Marvin Zhang.">
      <div className={clsx('hero hero--primary', styles.heroBanner)}><div className="container"><h1 className="hero__title">Projects</h1><p className="hero__subtitle">Open-source tools for data collection, software development, and AI agent workflows</p></div></div>
      <main className="container margin-vert--lg">
        <div className={styles.englishProjects}>
          {englishProjects.map((project) => (
            <article className={styles.englishProjectCard} key={project.name}>
              {project.image && <img src={project.image} alt={`${project.name} ${project.name === 'Crawlab' ? 'icon' : 'screenshot'}`} className={clsx(styles.englishProjectImage, project.name === 'Crawlab' && styles.englishProjectIcon)} />}
              <div className={styles.englishProjectBody}>
                <p className={styles.englishProjectStack}>{project.stack}</p>
                <h2>{project.name}</h2>
                <p>{project.description}</p>
                <div className={styles.englishProjectLinks}>
                  <a href={project.repo} target="_blank" rel="noopener noreferrer">GitHub</a>
                  {project.live && <a href={project.live} target="_blank" rel="noopener noreferrer">Website</a>}
                  {project.blog && <Link to={project.blog}>Article</Link>}
                </div>
              </div>
            </article>
          ))}
        </div>
      </main>
    </Layout>
  );
}

function Projects() {
  const {i18n} = useDocusaurusContext();
  const isZh = i18n.currentLocale === 'zh';
  return isZh ? <ChineseProjects /> : <EnglishProjects />;
}

export default Projects;
