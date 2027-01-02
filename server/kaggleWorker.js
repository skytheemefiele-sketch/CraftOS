import express from 'express';
import { timingSafeEqual } from 'node:crypto';
import { hasValidAIProviderPatch } from './aiProviderContract.js';
const equalSecret = (left, right) => {
  const a = Buffer.from(String(left || ''));
  const b = Buffer.from(String(right || ''));
  return a.length >= 32 && a.length === b.length && timingSafeEqual(a, b);
};

export function createKaggleWorkerRouter({ pool, finalizeAIJobCredits, env = process.env }) {
  const router = express.Router();
  const token = String(env.CRAFTOS_GPU_WORKER_TOKEN || '');
  const authenticate = (req, res, next) => {
    if (String(env.AI_PROVIDER_MODE || '').trim().toLowerCase() !== 'kaggle-batch' || !equalSecret((req.headers.authorization || '').replace(/^Bearer\s+/i, ''), token)) {
      return res.status(401).json({ error: 'worker_authentication_failed' });
    }
    next();
  };
  const database = (_req, res, next) => pool ? next() : res.status(503).json({ error: 'database_not_configured' });

  router.use(authenticate, database);

  router.post('/claim', async (req, res, next) => {
    const workerId = String(req.body?.workerId || '');
    const leaseSeconds = Number(req.body?.leaseSeconds ?? 300);
    if (!/^[a-zA-Z0-9._-]{3,80}$/.test(workerId) || !Number.isInteger(leaseSeconds) || leaseSeconds < 60 || leaseSeconds > 900) {
      return res.status(400).json({ error: 'invalid_worker_claim' });
    }
    const configRows = await pool.query("select key,value from admin_config where key=any($1::text[])", [["ai_jobs_enabled", "daily_gpu_spend_cap"]]);
    const config = Object.fromEntries(configRows.rows.map(row => [row.key, row.value]));
    if (!(config.ai_jobs_enabled === true || config.ai_jobs_enabled === "true") || !(Number(config.daily_gpu_spend_cap) > 0)) {
      return res.status(503).json({ error: "worker_dispatch_disabled" });
    }
    const client = await pool.connect();
    const failed = [];
    try {
      await client.query('begin');
      const expired = await client.query(`
        update gpu_render_jobs
        set status = case when attempt_count >= max_attempts then 'failed' else 'queued' end,
            worker_id = null, lease_expires_at = null,
            error_message = case when attempt_count >= max_attempts then 'Worker lease expired; retry limit reached' else 'Worker lease expired; returned to queue' end,
            completed_at = case when attempt_count >= max_attempts then now() else null end,
            updated_at = now()
        where status = 'running' and lease_expires_at < now()
        returning id, status
      `);
      failed.push(...expired.rows.filter(row => row.status === 'failed').map(row => row.id));
      const claimed = await client.query(`
        update gpu_render_jobs
        set status = 'running', worker_id = $1,
            lease_expires_at = now() + ($2::text || ' seconds')::interval,
            heartbeat_at = now(), attempt_count = attempt_count + 1,
            started_at = coalesce(started_at, now()), progress = greatest(progress, 1),
            provider_job_id = 'kaggle:' || $1, updated_at = now()
        where id = (
          select j.id from gpu_render_jobs j
          join ai_job_credit_holds h on h.job_id = j.id and h.status = 'held'
          where j.status = 'queued' and j.attempt_count < j.max_attempts
          order by j.created_at
          for update of j skip locked limit 1
        )
        returning id, project_id, request_payload, attempt_count, max_attempts, lease_expires_at
      `, [workerId, leaseSeconds]);
      await client.query('commit');
      for (const id of failed) await finalizeAIJobCredits(id, 'failed');
      if (!claimed.rowCount) return res.json({ job: null });
      const job = claimed.rows[0];
      res.json({ job: { id: job.id, projectId: job.project_id, payload: job.request_payload, attempt: job.attempt_count, maxAttempts: job.max_attempts, leaseExpiresAt: job.lease_expires_at } });
    } catch (error) {
      await client.query('rollback');
      next(error);
    } finally {
      client.release();
    }
  });

  router.post('/:id/heartbeat', async (req, res, next) => {
    const workerId = String(req.body?.workerId || '');
    const leaseSeconds = Number(req.body?.leaseSeconds ?? 300);
    if (!/^[a-zA-Z0-9._-]{3,80}$/.test(workerId) || !Number.isInteger(leaseSeconds) || leaseSeconds < 60 || leaseSeconds > 900) {
      return res.status(400).json({ error: 'invalid_worker_heartbeat' });
    }
    try {
      const result = await pool.query(`
        update gpu_render_jobs
        set heartbeat_at = now(), lease_expires_at = now() + ($3::text || ' seconds')::interval,
            progress = greatest(progress, least(95, greatest(1, $4::integer))), updated_at = now()
        where id = $1 and worker_id = $2 and status = 'running' and lease_expires_at > now()
        returning id, lease_expires_at, progress
      `, [req.params.id, workerId, leaseSeconds, Number.isInteger(req.body?.progress) ? req.body.progress : 1]);
      if (!result.rowCount) return res.status(409).json({ error: 'worker_lease_lost' });
      res.json({ job: result.rows[0] });
    } catch (error) { next(error); }
  });

  router.post('/:id/complete', async (req, res, next) => {
    const workerId = String(req.body?.workerId || '');
    const projectPatch = req.body?.projectPatch;
    if (!/^[a-zA-Z0-9._-]{3,80}$/.test(workerId)) return res.status(400).json({ error: 'invalid_worker_id' });
    try {
      const found = await pool.query(`
        select request_payload from gpu_render_jobs
        where id = $1 and worker_id = $2 and status = 'running' and lease_expires_at > now()
      `, [req.params.id, workerId]);
      if (!found.rowCount) return res.status(409).json({ error: 'worker_lease_lost' });
      const baseRevision = found.rows[0].request_payload?.baseRevision;
      if (!hasValidAIProviderPatch(projectPatch, baseRevision)) return res.status(422).json({ error: 'invalid_project_patch' });
      const saved = await pool.query(`
        update gpu_render_jobs
        set status = 'succeeded', progress = 100, provider_payload = $3,
            actual_cost = 0, error_message = '', completed_at = now(),
            lease_expires_at = null, updated_at = now()
        where id = $1 and worker_id = $2 and status = 'running' and lease_expires_at > now()
        returning id, status, progress
      `, [req.params.id, workerId, { projectPatch, worker: 'kaggle' }]);
      if (!saved.rowCount) return res.status(409).json({ error: 'worker_lease_lost' });
      await finalizeAIJobCredits(req.params.id, 'succeeded');
      res.json({ job: saved.rows[0] });
    } catch (error) { next(error); }
  });

  router.post('/:id/fail', async (req, res, next) => {
    const workerId = String(req.body?.workerId || '');
    const message = String(req.body?.error || 'Worker inference failed').slice(0, 500);
    if (!/^[a-zA-Z0-9._-]{3,80}$/.test(workerId)) return res.status(400).json({ error: 'invalid_worker_id' });
    try {
      const result = await pool.query(`
        update gpu_render_jobs
        set status = 'failed', error_message = $3, completed_at = now(),
            lease_expires_at = null, updated_at = now()
        where id = $1 and worker_id = $2 and status = 'running' and lease_expires_at > now()
        returning id, status
      `, [req.params.id, workerId, message]);
      if (!result.rowCount) return res.status(409).json({ error: 'worker_lease_lost' });
      await finalizeAIJobCredits(req.params.id, 'failed');
      res.json({ job: result.rows[0] });
    } catch (error) { next(error); }
  });

  return router;
}
