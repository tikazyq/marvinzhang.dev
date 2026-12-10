const {readFileSync} = require('node:fs');
const {escapeMarkdownHeadingIds} = require('@docusaurus/utils');
const {globSync} = require('glob');

const posts = [
  'blog/**/*.{md,mdx}',
  'i18n/zh/docusaurus-plugin-content-blog/**/*.{md,mdx}',
];

async function main() {
  const [{createProcessor}, {default: frontmatter}, {default: comment}] = await Promise.all([
    import('@mdx-js/mdx'),
    import('remark-frontmatter'),
    import('@slorber/remark-comment'),
  ]);
  const markdown = createProcessor({format: 'md', remarkPlugins: [frontmatter]});
  const mdx = createProcessor({format: 'mdx', remarkPlugins: [frontmatter, comment]});
  const files = globSync(posts, {nodir: true}).sort();

  for (const file of files) {
    const source = readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
    const isMdx = file.endsWith('.mdx');
    const content = isMdx ? escapeMarkdownHeadingIds(source) : source;
    const parser = isMdx ? mdx : markdown;

    function check(node) {
      if (node.type === 'code' && !node.lang) {
        const {offset, line} = node.position.start;
        // Indented code has no language or opening fence.
        if (/^(?:`{3,}|~{3,})/.test(content.slice(offset))) {
          console.error(`${file}:${line}: code fence needs a language (use text for plain text).`);
          process.exitCode = 1;
        }
      }
      node.children?.forEach(check);
    }

    check(parser.parse({path: file, value: content}));
  }

  if (!process.exitCode) {
    console.log(`Checked code fence languages in ${files.length} blog posts.`);
  }
}

main().catch((error) => {
  console.error(String(error));
  process.exitCode = 1;
});
