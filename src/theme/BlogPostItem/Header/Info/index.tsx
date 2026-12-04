import React, {type ReactNode} from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {useBlogPost} from '@docusaurus/plugin-content-blog/client';
import OriginalInfo from '@theme-original/BlogPostItem/Header/Info';
import type {Props} from '@theme/BlogPostItem/Header/Info';
import {CategoryPill, isCategory} from '../../../../components/BlogCategory';

export default function BlogPostItemHeaderInfo(props: Props): ReactNode {
  const {metadata: {frontMatter: {category}}} = useBlogPost();
  const {i18n} = useDocusaurusContext();
  if (!isCategory(category)) {
    return <OriginalInfo {...props} />;
  }

  return (
    <div className="blog-category-meta margin-vert--md">
      <OriginalInfo {...props} />
      <CategoryPill category={category} locale={i18n.currentLocale === 'zh' ? 'zh' : 'en'} />
    </div>
  );
}
