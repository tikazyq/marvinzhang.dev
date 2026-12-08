import Head from '@docusaurus/Head';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useEffect} from 'react';

export default function ExploreAiAgentLandscapeRedirect(): JSX.Element {
  const {i18n} = useDocusaurusContext();
  const isChinese = i18n.currentLocale === 'zh';
  const targetPath = isChinese
    ? '/zh/blog/nine-months-later-grading-my-2026-ai-agent-predictions#explore-it-yourself'
    : '/blog/nine-months-later-grading-my-2026-ai-agent-predictions#explore-it-yourself';

  useEffect(() => {
    window.location.replace(targetPath);
  }, [targetPath]);

  return (
    <main>
      <Head>
        <title>{isChinese ? 'AI Agent 版图' : 'Explore the AI Agent Landscape'}</title>
        <meta name="robots" content="noindex" />
        <link rel="canonical" href={`https://www.marvinzhang.dev${targetPath}`} />
        <meta httpEquiv="refresh" content={`0; url=${targetPath}`} />
      </Head>
      <h1>{isChinese ? 'AI Agent 版图' : 'Explore the AI Agent Landscape'}</h1>
      <p>
        {isChinese ? '页面正在跳转。' : 'This page is redirecting.'}{' '}
        <a href={targetPath}>{isChinese ? '如果没有跳转，请点击这里。' : 'Continue to the article.'}</a>
      </p>
    </main>
  );
}
