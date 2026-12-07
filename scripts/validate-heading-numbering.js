#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const contentRoots = [
  path.join(root, 'blog'),
  path.join(root, 'i18n/zh/docusaurus-plugin-content-blog'),
];
const errors = [];

function findMarkdownFiles(directory) {
  return fs.readdirSync(directory, {withFileTypes: true}).flatMap(entry => {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) return findMarkdownFiles(filename);
    return entry.isFile() && /\.mdx?$/.test(entry.name) ? [filename] : [];
  });
}

function numericPrefix(title) {
  const dotted = title.match(/^(\d+(?:\.\d+)+)(?:\.)?(?:\s+|、|：|:|）|\)|$)/);
  if (dotted) return dotted[1].split('.').map(Number);
  const simple = title.match(/^([1-9]\d?)(?:\.|、|）|\)|：|:)(?:\s+|$|(?!\d))/);
  return simple ? [Number(simple[1])] : null;
}

function stripIgnoredLines(lines) {
  const ignored = new Set();
  let index = 0;
  if (lines[0]?.replace(/^\uFEFF/, '').trim() === '---') {
    ignored.add(0);
    for (index = 1; index < lines.length; index++) {
      ignored.add(index);
      if (lines[index].trim() === '---') break;
    }
  }

  let fence = null;
  for (; index < lines.length; index++) {
    const line = lines[index];
    if (fence) {
      ignored.add(index);
      const close = line.match(/^\s{0,3}(`+|~+)\s*$/);
      if (close && close[1][0] === fence.character && close[1].length >= fence.length) fence = null;
      continue;
    }
    const open = line.match(/^\s{0,3}(`{3,}|~{3,})(.*)$/);
    if (open) {
      fence = {character: open[1][0], length: open[1].length};
      ignored.add(index);
    }
  }
  return ignored;
}

function validateFile(filename) {
  const relative = path.relative(root, filename).split(path.sep).join('/');
  const lines = fs.readFileSync(filename, 'utf8').split(/\r?\n/);
  const ignored = stripIgnoredLines(lines);
  const latestAtLevel = new Map();
  const dottedSequences = new Map();
  const simpleSubSequences = new Map();
  const topLevelNumbers = [];

  const report = (line, reason, heading) => {
    errors.push(`${relative}:${line}: ${reason} ("${heading}")`);
  };

  lines.forEach((line, index) => {
    if (ignored.has(index)) return;
    const match = line.match(/^(#{2,4})\s+(.+?)\s*#*$/);
    if (!match) return;
    const level = match[1].length;
    const title = match[2];
    const parts = numericPrefix(title);
    const heading = {level, parts};
    const lineNumber = index + 1;

    if (parts && parts.length >= 2) {
      const expectedLevel = parts.length + 1;
      if (level !== expectedLevel) {
        report(lineNumber, `dotted heading must be level ${expectedLevel}`, title);
      }
      const parent = latestAtLevel.get(level - 1);
      if (!parent) {
        report(lineNumber, `dotted heading has no level ${level - 1} parent`, title);
      } else if (!parent.parts || parent.parts.length !== parts.length - 1 ||
          !parent.parts.every((part, partIndex) => part === parts[partIndex])) {
        report(lineNumber, `parent must have numeric prefix ${parts.slice(0, -1).join('.')}`, title);
      }
      if (parent) {
        const previous = dottedSequences.get(parent) || 0;
        const expected = previous + 1;
        if (parts.at(-1) !== expected) {
          report(lineNumber, `dotted sequence must start at 1 and increment by 1 (expected ${expected})`, title);
        }
        dottedSequences.set(parent, parts.at(-1));
      }
    } else if (parts?.length === 1 && level === 2) {
      topLevelNumbers.push({number: parts[0], lineNumber, title});
    } else if (parts?.length === 1 && level === 3) {
      const parent = latestAtLevel.get(2);
      if (parent) {
        const previous = simpleSubSequences.get(parent) || 0;
        const expected = previous + 1;
        if (parts[0] !== expected) {
          report(lineNumber, `simple subsection sequence must start at 1 and increment by 1 (expected ${expected})`, title);
        }
        simpleSubSequences.set(parent, parts[0]);
      }
    }

    latestAtLevel.set(level, heading);
  });

  topLevelNumbers.forEach(({number, lineNumber, title}, index) => {
    const expected = index + 1;
    if (number !== expected) {
      report(lineNumber, `top-level section sequence must start at 1 and increment by 1 (expected ${expected})`, title);
    }
  });
}

const files = contentRoots.flatMap(findMarkdownFiles).sort();
for (const filename of files) validateFile(filename);

if (errors.length) {
  for (const error of errors) console.error(error);
  process.exitCode = 1;
} else {
  console.log(`validate:heading-numbering: checked ${files.length} files, 0 issues`);
}
