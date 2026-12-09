const {readFileSync} = require('node:fs');
const {globSync} = require('glob');
const matter = require('gray-matter');

const posts = [
  'blog/**/*.{md,mdx}',
  'i18n/zh/docusaurus-plugin-content-blog/**/*.{md,mdx}',
];

async function main() {
  const {fromMarkdown} = await import('mdast-util-from-markdown');
  const files = globSync(posts, {nodir: true}).sort();

  for (const file of files) {
    const source = readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
    const {content} = matter(source);
    const frontmatterLines = (source.slice(0, source.length - content.length).match(/\r\n|\r|\n/g) || []).length;

    function check(node) {
      if (node.type === 'code' && !node.lang) {
        const {offset, line} = node.position.start;
        // An indented code block also has no language, but has no opening fence.
        if (/^(?:`{3,}|~{3,})/.test(content.slice(offset))) {
          console.error(`${file}:${frontmatterLines + line}: code fence needs a language (use text for plain text).`);
          process.exitCode = 1;
        }
      }
      node.children?.forEach(check);
    }

    check(fromMarkdown(content));
  }

  if (!process.exitCode) {
    console.log(`Checked code fence languages in ${files.length} blog posts.`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
