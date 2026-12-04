import {mkdirSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {calculateReadingTime} from '@docusaurus/plugin-content-blog/lib/readingTime.js';
import docusaurusUtils from '@docusaurus/utils';
import blog from './blog-category.js';

const {DEFAULT_PARSE_FRONT_MATTER, normalizeTags, parseMarkdownFile, readDataFile} = docusaurusUtils;
const {categories, blogPath, directories, localizedPosts, readPosts, root} = blog;
const english = readPosts('en');
const chinese = readPosts('zh');

async function generateLocale(locale) {
  const tagsFile = await readDataFile({
    filePath: 'tags.yml',
    contentPaths: {contentPath: directories.en, contentPathLocalized: directories[locale]},
  });
  const entries = [];
  for (const post of localizedPosts(locale, english, chinese)) {
    const {file, source, parsedName, slug} = post;
    const {frontMatter, content, contentTitle, excerpt} = await parseMarkdownFile({
      filePath: file,
      fileContent: source,
      parseFrontMatter: DEFAULT_PARSE_FRONT_MATTER,
      removeContentTitle: true,
    });
    if (frontMatter.unlisted === true || frontMatter.draft === true) continue;
    if (!categories.includes(frontMatter.category)) {
      throw new Error(`${file}: expected category: essays, engineering, or guides`);
    }

    const rawDate = frontMatter.date;
    const date = typeof rawDate === 'string' ? new Date(`${rawDate}Z`) : rawDate ?? parsedName.date;
    if (!date || Number.isNaN(date.getTime())) {
      throw new Error(`${file}: expected a valid frontmatter or filename date`);
    }
    const tags = normalizeTags({
      options: {onInlineTags: 'ignore'},
      source: file,
      frontMatterTags: frontMatter.tags,
      tagsBaseRoutePath: blogPath(locale, 'tags'),
      tagsFile,
    }).map(({label, permalink}) => ({label, permalink}));

    entries.push({
      slug: slug.replace(/^\/+/, ''),
      permalink: blogPath(locale, slug),
      title: frontMatter.title ?? contentTitle ?? parsedName.text,
      description: frontMatter.description ?? excerpt,
      date: date.toISOString(),
      readingTimeMinutes: Math.ceil(calculateReadingTime(
        content.replace(/<details\b[\s\S]*?<\/details>/gi, ''),
        locale,
      )),
      category: frontMatter.category,
      tags,
    });
  }
  return entries.sort((a, b) => b.date.localeCompare(a.date) || a.permalink.localeCompare(b.permalink, 'en'));
}

const en = await generateLocale('en');
const zh = await generateLocale('zh');
const destination = path.join(root, 'src', 'data', 'blog-category-index.json');
mkdirSync(path.dirname(destination), {recursive: true});
writeFileSync(destination, `${JSON.stringify({en, zh}, null, 2)}\n`);
console.log(`Indexed ${en.length} EN and ${zh.length} ZH blog routes.`);
