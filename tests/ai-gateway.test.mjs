import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const server = await readFile(new URL('../server/index.js', import.meta.url), 'utf8');
const panel = await readFile(new URL('../src/ai/AIStudioPanel.tsx', import.meta.url), 'utf8');
const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
const providerDoc = await readFile(new URL('../docs/CRAFT_MOTION_AI_PROVIDER_PROTOCOL.md', import.meta.url), 'utf8');

test('AI job creation is authenticated, verified, rate-limited and guarded by admin spend controls', () => {
  assert.match(server, /app\.post\('\/api\/ai\/jobs',auth,requireVerifiedEmail,userActionLimit\('ai-job'/);
  assert.match(server, /config\.ai_jobs_enabled===true\|\|config\.ai_jobs_enabled==='true'/);
  assert.match(server, /Number\(config\.daily_gpu_spend_cap\)>0/);
  assert.match(server, /GPU_ENDPOINT_URL&&process\.env\.GPU_ENDPOINT_TOKEN/);
  assert.match(server, /project_revision_conflict/);
  assert.match(server, /where id=\$1 and user_id=\$2 and archived_at is null/);
});

test('AI provider output is returned only to the owning user and exposes a structured project patch', () => {
  assert.match(server, /app\.get\('\/api\/ai\/jobs\/:id',auth,db/);
  assert.match(server, /where id=\$1 and user_id=\$2/);
  assert.match(server, /provider\.projectPatch/);
  assert.match(providerDoc, /craft-motion-project-patch-v1/);
});

test('AI Studio supports scene, frame-by-frame and continuation tasks and requires explicit patch apply', () => {
  assert.match(panel, /scene_animation/);
  assert.match(panel, /frame_sequence/);
  assert.match(panel, /continuation/);
  assert.match(panel, /Apply editable result/);
  assert.match(app, /applyAIProjectPatch/);
  assert.match(app, /projectRevision=\{cloudRevision\}/);
});

test('AI UI is optional and does not replace the manual drawing workspace', () => {
  assert.match(app, /AI Studio/);
  assert.match(app, /<section className="workspace">/);
  assert.match(panel, /Save this project to your cloud workspace/);
});
