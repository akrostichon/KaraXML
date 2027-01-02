import test from 'node:test';
import assert from 'node:assert/strict';
import { asset, allowed } from './src/policy.ts';

test('only fixed app resources and local media blobs cross the request filter', () => {
  assert.equal(asset('kara://editor/'), 'index.html');
  assert.equal(asset('kara://editor/renderer.js'), 'renderer.js');
  assert.ok(allowed('blob:kara://editor/123', 'media'));
  assert.ok(!allowed('blob:kara://editor/123', 'script'));
  for (const url of [
    'file:///C:/Windows/win.ini',
    'kara://editor/main.js',
    'kara://editor/../package.json',
    'kara://editor/%2e%2e%2fsecret',
    'kara://editor.evil/',
    'https://example.org',
    'blob:https://example.org/123',
    'data:text/html,test',
  ]) {
    assert.equal(asset(url), undefined);
    assert.equal(allowed(url, 'media'), false);
  }
});
