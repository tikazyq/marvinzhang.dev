import React, {useEffect} from 'react';
import Head from '@docusaurus/Head';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';

interface BlogRedirectProps {
  slug: string;
}

export default function BlogRedirect({slug}: BlogRedirectProps): React.JSX.Element {
  const {i18n, siteConfig} = useDocusaurusContext();
  const localePrefix = i18n.currentLocale === i18n.defaultLocale ? '' : `/${i18n.currentLocale}`;
  const targetPath = useBaseUrl(`${localePrefix}/blog/${slug}`);
  const canonicalUrl = `${siteConfig.url}${targetPath}`;

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.location.replace(targetPath);
    }
  }, [targetPath]);

  return (
    <>
      <Head>
        <title>Redirecting…</title>
        <meta httpEquiv="refresh" content={`0; url=${targetPath}`} />
        <link rel="canonical" href={canonicalUrl} />
        <meta name="robots" content="noindex" />
      </Head>
      <main style={{padding: '2rem', textAlign: 'center'}}>
        <p>
          Redirecting to <a href={targetPath}>{targetPath}</a>…
        </p>
      </main>
    </>
  );
}
