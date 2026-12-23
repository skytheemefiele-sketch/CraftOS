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
  await page.getByRole('heading',{name:'Properties',exact:true}).waitFor();
  console.log('P0-17: contextual Properties heading');
  for (const name of ['Tool','Object','Frame','Document']) {
    const tab=page.getByRole('tab',{name,exact:true});
    await tab.click(); assert.equal(await tab.getAttribute('aria-selected'),'true');
  }
  console.log('P0-19: four property contexts');
  await page.getByRole('button',{name:'Project settings'}).click();
  const width=page.getByRole('spinbutton',{name:'Document width'});
  await width.fill('1280'); assert.equal(await width.inputValue(),'1280');
  await page.getByRole('checkbox',{name:'Transparent document background'}).check();
  await page.getByRole('button',{name:'Project settings'}).click();
  await page.getByRole('button',{name:'Pan tool'}).click();
  const canvas=page.locator('canvas.rig-canvas'); const rect=await canvas.boundingBox(); assert.ok(rect);
  await page.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);
  await page.mouse.down(); await page.mouse.move(rect.x+rect.width/2+50,rect.y+rect.height/2+20,{steps:5}); await page.mouse.up();
  await page.mouse.wheel(0,-200);
  await page.getByRole('button',{name:'Fit stage'}).click();
  await page.getByText('100%',{exact:true}).first().waitFor();
  console.log('P0-13: pan, wheel zoom and fit controls');
  await page.getByRole('button',{name:'Local projects',exact:true}).first().click();
  await page.getByRole('button',{name:'Save local project',exact:true}).click();
  await page.getByRole('button',{name:'Recovery history'}).click();
  const recover=page.getByRole('button',{name:/^Recover /}).first();
  await recover.waitFor({timeout:15000});
  await recover.click();
  await page.waitForURL(/\/motion\/scene-/);
  await page.getByRole('button',{name:'Local projects',exact:true}).first().click();
  await page.getByRole('button',{name:'＋ New local project'}).click();
  await page.getByRole('tab',{name:'Object',exact:true}).click();
  await page.getByRole('button',{name:'Drawing 1',exact:true}).first().waitFor();
  console.log('P0-08: new local project from inspector');
  await page.getByRole('button',{name:'Select tool',exact:true}).click();
  await page.getByRole('button',{name:'Rig select tool',exact:true}).click();
  await page.getByRole('button',{name:'Edit vector points',exact:true}).click();
  await page.getByRole('button',{name:'02 Pose',exact:true}).click();
  console.log('P0-10: distinct object, point, rig and pose tools');
  // Direct links must never silently create a starter character.
  for (const preset of [null,'blank','hero','chibi','tall']) {
    const id='route-acceptance-'+(preset??'none');
    await page.goto(base+'/motion/'+id+(preset?'?preset='+preset:''));
    await page.locator('canvas.rig-canvas').waitFor();
    await page.getByRole('tab',{name:'Document',exact:true}).click();
    if (!preset || preset==='blank') {
      await page.getByText('This is a blank artwork-first document.',{exact:false}).waitFor();
      assert.equal(await page.getByText('BONE HIERARCHY',{exact:false}).count(),0);
    } else {
      await page.getByRole('tab',{name:'Object',exact:true}).click();
      await page.getByRole('button',{name:'Drawing 1',exact:true}).waitFor({state:'hidden'});
    }
  }
  console.log('P0-09: direct no-preset and named-preset routes');
  await page.goto(base+'/motion/route-context-acceptance');
  await page.locator('canvas.rig-canvas').waitFor();
  await page.getByRole('button',{name:'Brush tool',exact:true}).click();
  await page.getByLabel('Brush spacing',{exact:true}).waitFor();
  await page.getByLabel('Brush tip',{exact:true}).selectOption('square');
  await page.getByLabel('Brush texture',{exact:true}).waitFor();
  assert.equal(await page.getByText('BONE HIERARCHY',{exact:false}).count(),0);
  await page.getByRole('button',{name:'Stroke eraser tool',exact:true}).click();
  await page.getByLabel('Eraser preset',{exact:true}).selectOption('fine');
  await page.getByLabel('Eraser hardness',{exact:true}).waitFor();
  await page.getByLabel('Eraser opacity',{exact:true}).waitFor();
  await page.getByLabel('Eraser pressure',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Select tool',exact:true}).click();
  await page.getByText('Nothing selected. Select artwork or a bone with the corresponding tool.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Document settings',exact:true}).click();
  assert.equal(await page.getByRole('tab',{name:'Document',exact:true}).getAttribute('aria-selected'),'true');
  await page.getByRole('tab',{name:'Frame',exact:true}).click();
  await page.getByText('FRAME PROPERTIES',{exact:true}).waitFor();
  await page.getByText('Cel',{exact:true}).waitFor();
  await page.getByLabel('Frame pose interpolation',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Blank cel',exact:true}).waitFor();
  await page.getByRole('tab',{name:'Tool',exact:true}).click();
  await page.getByRole('button',{name:'Select tool',exact:true}).click();
  assert.equal(await page.getByText('Nothing selected. Select artwork or a bone with the corresponding tool.',{exact:true}).count(),1);
  assert.equal(await page.getByText('BONE HIERARCHY',{exact:false}).count(),0);
  assert.equal(await page.getByText('DOCUMENT PROPERTIES',{exact:true}).count(),1);
  await page.getByRole('tab',{name:'Frame',exact:true}).click();
  await page.getByText('FRAME PROPERTIES',{exact:true}).waitFor();
  await page.getByText('Cel',{exact:true}).waitFor();
  await page.getByText('Exposure',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Blank cel',exact:true}).click();
  await page.getByLabel('Frame pose interpolation',{exact:true}).waitFor();
  await page.getByRole('tab',{name:'Tool',exact:true}).click();
  await page.getByRole('button',{name:'Brush tool',exact:true}).click();
  await page.getByLabel('Brush spacing',{exact:true}).waitFor();
  assert.equal(await page.getByText('BONE HIERARCHY',{exact:false}).count(),0);
  await page.getByRole('button',{name:'Rig select tool',exact:true}).click();
  const stage=page.locator('canvas.rig-canvas');const box=await stage.boundingBox();assert.ok(box);
  await page.mouse.click(box.x+box.width*.1,box.y+box.height*.1);
  await page.getByText('Nothing selected. Select artwork or a bone with the corresponding tool.',{exact:true}).waitFor();
  console.log('P0-12/18/26/27: missed selection, tool context and frame inspector');
  console.log('P0-18/20/21/27: contextual brush, eraser and empty selection controls');
  await page.goto(base+'/create');
  for (const name of ['Hero rig','Chibi rig','Tall rig']) {
    await page.getByRole('heading',{name,exact:true}).waitFor();
  }
  console.log('P0-05: optional starter templates remain available');
} finally { await browser.close(); }
