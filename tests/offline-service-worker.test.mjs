import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('service worker never caches private API responses and caches only static assets', async()=>{
  const source=await readFile(new URL('../public/sw.js',import.meta.url),'utf8');
  assert.match(source,/url\.pathname\.startsWith\('\/api\/'\)\)return/);
  assert.match(source,/\['script','style','image','font','worker'\]\.includes\(request\.destination\)/);
  assert.match(source,/caches\.match\('\/index\.html'\)/);
  assert.doesNotMatch(source,/cache\.put\(request/);
});
