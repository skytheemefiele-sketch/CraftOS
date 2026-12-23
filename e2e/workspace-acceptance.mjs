import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({headless:true});
const page = await browser.newPage({viewport:{width:1440,height:1000}});
const base = process.env.CRAFTOS_E2E_URL || 'http://127.0.0.1:4173';
try {
  await page.goto(base+'/create');
  const cards=page.locator('.hub-cards .hub-card');
  await cards.first().getByRole('heading',{name:'Blank canvas'}).waitFor();
  assert.equal(await cards.first().getByRole('heading').textContent(),'Blank canvas');
  console.log('P0-01: blank is first Create option');
  await cards.first().click();
  await page.waitForURL(/\/motion\/scene-.*preset=blank/);
  await page.locator('canvas.rig-canvas').waitFor();
  await page.getByRole('tab',{name:'Document',exact:true}).click();
  await page.getByText('This is a blank artwork-first document.',{exact:false}).waitFor();
  assert.equal(await page.getByText('BONE HIERARCHY',{exact:false}).count(),0);
  console.log('P0-02: blank stage has no rig hierarchy');
  await page.getByRole('tab',{name:'Object',exact:true}).click();
  await page.getByRole('button',{name:'Drawing 1',exact:true}).first().waitFor();
  const layerName=page.getByRole('textbox',{name:'Layer name'}).first();
  await layerName.fill('Drawing acceptance');
  assert.equal(await layerName.inputValue(),'Drawing acceptance');
  await layerName.fill('Drawing 1');
  console.log('P0-03: default drawing layer is editable');
  await page.getByRole('tab',{name:'Document',exact:true}).click();
  await page.getByRole('button',{name:'＋ Add a rig when needed'}).waitFor();
  assert.equal(await page.getByText('BONE HIERARCHY',{exact:false}).count(),0);
  console.log('P0-04: blank remains empty after inspector navigation');
  await page.goto(base+'/create');
  for (const name of ['Hero rig','Chibi rig','Tall rig']) {
    await page.getByRole('heading',{name,exact:true}).waitFor();
  }
  console.log('P0-05: optional starter templates remain available');
} finally { await browser.close(); }
