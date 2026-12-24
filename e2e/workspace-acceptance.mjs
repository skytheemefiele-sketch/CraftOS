import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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
  await page.getByText('Saved locally',{exact:true}).waitFor({timeout:15000});
  const savedUrl=page.url();
  await page.goto(savedUrl);
  await page.locator('canvas.rig-canvas').waitFor();
  await page.getByRole('tab',{name:'Document',exact:true}).click();
  await page.getByRole('button',{name:'Project settings'}).click();
  assert.equal(await page.getByRole('spinbutton',{name:'Document width'}).inputValue(),'1280');
  assert.equal(await page.getByRole('checkbox',{name:'Transparent document background'}).isChecked(),true);
  await page.getByRole('button',{name:'Project settings'}).click();
  await page.getByRole('button',{name:'Local projects',exact:true}).first().click();
  console.log('P0-06/09: saved document route restores dimensions and transparency');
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
  await page.getByLabel('Eraser mode',{exact:true}).selectOption('segment');
  await page.getByLabel('Eraser shape',{exact:true}).selectOption('square');
  await page.getByLabel('Eraser pressure',{exact:true}).check();
  await page.reload();
  await page.getByRole('button',{name:'Stroke eraser tool',exact:true}).click();
  assert.equal(await page.getByLabel('Eraser mode',{exact:true}).inputValue(),'segment');
  assert.equal(await page.getByLabel('Eraser shape',{exact:true}).inputValue(),'square');
  assert.equal(await page.getByLabel('Eraser pressure',{exact:true}).isChecked(),true);
  await page.getByRole('button',{name:'Reset eraser',exact:true}).click();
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

  // Project lifecycle and optional rigging: independent copies and blank persistence.
  await page.goto(base+'/motion/lifecycle-acceptance?preset=blank');
  await page.locator('canvas.rig-canvas').waitFor();
  await page.getByRole('tab',{name:'Document',exact:true}).click();
  await page.getByRole('button',{name:'Project settings'}).click();
  await page.getByRole('spinbutton',{name:'Document width'}).fill('960');
  await page.getByRole('checkbox',{name:'Transparent document background'}).check();
  await page.getByRole('button',{name:'Project settings'}).click();
  await page.getByRole('button',{name:'Save local project',exact:true}).click();
  await page.getByText('Saved locally',{exact:true}).waitFor({timeout:15000});
  const originalUrl=page.url();
  page.once('dialog',dialog=>dialog.accept('Lifecycle copy'));
  await page.getByRole('button',{name:'Save project as',exact:true}).click();
  await page.getByRole('button',{name:'Local projects',exact:true}).first().click();
  await page.getByRole('button',{name:/Lifecycle copy/}).first().waitFor();
  await page.getByRole('button',{name:/Lifecycle copy/}).first().click();
  await page.locator('canvas.rig-canvas').waitFor();
  await page.waitForURL(url=>url.href!==originalUrl);
  await page.getByRole('tab',{name:'Document',exact:true}).click();
  await page.getByRole('button',{name:'Project settings'}).click();
  assert.equal(await page.getByRole('spinbutton',{name:'Document width'}).inputValue(),'960');
  assert.equal(await page.getByRole('checkbox',{name:'Transparent document background'}).isChecked(),true);
  await page.getByRole('button',{name:'Project settings'}).click();
  assert.equal(await page.getByText('BONE HIERARCHY',{exact:false}).count(),0);
  await page.reload();
  await page.locator('canvas.rig-canvas').waitFor();
  await page.getByRole('tab',{name:'Document',exact:true}).click();
  await page.getByText('This is a blank artwork-first document.',{exact:false}).waitFor();
  await page.getByRole('tab',{name:'Object',exact:true}).click();
  await page.getByRole('button',{name:'Drawing 1',exact:true}).first().waitFor();
  await page.getByRole('button',{name:'01 Setup',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Add custom bone tool',exact:true}).getAttribute('class').then(c=>c.includes('active')),true);
  await page.getByRole('button',{name:'02 Pose',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'02 Pose',exact:true}).getAttribute('class').then(c=>c.includes('active')),true);
  await page.getByRole('button',{name:'01 Setup',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'01 Setup',exact:true}).getAttribute('class').then(c=>c.includes('active')),true);
  console.log('P0-06/07, P1-16/28: save-as copy, document settings, blank persistence and rig phases');

  // Brush workflow: independent tool settings, persistence and project presets.
  await page.goto(base+'/motion/brush-acceptance');
  await page.locator('canvas.rig-canvas').waitFor();
  await page.getByRole('button',{name:'Brush tool',exact:true}).click();
  const spacing=page.getByLabel('Brush spacing',{exact:true});
  await spacing.fill('0.65');
  await page.getByLabel('Live stabilization lag',{exact:true}).fill('0.45');
  await page.getByLabel('Brush sizing space',{exact:true}).selectOption('screen');
  await page.getByLabel('Brush tip',{exact:true}).selectOption('square');
  await page.getByRole('button',{name:'Save project brushes',exact:true}).click();
  await page.getByRole('button',{name:'Sketch tool',exact:true}).click();
  await page.getByLabel('Brush spacing',{exact:true}).fill('0.15');
  await page.getByRole('button',{name:'Pencil tool',exact:true}).click();
  await page.getByRole('button',{name:'Brush tool',exact:true}).click();
  assert.equal(await spacing.inputValue(),'0.65');
  assert.equal(await page.getByLabel('Live stabilization lag',{exact:true}).inputValue(),'0.45');
  assert.equal(await page.getByLabel('Brush sizing space',{exact:true}).inputValue(),'screen');
  await page.getByRole('button',{name:'Reset brush',exact:true}).click();
  await page.getByRole('button',{name:'Load project brushes',exact:true}).click();
  assert.equal(await spacing.inputValue(),'0.65');
  assert.equal(await page.getByLabel('Brush tip',{exact:true}).inputValue(),'square');
  await page.getByRole('button',{name:'Sketch tool',exact:true}).click();
  assert.notEqual(await page.getByLabel('Brush spacing',{exact:true}).inputValue(),'0.65');
  await page.getByLabel('Brush spacing',{exact:true}).fill('0.15');
  await page.reload();
  await page.getByRole('button',{name:'Sketch tool',exact:true}).click();
  assert.equal(await page.getByLabel('Brush spacing',{exact:true}).inputValue(),'0.15');
  await page.getByRole('button',{name:'Brush tool',exact:true}).click();
  assert.equal(await page.getByLabel('Brush spacing',{exact:true}).inputValue(),'0.65');
  // Portable preset round trip through the real download and file input.
  const downloadPromise=page.waitForEvent('download');
  await page.getByRole('button',{name:'Export brush preset',exact:true}).click();
  const presetDownload=await downloadPromise;
  const presetPath=await presetDownload.path();
  assert.ok(presetPath);
  await page.getByRole('button',{name:'Reset brush',exact:true}).click();
  const chooserPromise=page.waitForEvent('filechooser');
  await page.getByRole('button',{name:'Import brush preset',exact:true}).click();
  const chooser=await chooserPromise;
  await chooser.setFiles(presetPath);
  await page.waitForFunction(()=>document.querySelector('[aria-label="Brush spacing"]')?.value==='0.65');
  assert.equal(await page.getByLabel('Brush tip',{exact:true}).inputValue(),'square');
  assert.equal(await page.getByLabel('Live stabilization lag',{exact:true}).inputValue(),'0.45');
  console.log('P1-11: exported and reimported brush preset');
  console.log('P0-28/P1-03/P1-11/P1-12/P1-13: independent settings, preset restore, lag and sizing');
  // Per-layer cel exposure editing through the actual timeline controls.
  await page.goto(base+'/motion/cel-acceptance?preset=blank');
  await page.locator('canvas.rig-canvas').waitFor();
  const timeline=page.locator('.timeline');
  await timeline.getByRole('button',{name:'+ Blank cel',exact:true}).click();
  const first=timeline.locator('.exposure-block').first();
  await first.waitFor();
  assert.match(await first.getAttribute('title'),/Frame 0/);
  await timeline.getByRole('button',{name:'Duplicate cel',exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('.timeline .exposure-block').length>=2);
  const second=timeline.locator('.exposure-block[title^="Frame 1 "]');
  await second.waitFor();
  await timeline.getByLabel('Cel exposure hold frames').fill('3');
  await page.waitForFunction(()=>!!document.querySelector('.timeline .exposure-block[title="Frame 1 · hold 3"]'));
  await timeline.getByRole('button',{name:'Cel +1f',exact:true}).click();
  await timeline.locator('.exposure-block[title^="Frame 2 "]').waitFor();
  await timeline.getByRole('button',{name:'Clear exposure',exact:true}).click();
  assert.equal(await timeline.locator('.exposure-block[title^="Frame 2 "]').count(),0);
  console.log('P3-02: create, duplicate, hold, move and clear layer cels');

  // Camera controls and reusable rig library: exercise real UI, not just helpers.
  await page.goto(base+'/motion/library-acceptance?preset=blank');
  const libraryStage=page.locator('canvas.rig-canvas');
  await libraryStage.waitFor();
  await page.getByRole('tab',{name:'Document',exact:true}).click();
  await page.getByLabel('Camera Zoom',{exact:true}).fill('1.5');
  await page.getByRole('button',{name:'Key camera',exact:true}).click();
  await page.getByRole('button',{name:'Hide guides',exact:true}).click();
  await page.getByRole('button',{name:'Show guides',exact:true}).click();
  await page.getByRole('button',{name:'Camera preview',exact:true}).click();
  await page.getByText(/CAMERA PREVIEW/).waitFor();
  await page.getByRole('button',{name:'Camera preview',exact:true}).click();
  assert.equal(await page.getByLabel('Camera Zoom',{exact:true}).inputValue(),'1.5');
  console.log('P4-01: camera key, zoom, guides and preview controls');
  await page.getByRole('button',{name:'Add custom bone tool',exact:true}).click();
  await libraryStage.scrollIntoViewIfNeeded();
  const bounds=await libraryStage.boundingBox(); assert.ok(bounds);
  console.log('Canvas hit',await libraryStage.evaluate(el=>{const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height,document.elementFromPoint(r.x+r.width*.35,r.y+r.height*.4)?.outerHTML.slice(0,180)];}));
  await page.mouse.move(bounds.x+bounds.width*.35,bounds.y+bounds.height*.4);
  await page.mouse.down();
  await page.getByText('Drag to the end joint, then release to create the bone',{exact:false}).waitFor();
  await page.mouse.move(bounds.x+bounds.width*.55,bounds.y+bounds.height*.5,{steps:8});
  await page.waitForTimeout(150);
  await page.mouse.up();
  // Select the bone by its shaft, then its joint, without relying on the hierarchy.
  await page.getByRole('button',{name:'Rig select tool',exact:true}).click();
  await libraryStage.scrollIntoViewIfNeeded();
  const boneBox=await libraryStage.boundingBox();assert.ok(boneBox);
  await page.mouse.click(boneBox.x+boneBox.width*.45,boneBox.y+boneBox.height*.45);
  await page.getByLabel('Custom bone name',{exact:true}).waitFor();
  await page.mouse.click(boneBox.x+boneBox.width*.35,boneBox.y+boneBox.height*.4);
  await page.getByLabel('Custom bone name',{exact:true}).waitFor();
  console.log('P0-11: shaft and joint selection on a custom bone');
  for(const mode of ['Translate','Rotate','Scale','Select']){
    const tool=page.getByRole('button',{name:mode+' bones',exact:true});
    await tool.click();assert.equal(await tool.getAttribute('aria-pressed'),'true');
  }
  const originalBoneName=await page.getByLabel('Custom bone name',{exact:true}).inputValue();
  await page.getByLabel('Bone colour',{exact:true}).fill('#33aa77');
  await page.getByRole('button',{name:'Duplicate branch',exact:true}).click();
  await page.getByLabel('Custom bone name',{exact:true}).waitFor();
  assert.match(await page.getByLabel('Custom bone name',{exact:true}).inputValue(),/copy/);
  const copyName=await page.getByLabel('Custom bone name',{exact:true}).inputValue();
  await page.getByRole('button',{name:originalBoneName,exact:true}).first().click({modifiers:['Shift']});
  await page.getByText('2 SELECTED',{exact:true}).waitFor();
  await page.getByRole('button',{name:originalBoneName,exact:true}).first().click({modifiers:['Shift']});
  await page.getByText('1 SELECTED',{exact:true}).waitFor();
  await page.getByRole('button',{name:copyName,exact:true}).first().click();
  await page.getByLabel('Bone delete policy',{exact:true}).selectOption('detach');
  await page.getByRole('button',{name:'Delete bone',exact:true}).click();
  await page.mouse.click(boneBox.x+boneBox.width*.45,boneBox.y+boneBox.height*.45);
  assert.equal(await page.getByLabel('Custom bone name',{exact:true}).inputValue(),originalBoneName);
  assert.equal(await page.getByLabel('Bone colour',{exact:true}).inputValue(),'#33aa77');
  console.log('P1-23/24: bone colour, branch duplication and safe deletion');
  await page.getByRole('button',{name:'Add custom bone tool',exact:true}).click();
  await libraryStage.scrollIntoViewIfNeeded();
  const branchBox=await libraryStage.boundingBox();assert.ok(branchBox);
  await page.mouse.move(branchBox.x+branchBox.width*.55,branchBox.y+branchBox.height*.5);
  await page.mouse.down();
  await page.getByText('Drag to the end joint, then release to create the bone',{exact:false}).waitFor();
  await page.mouse.move(branchBox.x+branchBox.width*.68,branchBox.y+branchBox.height*.32,{steps:8});
  await page.mouse.up();
  const branchName=await page.getByLabel('Custom bone name',{exact:true}).inputValue();
  const branchRow=page.locator('.bone-row').filter({has:page.getByRole('button',{name:branchName,exact:true})});
  await branchRow.getByText('CHILD',{exact:true}).waitFor();
  const parentSelect=page.getByLabel('Custom bone parent',{exact:true});
  assert.notEqual(await parentSelect.inputValue(),'','child inspector exposes parent');
  await page.getByRole('button',{name:'Enable limits',exact:true}).click();
  const minLimit=page.locator('.custom-bone-editor input[type=number]').first();
  assert.equal(await minLimit.inputValue(),'-90');
  await page.getByRole('button',{name:'Disable limits',exact:true}).click();
  const parentJoint=page.getByLabel('Custom bone parent joint',{exact:true});
  await parentJoint.selectOption('start');assert.equal(await parentJoint.inputValue(),'start');
  await parentJoint.selectOption('end');assert.equal(await parentJoint.inputValue(),'end');
  const childPivot=page.getByLabel('Bone pivot x',{exact:true});
  const childBefore=Number(await childPivot.inputValue());
  await page.getByRole('button',{name:originalBoneName,exact:true}).first().click();
  const parentBefore=Number(await childPivot.inputValue());
  await childPivot.fill(String(parentBefore+.02));
  await page.getByRole('button',{name:branchName,exact:true}).first().click();
  assert.ok(Math.abs(Number(await childPivot.inputValue())-childBefore-.02)<.0001,'parent translation follows through to child');
  await page.getByRole('button',{name:originalBoneName,exact:true}).first().click();
  await childPivot.fill(String(parentBefore));
  await page.getByRole('button',{name:branchName,exact:true}).first().click();
  await page.getByRole('button',{name:'Delete bone',exact:true}).click();
  console.log('P1-17: snap a new branch to an existing joint');
  // A bone drawn away from all existing joints must create an independent root.
  await page.getByRole('button',{name:'Add custom bone tool',exact:true}).click();
  await libraryStage.scrollIntoViewIfNeeded();
  let rootBox=await libraryStage.boundingBox();assert.ok(rootBox);
  await page.mouse.move(rootBox.x+rootBox.width*.15,rootBox.y+rootBox.height*.72);
  await page.mouse.down();
  await page.mouse.move(rootBox.x+rootBox.width*.28,rootBox.y+rootBox.height*.78,{steps:8});
  await page.mouse.up();
  const independentName=await page.getByLabel('Custom bone name',{exact:true}).inputValue();
  const independentRow=page.locator('.bone-row').filter({has:page.getByRole('button',{name:independentName,exact:true})});
  await independentRow.getByText('ROOT',{exact:true}).waitFor();
  // Drag the root base and verify its bind pivot changes, then translate the branch.
  await page.getByRole('button',{name:'Rig select tool',exact:true}).click();
  await page.getByRole('button',{name:'Select bones',exact:true}).click();
  await page.getByRole('tab',{name:'Tool',exact:true}).click();
  await page.getByRole('button',{name:independentName,exact:true}).first().click();
  const pivotX=page.getByLabel('Bone pivot x',{exact:true});
  await pivotX.waitFor();
  const initialPivot=Number(await pivotX.inputValue());
  await libraryStage.scrollIntoViewIfNeeded();
  rootBox=await libraryStage.boundingBox();assert.ok(rootBox);
  await page.mouse.move(rootBox.x+rootBox.width*.15,rootBox.y+rootBox.height*.72);
  await page.mouse.down();
  await page.mouse.move(rootBox.x+rootBox.width*.18,rootBox.y+rootBox.height*.68,{steps:8});
  await page.mouse.up();
  assert.ok(Number(await pivotX.inputValue())>initialPivot+.01,'base drag changes pivot');
  await page.getByRole('button',{name:'Translate bones',exact:true}).click();
  const beforeTranslate=Number(await pivotX.inputValue());
  await page.mouse.move(rootBox.x+rootBox.width*.23,rootBox.y+rootBox.height*.73);
  await page.mouse.down();
  await page.mouse.move(rootBox.x+rootBox.width*.26,rootBox.y+rootBox.height*.73,{steps:8});
  await page.mouse.up();
  assert.ok(Number(await pivotX.inputValue())>beforeTranslate+.01,'translate moves branch pivot');
  // Exercise rotation and scale using the actual editable endpoints, not stale canvas bounds.
  const tipX=page.getByLabel('Bone tip x',{exact:true}),tipY=page.getByLabel('Bone tip y',{exact:true});
  const pivotY=page.getByLabel('Bone pivot y',{exact:true});
  const endpoints=async()=>({a:{x:Number(await pivotX.inputValue()),y:Number(await pivotY.inputValue())},b:{x:Number(await tipX.inputValue()),y:Number(await tipY.inputValue())}});
  const dragRig=async(from,to)=>{
    await libraryStage.scrollIntoViewIfNeeded();
    const box=await libraryStage.boundingBox();assert.ok(box);
    await page.mouse.move(box.x+box.width*from.x,box.y+box.height*from.y);
    await page.mouse.down();
    await page.mouse.move(box.x+box.width*to.x,box.y+box.height*to.y,{steps:10});
    await page.mouse.up();
  };
  await page.getByRole('button',{name:'Rotate bones',exact:true}).click();
  let ep=await endpoints();
  const mid={x:(ep.a.x+ep.b.x)/2,y:(ep.a.y+ep.b.y)/2};
  await dragRig(mid,{x:mid.x-.025,y:mid.y+.04});
  let endpointAfter=await endpoints();
  assert.ok(Math.hypot(endpointAfter.b.x-ep.b.x,endpointAfter.b.y-ep.b.y)>.01,'rotate changes bind tip');
  await page.getByRole('button',{name:'Scale bones',exact:true}).click();
  ep=await endpoints();
  const middle={x:(ep.a.x+ep.b.x)/2,y:(ep.a.y+ep.b.y)/2};
  const lenBefore=Number(await page.getByLabel('Custom bone length',{exact:true}).inputValue());
  await dragRig(middle,{x:ep.a.x+(middle.x-ep.a.x)*1.5,y:ep.a.y+(middle.y-ep.a.y)*1.5});
  assert.ok(Number(await page.getByLabel('Custom bone length',{exact:true}).inputValue())>lenBefore+.005,'scale changes length');
  await page.getByRole('button',{name:'Select bones',exact:true}).click();
  ep=await endpoints();
  await dragRig(ep.b,{x:ep.b.x+.04,y:ep.b.y+.025});
  endpointAfter=await endpoints();
  assert.ok(Math.hypot(endpointAfter.b.x-ep.b.x,endpointAfter.b.y-ep.b.y)>.01,'tip drag changes endpoint');
  // Pose mode rotates the posed bone without changing its bind endpoints.
  await page.getByRole('button',{name:'02 Pose',exact:true}).click();
  ep=await endpoints();
  const poseAngle=Number(await page.getByLabel('Custom bone rotation',{exact:true}).inputValue());
  const poseMid={x:(ep.a.x+ep.b.x)/2,y:(ep.a.y+ep.b.y)/2};
  await dragRig(poseMid,{x:poseMid.x-.02,y:poseMid.y+.035});
  assert.ok(Math.abs(Number(await page.getByLabel('Custom bone rotation',{exact:true}).inputValue())-poseAngle)>.05,'pose drag rotates bone');
  await page.getByRole('button',{name:'01 Setup',exact:true}).click();
  await page.getByRole('button',{name:'Rig select tool',exact:true}).click();
  await page.getByRole('button',{name:'Select bones',exact:true}).click();
  const lock=page.getByLabel('Lock bone',{exact:true}),visible=page.getByLabel('Show bone',{exact:true});
  await lock.check();assert.equal(await lock.isChecked(),true);
  assert.equal(await pivotX.isDisabled(),true);
  await lock.uncheck();await visible.uncheck();assert.equal(await visible.isChecked(),false);await visible.check();
  const strength=page.getByLabel('Bone binding strength',{exact:true});
  await strength.fill('0.65');assert.equal(Number(await strength.inputValue()),0.65);
  await page.getByLabel('Custom bone name',{exact:true}).fill('Inspector test bone');
  assert.equal(await page.getByLabel('Custom bone name',{exact:true}).inputValue(),'Inspector test bone');
  assert.equal(await page.getByLabel('Custom bone length',{exact:true}).isVisible(),true);
  assert.equal(await page.getByLabel('Custom bone rotation',{exact:true}).isVisible(),true);
  await page.getByRole('button',{name:'Delete bone',exact:true}).click();
  console.log('P1-22: create and remove an independent root');
  await page.getByLabel('Library asset name',{exact:true}).fill('Acceptance rig');
  await page.getByRole('button',{name:'Save custom rig',exact:true}).click();
  const entry=page.locator('.selection-actions').filter({hasText:'Acceptance rig · rig'});
  await entry.waitFor();
  await page.reload(); await libraryStage.waitFor();
  await entry.waitFor();
  await entry.getByRole('button',{name:'Insert',exact:true}).click();
  await page.getByText('BONE HIERARCHY',{exact:false}).waitFor();
  await entry.getByRole('button',{name:'Remove',exact:true}).click();
  await entry.waitFor({state:'detached'});
  console.log('P1-27: save rig, reload library, insert and remove');
  // Reinsert a rig and bind the current artwork layer to editable weights.
  await page.getByRole('button',{name:'Refresh library',exact:true}).click();
  // The removed asset must not return on refresh.
  assert.equal(await entry.count(),0);
  await page.getByRole('button',{name:'Add custom bone tool',exact:true}).click();
  await libraryStage.scrollIntoViewIfNeeded();
  const bindBounds=await libraryStage.boundingBox(); assert.ok(bindBounds);
  await page.mouse.move(bindBounds.x+bindBounds.width*.3,bindBounds.y+bindBounds.height*.3);
  await page.mouse.down();
  await page.getByText('Drag to the end joint, then release to create the bone',{exact:false}).waitFor();
  await page.mouse.move(bindBounds.x+bindBounds.width*.5,bindBounds.y+bindBounds.height*.4,{steps:8});
  await page.waitForTimeout(150);
  await page.mouse.up();
  await page.getByRole('button',{name:'Brush tool',exact:true}).click();
  await page.mouse.move(bindBounds.x+bindBounds.width*.35,bindBounds.y+bindBounds.height*.45);
  await page.mouse.down();
  await page.mouse.move(bindBounds.x+bindBounds.width*.65,bindBounds.y+bindBounds.height*.65,{steps:12});
  await page.mouse.up();
  await page.getByRole('button',{name:'Weight paint tool',exact:true}).click();
  await page.getByRole('button',{name:'Bind artwork mesh',exact:true}).click();
  try { await page.getByText('Mesh bound. Select a bone, then paint vertex weights on the canvas.',{exact:true}).waitFor({timeout:5000}); } catch(e) { console.log('Mesh binding diagnostic:',(await page.locator('body').innerText()).slice(-12000)); throw e; }
  const boneSelect=page.getByLabel('Weight paint bone',{exact:true});
  assert.ok(await boneSelect.locator('option').count()>1);
  await boneSelect.selectOption({index:1});
  await page.getByLabel('Weight paint mode',{exact:true}).selectOption({index:1});
  await page.getByLabel('Maximum bone influences',{exact:true}).fill('2');
  await libraryStage.scrollIntoViewIfNeeded();
  const weightBounds=await libraryStage.boundingBox();assert.ok(weightBounds);
  await page.mouse.click(weightBounds.x+weightBounds.width*.5,weightBounds.y+weightBounds.height*.5);
  await page.getByLabel('Inspect mesh vertex',{exact:true}).selectOption('4');
  await page.getByLabel('Selected vertex influences',{exact:true}).waitFor();
  assert.ok((await page.getByLabel('Selected vertex influences',{exact:true}).innerText()).includes('%'));
  assert.equal(await page.getByLabel('Maximum bone influences',{exact:true}).inputValue(),'2');
  await page.getByRole('button',{name:'Refine mesh',exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Refine mesh',exact:true}).isEnabled(),true);
  await page.getByRole('button',{name:'Smooth weights',exact:true}).click();
  await page.getByRole('button',{name:'Lock influence',exact:true}).click();
  await page.getByRole('button',{name:'Unlock influence',exact:true}).click();
  await page.getByRole('button',{name:'Capture bind pose',exact:true}).click();
  await page.getByRole('button',{name:'Reset to bind pose',exact:true}).click();
  await page.getByRole('button',{name:'Unbind mesh',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Unbind mesh',exact:true}).isDisabled(),true);
  await page.getByLabel('Binding mode',{exact:true}).selectOption('rigid');
  await page.getByRole('button',{name:'Bind artwork mesh',exact:true}).click();
  await page.getByLabel('Binding mode',{exact:true}).selectOption('mesh');
  await page.getByRole('button',{name:'Bind artwork mesh',exact:true}).click();
  await page.getByRole('button',{name:'Unbind mesh',exact:true}).click();
  // Bind two independently selected layers in one operation, then verify persisted meshes.
  await page.getByRole('tab',{name:'Object',exact:true}).click();
  const firstLayer=page.locator('.layer-stack .layer-card').first();
  const firstName=await firstLayer.getByLabel('Layer name',{exact:true}).inputValue();
  await page.getByRole('button',{name:'＋ Add',exact:true}).click();
  const secondLayer=page.locator('.layer-stack .layer-card').last();
  const secondName=await secondLayer.getByLabel('Layer name',{exact:true}).inputValue();
  assert.notEqual(firstName,secondName);
  await page.getByLabel(firstName+' select for binding',{exact:true}).check();
  await page.getByLabel(secondName+' select for binding',{exact:true}).check();
  await page.getByRole('button',{name:'Weight paint tool',exact:true}).click();
  await page.getByRole('tab',{name:'Tool',exact:true}).click();
  await page.getByRole('button',{name:'Bind artwork mesh',exact:true}).click();
  await page.getByRole('tab',{name:'Object',exact:true}).click();
  await page.getByRole('button',{name:'Show connection graph',exact:true}).click();
  const graph=page.getByLabel('Layer and rig connection graph',{exact:true});
  assert.ok(await graph.getByText('1 bound meshes',{exact:true}).count()>=2,'both layers have bound meshes');
  await page.getByRole('button',{name:'Hide connection graph',exact:true}).click();
  console.log('P2-01: multi-layer binding produces independent bound meshes');
  console.log('P2: fitted binding, weight smoothing, locks and unbinding');
  // Pose keys and artwork exposures have independent controls.
  await page.getByRole('tab',{name:'Frame',exact:true}).click();
  await page.getByRole('button',{name:'Blank cel',exact:true}).click();
  await page.getByRole('button',{name:'Add pose key',exact:true}).click();
  await page.getByLabel('Frame pose interpolation',{exact:true}).selectOption('hold');
  await page.getByRole('button',{name:'Copy pose key',exact:true}).click();
  assert.equal(await page.getByRole('button',{name:'Paste pose key',exact:true}).isEnabled(),true);
  await page.getByRole('button',{name:'Duplicate cel',exact:true}).first().click();
  await page.getByRole('button',{name:'Paste pose key',exact:true}).click();
  assert.equal(await page.getByLabel('Frame pose interpolation',{exact:true}).inputValue(),'hold');
  console.log('P3-04: independent cel and pose-key controls');
  // Custom rig ghosts must affect the actual canvas independently of drawing ghosts.
  await page.getByText('Onion settings',{exact:true}).click();
  await page.getByLabel('drawing onion enabled',{exact:true}).uncheck();
  await page.getByLabel('rig onion enabled',{exact:true}).check();
  await page.getByLabel('rig onion previous',{exact:true}).fill('1');
  await page.getByLabel('rig onion next',{exact:true}).fill('1');
  await page.getByLabel('rig onion opacity',{exact:true}).fill('1');
  const ghostCanvas=page.locator('canvas.rig-canvas');
  const withGhost=await ghostCanvas.evaluate(el=>el.toDataURL());
  await page.getByLabel('rig onion enabled',{exact:true}).uncheck();
  await page.waitForFunction(({baseline})=>document.querySelector('canvas.rig-canvas')?.toDataURL()!==baseline,{baseline:withGhost});
  await page.getByText('Onion settings',{exact:true}).click();
  console.log('P3-11: custom rig onion changes rendered canvas independently');

  // PNG output and sequence use the actual browser download path.
  await page.getByRole('tab',{name:'Document',exact:true}).click();
  await page.getByLabel('Transparent PNG',{exact:true}).check();
  const pngPromise=page.waitForEvent('download');
  await page.getByRole('button',{name:'PNG',exact:true}).click();
  const png=await pngPromise;
  assert.ok(png.suggestedFilename().toLowerCase().endsWith('.png'));
  assert.ok(await png.path());
  const pngBytes=await readFile(await png.path());
  const pixelInfo=async(bytes)=>page.evaluate(async(base64)=>{
    const image=await createImageBitmap(await (await fetch('data:image/png;base64,'+base64)).blob());
    const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
    const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
    return {width:image.width,height:image.height,alpha:ctx.getImageData(0,0,1,1).data[3]};
  },bytes.toString('base64'));
  const info=await pixelInfo(pngBytes);
  assert.equal(info.alpha,0,'transparent PNG must have transparent background');
  await page.getByLabel('Transparent PNG',{exact:true}).uncheck();
  const opaquePromise=page.waitForEvent('download');
  await page.getByRole('button',{name:'PNG',exact:true}).click();
  const opaque=await opaquePromise;
  assert.equal((await pixelInfo(await readFile(await opaque.path()))).alpha,255,'opaque PNG background');
  await page.locator('.timeline-foot').getByRole('spinbutton').first().fill('3');
  await page.getByLabel('Export range',{exact:true}).selectOption('scene');
  await page.getByLabel('Transparent PNG',{exact:true}).check();
  const zipPromise=page.waitForEvent('download');
  await page.getByRole('button',{name:'PNG sequence ZIP',exact:true}).click();
  const zip=await zipPromise, bytes=await readFile(await zip.path());
  assert.ok(zip.suggestedFilename().endsWith('.zip'));
  let offset=0;const frames=[];
  while(bytes.readUInt32LE(offset)===0x04034b50){
    const size=bytes.readUInt32LE(offset+18),nameLength=bytes.readUInt16LE(offset+26),extra=bytes.readUInt16LE(offset+28);
    const name=bytes.subarray(offset+30,offset+30+nameLength).toString();
    const start=offset+30+nameLength+extra;
    frames.push({name,data:bytes.subarray(start,start+size)});offset=start+size;
  }
  assert.equal(bytes.readUInt32LE(offset),0x02014b50);
  assert.deepEqual(frames.map(f=>f.name),['frame-00000.png','frame-00001.png','frame-00002.png']);
  for(const frame of frames){const p=await pixelInfo(frame.data);assert.equal(p.alpha,0);assert.equal(p.width,info.width);assert.equal(p.height,info.height);}
  console.log('P4-06: opaque/transparent PNG and three-frame ZIP decoded and checked');

  // Export acceptance: work area is inclusive and independent of scene duration.
  const tlExport=page.locator('.timeline');
  await tlExport.getByLabel('Previous frame',{exact:true}).click();
  await tlExport.getByLabel('Previous frame',{exact:true}).click();
  await tlExport.getByRole('button',{name:'Set work start',exact:true}).click();
  await tlExport.getByLabel('Next frame',{exact:true}).click();
  await tlExport.getByRole('button',{name:'Set work end',exact:true}).click();
  await page.getByLabel('Export range',{exact:true}).selectOption('work');
  const workZip=page.waitForEvent('download');
  await page.getByRole('button',{name:'PNG sequence ZIP',exact:true}).click();
  const workBytes=await readFile(await (await workZip).path());
  let workOffset=0;const workNames=[];
  while(workBytes.readUInt32LE(workOffset)===0x04034b50){
    const size=workBytes.readUInt32LE(workOffset+18),nl=workBytes.readUInt16LE(workOffset+26),ex=workBytes.readUInt16LE(workOffset+28);
    workNames.push(workBytes.subarray(workOffset+30,workOffset+30+nl).toString());
    workOffset+=30+nl+ex+size;
  }
  assert.equal(workNames.length,2,'work area must include both endpoints');
  const gifDownload=page.waitForEvent('download');
  await page.getByRole('button',{name:'Animated GIF',exact:true}).click();
  const gif=await readFile(await (await gifDownload).path());
  assert.equal(gif.subarray(0,6).toString(),'GIF89a');
  assert.equal(gif.readUInt16LE(6),info.width);assert.equal(gif.readUInt16LE(8),info.height);
  assert.equal(gif[gif.length-1],0x3b);
  const webpDownload=page.waitForEvent('download');
  await page.getByRole('button',{name:'Animated WebP',exact:true}).click();
  const webp=await readFile(await (await webpDownload).path());
  assert.equal(webp.subarray(0,4).toString(),'RIFF');assert.equal(webp.subarray(8,12).toString(),'WEBP');
  assert.ok(webp.includes(Buffer.from('ANIM'))&&webp.includes(Buffer.from('ANMF')));
  for(const [bytes,mime] of [[gif,'image/gif'],[webp,'image/webp']]){
    const decoded=await page.evaluate(async({data,mime})=>{
      const image=await createImageBitmap(await (await fetch('data:'+mime+';base64,'+data)).blob());
      return [image.width,image.height];
    },{data:bytes.toString('base64'),mime});
    assert.deepEqual(decoded,[info.width,info.height]);
  }
  // Give the real-time recorder a full second to emit frames.
  await page.locator('.timeline-foot').getByRole('spinbutton').nth(1).fill('2');
  await page.getByLabel('Include audio in video').uncheck();
  const webmDownload=page.waitForEvent('download');
  await page.getByRole('button',{name:'Export video',exact:true}).click();
  const webm=await readFile(await (await webmDownload).path());
  assert.equal(webm.subarray(0,4).toString('hex'),'1a45dfa3');
  await page.evaluate(()=>{Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true});});
  const mp4Result=Promise.race([
    page.waitForEvent('download',{timeout:30000}).then(download=>({download})).catch(()=>({timeout:true})),
    page.locator('.cloud-error').filter({hasText:'MP4 export unavailable'}).waitFor({timeout:30000}).then(()=>({unsupported:true})).catch(()=>({timeout:true}))
  ]);
  await page.getByRole('button',{name:'Export MP4',exact:true}).click();
  const mp4=await mp4Result;
  if(mp4.download){
    const bytes=await readFile(await mp4.download.path());
    assert.equal(bytes.subarray(4,8).toString(),'ftyp');
  }else{
    assert.equal(mp4.unsupported,true,'MP4 must export or report codec unavailability');
  }
  console.log('P4-07/08/09: animated image decode, WebM container, work area inclusive export');


  // Camera export must transform the actual artwork, not just the preview UI.
  await page.goto(base+'/motion/camera-fidelity?preset=blank');
  const cameraStage=page.locator('canvas.rig-canvas');await cameraStage.waitFor();
  await page.getByRole('button',{name:'Rectangle tool',exact:true}).click();
  await cameraStage.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  const cb=await cameraStage.boundingBox();assert.ok(cb);
  await page.mouse.move(cb.x+cb.width*.4,cb.y+cb.height*.4);
  await page.mouse.down();await page.mouse.move(cb.x+cb.width*.6,cb.y+cb.height*.6,{steps:8});await page.mouse.up();
  await page.getByRole('tab',{name:'Document',exact:true}).click();
  await page.getByLabel('Transparent PNG',{exact:true}).check();
  const downloadFrame=async()=>{
    const promise=page.waitForEvent('download');await page.getByRole('button',{name:'PNG',exact:true}).click();
    return (await readFile(await (await promise).path())).toString('base64');
  };
  const artworkBounds=async(base64)=>page.evaluate(async(data)=>{
    const image=await createImageBitmap(await (await fetch('data:image/png;base64,'+data)).blob());
    const c=document.createElement('canvas');c.width=image.width;c.height=image.height;
    const ctx=c.getContext('2d');ctx.drawImage(image,0,0);
    const pixels=ctx.getImageData(0,0,c.width,c.height).data;
    let left=c.width,right=-1,top=c.height,bottom=-1;
    for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(pixels[(y*c.width+x)*4+3]>100){
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    return {left,right,top,bottom,width:c.width,height:c.height};
  },base64);
  const before=await artworkBounds(await downloadFrame());assert.ok(before.right>before.left);
  await page.getByLabel('Camera Zoom',{exact:true}).fill('1.5');
  const after=await artworkBounds(await downloadFrame());
  assert.ok(Math.abs((before.left+before.right)/2-before.width/2)<before.width*.03,'default camera must centre artwork');
  assert.ok(after.right-after.left>(before.right-before.left)*1.3,'camera zoom must affect exported art');
  await page.getByLabel('Camera Centre X',{exact:true}).fill('0.55');
  const shifted=await artworkBounds(await downloadFrame());
  assert.ok(shifted.left<after.left,'camera pan must affect exported art');
  await page.getByLabel('Camera Centre X',{exact:true}).fill('0.5');
  await page.getByLabel('Camera Zoom',{exact:true}).fill('1');
  await page.getByLabel('Camera Rotation °',{exact:true}).fill('90');
  const rotated=await artworkBounds(await downloadFrame());
  assert.ok(Math.abs((rotated.right-rotated.left)-(before.bottom-before.top))<15,'camera rotation must rotate exported artwork');
  console.log('P4-01/P0-14: centred artwork and camera zoom, pan and rotation in actual PNG output');

  // Vector workflow: select, transform, fill, sample, cut and lasso real artwork.
  await page.goto(base+'/motion/vector-acceptance?preset=blank');
  const vectorStage=page.locator('canvas.rig-canvas');await vectorStage.waitFor();
  await page.getByRole('button',{name:'Rectangle tool',exact:true}).click();
  await vectorStage.scrollIntoViewIfNeeded();await page.waitForTimeout(300);
  const vb=await vectorStage.boundingBox();assert.ok(vb);
  const v=(x,y)=>[vb.x+vb.width*x,vb.y+vb.height*y];
  const drag=async(x1,y1,x2,y2)=>{await page.mouse.move(...v(x1,y1));await page.mouse.down();await page.mouse.move(...v(x2,y2),{steps:10});await page.mouse.up();};
  await drag(.35,.35,.65,.65);
  await page.getByRole('button',{name:'Marquee selection',exact:true}).click();
  await drag(.25,.25,.75,.75);
  await page.getByText('1 SELECTED',{exact:true}).waitFor();
  await page.getByLabel('Selection left',{exact:true}).waitFor();
  await page.getByLabel('Selection left',{exact:true}).fill('0.3');
  await page.getByLabel('Selection left',{exact:true}).press('Tab');
  assert.ok(Math.abs(Number(await page.getByLabel('Selection left',{exact:true}).inputValue())-.3)<.005);
  await page.getByLabel('Snap movement to 5% grid').check();
  await drag(.35,.35,.43,.35);
  const snapped=Number(await page.getByLabel('Selection left',{exact:true}).inputValue());
  assert.ok(Math.abs(snapped*20-Math.round(snapped*20))<.1,'selection movement snaps to grid');
  // Interactive handles operate on the same selected vector geometry.
  await page.getByRole('button',{name:'Select tool',exact:true}).click();
  const boundsValue=async field=>Number(await page.getByLabel('Selection '+field,{exact:true}).inputValue());
  const handlePoint=async mode=>{
    const [left,top,width,height]=await Promise.all(['left','top','width','height'].map(boundsValue));
    if(mode==='scale')return [vb.x+(left+width)*vb.width+5,vb.y+(top+height)*vb.height+5];
    if(mode==='rotate')return [vb.x+(left+width/2)*vb.width,vb.y+top*vb.height-25];
    if(mode==='skew')return [vb.x+(left+width)*vb.width+5,vb.y+top*vb.height-5];
    return [vb.x+(left+width/2)*vb.width,vb.y+(top+height/2)*vb.height];
  };
  const handleDrag=async(mode,dx,dy)=>{const [x,y]=await handlePoint(mode);await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:8});await page.mouse.up();};
  const widthBefore=await boundsValue('width');
  await handleDrag('scale',20,15);
  assert.ok(await boundsValue('width')>widthBefore,'scale handle changes vector bounds');
  const leftBefore=await boundsValue('left');
  await handleDrag('move',15,0);
  assert.ok(await boundsValue('left')>leftBefore,'move handle translates selection');
  await handleDrag('rotate',25,10);
  await handleDrag('skew',20,0);
  console.log('P1-08: interactive move, scale, rotate and skew handles');
  await page.getByRole('button',{name:'Skew',exact:true}).click();
  await page.getByRole('button',{name:'↶ 15°',exact:true}).click();
  await page.getByRole('button',{name:'Rectangle tool',exact:true}).click();
  await drag(.1,.1,.3,.3);
  await page.getByRole('button',{name:'Fill closed shape tool',exact:true}).click();
  const stageClick=async(x,y)=>{await vectorStage.scrollIntoViewIfNeeded();const b=await vectorStage.boundingBox();assert.ok(b);await page.mouse.click(b.x+b.width*x,b.y+b.height*y);};
  await stageClick(.2,.2);
  await page.getByRole('button',{name:'Eyedropper tool',exact:true}).click();
  await stageClick(.1,.1);
  const ink=page.getByLabel('Ink',{exact:true});
  const sampled=await ink.inputValue();
  assert.match(sampled,/^#[0-9a-f]{6}$/i);
  const vectorBackup=page.waitForEvent('download');
  await page.getByRole('tab',{name:'Document',exact:true}).click();
  await page.getByRole('button',{name:'Backup project',exact:true}).click();
  const vectorDoc=JSON.parse(await readFile(await (await vectorBackup).path(),'utf8'));

  assert.ok(vectorDoc.scene.drawings.some(d=>d.fillColor===sampled),'fill colour persisted on artwork: '+JSON.stringify({sampled,drawings:vectorDoc.scene.drawings.map(d=>({fill:d.fillColor,n:d.points.length,first:d.points[0],last:d.points.at(-1)}))}));
  await page.getByRole('button',{name:'Cut vector stroke',exact:true}).click();
  // Cut a separate straight line so the hit location is deterministic.
  await page.getByRole('button',{name:'Line tool',exact:true}).click();
  await drag(.25,.8,.75,.8);
  await page.getByRole('button',{name:'Cut vector stroke',exact:true}).click();
  await page.mouse.click(...v(.5,.8));
  await page.getByRole('button',{name:'Marquee selection',exact:true}).click();
  await drag(.15,.73,.85,.87);
  await page.getByText('2 SELECTED',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Lasso selection tool',exact:true}).click();
  await page.mouse.move(...v(.15,.72));await page.mouse.down();
  for(const [x,y] of [[.85,.72],[.85,.9],[.15,.9],[.15,.72]])await page.mouse.move(...v(x,y),{steps:8});
  await page.mouse.up();
  await page.getByText('2 SELECTED',{exact:true}).waitFor();
  console.log('P0-22/P1-06/P1-07/P1-10: vector selection, transform, fill/sample, cut and lasso controls');

  // Multi-vertex and freehand closed vector shapes persist as editable strokes.
  await page.goto(base+'/motion/shape-acceptance?preset=blank');
  const shapeStage=page.locator('canvas.rig-canvas');await shapeStage.waitFor();
  const shapeClick=async(x,y)=>{await shapeStage.scrollIntoViewIfNeeded();const b=await shapeStage.boundingBox();assert.ok(b);await page.mouse.click(b.x+b.width*x,b.y+b.height*y);};
  await page.getByRole('button',{name:'polyline tool',exact:true}).click();
  await shapeClick(.15,.15);await shapeClick(.3,.2);await shapeClick(.4,.15);
  await page.getByRole('button',{name:'Finish shape',exact:true}).click();
  await page.getByRole('button',{name:'polygon tool',exact:true}).click();
  await shapeClick(.5,.2);await shapeClick(.7,.2);await shapeClick(.6,.4);
  await page.getByRole('button',{name:'Finish shape',exact:true}).click();
  await page.getByRole('button',{name:'freeform tool',exact:true}).click();
  await shapeStage.scrollIntoViewIfNeeded();const sb=await shapeStage.boundingBox();assert.ok(sb);
  await page.mouse.move(sb.x+sb.width*.2,sb.y+sb.height*.5);await page.mouse.down();
  for(const [x,y] of [[.3,.5],[.35,.6],[.25,.65],[.2,.5]])await page.mouse.move(sb.x+sb.width*x,sb.y+sb.height*y,{steps:5});
  await page.mouse.up();
  const shapeBackup=page.waitForEvent('download');
  await page.getByRole('tab',{name:'Document',exact:true}).click();
  await page.getByRole('button',{name:'Backup project',exact:true}).click();
  const shapeDoc=JSON.parse(await readFile(await (await shapeBackup).path(),'utf8'));
  const shapes=shapeDoc.scene.drawings;assert.equal(shapes.length,3);
  assert.equal(shapes[0].points.length,3);
  for(const shape of shapes.slice(1)){const first=shape.points[0],last=shape.points.at(-1);assert.ok(Math.hypot(first.x-last.x,first.y-last.y)<1e-6);}
  console.log('P1-05: polyline, polygon and freeform persisted');


  // Brush, pencil and eraser: actual artwork creation and segment removal.
  await page.goto(base+'/motion/ink-acceptance?preset=blank');
  const inkStage=page.locator('canvas.rig-canvas');await inkStage.waitFor();
  await page.getByRole('button',{name:'Brush tool',exact:true}).click();
  await page.getByLabel('Brush spacing',{exact:true}).waitFor();
  await inkStage.scrollIntoViewIfNeeded();
  const ib=await inkStage.boundingBox();assert.ok(ib);
  const iv=(x,y)=>[ib.x+ib.width*x,ib.y+ib.height*y];
  const inkDrag=async(x1,y1,x2,y2)=>{await page.mouse.move(...iv(x1,y1));await page.mouse.down();await page.mouse.move(...iv(x2,y2),{steps:16});await page.mouse.up();};
  await inkDrag(.2,.3,.8,.3);
  await page.getByRole('button',{name:'Pencil tool',exact:true}).click();
  await inkDrag(.2,.65,.8,.65);
  const beforeInk=page.waitForEvent('download');
  await page.getByRole('tab',{name:'Document',exact:true}).click();
  await page.getByRole('button',{name:'Backup project',exact:true}).click();
  const beforeDoc=JSON.parse(await readFile(await (await beforeInk).path(),'utf8'));
  assert.equal(beforeDoc.scene.drawings.length,2);
  await page.getByRole('button',{name:'Stroke eraser tool',exact:true}).click();
  await page.getByLabel('Eraser mode',{exact:true}).selectOption('segment');
  await page.getByLabel('Eraser preset',{exact:true}).selectOption('wide');
  await page.getByLabel('Eraser pressure',{exact:true}).check();
  await inkStage.scrollIntoViewIfNeeded();
  const eb=await inkStage.boundingBox();assert.ok(eb);
  await page.mouse.click(eb.x+eb.width*.5,eb.y+eb.height*.3);
  const afterInk=page.waitForEvent('download');
  await page.getByRole('tab',{name:'Document',exact:true}).click();
  await page.getByRole('button',{name:'Backup project',exact:true}).click();
  const afterDoc=JSON.parse(await readFile(await (await afterInk).path(),'utf8'));
  assert.ok(afterDoc.scene.drawings.length>=3,'segment eraser splits the brush stroke');
  console.log('P0-20/P0-21/P1-01/P1-02/P1-04: brush and pencil drawing, segment eraser and persisted artwork');

  // Point editing: insert, move, smooth and remove a node on a straight line.
  await page.goto(base+'/motion/node-acceptance?preset=blank');
  const nodeStage=page.locator('canvas.rig-canvas');await nodeStage.waitFor();
  await page.getByRole('button',{name:'Line tool',exact:true}).click();
  await nodeStage.scrollIntoViewIfNeeded();const nb=await nodeStage.boundingBox();assert.ok(nb);
  const np=(x,y)=>[nb.x+nb.width*x,nb.y+nb.height*y];
  await page.mouse.move(...np(.2,.5));await page.mouse.down();await page.mouse.move(...np(.8,.5),{steps:12});await page.mouse.up();
  await page.getByRole('button',{name:'Edit vector points',exact:true}).click();
  await nodeStage.scrollIntoViewIfNeeded();const nb2=await nodeStage.boundingBox();assert.ok(nb2);
  await page.mouse.click(nb2.x+nb2.width*.5,nb2.y+nb2.height*.5);
  await page.getByRole('button',{name:'Smooth handles',exact:true}).waitFor();
  await page.getByRole('button',{name:'Smooth handles',exact:true}).click();
  const nx=page.getByLabel('Node x',{exact:true});await nx.fill('0.55');await nx.press('Tab');
  await page.getByRole('button',{name:'Clear handles',exact:true}).click();
  await page.getByRole('button',{name:'Delete node',exact:true}).click();
  console.log('P0-23/P1-09: node insertion, numeric edit, smoothing, clear and deletion');
  // Endpoint welding through the selection UI, including undo and redo.
  await page.goto(base+'/motion/weld-acceptance?preset=blank');
  const weldStage=page.locator('canvas.rig-canvas');await weldStage.waitFor();
  await page.getByRole('button',{name:'Line tool',exact:true}).click();
  await weldStage.scrollIntoViewIfNeeded();await page.waitForTimeout(300);
  const wb=await weldStage.boundingBox();assert.ok(wb);
  const wp=(x,y)=>[wb.x+wb.width*x,wb.y+wb.height*y];
  const wd=async(x1,y1,x2,y2)=>{await page.mouse.move(...wp(x1,y1));await page.mouse.down();await page.mouse.move(...wp(x2,y2),{steps:12});await page.mouse.up();};
  const backupWeld=async()=>{await page.getByRole('tab',{name:'Document',exact:true}).click();const d=page.waitForEvent('download');await page.getByRole('button',{name:'Backup project',exact:true}).click();return JSON.parse(await readFile(await (await d).path(),'utf8')).scene.drawings;};
  await wd(.2,.5,.49,.5);await wd(.51,.5,.8,.5);
  await page.getByRole('button',{name:'Marquee selection',exact:true}).click();
  await wd(.12,.35,.88,.65);
  await page.getByText('2 SELECTED',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Join endpoints',exact:true}).click();
  await page.getByText('1 SELECTED',{exact:true}).waitFor();
  const welded=await backupWeld();assert.equal(welded.length,1);
  assert.ok(welded[0].points.length>=3);
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  const undone=await backupWeld();assert.equal(undone.length,2);
  await page.getByRole('button',{name:'Redo',exact:true}).click();
  const redone=await backupWeld();assert.equal(redone.length,1);
  console.log('P0-23/P1-09: endpoint weld, undo and redo via UI and project backup');

  // Tool intent, shortcuts and contextual inspector on an empty document.
  await page.goto(base+'/motion/tool-intent-acceptance?preset=blank');
  await page.locator('canvas.rig-canvas').waitFor();
  for(const [button,label,hint] of [
    ['polyline tool','POLYLINE','Tap to add vertices'],
    ['polygon tool','POLYGON','Tap to add vertices'],
    ['freeform tool','FREEFORM','Drag to draw a closed freeform shape'],
    ['Brush tool','BRUSH','Draw directly on the canvas'],
    ['Stroke eraser tool','ERASER','erase'],
    ['Rig select tool','RIG SELECT','Select a bone shaft']
  ]){
    await page.getByRole('button',{name:button,exact:true}).click();
    const intent=page.locator('.canvas-hint');
    await intent.getByText(label,{exact:true}).waitFor();
    assert.ok((await intent.innerText()).toLowerCase().includes(hint.toLowerCase()),button+' intent');
  }
  await page.locator('canvas.rig-canvas').click({position:{x:10,y:10}});
  await page.keyboard.press('b');
  await page.locator('.canvas-hint').getByText('BRUSH',{exact:true}).waitFor();
  await page.keyboard.press('v');
  await page.locator('.canvas-hint').getByText('SELECT',{exact:true}).waitFor();
  await page.keyboard.press('h');
  await page.locator('.canvas-hint').getByText('VIEW',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Help',exact:true}).click();
  await page.getByRole('button',{name:'Help',exact:true}).click();
  console.log('Tool intent labels, shape instructions and keyboard shortcuts');

  // Timeline navigation and inspector integration.
  await page.goto(base+'/motion/timeline-group-acceptance?preset=blank');
  await page.locator('canvas.rig-canvas').waitFor();
  const tl=page.locator('.timeline');
  await tl.getByLabel('Timeline zoom',{exact:true}).selectOption('4');
  const scroll=tl.locator('.timeline-scroll');
  assert.ok(await scroll.evaluate(el=>el.scrollWidth>el.clientWidth));
  await scroll.evaluate(el=>el.scrollLeft=el.scrollWidth);
  assert.ok(await scroll.evaluate(el=>el.scrollLeft>0));
  await tl.getByLabel('Next frame',{exact:true}).click();
  await tl.getByText('F001',{exact:true}).waitFor();
  await tl.getByLabel('Previous frame',{exact:true}).click();
  await tl.getByText('F000',{exact:true}).waitFor();
  await tl.getByLabel('Timeline zoom',{exact:true}).selectOption('1');
  await tl.getByRole('button',{name:'+ Blank cel',exact:true}).click();
  await tl.getByRole('button',{name:'Duplicate cel',exact:true}).click();
  await tl.getByLabel('Cel exposure hold frames').fill('3');
  await tl.getByRole('button',{name:'Insert frame (all tracks)',exact:true}).click();
  await tl.getByRole('button',{name:'Delete frame (all tracks)',exact:true}).click();
  await page.getByRole('tab',{name:'Frame',exact:true}).click();
  await page.getByLabel('Frame pose interpolation',{exact:true}).waitFor();
  await page.getByText('FRAME PROPERTIES',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Brush tool',exact:true}).click();
  await page.getByLabel('Brush spacing',{exact:true}).waitFor();
  assert.equal(await page.getByText('BONE HIERARCHY',{exact:false}).count(),0);
  await page.getByRole('button',{name:'Select tool',exact:true}).click();
  await page.getByText('Nothing selected. Select artwork or a bone with the corresponding tool.',{exact:true}).waitFor();
  await page.getByText('Onion settings',{exact:true}).click();
  await page.getByLabel('drawing onion previous',{exact:true}).fill('3');
  await page.getByLabel('rig onion next',{exact:true}).fill('2');
  await page.getByLabel('rig onion enabled',{exact:true}).uncheck();
  assert.equal(await page.getByLabel('drawing onion previous',{exact:true}).inputValue(),'3');
  assert.equal(await page.getByLabel('drawing onion next',{exact:true}).inputValue(),'1');
  assert.equal(await page.getByLabel('rig onion next',{exact:true}).inputValue(),'2');
  assert.equal(await page.getByLabel('drawing onion enabled',{exact:true}).isChecked(),true);
  await page.getByText('Onion settings',{exact:true}).click();
  console.log('P3-11: independent drawing and rig onion controls');
  console.log('P3-06/P3-03/P0-26/P0-18: timeline zoom, scroll, stepping, frame operations and contextual inspector');

  await page.goto(base+'/motion/closure-batch?preset=blank');
  await page.locator('canvas.rig-canvas').waitFor();
  await page.getByLabel('Viewport rotation',{exact:true}).fill('45');
  assert.equal(await page.getByLabel('Viewport rotation',{exact:true}).inputValue(),'45');
  await page.getByRole('button',{name:'Fit stage',exact:true}).click();
  assert.equal(await page.getByLabel('Viewport rotation',{exact:true}).inputValue(),'0');
  await page.getByLabel('Scene marker name',{exact:true}).fill('Beat A');
  await page.getByRole('button',{name:'Add scene marker',exact:true}).click();
  await page.getByRole('button',{name:'Beat A · 0',exact:true}).waitFor();
  await page.getByLabel('Remove marker Beat A',{exact:true}).click();
  await page.getByRole('button',{name:'Brush tool',exact:true}).click();
  await page.getByLabel('Brush spacing',{exact:true}).waitFor();
  assert.equal(await page.getByText('BONE HIERARCHY',{exact:false}).count(),0);
  await page.getByRole('button',{name:'Rig select tool',exact:true}).click();
  await page.getByRole('button',{name:'Brush tool',exact:true}).click();
  assert.equal(await page.getByText('BONE HIERARCHY',{exact:false}).count(),0);
  console.log('Viewport rotation, scene markers and contextual inspector');


  {
  // Timeline curves, range operations, audio scrubbing and playback diagnostics.
  await page.goto(base+'/motion/timeline-closure?preset=blank');
  await page.locator('canvas.rig-canvas').waitFor();
  const timeline=page.locator('.timeline');
  await timeline.getByLabel('Next frame',{exact:true}).click();
  await timeline.getByRole('button',{name:'+ Pose key',exact:true}).click();
  await page.getByLabel('Outgoing channel easing',{exact:true}).selectOption('custom');
  await page.getByLabel('Handle 1 X',{exact:true}).fill('0.4');
  await page.getByLabel('Handle 1 Y',{exact:true}).fill('0.8');
  assert.equal(await page.getByLabel('Handle 1 Y',{exact:true}).inputValue(),'0.8');
  await page.getByText('Pose key range tools',{exact:true}).click();
  await page.getByLabel('Range start',{exact:true}).fill('1');
  await page.getByLabel('Range end',{exact:true}).fill('1');
  await page.getByRole('button',{name:'Range copy',exact:true}).click();
  await page.getByLabel('Range destination',{exact:true}).fill('5');
  await page.getByRole('button',{name:'Range paste',exact:true}).click();
  assert.equal(await timeline.locator('[title="Pose key 5"]').count(),1);
  await page.getByRole('button',{name:'Add audio',exact:true}).click({trial:true});
  const rate=8000, samples=rate*2, wav=Buffer.alloc(44+samples*2);
  wav.write('RIFF',0);wav.writeUInt32LE(36+samples*2,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(samples*2,40);
  for(let i=0;i<samples;i++)wav.writeInt16LE(Math.round(8000*Math.sin(i*2*Math.PI*440/rate)),44+i*2);
  await page.locator('input[type=file][accept="audio/*"]').setInputFiles({name:'tone.wav',mimeType:'audio/wav',buffer:wav});
  await page.getByLabel('Audio waveform and sync markers').waitFor();
  await page.waitForFunction(()=>document.querySelector('[aria-label="Audio waveform and sync markers"] svg')?.querySelectorAll('line').length>0);
  await page.getByLabel('Audio offset frames',{exact:true}).fill('2');
  await page.getByRole('button',{name:'+ Sync marker',exact:true}).click();
  await page.getByLabel('Audio waveform and sync markers').click();
  await timeline.getByLabel('Play',{exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('[aria-label="Playback performance diagnostics"]')?.textContent?.includes('Hz'));
  await timeline.getByLabel('Pause',{exact:true}).click();
  await page.getByRole('button',{name:'Remove audio',exact:true}).click();
  console.log('P3-08/09/10/13 and P4-05: curves, range, audio and playback diagnostics');
  }
  // Legacy scene-only projects must migrate without losing their scene.
  await page.goto(base+'/motion/migration-acceptance?preset=blank');
  await page.locator('canvas.rig-canvas').waitFor();
  await page.getByRole('tab',{name:'Document',exact:true}).click();
  await page.getByRole('button',{name:'Project settings'}).click();
  await page.getByLabel('Document width',{exact:true}).fill('640');
  await page.getByRole('button',{name:'Project settings'}).click();
  await page.getByRole('button',{name:'Local projects',exact:true}).first().click();
  await page.getByRole('button',{name:'Save local project',exact:true}).click();
  await page.getByText('Saved locally',{exact:true}).waitFor({timeout:15000});
  await page.evaluate(async()=>{
    const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('craftos-local');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);});
    await new Promise((resolve,reject)=>{const tx=db.transaction('animation-documents','readwrite');tx.objectStore('animation-documents').delete('migration-acceptance');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
    db.close();
  });
  await page.reload();await page.locator('canvas.rig-canvas').waitFor();
  await page.getByRole('tab',{name:'Document',exact:true}).click();
  await page.getByRole('button',{name:'Project settings'}).click();
  assert.equal(await page.getByLabel('Document width',{exact:true}).inputValue(),'640');
  await page.getByRole('button',{name:'Project settings'}).click();
  console.log('P4-11: legacy scene-only migration and recovery history');
} finally { await browser.close(); }
