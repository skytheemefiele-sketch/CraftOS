import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const TASKS = new Set(['illustration','component_edit','frame_sequence','scene_animation','continuation','storyboard']);
const SPLITS = new Set(['train','validation','test']);
const SOURCES = new Set(['licensed','public_domain','user_opt_in','synthetic']);

export function validateDatasetManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) return { valid:false, errors:['manifest must be an object'] };
  if (manifest.schemaVersion !== 1) errors.push('schemaVersion must be 1');
  if (typeof manifest.datasetId !== 'string' || !manifest.datasetId.trim()) errors.push('datasetId is required');
  if (!Array.isArray(manifest.tasks) || !manifest.tasks.length || manifest.tasks.some(task=>!TASKS.has(task))) errors.push('tasks must contain supported AI task names');
  if (!Array.isArray(manifest.records) || !manifest.records.length) errors.push('records must be a non-empty array');

  const ids = new Set();
  const hashes = new Map();
  for (const [index, record] of (Array.isArray(manifest.records) ? manifest.records : []).entries()) {
    const at = 'records['+index+']';
    if (!record || typeof record !== 'object' || Array.isArray(record)) { errors.push(at+' must be an object'); continue; }
    if (typeof record.id !== 'string' || !record.id.trim() || ids.has(record.id)) errors.push(at+' has a missing or duplicate id');
    else ids.add(record.id);
    if (typeof record.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(record.sha256)) errors.push(at+' requires a SHA-256 content hash');
    else {
      const previous = hashes.get(record.sha256.toLowerCase());
      if (previous && previous !== record.split) errors.push(at+' duplicates content across dataset splits');
      hashes.set(record.sha256.toLowerCase(), record.split);
    }
    if (!SPLITS.has(record.split)) errors.push(at+' split must be train, validation or test');
    if (!SOURCES.has(record.sourceType)) errors.push(at+' sourceType is unsupported');
    if (typeof record.sourceUri !== 'string' || !record.sourceUri.trim()) errors.push(at+' sourceUri is required');
    if (typeof record.license !== 'string' || !record.license.trim()) errors.push(at+' license is required');
    if (record.commercialTrainingApproved !== true) errors.push(at+' commercial training approval is required for every asset');
    if (typeof record.evidenceUri !== 'string' || !record.evidenceUri.trim()) errors.push(at+' licence/permission evidenceUri is required');
    if (typeof record.license === 'string' && /\\bNC\\b|\\bND\\b|non[- ]commercial|no[- ]derivatives?/i.test(record.license)) errors.push(at+' NC/ND or non-commercial/no-derivatives licences are excluded from commercial training');
    if (!Array.isArray(record.allowedUses) || !record.allowedUses.length || record.allowedUses.some(use=>!['evaluation','fine_tuning'].includes(use))) errors.push(at+' allowedUses must explicitly list evaluation and/or fine_tuning');
    if (record.revoked === true || record.deletedAt) errors.push(at+' is revoked or deleted and cannot be used');
    if (record.containsPersonalData === true) errors.push(at+' contains personal data and is not eligible for model training');
    if (record.sourceType === 'user_opt_in' && (record.consentStatus !== 'granted' || typeof record.consentId !== 'string' || !record.consentId.trim())) errors.push(at+' user artwork requires recorded explicit opt-in consent');
    if (record.sourceType === 'licensed' && (typeof record.license !== 'string' || !record.license.trim() || !record.attribution)) errors.push(at+' licensed content requires attribution and licence terms');
    if (record.sourceType === 'public_domain' && (typeof record.license !== 'string' || !/public\s*domain|cc0/i.test(record.license))) errors.push(at+' public-domain content must declare Public Domain or CC0');
    if (record.sourceType === 'synthetic' && (typeof record.generator !== 'string' || !record.generator.trim())) errors.push(at+' synthetic content requires generator provenance');
    if (!Array.isArray(record.assets) || !record.assets.length || record.assets.some(asset=>typeof asset!=='string'||!asset.trim()||(path.isAbsolute(asset)||/^[a-z]:[\\/]/i.test(asset))||asset.split(/[\\/]/).includes('..'))) errors.push(at+' assets must be safe relative paths');
  }
  return { valid:errors.length===0, errors, recordCount:Array.isArray(manifest.records)?manifest.records.length:0 };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const filename = process.argv[2];
  if (!filename) {
    process.stderr.write('Usage: node training/validate-manifest.mjs <manifest.json>\n');
    process.exitCode = 2;
  } else {
    try {
      const manifest = JSON.parse(await readFile(filename,'utf8'));
      const result = validateDatasetManifest(manifest);
      if (!result.valid) {
        process.stderr.write('AI dataset manifest rejected:\n- '+result.errors.join('\n- ')+'\n');
        process.exitCode = 1;
      } else {
        process.stdout.write('AI dataset manifest valid: '+result.recordCount+' records.\n');
      }
    } catch (error) {
      process.stderr.write('Could not validate AI dataset manifest: '+(error instanceof Error?error.message:'unknown error')+'\n');
      process.exitCode = 1;
    }
  }
}
