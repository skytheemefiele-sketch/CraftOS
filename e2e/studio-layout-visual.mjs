import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

await mkdir('artifacts/studio-layout', { recursive: true });
const browser = await chromium.launch({ headless: true });
try {
  for (const [name, width, height, touch] of [
    ['desktop', 1440, 900, false],
    ['laptop', 1280, 800, false],
    ['landscape', 844, 390, true],
    ['portrait', 390, 844, true],
  ]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4173/motion/scene-001', { waitUntil: 'networkidle' });
    await page.locator('.app-shell').waitFor();
    await page.screenshot({ path: 'artifacts/studio-layout/' + name + '.png' });
    // Small visual review copy for the CI log, alongside the full-size artifact.
    const jpeg = await page.screenshot({ type: 'jpeg', quality: 55 });
    const review = await context.newPage();
    const preview = await review.evaluate(async ({ data }) => {
      const img = new Image();
      img.src = 'data:image/jpeg;base64,' + data;
      await img.decode();
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 720 / img.width);
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.55).split(',')[1];
    }, { data: jpeg.toString('base64') });
    await review.close();
    console.log('STUDIO_REVIEW_' + name + ':' + preview);
    if (name === 'portrait') {
      assert(await page.getByRole('heading', { name: 'Rotate to landscape' }).isVisible());
    } else {
      assert(await page.locator('canvas.rig-canvas').isVisible());
      const stage = await page.locator('canvas.rig-canvas').boundingBox();
      assert(stage && stage.width > 200 && stage.height > 100, 'Stage must have usable space');
      const brushFamily=page.locator('details.rail-family').filter({has:page.getByRole('button',{name:'Brush tool',exact:true,includeHidden:true})});
      await brushFamily.locator('summary').click();
      assert(await page.getByRole('button',{name:'Brush tool',exact:true}).isVisible());
      await page.screenshot({path:'artifacts/studio-layout/'+name+'-tool-flyout.png'});
      await page.getByRole('button',{name:'Brush tool',exact:true}).click();
      if (touch) {
        await page.getByRole('button', { name: 'Inspector', exact: true }).click();
        assert(await page.locator('#studio-inspector').isVisible());
        await page.getByRole('button', { name: 'Close inspector' }).click();
      }
    }
    await context.close();
  }
} finally { await browser.close(); }
