const assert = require('node:assert/strict');
const { blogSlug } = require('./validate-internal-links.js');

for (const link of ['/blog/example-post', '/zh/blog/example-post']) {
  assert.equal(blogSlug(link), 'example-post');
}

for (const link of [
  'https://marvinzhang.dev/blog/example-post',
  'https://www.marvinzhang.dev/zh/blog/example-post',
]) {
  assert.equal(blogSlug(link), 'example-post');
}

for (const link of [
  'blog/example-post',
  './blog/example-post',
  '../blog/example-post',
  '//www.marvinzhang.dev/blog/example-post',
  'http://marvinzhang.dev/blog/example-post',
  'https://example.com/blog/example-post',
]) {
  assert.equal(blogSlug(link), null, `unexpectedly accepted ${link}`);
}
