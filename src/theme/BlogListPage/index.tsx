import React, {type ReactNode} from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import {useHistory, useLocation} from '@docusaurus/router';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import useIsBrowser from '@docusaurus/useIsBrowser';
import {HtmlClassNameProvider, PageMetadata, ThemeClassNames} from '@docusaurus/theme-common';
import BlogLayout from '@theme/BlogLayout';
import BlogListPaginator from '@theme/BlogListPaginator';
import BlogListPageStructuredData from '@theme/BlogListPage/StructuredData';
import type {Props} from '@theme/BlogListPage';
import BlogPostItems from '@theme/BlogPostItems';
import SearchMetadata from '@theme/SearchMetadata';
import {AudiencePill, audienceLabels, audiences, isAudience} from '../../components/BlogAudience';
import audienceIndex from '../../data/blog-audience-index.json';

const filters = ['all', ...audiences] as const;
type Filter = typeof filters[number];
type Locale = keyof typeof audienceIndex;
type Post = typeof audienceIndex[Locale][number];

function AudiencePostCard({post, locale, dateFormat}: {post: Post; locale: Locale; dateFormat: Intl.DateTimeFormat}) {
  const {permalink, title, date, readingTimeMinutes, audience, description, tags} = post;
  return (
    <article className="card blog-audience-card">
      <div className="card__body">
        <h2><Link to={permalink}>{title}</Link></h2>
        <div className="blog-audience-meta">
          <time dateTime={date}>{dateFormat.format(new Date(date))}</time>
          <span aria-hidden="true">·</span>
          <span>{locale === 'zh' ? `${readingTimeMinutes} 分钟阅读` : `${readingTimeMinutes} min read`}</span>
          {isAudience(audience) && <AudiencePill audience={audience} locale={locale} />}
        </div>
        {description && <p>{description}</p>}
        {tags.length > 0 && (
          <ul className="blog-audience-card__tags">
            {tags.map(tag => (
              <li key={tag.permalink}><Link to={tag.permalink}>{tag.label}</Link></li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

export default function BlogListPage(props: Props): ReactNode {
  const {metadata, items, sidebar} = props;
  const {i18n, siteConfig} = useDocusaurusContext();
  const location = useLocation();
  const history = useHistory();
  const isBrowser = useIsBrowser();
  const locale = i18n.currentLocale === 'zh' ? 'zh' : 'en';
  const posts = audienceIndex[locale];
  const requestedAudience = new URLSearchParams(location.search).get('audience');
  // The static page always contains the default list. Apply the URL filter
  // after hydration so direct links and reloads match the server markup.
  const active: Filter = isBrowser && isAudience(requestedAudience) ? requestedAudience : 'all';
  const counts = {all: posts.length, general: 0, technical: 0};
  for (const {audience} of posts) {
    if (isAudience(audience)) counts[audience]++;
  }

  function selectAudience(filter: Filter) {
    const params = new URLSearchParams(location.search);
    if (filter === 'all') params.delete('audience');
    else params.set('audience', filter);
    const search = params.toString();
    history.replace({...location, search: search ? `?${search}` : ''});
  }

  const matchingPosts = posts.filter(post => post.audience === active);
  const dateFormat = new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'en', {
    dateStyle: 'long',
    timeZone: 'UTC',
  });
  return (
    <HtmlClassNameProvider className={clsx(ThemeClassNames.wrapper.blogPages, ThemeClassNames.page.blogListPage)}>
      <PageMetadata
        title={metadata.permalink === '/' ? siteConfig.title : metadata.blogTitle}
        description={metadata.blogDescription}
      />
      <SearchMetadata tag="blog_posts_list" />
      <BlogListPageStructuredData {...props} />
      <BlogLayout sidebar={sidebar}>
        <div className="blog-audience-filter" role="group" aria-label={locale === 'zh' ? '按受众筛选' : 'Filter by audience'}>
          {filters.map(filter => (
            <button
              key={filter}
              type="button"
              aria-pressed={active === filter}
              onClick={() => selectAudience(filter)}>
              {audienceLabels[locale][filter]} ({counts[filter]})
            </button>
          ))}
        </div>
        <p className="blog-audience-filter__hint">
          {locale === 'zh'
            ? '通俗：讲清来龙去脉与结论 · 技术：架构、代码与实测数据'
            : 'General: plain-language takeaways · Technical: architecture, code & numbers'}
        </p>
        {active === 'all' ? (
          <>
            <BlogPostItems items={items} />
            <BlogListPaginator metadata={metadata} />
          </>
        ) : matchingPosts.length > 0 ? (
          <div className="blog-audience-cards">
            {matchingPosts.map(post => (
              <AudiencePostCard key={post.permalink} post={post} locale={locale} dateFormat={dateFormat} />
            ))}
          </div>
        ) : (
          <p role="status">{locale === 'zh' ? '暂无面向这类读者的文章。' : 'No posts for this audience yet.'}</p>
        )}
      </BlogLayout>
    </HtmlClassNameProvider>
  );
}
