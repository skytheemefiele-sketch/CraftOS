import test from 'node:test';
import assert from 'node:assert/strict';
import { validateDatasetManifest } from '../training/validate-manifest.mjs';

const record = (overrides={}) => ({
  id:'asset-1',sha256:'a'.repeat(64),split:'train',sourceType:'licensed',sourceUri:'https://archive.example/artwork/1',
  license:'CC BY 4.0',attribution:'Creator name',allowedUses:['evaluation','fine_tuning'],evidenceUri:'https://archive.example/terms/1',commercialTrainingApproved:true,assets:['images/asset-1.png'],
  ...overrides
});
const manifest = (...records) => ({schemaVersion:1,datasetId:'craft-motion-eval-v1',tasks:['frame_sequence','scene_animation'],records});

test('accepts a fully attributed licensed dataset record',()=>{
  assert.equal(validateDatasetManifest(manifest(record())).valid,true);
});

test('rejects user artwork without explicit opt-in consent',()=>{
  const result=validateDatasetManifest(manifest(record({sourceType:'user_opt_in',consentStatus:'pending',consentId:''})));
  assert.equal(result.valid,false);
  assert.ok(result.errors.some(error=>error.includes('explicit opt-in consent')));
});

test('rejects personal data, revoked assets and unsafe paths',()=>{
  const result=validateDatasetManifest(manifest(record({containsPersonalData:true,revoked:true,assets:['../private.png']})));
  assert.equal(result.valid,false);
  assert.ok(result.errors.some(error=>error.includes('personal data')));
  assert.ok(result.errors.some(error=>error.includes('revoked or deleted')));
  assert.ok(result.errors.some(error=>error.includes('safe relative paths')));
});

test('rejects public-domain claims without a public-domain or CC0 declaration',()=>{
  const result=validateDatasetManifest(manifest(record({sourceType:'public_domain',license:'Unknown'})));
  assert.ok(result.errors.some(error=>error.includes('Public Domain or CC0')));
});

test('prevents identical content from crossing train and test splits',()=>{
  const result=validateDatasetManifest(manifest(record(),record({id:'asset-2',split:'test'})));
  assert.ok(result.errors.some(error=>error.includes('across dataset splits')));
});

test('rejects non-commercial and no-derivatives licences even when marked approved',()=>{
  for (const license of ['CC BY-NC-SA 4.0','CC BY-ND 4.0','Non-commercial research only']) {
    const result=validateDatasetManifest(manifest(record({license})));
    assert.equal(result.valid,false);
    assert.ok(result.errors.some(error=>error.includes('NC/ND or non-commercial')));
  }
});

test('requires explicit commercial approval and rights evidence for every asset',()=>{
  const result=validateDatasetManifest(manifest(record({commercialTrainingApproved:false,evidenceUri:''})));
  assert.equal(result.valid,false);
  assert.ok(result.errors.some(error=>error.includes('commercial training approval')));
  assert.ok(result.errors.some(error=>error.includes('evidenceUri')));
});
