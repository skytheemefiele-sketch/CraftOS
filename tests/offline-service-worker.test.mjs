import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('service worker never caches private API responses and caches only static assets', async()=>{
  const source=await readFile(new URL('../public/sw.js',import.meta.url),'utf8');
  assert.match(source,/url\.pathname\.startsWith\('\/api\/'\)\)return/);
  assert.match(source,/\['script','style','image','font','worker'\]\.includes\(request\.destination\)/);
  assert.match(source,/caches\.match\('\/index\.html'\)/);
  assert.match(source,/await cache\.put\(request,response\.clone\(\)\);await cache\.put\('\/index\.html',response\.clone\(\)\)/,'navigation shell must be fully written before the fetch event completes');
  const apiGuard=source.indexOf("if(url.pathname.startsWith('/api/'))return;");
  const staticGuard=source.indexOf("if(!['script','style','image','font','worker'].includes(request.destination))return;");
  const assetCache=source.indexOf('cache.put(request,response.clone())',staticGuard);
  assert.ok(apiGuard>=0&&staticGuard>apiGuard&&assetCache>staticGuard,'API guard must run before static-asset caching');
});
