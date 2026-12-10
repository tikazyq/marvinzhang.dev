import React from 'react';
import clsx from 'clsx';
import Translate from '@docusaurus/Translate';
import Link from '@docusaurus/Link';
import {
  HtmlClassNameProvider,
  PageMetadata,
  ThemeClassNames,
} from '@docusaurus/theme-common';
import {useBlogTagsPostsPageTitle} from '@docusaurus/theme-common/internal';
import type {
  BlogPaginatedMetadata,
  BlogPost,
  BlogSidebar,
} from '@docusaurus/plugin-content-blog';
import BlogLayout from '@theme/BlogLayout';
import BlogListPaginator from '@theme/BlogListPaginator';
import BlogPostItems from '@theme/BlogPostItems';
import SearchMetadata from '@theme/SearchMetadata';
import Unlisted from '@theme/ContentVisibility/Unlisted';
import Heading from '@theme/Heading';

type Tag = {
  label: string;
  description?: string;
  allTagsPath: string;
  count: number;
  unlisted: boolean;
};

type Props = {
  tag: Tag;
  items: BlogPost[];
  sidebar: BlogSidebar;
  listMetadata: BlogPaginatedMetadata;
};

function BlogTagsPostsPageMetadata({tag}: Pick<Props, 'tag'>) {
  const title = useBlogTagsPostsPageTitle(tag);
  return (
    <>
      <PageMetadata title={title} description={tag.description} />
      <SearchMetadata tag="blog_tags_posts" />
    </>
  );
}

function BlogTagsPostsPageContent({tag, items, sidebar, listMetadata}: Props) {
  // Docusaurus keeps all posts when every post for a tag is unlisted so that
  // the noindex tag route can still be opened directly. Keep that route, but
  // do not render its unlisted article cards.
  const visibleTag = tag.unlisted ? {...tag, count: 0} : tag;
  const visibleItems = tag.unlisted ? [] : items;
  const title = useBlogTagsPostsPageTitle(visibleTag);

  return (
    <BlogLayout sidebar={sidebar}>
      {tag.unlisted && <Unlisted />}
      <header className="margin-bottom--xl">
        <Heading as="h1">{title}</Heading>
        {tag.description && <p>{tag.description}</p>}
        <Link href={tag.allTagsPath}>
          <Translate
            id="theme.tags.tagsPageLink"
            description="The label of the link targeting the tag list page">
            View All Tags
          </Translate>
        </Link>
      </header>
      <BlogPostItems items={visibleItems} />
      {!tag.unlisted && <BlogListPaginator metadata={listMetadata} />}
    </BlogLayout>
  );
}

export default function BlogTagsPostsPage(props: Props) {
  return (
    <HtmlClassNameProvider
      className={clsx(
        ThemeClassNames.wrapper.blogPages,
        ThemeClassNames.page.blogTagPostListPage,
      )}>
      <BlogTagsPostsPageMetadata {...props} />
      <BlogTagsPostsPageContent {...props} />
    </HtmlClassNameProvider>
  );
}
