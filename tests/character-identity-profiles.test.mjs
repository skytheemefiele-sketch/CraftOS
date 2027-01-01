import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/ai/characterIdentityProfiles.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { parseCharacterIdentityProfiles, serializeCharacterIdentityProfiles, validateCharacterIdentityProfile, characterProfilePrompt } =
  await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));

const sample = {
  id: 'amara-01', name: 'Amara', visualDescription: 'Deep brown skin, oval face, short coiled hair.',
  palette: 'Indigo, coral and gold.', proportions: 'Tall, athletic, long limbs.',
  outfit: 'Indigo tunic, gold earrings.', distinguishingFeatures: 'Small crescent scar over left eyebrow.',
  referenceAssetIds: ['asset-a', 'asset-b'], updatedAt: 12345
};

test('character profiles round-trip with validated reusable identity details', () => {
  const serialized = serializeCharacterIdentityProfiles([sample]);
  assert.deepEqual(parseCharacterIdentityProfiles(serialized), [sample]);
});

test('malformed storage is safely ignored and invalid profiles are rejected', () => {
  assert.deepEqual(parseCharacterIdentityProfiles('{bad json'), []);
  assert.deepEqual(parseCharacterIdentityProfiles('{"profiles":[]}'), []);
  assert.throws(() => validateCharacterIdentityProfile({ ...sample, name: ' ' }), /character_profile_name_required/);
  assert.throws(() => validateCharacterIdentityProfile({ ...sample, referenceAssetIds: Array(13).fill('asset') }), /invalid_character_profile_references/);
  assert.throws(() => serializeCharacterIdentityProfiles([{ ...sample, id: 'duplicate' }, { ...sample, id: 'duplicate' }]), /duplicate_character_profile_id/);
});

test('identity prompt anchors fixed appearance and continuity across frames', () => {
  const prompt = characterProfilePrompt(sample);
  assert.match(prompt, /CHARACTER CONTINUITY PROFILE — Amara/);
  assert.match(prompt, /Deep brown skin/);
  assert.match(prompt, /Indigo, coral and gold/);
  assert.match(prompt, /Do not redesign the face/);
});
