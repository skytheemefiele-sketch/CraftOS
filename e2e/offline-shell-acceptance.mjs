import { chromium } from 'playwright';
import assert from 'node:assert/strict';

// Run against the production preview, not the Vite development server.
const browser = await chromium.launch({headless:true});
const context = await browser.newContext();
const page = await context.newPage();
const base = process.env.CRAFTOS_E2E_URL || 'http://127.0.0.1:4174';
const browserErrors=[];
const failedRequests=[];
page.on('pageerror',error=>browserErrors.push(error.message));
page.on('console',message=>{if(message.type()==='error')browserErrors.push(message.text());});
page.on('requestfailed',request=>failedRequests.push({url:request.url(),failure:request.failure()?.errorText}));
try {
  await page.goto(base + '/create');
  await page.getByRole('heading',{name:'Blank canvas'}).waitFor();
  await page.evaluate(async()=>{ await navigator.serviceWorker.ready; });
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  // Reload under service worker control so production bundles are cached.
  await page.reload();
  await page.getByRole('heading',{name:'Blank canvas'}).waitFor();
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(async()=>!!await caches.match('/index.html'));
  await page.waitForFunction(async()=>!!await caches.match(location.href));
  await context.setOffline(true);
  await page.reload();
  try { await page.getByRole('heading',{name:'Blank canvas'}).waitFor({timeout:12000}); }
  catch(error) {
    const diagnostics=await page.evaluate(async()=>({href:location.href,online:navigator.onLine,controller:!!navigator.serviceWorker.controller,cacheKeys:await caches.keys(),cachedRoute:!!await caches.match(location.href),cachedIndex:!!await caches.match('/index.html'),body:document.body.innerText.slice(0,2500)}));
    console.error('OFFLINE_NAVIGATION_DIAGNOSTICS',JSON.stringify({diagnostics,browserErrors,failedRequests}));
    throw error;
  }
  await page.getByRole('heading',{name:'Asset library'}).waitFor();
  await page.locator('.hub-nav').getByRole('button',{name:'Earn',exact:true}).click();
  await page.getByRole('heading',{name:'Earn is safely paused'}).waitFor();
  assert.equal(await page.getByText('earn_claims_enabled = false').count(),1);
  await context.setOffline(false);
  await page.reload();
  await page.getByRole('heading',{name:'Earn is safely paused'}).waitFor();
  console.log('Production preview: cached hub shell reload, offline navigation and reconnect passed.');

  // Warm the studio route and its production assets before disconnecting.
  await page.goto(base + '/motion/offline-acceptance?preset=blank');
  const canvas = page.locator('canvas.rig-canvas');
  await canvas.waitFor();
  await page.waitForLoadState('networkidle');
  const blankPixels = await canvas.evaluate(element => element.toDataURL());
  await context.setOffline(true);
  await page.reload();
  await canvas.waitFor();
  await page.waitForFunction(()=>navigator.onLine===false);
  // A blank preset starts with the Brush tool active; draw while fully offline.
  const bounds = await canvas.boundingBox();
  assert.ok(bounds);
  const startX = bounds.x + bounds.width * 0.38;
  const endX = bounds.x + bounds.width * 0.62;
  const y = bounds.y + bounds.height * 0.52;
  await page.mouse.move(startX,y);
  await page.mouse.down();
  await page.mouse.move(startX + (endX-startX)*0.35,y-18,{steps:5});
  await page.mouse.move(endX,y+8,{steps:5});
  await page.mouse.up();
  await page.getByRole('button',{name:'Save local project',exact:true}).click();
  await page.getByText('Saved locally',{exact:true}).waitFor({timeout:15000});
  await page.reload();
  await canvas.waitFor();
  const restoredPixels = await canvas.evaluate(element => element.toDataURL());
  assert.notEqual(restoredPixels,blankPixels,'offline artwork should survive a reload from local project storage');
  await page.getByRole('button',{name:'Local projects',exact:true}).first().click();
  await page.getByText('Blank animation',{exact:true}).first().waitFor();
  console.log('Production preview: studio opens offline, accepts a drawing, saves locally and restores artwork after offline reload.');
  await context.setOffline(false);
} finally { await browser.close(); }
