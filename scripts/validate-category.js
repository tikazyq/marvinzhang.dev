#!/usr/bin/env node

const path = require('node:path');
const {categories, readPosts, root} = require('./blog-category');

// Docusaurus displays the English post on the Chinese site until it has a translation.
const sreadFallback = '2023-10-24-sread-chrome-extension-released.mdx';

function validateCategory() {
  const english = readPosts('en');
  const chinese = readPosts('zh');
  const errors = [];
  const relativeFile = ({file}) => path.relative(root, file);
  for (const post of [...english, ...chinese]) {
    if (!categories.includes(post.data.category)) {
      errors.push(`${relativeFile(post)}: expected category: essays, engineering, or guides`);
    }
  }

  const originals = new Map(english.map(post => [post.filename, post]));
  const translations = new Map(chinese.map(post => [post.filename, post]));
  let pairs = 0;
  let fallbacks = 0;
  for (const original of english) {
    const translation = translations.get(original.filename);
    if (!translation) {
      if (original.filename === sreadFallback) fallbacks++;
      else errors.push(`${relativeFile(original)}: missing Chinese translation`);
      continue;
    }
    pairs++;
    if (original.data.category !== translation.data.category) {
      errors.push(
        `${relativeFile(original)} (${original.data.category}) and ` +
        `${relativeFile(translation)} (${translation.data.category}) must have the same category`,
      );
    }
  }
  for (const translation of chinese) {
    if (!originals.has(translation.filename)) {
      errors.push(`${relativeFile(translation)}: missing English original with the same filename`);
    }
  }

  if (errors.length) throw new Error(errors.join('\n'));
  console.log(
    `Category validated for ${english.length} EN and ${chinese.length} ZH posts ` +
    `(${pairs} translation pairs, English fallbacks: ${fallbacks}).`,
  );
}

try {
  validateCategory();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
