import React, {type ReactNode} from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useBlogPost} from '@docusaurus/plugin-content-blog/client';
import OriginalInfo from '@theme-original/BlogPostItem/Header/Info';
import type {Props} from '@theme/BlogPostItem/Header/Info';
import {AudiencePill, isAudience} from '../../../../components/BlogAudience';

export default function BlogPostItemHeaderInfo(props: Props): ReactNode {
  const {metadata: {frontMatter: {audience}}} = useBlogPost();
  const {i18n} = useDocusaurusContext();
  if (!isAudience(audience)) {
    return <OriginalInfo {...props} />;
  }

  return (
    <div className="blog-audience-meta margin-vert--md">
      <OriginalInfo {...props} />
      <AudiencePill audience={audience} locale={i18n.currentLocale === 'zh' ? 'zh' : 'en'} />
    </div>
  );
}
