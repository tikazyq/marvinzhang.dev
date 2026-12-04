const {readdirSync, readFileSync} = require('node:fs');
const path = require('node:path');
const matter = require('gray-matter');
const {parseBlogFileName} = require('@docusaurus/plugin-content-blog/lib/blogUtils.js');
const {normalizeUrl} = require('@docusaurus/utils');

const root = path.join(__dirname, '..');
const directories = {
  en: path.join(root, 'blog'),
  zh: path.join(root, 'i18n', 'zh', 'docusaurus-plugin-content-blog'),
};
const categories = ['essays', 'engineering', 'guides'];

function readPosts(locale) {
  const directory = directories[locale];
  return readdirSync(directory, {recursive: true, withFileTypes: true})
    .filter(entry => entry.isFile() && /\.mdx?$/.test(entry.name))
    .map(entry => path.relative(directory, path.join(entry.parentPath ?? entry.path, entry.name)))
    .sort()
    .map(filename => {
      const file = path.join(directory, filename);
      const source = readFileSync(file, 'utf8');
      try {
        const {data} = matter(source);
        const parsedName = parseBlogFileName(filename);
        return {file, filename, source, data, parsedName, slug: data.slug ?? parsedName.slug};
      } catch (error) {
        throw new Error(`${path.relative(root, file)}: ${error.message}`);
      }
    });
}

// Docusaurus discovers English filenames and prefers the translation of each
// filename when building the Chinese locale.
function localizedPosts(locale, english, chinese) {
  const translations = new Map(chinese.map(post => [post.filename, post]));
  return english
    .filter(({filename}) =>
      !filename.split('/').some(part => part.startsWith('_')) &&
      !/\.test\.mdx?$/.test(filename))
    .map(post => locale === 'zh' ? translations.get(post.filename) ?? post : post);
}

function blogPath(locale, slug = '') {
  return normalizeUrl([locale === 'zh' ? '/zh/blog' : '/blog', slug]);
}

module.exports = {categories, blogPath, directories, localizedPosts, readPosts, root};
