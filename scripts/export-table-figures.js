// Export-only MDX directive: a comment immediately followed by one Markdown table.
const DIRECTIVE = /\{\/\* export-table-figures: ([^\n]+) \*\/\}\n((?:\|[^\n]*\|\n)+)/g;

function figureTables(markdown, baseUrl = '') {
  return markdown.replace(DIRECTIVE, (_, spec, table) => {
    if (!/^\|[\s|:-]+\|\n/m.test(table)) throw new Error('Figure directive must precede a Markdown table');
    return spec.split(' ; ').map((entry) => {
      const [src, alt] = entry.split(' | ');
      if (!/^\/img\/[^\s]+\.png$/.test(src) || !alt) throw new Error(`Invalid export figure: ${entry}`);
      return `![${alt}](${baseUrl}${src})`;
    }).join('\n\n') + '\n';
  });
}

module.exports = { DIRECTIVE, figureTables };
