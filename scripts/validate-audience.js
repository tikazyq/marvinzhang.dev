#!/usr/bin/env node

const path = require('node:path');
const {audiences, blogPath, readPosts, root} = require('./blog-audience');

function validateAudience() {
  const english = readPosts('en');
  const chinese = readPosts('zh');
  const errors = [];
  for (const {file, data} of [...english, ...chinese]) {
    if (!audiences.includes(data.audience)) {
      errors.push(`${path.relative(root, file)}: expected audience: general or technical`);
    }
  }

  const byFilename = new Map(english.map(post => [post.filename, post]));
  const bySlug = new Map(english.map(post => [blogPath('en', post.slug), post]));
  let pairs = 0;
  for (const translation of chinese) {
    const original = byFilename.get(translation.filename) ??
      bySlug.get(blogPath('en', translation.slug));
    if (!original) continue;
    pairs++;
    if (original.data.audience !== translation.data.audience) {
      errors.push(
        `${path.relative(root, original.file)} (${original.data.audience}) and ` +
        `${path.relative(root, translation.file)} (${translation.data.audience}) must have the same audience`,
      );
    }
  }

  if (errors.length) throw new Error(errors.join('\n'));
  console.log(`Audience validated for ${english.length} EN and ${chinese.length} ZH posts (${pairs} translation pairs).`);
}

try {
  validateAudience();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
