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
import SearchMetadata from '@theme/SearchMetadata';
import {CategoryPill, categoryLabels, categories, isCategory} from '../../components/BlogCategory';
import categoryIndex from '../../data/blog-category-index.json';

const filters = ['all', ...categories] as const;
type Filter = typeof filters[number];
type Locale = keyof typeof categoryIndex;
type Post = {
  permalink: string;
  title: string;
  date: string;
  readingTimeMinutes?: number;
  category: unknown;
  description: string;
  tags: ReadonlyArray<{label: string; permalink: string}>;
};

function BlogPostCard({post, locale, dateFormat}: {post: Post; locale: Locale; dateFormat: Intl.DateTimeFormat}) {
  const {permalink, title, date, readingTimeMinutes, category, description, tags} = post;
  return (
    <article className="card blog-category-card">
      <div className="card__body">
        <h2><Link to={permalink}>{title}</Link></h2>
        <div className="blog-category-meta">
          <time dateTime={date}>{dateFormat.format(new Date(date))}</time>
          {readingTimeMinutes !== undefined && (
            <>
              <span aria-hidden="true">·</span>
              <span>{locale === 'zh' ? `${readingTimeMinutes} 分钟阅读` : `${readingTimeMinutes} min read`}</span>
            </>
          )}
          {isCategory(category) && <CategoryPill category={category} locale={locale} />}
        </div>
        {description && <p>{description}</p>}
        {tags.length > 0 && (
          <ul className="blog-category-card__tags">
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
  const posts = categoryIndex[locale];
  const requestedCategory = new URLSearchParams(location.search).get('category');
  // The static page always contains the default list. Apply the URL filter
  // after hydration so direct links and reloads match the server markup.
  const active: Filter = isBrowser && isCategory(requestedCategory) ? requestedCategory : 'all';
  const counts = {all: posts.length, essays: 0, engineering: 0, guides: 0};
  for (const {category} of posts) {
    if (isCategory(category)) counts[category]++;
  }

  function selectCategory(filter: Filter) {
    const params = new URLSearchParams(location.search);
    if (filter === 'all') params.delete('category');
    else params.set('category', filter);
    const search = params.toString();
    history.replace({...location, search: search ? `?${search}` : ''});
  }

  // Keep Docusaurus's listed items, order, and page boundaries for All.
  // Category tabs search the full locale index independently of the current page.
  const visiblePosts: Post[] = active === 'all'
    ? items.map(({content: {metadata: post}}) => ({
        permalink: post.permalink,
        title: post.title,
        date: new Date(post.date).toISOString(),
        readingTimeMinutes: post.readingTime === undefined ? undefined : Math.ceil(post.readingTime),
        category: post.frontMatter.category,
        description: post.description,
        tags: post.tags,
      }))
    : posts.filter(post => post.category === active);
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
        <div className="blog-category-filter" role="group" aria-label={locale === 'zh' ? '按类别筛选' : 'Filter by category'}>
          {filters.map(filter => (
            <button
              key={filter}
              type="button"
              aria-pressed={active === filter}
              onClick={() => selectCategory(filter)}>
              {categoryLabels[locale][filter]} ({counts[filter]})
            </button>
          ))}
        </div>
        <p className="blog-category-filter__hint">
          {locale === 'zh'
            ? '思考：观点与管理 · 工程：架构与实证 · 实战：步骤与教程'
            : 'Essays: ideas & management · Engineering: architecture & audits · Guides: hands-on walkthroughs'}
        </p>
        {visiblePosts.length > 0 ? (
          <div className="blog-category-cards">
            {visiblePosts.map(post => (
              <BlogPostCard key={post.permalink} post={post} locale={locale} dateFormat={dateFormat} />
            ))}
          </div>
        ) : active !== 'all' && (
          <p role="status">{locale === 'zh' ? '暂无此类别的文章。' : 'No posts in this category yet.'}</p>
        )}
        {active === 'all' && <BlogListPaginator metadata={metadata} />}
      </BlogLayout>
    </HtmlClassNameProvider>
  );
}
