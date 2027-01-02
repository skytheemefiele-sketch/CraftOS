import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const server = await readFile(new URL('../server/index.js', import.meta.url), 'utf8');
const panel = await readFile(new URL('../src/ai/AIStudioPanel.tsx', import.meta.url), 'utf8');
const admin = await readFile(new URL('../src/AdminPanel.tsx', import.meta.url), 'utf8');
const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
const providerDoc = await readFile(new URL('../docs/CRAFT_MOTION_AI_PROVIDER_PROTOCOL.md', import.meta.url), 'utf8');
const providerContract = await readFile(new URL('../server/aiProviderContract.js', import.meta.url), 'utf8');



test('no-key remote AI may have zero provider invoice but always requires creator credits', () => {
  assert.match(server, /const billingReady=creditsReady/);
  assert.match(server, /const spendReady=spendCap>0/);
  assert.match(server, /const creditCost=Number\(taskCosts\[taskType\]\)/);
  assert.match(server, /await reserveAIJobCredits\(client,q\.user\.sub,created\.rows\[0\]\.id,creditCost\)/);
  assert.match(server, /provider\.isFree\?0/);
  assert.match(server, /if\(provider\.token\)providerHeaders\.Authorization/);
  assert.match(server, /billingRequired/);
});
test('AI job creation is authenticated and rate-limited; metered jobs retain verification and spend controls', () => {
  assert.match(server, /app\.post\('\/api\/ai\/jobs',auth,requireAIProviderVerification,userActionLimit\('ai-job'/);
  assert.match(server, /config\.ai_jobs_enabled===true\|\|config\.ai_jobs_enabled==='true'/);
  assert.match(server, /Number\(config\.daily_gpu_spend_cap\)>0/);
  assert.match(server, /resolveAIProviderConfig\(\)/);
  assert.match(server, /resolveAIProviderConfig\(\)\.billingRequired\)return requireVerifiedEmail/);
  assert.match(server, /requireAIProviderVerification/);
  assert.match(server, /requireFreeWorkspaceVerification/);
  assert.match(server, /app\.post\('\/api\/projects',auth,requireFreeWorkspaceVerification,db/);
  assert.match(server, /app\.put\('\/api\/projects\/:id',auth,requireFreeWorkspaceVerification,db/);
  assert.match(server, /resolveAIProviderConfig\(\)\.isFree\)return n\(\)/);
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
  assert.match(panel, /characterReferenceIds: referenceAssetIds/);
  assert.match(panel, /getAssetUrl/);
  assert.match(panel, /ai-reference-grid/);
  assert.match(panel, /current.length<12/);
  assert.match(panel, /selection: selectionContext/);
  assert.match(server, /select_a_layer_before_component_edit/);
  assert.match(server, /characterReferences/);
  assert.match(server, /getSignedUrl\(b2/);
  assert.match(panel, /Apply editable result/);
  assert.match(panel, /capabilities\.creditsRequired !== false/);
  assert.match(panel, /capabilities\?\.freeInference === true/);
  assert.match(panel, /The provider has no API fee for CraftOS, but this remote AI task still consumes CraftOS credits/);
  assert.match(panel, /availableTaskOptions/);
  assert.match(panel, /projectPreview/);
  assert.match(panel, /previewUrl/);
  assert.match(app, /applyAIProjectPatch/);
  assert.match(app, /projectRevision=\{cloudRevision\}/);
});


test('AI generation uses transactional per-task credit holds and refunds terminal failures', async () => {
  assert.match(server, /async function reserveAIJobCredits/);
  assert.match(server, /when 'free_daily' then 0 when 'promo' then 1 else 2 end/);
  assert.match(server, /entry_type,amount,reference,description,expires_at\) values\(\$1,\$2,\$3,'HOLD'/);
  assert.match(server, /async function finalizeAIJobCredits/);
  assert.match(server, /'REFUND_HOLD'/);
  assert.match(server, /finalizeAIJobCredits\(job\.id,status\)/);
  assert.match(server, /ai_task_credit_cost_not_configured/);
  assert.match(server, /ai_credit_migration_required/);
  assert.match(server, /to_regclass\('public\.ai_job_credit_holds'\)/);
  assert.match(server, /insufficient_ai_credits/);
  assert.match(server, /hasValidAIProviderPatch/);
  assert.match(providerContract, /native-vector.*native-raster.*hybrid/s);
  assert.match(providerContract, /data:image/);
  assert.match(providerContract, /patch\.addCels\.length\s*===\s*0/);
  assert.match(providerContract, /MAX_PATCH_RASTER_BYTES/);
  assert.match(server, /provider_missing_or_invalid_editable_project_patch/);
  assert.match(server, /ai_task_credit_costs/);
  const migration = await readFile(new URL('../db/migrations/012_ai_job_credit_holds.sql', import.meta.url), 'utf8');
  assert.match(migration, /ai_job_credit_holds/);
  assert.match(migration, /ai_task_credit_costs/);
});

test('administrator can configure positive per-task AI credit prices and disable a task with zero', () => {
  assert.match(server, /'ai_task_credit_costs'/);
  assert.match(server, /invalid_ai_task_credit_costs/);
  assert.match(admin, /AI task credit costs/);
});

test('AI UI is optional and does not replace the manual drawing workspace', () => {
  assert.match(app, /AI Studio/);
  assert.match(app, /<section className="workspace">/);
  assert.match(panel, /Save this project to your cloud workspace/);
});
