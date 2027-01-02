import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createServer } from 'node:http';
import { createKaggleWorkerRouter } from '../server/kaggleWorker.js';

const TOKEN = 'test-worker-token-that-is-at-least-32-bytes-long';

async function withServer(handler, run) {
  const app = express();
  app.use(express.json());
  app.use('/api/worker/v1/jobs', createKaggleWorkerRouter(handler));
  const server = createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const address = server.address();
    await run(`http://127.0.0.1:${address.port}/api/worker/v1/jobs`);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

test('Kaggle worker API rejects missing and incorrect credentials', async () => {
  let connects = 0;
  await withServer({
    env: { AI_PROVIDER_MODE: 'kaggle-batch', CRAFTOS_GPU_WORKER_TOKEN: TOKEN },
    pool: { connect: async () => { connects++; throw new Error('must not connect'); } },
    finalizeAIJobCredits: async () => {}
  }, async base => {
    const missing = await fetch(base + '/claim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ workerId: 'kaggle-1' }) });
    assert.equal(missing.status, 401);
    const wrong = await fetch(base + '/claim', { method: 'POST', headers: { authorization: 'Bearer wrong-token', 'content-type': 'application/json' }, body: JSON.stringify({ workerId: 'kaggle-1' }) });
    assert.equal(wrong.status, 401);
    assert.equal(connects, 0);
  });
});

test('Kaggle worker claim validates worker ID and returns an empty queue safely', async () => {
  let committed = false;
  const client = {
    query: async sql => {
      if (sql === 'begin' || sql === 'commit' || sql === 'rollback') {
        if (sql === 'commit') committed = true;
        return { rows: [], rowCount: 0 };
      }
      if (String(sql).includes('update gpu_render_jobs') && String(sql).includes('lease_expires_at < now()')) return { rows: [], rowCount: 0 };
      if (String(sql).includes('returning id, project_id, request_payload')) return { rows: [], rowCount: 0 };
      throw new Error('unexpected SQL in test: ' + sql);
    },
    release() {}
  };
  await withServer({
    env: { AI_PROVIDER_MODE: 'KAGGLE-BATCH', CRAFTOS_GPU_WORKER_TOKEN: TOKEN },
    pool: { query: async () => ({ rows: [{ key: 'ai_jobs_enabled', value: true }, { key: 'daily_gpu_spend_cap', value: 1 }] }), connect: async () => client },
    finalizeAIJobCredits: async () => {}
  }, async base => {
    const invalid = await fetch(base + '/claim', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ workerId: 'x' }) });
    assert.equal(invalid.status, 400);
    const valid = await fetch(base + '/claim', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ workerId: 'kaggle-free-1', leaseSeconds: 300 }) });
    assert.equal(valid.status, 200);
    assert.deepEqual(await valid.json(), { job: null });
    assert.equal(committed, true);
  });
});

test('Kaggle batch mode exposes and accepts only the implemented FLUX illustration task', async () => {
  const { readFile } = await import('node:fs/promises');
  const serverSource = await readFile(new URL('../server/index.js', import.meta.url), 'utf8');
  assert.match(serverSource, /\['pollinations','kaggle-batch'\]\.includes\(provider\.mode\)\?\['illustration'\]/);
  assert.match(serverSource, /provider\.mode==='kaggle-batch'&&taskType!=='illustration'/);
  assert.match(serverSource, /kaggle_worker_task_not_supported/);
});

test('Kaggle worker cannot claim jobs when administrator billing controls are disabled', async () => {
  let connects = 0;
  await withServer({
    env: { AI_PROVIDER_MODE: 'kaggle-batch', CRAFTOS_GPU_WORKER_TOKEN: TOKEN },
    pool: {
      query: async () => ({ rows: [{ key: 'ai_jobs_enabled', value: false }, { key: 'daily_gpu_spend_cap', value: 1 }] }),
      connect: async () => { connects++; throw new Error('must not claim'); }
    },
    finalizeAIJobCredits: async () => {}
  }, async base => {
    const response = await fetch(base + '/claim', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ workerId: 'kaggle-free-1' }) });
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: 'worker_dispatch_disabled' });
    assert.equal(connects, 0);
  });
});

test('Kaggle completion requires an unexpired worker lease at the final update', async () => {
  const { readFile } = await import('node:fs/promises');
  const workerSource = await readFile(new URL('../server/kaggleWorker.js', import.meta.url), 'utf8');
  assert.match(workerSource, /where id = \$1 and worker_id = \$2 and status = 'running' and lease_expires_at > now\(\)\s+returning id, status, progress/);
});
