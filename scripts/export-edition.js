const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const undatedSlug = edition => edition.replace(/^\d{4}-\d{2}-\d{2}-/, '');

function selectEditions(entries, query, locales, { partial = false } = {}) {
  let matches = entries;
  if (query) {
    const lower = query.toLowerCase();
    const exact = entries.filter(entry => entry.edition.toLowerCase() === lower);
    const aliases = entries.filter(entry =>
      [entry.slug, undatedSlug(entry.edition)].some(slug => slug.toLowerCase() === lower));
    matches = exact.length ? exact : aliases;
    if (!matches.length && partial) {
      matches = entries.filter(entry =>
        [entry.edition, entry.slug].some(name => name.toLowerCase().includes(lower)));
    }
  }
  matches = matches.filter(entry => locales.includes(entry.locale));
  if (query && !matches.length) throw new Error(`No matching edition for "${query}" (${locales.join(', ')})`);
  if (query && new Set(matches.map(entry => entry.edition)).size > 1) {
    throw new Error(`Ambiguous article "${query}"; use the exact dated edition`);
  }
  return matches;
}

function checkOutputPaths(paths) {
  if (new Set(paths).size !== paths.length) {
    throw new Error('Selected editions share an output path; export one exact dated edition at a time');
  }
}

// All callers finish verification before they write and emit this receipt.
function completeExports(exports) {
  for (const { outputPath, html, cached } of exports) {
    if (!cached) {
      fs.mkdirSync(path.dirname(outputPath), { recursive: true });
      fs.writeFileSync(outputPath, html);
    }
  }
  const receipt = exports.map(({ edition, locale, outputPath, html, count, cached }) => ({
    edition, locale, path: outputPath, sha256: createHash('sha256').update(html).digest('hex'),
    images: count, cached,
  }));
  console.log(`Export verified: ${JSON.stringify(receipt)}`);
}

function exportFailed(error) {
  console.error(`Export incomplete. No handoff was cleared. ${error.message}`);
  process.exitCode = 1;
}

module.exports = { undatedSlug, selectEditions, checkOutputPaths, completeExports, exportFailed };
