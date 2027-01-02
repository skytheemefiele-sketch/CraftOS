import express from 'express';
import helmet from 'helmet';
import pg from 'pg';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasValidAIProviderPatch } from './aiProviderContract.js';
import { resolveAIProviderConfig } from './aiProviderConfig.js';
import { createPollinationsIllustrationPatch } from './pollinationsClassicProvider.js';\nimport { createKaggleWorkerRouter } from './kaggleWorker.js';
const app=express(),{Pool}=pg,PORT=Number(process.env.PORT||10000),JWT_SECRET=process.env.JWT_SECRET;
const pool=process.env.DATABASE_URL?new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.NODE_ENV==='production'?{rejectUnauthorized:false}:undefined,max:5,idleTimeoutMillis:30000,connectionTimeoutMillis:10000}):null;
const b2Region=process.env.B2_REGION||'us-east-005';
const b2Bucket=process.env.B2_BUCKET;
const b2=process.env.B2_KEY_ID&&process.env.B2_APPLICATION_KEY&&b2Bucket?new S3Client({region:b2Region,endpoint:process.env.B2_ENDPOINT||`https://s3.${b2Region}.backblazeb2.com`,forcePathStyle:true,credentials:{accessKeyId:process.env.B2_KEY_ID,secretAccessKey:process.env.B2_APPLICATION_KEY}}):null;
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../dist');
app.disable('x-powered-by');app.set('trust proxy',1);app.use(helmet({contentSecurityPolicy:false}));app.use(express.json({limit:'12mb',verify:(req,_res,buf)=>{req.rawBody=Buffer.from(buf);}}));
const db=(_q,s,n)=>pool?n():s.status(503).json({error:'database_not_configured'});
const authRateWindows=new Map();
const googleOAuthStates=new Map(),googleOAuthCodes=new Map();
function authRateLimit(q,s,n){const now=Date.now(),key=q.ip||q.socket.remoteAddress||'unknown',windowMs=15*60*1000;let entry=authRateWindows.get(key);if(!entry||now-entry.startedAt>=windowMs){entry={startedAt:now,count:0};authRateWindows.set(key,entry);}if(entry.count>=12){s.set('Retry-After',String(Math.ceil((windowMs-(now-entry.startedAt))/1000)));return s.status(429).json({error:'too_many_auth_attempts'});}entry.count++;if(authRateWindows.size>5000)for(const[k,v]of authRateWindows)if(now-v.startedAt>=windowMs)authRateWindows.delete(k);n();}
const userActionWindows=new Map();
function userActionLimit(action,max,windowMs){return(q,s,n)=>{const now=Date.now(),key=q.user.sub+':'+action;let entry=userActionWindows.get(key);if(!entry||now-entry.startedAt>=windowMs){entry={startedAt:now,count:0};userActionWindows.set(key,entry);}if(entry.count>=max){s.set('Retry-After',String(Math.ceil((windowMs-(now-entry.startedAt))/1000)));return s.status(429).json({error:'action_rate_limited'});}entry.count++;n();};}
const hashToken = token => createHash('sha256').update(token).digest('hex');
async function sendPasswordResetEmail(email,token){
 const key=process.env.SENDGRID_API_KEY,from=process.env.SENDGRID_FROM_EMAIL;
 if(!key||!from)throw Object.assign(new Error('email_delivery_not_configured'),{code:'EMAIL_NOT_CONFIGURED'});
 const base=(process.env.APP_BASE_URL||'https://craftos-mrdk-mrdk.onrender.com').replace(/\/+$/,'');
 const url=base+'/?reset='+encodeURIComponent(token);
 const response=await fetch('https://api.sendgrid.com/v3/mail/send',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({personalizations:[{to:[{email}]}],from:{email:from},subject:'Reset your CraftOS password',content:[{type:'text/plain',value:'We received a request to reset your CraftOS password. Use this link within 30 minutes:\n\n'+url+'\n\nIf you did not request this, you can ignore this email.'}]})});
 if(!response.ok)throw Object.assign(new Error('email_delivery_failed'),{code:'EMAIL_DELIVERY_FAILED'});
}

async function sendVerificationEmail(email,token){
 const key=process.env.SENDGRID_API_KEY,from=process.env.SENDGRID_FROM_EMAIL;
 if(!key||!from)throw Object.assign(new Error('email_delivery_not_configured'),{code:'EMAIL_NOT_CONFIGURED'});
 const base=(process.env.APP_BASE_URL||'https://craftos-mrdk-mrdk.onrender.com').replace(/\/+$/,'');
 const url=base+'/?verify='+encodeURIComponent(token);
 const response=await fetch('https://api.sendgrid.com/v3/mail/send',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({personalizations:[{to:[{email}]}],from:{email:from},subject:'Verify your CraftOS email',content:[{type:'text/plain',value:'Welcome to CraftOS. Verify your email address within 24 hours using this link:\n\n'+url+'\n\nIf you did not create this account, you can ignore this email.'}]})});
 if(!response.ok)throw Object.assign(new Error('email_delivery_failed'),{code:'EMAIL_DELIVERY_FAILED'});
}

async function issueSession(user){
 const token=jwt.sign({sub:user.id,role:user.role,email:user.email,jti:randomUUID()},JWT_SECRET,{expiresIn:'7d'});
 await pool.query("insert into user_sessions(user_id,token_hash,expires_at) values($1,$2,now()+interval '7 days')",[user.id,hashToken(token)]);
 return token;
}
async function auth(q,s,n){
 const token=(q.headers.authorization||'').replace(/^Bearer\s+/i,'');
 if(!token||!JWT_SECRET)return s.status(401).json({error:'authentication_required'});
 try{
  const claims=jwt.verify(token,JWT_SECRET);
  const session=await pool.query("select u.role,u.email,u.email_verified from user_sessions s join users u on u.id=s.user_id where s.user_id=$1 and s.token_hash=$2 and s.revoked_at is null and s.expires_at>now() and u.status='active'",[claims.sub,hashToken(token)]);
  if(!session.rowCount)return s.status(401).json({error:'session_expired'});
  let role=session.rows[0].role;
  if(process.env.ADMIN_EMAIL&&session.rows[0].email.toLowerCase()===process.env.ADMIN_EMAIL.toLowerCase()&&session.rows[0].email_verified&&role!=='admin'){
   const promoted=await pool.query("update users set role='admin' where id=$1 returning role",[claims.sub]);role=promoted.rows[0]?.role||role;
  }
  q.user={...claims,role,email:session.rows[0].email,emailVerified:session.rows[0].email_verified};n();
 }catch{return s.status(401).json({error:'invalid_session'})}
}
async function requireVerifiedEmail(q,s,n){const r=await pool.query('select email_verified from users where id=$1 and status=\'active\'',[q.user.sub]);if(!r.rowCount)return s.status(401).json({error:'account_not_active'});if(!r.rows[0].email_verified)return s.status(403).json({error:'email_verification_required'});n();}
async function requireAIProviderVerification(q,s,n){if(resolveAIProviderConfig().billingRequired)return requireVerifiedEmail(q,s,n);return n();}
async function requireFreeWorkspaceVerification(q,s,n){if(resolveAIProviderConfig().isFree)return n();return requireVerifiedEmail(q,s,n);}
const admin=(q,s,n)=>q.user?.role==='admin'?n():s.status(403).json({error:'admin_required'});
async function enforceProjectStorage(userId,document,excludeProjectId){
 const usage=await pool.query("select (coalesce((select sum(octet_length(document::text)) from projects where user_id=$1 and archived_at is null and ($2::uuid is null or id<>$2)),0)+coalesce((select sum(size_bytes) from assets where user_id=$1),0))::bigint used,coalesce((select (value#>>'{}')::bigint from admin_config where key='free_storage_limit_bytes'),52428800)::bigint quota",[userId,excludeProjectId||null]);
 const incoming=Buffer.byteLength(JSON.stringify(document??{}));
 if(Number(usage.rows[0].used)+incoming>Number(usage.rows[0].quota))throw Object.assign(new Error('storage_quota_exceeded'),{code:'STORAGE_QUOTA'});
}

const safeEqual=(left,right)=>{const a=Buffer.from(String(left??'')),b=Buffer.from(String(right??''));return a.length===b.length&&a.length>0&&timingSafeEqual(a,b);};
async function settleVerifiedPayment(provider,reference,amountMinor,currency,payload){
 const client=await pool.connect();
 try{
  await client.query('begin');
  const found=await client.query('select * from payment_transactions where reference=$1 and provider=$2 for update',[reference,provider]);
  if(!found.rowCount){await client.query('rollback');return false;}
  const payment=found.rows[0];
  if(payment.status==='verified'){await client.query('commit');return true;}
  if(Number(payment.amount_minor)!==Number(amountMinor)||payment.currency!==currency||Number(payment.credit_amount)<=0){await client.query('rollback');return false;}
  const userAccount='user:'+payment.user_id+':base',systemAccount='system:payments';
  await client.query("insert into credit_journal_accounts(id,user_id,bucket) values($1,$2,'base') on conflict(id) do nothing",[userAccount,payment.user_id]);
  await client.query("insert into credit_journal_accounts(id,user_id,bucket) values($1,null,'system') on conflict(id) do nothing",[systemAccount]);
  const journal=await client.query("insert into credit_journal_transactions(reference,event_type,description) values($1,'PAYMENT_GRANT',$2) on conflict(reference) do nothing returning id",['payment:'+reference,'Verified '+provider+' payment']);
  if(!journal.rowCount){await client.query('rollback');return false;}
  await client.query("insert into credit_ledger(user_id,transaction_group,bucket,entry_type,amount,reference,description) values($1,$2,'base','GRANT',$3,$4,$5)",[payment.user_id,payment.id,payment.credit_amount,'payment:'+reference,'Purchased credits']);
  await client.query('insert into credit_journal_entries(transaction_id,account_id,amount) values($1,$2,$3),($1,$4,$5)',[journal.rows[0].id,userAccount,payment.credit_amount,systemAccount,-payment.credit_amount]);
  await client.query("update payment_transactions set status='verified',provider_payload=$2,updated_at=now() where id=$1",[payment.id,payload]);
  await client.query('commit');return true;
 }catch(error){await client.query('rollback');throw error;}finally{client.release();}
}


async function grantDailyCredits(userId){
 const configured=await pool.query("select coalesce((value#>>'{}')::bigint,0) amount from admin_config where key='free_daily_credit_amount'");
 const amount=Number(configured.rows[0]?.amount||0);if(!Number.isSafeInteger(amount)||amount<=0)return;
 const day=new Date().toISOString().slice(0,10),reference='daily:'+userId+':'+day,client=await pool.connect(),group=randomUUID();
 try{
  await client.query('begin');
  const grant=await client.query("insert into credit_ledger(user_id,transaction_group,bucket,entry_type,amount,reference,description,expires_at) values($1,$2,'free_daily','GRANT',$3,$4,'Daily free credits',date_trunc('day',now())+interval '1 day') on conflict(reference) do nothing returning id",[userId,group,amount,reference]);
  if(!grant.rowCount){await client.query('commit');return;}
  const userAccount='user:'+userId+':free_daily',systemAccount='system:daily';
  await client.query("insert into credit_journal_accounts(id,user_id,bucket) values($1,$2,'free_daily') on conflict(id) do nothing",[userAccount,userId]);
  await client.query("insert into credit_journal_accounts(id,user_id,bucket) values($1,null,'system') on conflict(id) do nothing",[systemAccount]);
  const journal=await client.query("insert into credit_journal_transactions(reference,event_type,description) values($1,'DAILY_GRANT','Daily free credit grant') returning id",[reference]);
  await client.query('insert into credit_journal_entries(transaction_id,account_id,amount) values($1,$2,$3),($1,$4,$5)',[journal.rows[0].id,userAccount,amount,systemAccount,-amount]);
  await client.query('commit');
 }catch(error){await client.query('rollback');throw error;}finally{client.release();}
}


async function reserveAIJobCredits(client,userId,jobId,credits){
 const lots=await client.query("select bucket,expires_at,coalesce(sum(amount),0)::bigint balance from credit_ledger where user_id=$1 and (expires_at is null or expires_at>now()) group by bucket,expires_at having coalesce(sum(amount),0)>0 order by case bucket when 'free_daily' then 0 when 'promo' then 1 else 2 end,expires_at asc nulls last",[userId]);
 let remaining=credits;const allocations=[];
 for(const lot of lots.rows){
  if(remaining<=0)break;
  const amount=Math.min(remaining,Number(lot.balance));
  if(amount>0){allocations.push({bucket:lot.bucket,amount,expiresAt:lot.expires_at});remaining-=amount;}
 }
 if(remaining>0)throw Object.assign(new Error('insufficient_ai_credits'),{code:'INSUFFICIENT_AI_CREDITS'});
 const group=randomUUID(),systemAccount='system:ai';
 await client.query("insert into credit_journal_accounts(id,user_id,bucket) values($1,null,'system') on conflict(id) do nothing",[systemAccount]);
 const totals=new Map();
 for(const allocation of allocations){
  totals.set(allocation.bucket,(totals.get(allocation.bucket)||0)+allocation.amount);
  await client.query("insert into credit_ledger(user_id,transaction_group,bucket,entry_type,amount,reference,description,expires_at) values($1,$2,$3,'HOLD',$4,$5,'AI generation credit hold',$6)",
   [userId,group,allocation.bucket,-allocation.amount,'ai-hold:'+jobId+':'+allocations.indexOf(allocation),allocation.expiresAt]);
 }
 const journal=await client.query("insert into credit_journal_transactions(reference,event_type,description) values($1,'AI_HOLD','Reserved credits for AI generation') returning id",['ai-hold:'+jobId]);
 for(const[bucket,amount]of totals){
  const account='user:'+userId+':'+bucket;
  await client.query("insert into credit_journal_accounts(id,user_id,bucket) values($1,$2,$3) on conflict(id) do nothing",[account,userId,bucket]);
  await client.query("insert into credit_journal_entries(transaction_id,account_id,amount) values($1,$2,$3),($1,$4,$5)",[journal.rows[0].id,account,-amount,systemAccount,amount]);
 }
 await client.query("insert into ai_job_credit_holds(job_id,user_id,credits,allocations) values($1,$2,$3,$4)",[jobId,userId,credits,allocations]);
}

async function finalizeAIJobCredits(jobId,status){
 if(!pool||!['succeeded','failed','cancelled'].includes(status))return;
 const client=await pool.connect();
 try{
  await client.query('begin');
  const found=await client.query("select user_id,credits,allocations,status from ai_job_credit_holds where job_id=$1 for update",[jobId]);
  if(!found.rowCount||found.rows[0].status!=='held'){await client.query('commit');return;}
  const hold=found.rows[0];
  if(status==='succeeded'){
   await client.query("update ai_job_credit_holds set status='settled',updated_at=now() where job_id=$1",[jobId]);
  }else{
   const allocations=Array.isArray(hold.allocations)?hold.allocations:[];
   const group=randomUUID(),systemAccount='system:ai',totals=new Map();
   await client.query("insert into credit_journal_accounts(id,user_id,bucket) values($1,null,'system') on conflict(id) do nothing",[systemAccount]);
   const journal=await client.query("insert into credit_journal_transactions(reference,event_type,description) values($1,'AI_REFUND','Refunded failed or cancelled AI generation') on conflict(reference) do nothing returning id",['ai-refund:'+jobId]);
   if(journal.rowCount){
    for(const[ index,allocation ]of allocations.entries()){
     totals.set(allocation.bucket,(totals.get(allocation.bucket)||0)+Number(allocation.amount));
     await client.query("insert into credit_ledger(user_id,transaction_group,bucket,entry_type,amount,reference,description,expires_at) values($1,$2,$3,'REFUND_HOLD',$4,$5,'Refunded AI generation credit hold',$6) on conflict(reference) do nothing",
      [hold.user_id,group,allocation.bucket,allocation.amount,'ai-refund:'+jobId+':'+index,allocation.expiresAt||null]);
    }
    for(const[bucket,amount]of totals){
     const account='user:'+hold.user_id+':'+bucket;
     await client.query("insert into credit_journal_accounts(id,user_id,bucket) values($1,$2,$3) on conflict(id) do nothing",[account,hold.user_id,bucket]);
     await client.query("insert into credit_journal_entries(transaction_id,account_id,amount) values($1,$2,$3),($1,$4,$5)",[journal.rows[0].id,account,amount,systemAccount,-amount]);
    }
   }
   await client.query("update ai_job_credit_holds set status='refunded',updated_at=now() where job_id=$1",[jobId]);
  }
  await client.query('commit');
 }catch(error){await client.query('rollback');console.error('ai_credit_finalization_failed',jobId,error.message);}finally{client.release();}
}

app.use('/api/worker/v1/jobs', createKaggleWorkerRouter({ pool, finalizeAIJobCredits }));\napp.get('/healthz',async(_q,s)=>{try{if(pool)await pool.query('select 1');s.json({status:'ok',database:pool?'connected':'not_configured'})}catch{s.status(503).json({status:'degraded',database:'unavailable'})}});
app.get('/api/config',async(_q,s)=>{let flags={ai_jobs_enabled:false,earn_claims_enabled:false};if(pool)try{const r=await pool.query("select key,value from admin_config where key=any($1::text[])",[['ai_jobs_enabled','earn_claims_enabled']]);for(const x of r.rows)flags[x.key]=x.value===true||x.value==='true'}catch{}s.json({product:'CraftOS',version:'0.2.0',flags})});
app.get('/api/ai/capabilities',async(_q,s)=>{
 let enabled=false,spendCap=0,taskCosts={},creditsReady=false;
 if(pool)try{const r=await pool.query("select key,value from admin_config where key=any($1::text[])",[['ai_jobs_enabled','daily_gpu_spend_cap','ai_task_credit_costs']]);const config=Object.fromEntries(r.rows.map(x=>[x.key,x.value]));enabled=config.ai_jobs_enabled===true||config.ai_jobs_enabled==='true';spendCap=Number(config.daily_gpu_spend_cap||0);taskCosts=config.ai_task_credit_costs&&typeof config.ai_task_credit_costs==='object'?config.ai_task_credit_costs:{};const migration=await pool.query("select to_regclass('public.ai_job_credit_holds') is not null ready");creditsReady=migration.rows[0]?.ready===true;}catch{}
 const provider=resolveAIProviderConfig();
 const providerConfigured=provider.configured;
 const billingReady=creditsReady;
 const spendReady=spendCap>0;
 const supportedTasks=['pollinations','kaggle-batch'].includes(provider.mode)?['illustration']:['illustration','component_edit','frame_sequence','scene_animation','continuation','storyboard'];
 s.json({enabled:enabled&&spendReady&&providerConfigured&&billingReady,providerConfigured,providerMode:provider.mode,freeInference:provider.isFree===true,creditsRequired:true,creditsReady:billingReady,taskCosts,supportedTasks,message:!enabled?'AI jobs are disabled by the administrator.':!providerConfigured?(provider.error||'No AI generation provider is connected yet.'):!billingReady?'AI credit migration 012 must be applied before remote AI jobs can run.':!spendReady?'The daily GPU spend cap is not configured.':undefined});
});
app.post('/api/ai/jobs',auth,requireAIProviderVerification,userActionLimit('ai-job',12,60*60*1000),db,async(q,s)=>{
 const{projectId,baseRevision,taskType,prompt,requestKey,characterReferenceIds=[],sceneSettings={},selection={}}=q.body||{};
 const tasks=new Set(['illustration','component_edit','frame_sequence','scene_animation','continuation','storyboard']);
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 if(typeof projectId!=='string'||!uuid.test(projectId)||!Number.isInteger(baseRevision)||baseRevision<1||!tasks.has(taskType)||typeof prompt!=='string'||prompt.trim().length<10||prompt.length>4000||
    requestKey!==undefined&&(typeof requestKey!=='string'||requestKey.length<8||requestKey.length>100)||
    !Array.isArray(characterReferenceIds)||characterReferenceIds.length>12||characterReferenceIds.some(id=>typeof id!=='string'||!uuid.test(id))||
    !sceneSettings||typeof sceneSettings!=='object'||Array.isArray(sceneSettings)||Object.entries(sceneSettings).some(([key,value])=>!['fps','durationFrames','width','height'].includes(key)||!Number.isInteger(value)||Number(value)<1||Number(value)>(key==='fps'?120:key==='durationFrames'?36000:8192))||!selection||typeof selection!=='object'||Array.isArray(selection)||selection.layerId!==null&&typeof selection.layerId!=='string'||!Number.isInteger(selection.frame)||selection.frame<0||!Array.isArray(selection.strokeIndices)||selection.strokeIndices.length>1000||selection.strokeIndices.some(index=>!Number.isInteger(index)||index<0))return s.status(400).json({error:'invalid_ai_job_request'});
 const flags=await pool.query("select key,value from admin_config where key=any($1::text[])",[['ai_jobs_enabled','daily_gpu_spend_cap','ai_task_credit_costs']]);
 const config=Object.fromEntries(flags.rows.map(x=>[x.key,x.value]));
 if(!(config.ai_jobs_enabled===true||config.ai_jobs_enabled==='true'))return s.status(503).json({error:'ai_jobs_disabled'});
 const creditSchema=await pool.query("select to_regclass('public.ai_job_credit_holds') is not null ready");
 const provider=resolveAIProviderConfig();
 if(!provider.configured)return s.status(503).json({error:provider.error||'ai_provider_not_configured'});\n if(provider.mode==='kaggle-batch'&&taskType!=='illustration')return s.status(400).json({error:'kaggle_worker_task_not_supported'});
 if(creditSchema.rows[0]?.ready!==true)return s.status(503).json({error:'ai_credit_migration_required'});
 if(!(Number(config.daily_gpu_spend_cap)>0))return s.status(503).json({error:'gpu_spend_cap_not_configured'});
 const taskCosts=config.ai_task_credit_costs&&typeof config.ai_task_credit_costs==='object'?config.ai_task_credit_costs:{};
 const creditCost=Number(taskCosts[taskType]);
 if(!Number.isSafeInteger(creditCost)||creditCost<=0)return s.status(503).json({error:'ai_task_credit_cost_not_configured'});
 if(characterReferenceIds.length){const refs=await pool.query("select id from assets where id=any($1::uuid[]) and user_id=$2 and upload_status='ready'",[characterReferenceIds,q.user.sub]);if(refs.rowCount!==characterReferenceIds.length)return s.status(404).json({error:'character_reference_asset_not_found'});}
 await grantDailyCredits(q.user.sub);
 const client=await pool.connect();
 try{
  await client.query('begin');
  await client.query('select id from users where id=$1 for update',[q.user.sub]);
  if(requestKey){
   const existing=await client.query('select j.id,j.project_id,j.status,j.progress,j.request_payload,h.credits credits_required from gpu_render_jobs j left join ai_job_credit_holds h on h.job_id=j.id where j.user_id=$1 and j.request_key=$2',[q.user.sub,requestKey]);
   if(existing.rowCount){
    const payload=existing.rows[0].request_payload||{};
    if(payload.taskType===taskType&&payload.prompt===prompt.trim()&&Number(payload.baseRevision)===baseRevision&&payload.projectId===projectId){
     await client.query('commit');
     return s.status(200).json({job:{id:existing.rows[0].id,taskType,status:existing.rows[0].status,progress:existing.rows[0].progress,creditsRequired:Number(existing.rows[0].credits_required||0)},reused:true});
    }
    await client.query('rollback');
    return s.status(409).json({error:'ai_request_conflict'});
   }
  }
  const project=await client.query('select id,document,revision from projects where id=$1 and user_id=$2 and archived_at is null for update',[projectId,q.user.sub]);
  if(!project.rowCount){await client.query('rollback');return s.status(404).json({error:'project_not_found'});}
  if(Number(project.rows[0].revision)!==baseRevision){await client.query('rollback');return s.status(409).json({error:'project_revision_conflict'});}
  const document=project.rows[0].document||{};
  const documentLayers=document.animationDocument?.layers||document.layers||[];
  const drawings=Array.isArray(document.drawings)?document.drawings:[];
  if(selection.layerId&&!documentLayers.some(layer=>layer.id===selection.layerId)){await client.query('rollback');return s.status(400).json({error:'ai_selection_layer_not_found'});}
  if(selection.frame>=Number(document.durationFrames||document.animationDocument?.durationFrames||1)||selection.strokeIndices.some(index=>index>=drawings.length)){await client.query('rollback');return s.status(400).json({error:'ai_selection_out_of_range'});}
  if(taskType==='component_edit'&&!selection.layerId){await client.query('rollback');return s.status(400).json({error:'select_a_layer_before_component_edit'});}
  const payload={projectId,taskType,baseRevision,prompt:prompt.trim(),characterReferenceIds,sceneSettings,selection,scene:document,outputContract:'craft-motion-project-patch-v1'};
  const created=await client.query("insert into gpu_render_jobs(user_id,project_id,request_key,request_payload) values($1,$2,$3,$4) returning id,project_id,status,progress,created_at",[q.user.sub,projectId,requestKey||null,payload]);
  await reserveAIJobCredits(client,q.user.sub,created.rows[0].id,creditCost);
  await client.query('commit');
  s.status(202).json({job:{id:created.rows[0].id,taskType,status:created.rows[0].status,progress:created.rows[0].progress,creditsRequired:creditCost}});
 }catch(error){
  await client.query('rollback');
  if(error.code==='INSUFFICIENT_AI_CREDITS')return s.status(402).json({error:'insufficient_ai_credits'});
  throw error;
 }finally{client.release();}
});
app.get('/api/ai/jobs/:id',auth,db,async(q,s)=>{
 const r=await pool.query("select j.id,j.status,j.progress,j.output_url,j.error_message,j.request_payload,j.provider_payload,h.credits credits_required from gpu_render_jobs j left join ai_job_credit_holds h on h.job_id=j.id where j.id=$1 and j.user_id=$2",[q.params.id,q.user.sub]);
 if(!r.rowCount)return s.status(404).json({error:'ai_job_not_found'});
 const row=r.rows[0],provider=row.provider_payload&&typeof row.provider_payload==='object'?row.provider_payload:{};
 const projectPatch=provider.projectPatch&&typeof provider.projectPatch==='object'?provider.projectPatch:null;
 s.json({job:{id:row.id,taskType:row.request_payload?.taskType||'illustration',status:row.status,progress:row.progress,outputUrl:row.output_url, errorMessage:row.error_message,projectPatch,creditsRequired:Number(row.credits_required||0)}});
});
app.post('/api/ai/jobs/:id/cancel',auth,db,async(q,s)=>{
 const r=await pool.query("update gpu_render_jobs set status='cancelled',error_message='Cancelled by creator',worker_id=null,lease_expires_at=null,updated_at=now(),completed_at=now() where id=$1 and user_id=$2 and status in('queued','running') returning id,status",[q.params.id,q.user.sub]);
 if(!r.rowCount)return s.status(409).json({error:'job_not_cancellable_or_not_found'});
 await finalizeAIJobCredits(q.params.id,'cancelled');
 s.json({job:r.rows[0]});
});

function readCookie(header,name){return String(header||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1)||'';}
app.get('/api/auth/google/start',authRateLimit,async(q,s)=>{if(!process.env.GOOGLE_CLIENT_ID||!process.env.GOOGLE_CLIENT_SECRET)return s.status(503).json({error:'google_sign_in_not_configured'});const state=randomBytes(24).toString('hex');googleOAuthStates.set(state,Date.now()+10*60*1000);for(const[k,v]of googleOAuthStates)if(v<Date.now())googleOAuthStates.delete(k);const base=(process.env.APP_BASE_URL||'https://craftos-mrdk-mrdk.onrender.com').replace(/\/+$/,'');const redirectUri=base+'/api/auth/google/callback';s.set('Set-Cookie','craftos_google_state='+state+'; HttpOnly; Secure; SameSite=Lax; Path=/api/auth/google; Max-Age=600');const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');url.searchParams.set('client_id',process.env.GOOGLE_CLIENT_ID);url.searchParams.set('redirect_uri',redirectUri);url.searchParams.set('response_type','code');url.searchParams.set('scope','openid email profile');url.searchParams.set('state',state);url.searchParams.set('prompt','select_account');s.redirect(url.toString());});
app.get('/api/auth/google/callback',async(q,s)=>{const state=String(q.query.state||''),cookie=readCookie(q.headers.cookie,'craftos_google_state'),expires=googleOAuthStates.get(state);googleOAuthStates.delete(state);s.set('Set-Cookie','craftos_google_state=; HttpOnly; Secure; SameSite=Lax; Path=/api/auth/google; Max-Age=0');if(!state||state!==cookie||!expires||expires<Date.now())return s.status(400).send('Google sign-in state expired. Please try again.');if(q.query.error)return s.redirect('/?google_error=cancelled');try{const base=(process.env.APP_BASE_URL||'https://craftos-mrdk-mrdk.onrender.com').replace(/\/+$/,'');const redirectUri=base+'/api/auth/google/callback';const tokenResponse=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code:String(q.query.code||''),client_id:process.env.GOOGLE_CLIENT_ID,client_secret:process.env.GOOGLE_CLIENT_SECRET,redirect_uri:redirectUri,grant_type:'authorization_code'})});if(!tokenResponse.ok)throw new Error('google_token_exchange_failed');const tokenData=await tokenResponse.json();const identityResponse=await fetch('https://oauth2.googleapis.com/tokeninfo?id_token='+encodeURIComponent(tokenData.id_token||''));if(!identityResponse.ok)throw new Error('google_identity_invalid');const identity=await identityResponse.json();if(identity.aud!==process.env.GOOGLE_CLIENT_ID||identity.email_verified!=='true'||!identity.email)throw new Error('google_identity_unverified');const email=String(identity.email).toLowerCase(),displayName=String(identity.name||'').slice(0,80),randomPassword=await bcrypt.hash(randomBytes(48).toString('hex'),12);const found=await pool.query("insert into users(email,display_name,password_hash,email_verified,role) values($1,$2,$3,true,case when lower($1)=lower(coalesce($4,'')) and $4<>'' then 'admin' else 'creator' end) on conflict(email) do update set email_verified=true,role=case when lower(users.email)=lower(coalesce($4,'')) and $4<>'' then 'admin' else users.role end,display_name=case when users.display_name='' then excluded.display_name else users.display_name end returning id,email,display_name,role,email_verified",[email,displayName,randomPassword,process.env.ADMIN_EMAIL||'']);const user=found.rows[0],exchangeCode=randomBytes(32).toString('hex');googleOAuthCodes.set(hashToken(exchangeCode),{user,expiresAt:Date.now()+2*60*1000});const appUrl=new URL(base+'/');appUrl.searchParams.set('google_code',exchangeCode);s.redirect(appUrl.toString());}catch(error){console.warn('google_sign_in_failed',error.message);s.redirect('/?google_error=failed');}});
app.post('/api/auth/google/exchange',authRateLimit,db,async(q,s)=>{const code=String(q.body?.code||'');if(!/^[a-f0-9]{64}$/.test(code))return s.status(400).json({error:'invalid_google_exchange_code'});const key=hashToken(code),entry=googleOAuthCodes.get(key);googleOAuthCodes.delete(key);if(!entry||entry.expiresAt<Date.now())return s.status(400).json({error:'google_exchange_code_expired'});const token=await issueSession(entry.user);s.json({token,user:{id:entry.user.id,email:entry.user.email,displayName:entry.user.display_name,role:entry.user.role,emailVerified:true}});});
app.post('/api/auth/register',authRateLimit,db,async(q,s)=>{const{email,password,displayName}=q.body||{};if(!email||!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)||typeof password!=='string'||password.length<10)return s.status(400).json({error:'valid_email_and_10_character_password_required'});if(!JWT_SECRET)return s.status(503).json({error:'auth_not_configured'});try{const h=await bcrypt.hash(password,12),r=await pool.query("insert into users(email,display_name,password_hash,role,email_verified) values(lower($1),$2,$3,'creator',false) returning id,email,display_name,role,email_verified",[email,String(displayName||'').slice(0,80),h]),u=r.rows[0];const verifyToken=randomBytes(32).toString('hex'),verifyHash=hashToken(verifyToken);await pool.query("insert into email_verification_tokens(user_id,token_hash,expires_at) values($1,$2,now()+interval '24 hours')",[u.id,verifyHash]);let verificationSent=false;try{await sendVerificationEmail(u.email,verifyToken);verificationSent=true;}catch(error){console.warn('verification_email_unavailable',error.code||'delivery_failed');}const token=await issueSession(u);s.status(201).json({user:{id:u.id,email:u.email,displayName:u.display_name,role:u.role,emailVerified:u.email_verified},token,verificationSent})}catch(e){if(e.code==='23505')return s.status(409).json({error:'email_already_registered'});s.status(500).json({error:'registration_failed'})}});
app.post('/api/auth/login',authRateLimit,db,async(q,s)=>{const{email,password}=q.body||{};if(!email||!password||!JWT_SECRET)return s.status(400).json({error:'credentials_required'});const r=await pool.query("select id,email,display_name,role,password_hash,email_verified from users where email=lower($1) and status='active'",[email]),u=r.rows[0];if(!u||!await bcrypt.compare(password,u.password_hash))return s.status(401).json({error:'invalid_credentials'});const token=await issueSession(u);s.json({user:{id:u.id,email:u.email,displayName:u.display_name,role:u.role,emailVerified:u.email_verified},token})});
app.post('/api/auth/password-reset/request',authRateLimit,db,async(q,s)=>{const email=String(q.body?.email||'').trim().toLowerCase();if(!/^\S+@\S+\.\S+$/.test(email))return s.status(400).json({error:'valid_email_required'});if(!process.env.SENDGRID_API_KEY||!process.env.SENDGRID_FROM_EMAIL)return s.status(503).json({error:'email_delivery_not_configured'});try{const found=await pool.query("select id,email from users where email=$1 and status='active'",[email]);if(!found.rowCount)return s.json({ok:true});const user=found.rows[0],token=randomBytes(32).toString('hex'),tokenHash=hashToken(token);await pool.query("update password_reset_tokens set used_at=now() where user_id=$1 and used_at is null",[user.id]);await pool.query("insert into password_reset_tokens(user_id,token_hash,expires_at) values($1,$2,now()+interval '30 minutes')",[user.id,tokenHash]);try{await sendPasswordResetEmail(user.email,token);}catch(error){await pool.query('delete from password_reset_tokens where token_hash=$1',[tokenHash]);if(error.code==='EMAIL_NOT_CONFIGURED')return s.status(503).json({error:'email_delivery_not_configured'});return s.status(503).json({error:'email_delivery_failed'});}s.json({ok:true});}catch{return s.status(500).json({error:'password_reset_request_failed'});}});
app.post('/api/auth/password-reset/complete',authRateLimit,db,async(q,s)=>{const token=String(q.body?.token||''),password=q.body?.password;if(!/^[a-f0-9]{64}$/.test(token)||typeof password!=='string'||password.length<10)return s.status(400).json({error:'valid_reset_token_and_10_character_password_required'});const tokenHash=hashToken(token),passwordHash=await bcrypt.hash(password,12),client=await pool.connect();try{await client.query('begin');const found=await client.query("select user_id from password_reset_tokens where token_hash=$1 and used_at is null and expires_at>now() for update",[tokenHash]);if(!found.rowCount){await client.query('rollback');return s.status(400).json({error:'reset_token_invalid_or_expired'});}const userId=found.rows[0].user_id;await client.query("update users set password_hash=$2 where id=$1 and status='active'",[userId,passwordHash]);await client.query("update password_reset_tokens set used_at=now() where token_hash=$1",[tokenHash]);await client.query("update user_sessions set revoked_at=now() where user_id=$1 and revoked_at is null",[userId]);await client.query('commit');s.json({ok:true});}catch{await client.query('rollback');s.status(500).json({error:'password_reset_failed'});}finally{client.release();}});
app.post('/api/auth/email-verification/request',auth,userActionLimit('email-verification',3,60*60*1000),db,async(q,s)=>{const user=await pool.query("select id,email,email_verified from users where id=$1 and status='active'",[q.user.sub]);if(!user.rowCount)return s.status(404).json({error:'user_not_found'});if(user.rows[0].email_verified)return s.json({ok:true,alreadyVerified:true});if(!process.env.SENDGRID_API_KEY||!process.env.SENDGRID_FROM_EMAIL)return s.status(503).json({error:'email_delivery_not_configured'});const token=randomBytes(32).toString('hex'),tokenHash=hashToken(token);await pool.query("update email_verification_tokens set used_at=now() where user_id=$1 and used_at is null",[q.user.sub]);await pool.query("insert into email_verification_tokens(user_id,token_hash,expires_at) values($1,$2,now()+interval '24 hours')",[q.user.sub,tokenHash]);try{await sendVerificationEmail(user.rows[0].email,token);s.json({ok:true});}catch(error){await pool.query('delete from email_verification_tokens where token_hash=$1',[tokenHash]);s.status(503).json({error:error.code==='EMAIL_NOT_CONFIGURED'?'email_delivery_not_configured':'email_delivery_failed'});}});
app.post('/api/auth/email-verification/complete',db,async(q,s)=>{const token=String(q.body?.token||'');if(!/^[a-f0-9]{64}$/.test(token))return s.status(400).json({error:'valid_verification_token_required'});const client=await pool.connect();try{await client.query('begin');const found=await client.query("select id,user_id from email_verification_tokens where token_hash=$1 and used_at is null and expires_at>now() for update",[hashToken(token)]);if(!found.rowCount){await client.query('rollback');return s.status(400).json({error:'verification_token_invalid_or_expired'});}await client.query("update users set email_verified=true,role=case when lower(email)=lower(coalesce($2,'')) and $2<>'' then 'admin' else role end where id=$1",[found.rows[0].user_id,process.env.ADMIN_EMAIL||'']);await client.query('update email_verification_tokens set used_at=now() where id=$1',[found.rows[0].id]);await client.query('commit');s.json({ok:true});}catch{await client.query('rollback');s.status(500).json({error:'email_verification_failed'});}finally{client.release();}});
app.get('/api/me',auth,db,async(q,s)=>{const r=await pool.query("select id,email,display_name,role,email_verified,created_at from users where id=$1 and status='active'",[q.user.sub]);if(!r.rowCount)return s.status(404).json({error:'user_not_found'});const u=r.rows[0];s.json({user:{id:u.id,email:u.email,displayName:u.display_name,role:u.role,emailVerified:u.email_verified,createdAt:u.created_at}})});
app.post('/api/auth/logout',auth,db,async(q,s)=>{const t=(q.headers.authorization||'').replace(/^Bearer\s+/i,'');await pool.query('update user_sessions set revoked_at=now() where user_id=$1 and token_hash=$2 and revoked_at is null',[q.user.sub,hashToken(t)]);s.status(204).end()});
app.get('/api/projects/:id',auth,db,async(q,s)=>{const r=await pool.query('select id,name,aspect_ratio,document,revision,updated_at from projects where id=$1 and user_id=$2 and archived_at is null',[q.params.id,q.user.sub]);if(!r.rowCount)return s.status(404).json({error:'project_not_found'});s.json({project:r.rows[0]})});
app.put('/api/projects/:id',auth,requireFreeWorkspaceVerification,db,async(q,s)=>{const{name,aspectRatio,document,revision}=q.body||{};if(!Number.isInteger(revision)||revision<1)return s.status(400).json({error:'revision_required'});if(document!==undefined)try{await enforceProjectStorage(q.user.sub,document,q.params.id)}catch(e){if(e.code==='STORAGE_QUOTA')return s.status(413).json({error:'storage_quota_exceeded'});throw e;}const r=await pool.query('update projects set name=coalesce($3,name),aspect_ratio=coalesce($4,aspect_ratio),document=coalesce($5,document),revision=revision+1 where id=$1 and user_id=$2 and archived_at is null and revision=$6 returning id,name,aspect_ratio,document,revision,updated_at',[q.params.id,q.user.sub,name?.slice(0,100),aspectRatio,document,revision]);if(!r.rowCount)return s.status(409).json({error:'project_conflict_or_not_found'});s.json({project:r.rows[0]})});
app.delete('/api/projects/:id',auth,db,async(q,s)=>{const r=await pool.query('update projects set archived_at=now() where id=$1 and user_id=$2 and archived_at is null returning id',[q.params.id,q.user.sub]);if(!r.rowCount)return s.status(404).json({error:'project_not_found'});s.status(204).end()});
app.get('/api/projects',auth,db,async(q,s)=>{const r=await pool.query('select id,name,aspect_ratio,revision,updated_at from projects where user_id=$1 and archived_at is null order by updated_at desc limit 50',[q.user.sub]);s.json({projects:r.rows})});
app.post('/api/projects',auth,requireFreeWorkspaceVerification,db,async(q,s)=>{const{name,aspectRatio='9:16',document={}}=q.body||{};if(!name||typeof name!=='string')return s.status(400).json({error:'project_name_required'});try{await enforceProjectStorage(q.user.sub,document,null)}catch(e){if(e.code==='STORAGE_QUOTA')return s.status(413).json({error:'storage_quota_exceeded'});throw e;}const limit=await pool.query("select coalesce((select (value#>>'{}')::int from admin_config where key='free_project_limit'),5) as n");const c=await pool.query('select count(*)::int total from projects where user_id=$1 and archived_at is null',[q.user.sub]);if(c.rows[0].total>=limit.rows[0].n)return s.status(409).json({error:'free_project_limit_reached'});const r=await pool.query('insert into projects(user_id,name,aspect_ratio,document) values($1,$2,$3,$4) returning id,name,aspect_ratio,revision,document,updated_at',[q.user.sub,name.slice(0,100),aspectRatio,document]);s.status(201).json({project:r.rows[0]})});


app.get('/api/render/jobs',auth,db,async(q,s)=>{const r=await pool.query('select id,project_id,status,progress,output_url,error_message,estimated_cost,actual_cost,created_at,updated_at,completed_at from gpu_render_jobs where user_id=$1 order by created_at desc limit 50',[q.user.sub]);s.json({jobs:r.rows});});
app.get('/api/render/jobs/:id',auth,db,async(q,s)=>{const r=await pool.query('select id,project_id,status,progress,output_url,error_message,estimated_cost,actual_cost,created_at,updated_at,completed_at from gpu_render_jobs where id=$1 and user_id=$2',[q.params.id,q.user.sub]);if(!r.rowCount)return s.status(404).json({error:'render_job_not_found'});s.json({job:r.rows[0]});});
app.post('/api/render/jobs',auth,requireVerifiedEmail,userActionLimit('gpu-render',4,60*60*1000),db,async(q,s)=>{const{projectId,outputFormat='mp4',requestKey}=q.body||{};if(typeof projectId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(projectId)||!['mp4','webm'].includes(outputFormat)||requestKey!==undefined&&(typeof requestKey!=='string'||requestKey.length<8||requestKey.length>100))return s.status(400).json({error:'invalid_render_request'});const flags=await pool.query("select key,value from admin_config where key=any($1::text[])",[['ai_jobs_enabled','daily_gpu_spend_cap']]);const config=Object.fromEntries(flags.rows.map(x=>[x.key,x.value]));if(!(config.ai_jobs_enabled===true||config.ai_jobs_enabled==='true'))return s.status(503).json({error:'gpu_rendering_disabled'});if(!(Number(config.daily_gpu_spend_cap)>0))return s.status(503).json({error:'gpu_spend_cap_not_configured'});if(!process.env.GPU_ENDPOINT_URL||!process.env.GPU_ENDPOINT_TOKEN)return s.status(503).json({error:'gpu_provider_not_configured'});const project=await pool.query('select id,document from projects where id=$1 and user_id=$2 and archived_at is null',[projectId,q.user.sub]);if(!project.rowCount)return s.status(404).json({error:'project_not_found'});const created=await pool.query("insert into gpu_render_jobs(user_id,project_id,request_key,request_payload) values($1,$2,$3,$4) on conflict(user_id,request_key) where request_key is not null do nothing returning id,project_id,status,progress,created_at",[q.user.sub,projectId,requestKey||null,{scene:project.rows[0].document,outputFormat}]);if(!created.rowCount&&requestKey){const existing=await pool.query('select id,project_id,status,progress,created_at from gpu_render_jobs where user_id=$1 and request_key=$2',[q.user.sub,requestKey]);if(existing.rowCount)return s.status(200).json({job:existing.rows[0],reused:true});}if(!created.rowCount)return s.status(409).json({error:'render_request_conflict'});s.status(202).json({job:created.rows[0]});});
app.post('/api/render/jobs/:id/cancel',auth,db,async(q,s)=>{const r=await pool.query("update gpu_render_jobs set status='cancelled',error_message='Cancelled by creator',updated_at=now(),completed_at=now() where id=$1 and user_id=$2 and status='queued' returning id,status",[q.params.id,q.user.sub]);if(!r.rowCount)return s.status(409).json({error:'job_not_queued_or_not_found'});s.json({job:r.rows[0]});});
app.get('/api/admin/render/jobs',auth,admin,db,async(_q,s)=>{const r=await pool.query("select j.id,j.project_id,j.status,j.progress,j.estimated_cost,j.actual_cost,j.error_message,j.created_at,u.email from gpu_render_jobs j join users u on u.id=j.user_id order by j.created_at desc limit 100");s.json({jobs:r.rows});});
app.get('/api/assets',auth,db,async(q,s)=>{const r=await pool.query("select id,project_id,mime_type,size_bytes,upload_status,created_at from assets where user_id=$1 and is_temporary=false order by created_at desc limit 100",[q.user.sub]);s.json({assets:r.rows})});
app.post('/api/assets/upload-url',auth,requireVerifiedEmail,userActionLimit('asset-upload',30,60*60*1000),db,async(q,s)=>{
 if(!b2)return s.status(503).json({error:'object_storage_not_configured'});
 const{name,contentType,sizeBytes,projectId}=q.body||{};
 const allowed=new Set(['image/jpeg','image/png','image/webp','audio/mpeg','audio/mp4','audio/wav','audio/ogg','video/webm','video/mp4']);
 if(typeof name!=='string'||!name.trim()||!allowed.has(contentType)||!Number.isSafeInteger(Number(sizeBytes))||Number(sizeBytes)<=0||Number(sizeBytes)>20*1024*1024)return s.status(400).json({error:'invalid_asset_metadata'});
 if(projectId){const project=await pool.query('select 1 from projects where id=$1 and user_id=$2 and archived_at is null',[projectId,q.user.sub]);if(!project.rowCount)return s.status(404).json({error:'project_not_found'});}
 const id=randomUUID(),safeName=name.trim().replace(/[^a-z0-9._-]+/gi,'_').slice(0,100),key=q.user.sub+'/'+id+'/'+safeName;
 try{
  const command=new PutObjectCommand({Bucket:b2Bucket,Key:key,ContentType:contentType});
  const uploadUrl=await getSignedUrl(b2,command,{expiresIn:300});
  const row=await pool.query("insert into assets(id,user_id,project_id,storage_key,mime_type,size_bytes,is_temporary,expires_at,upload_status) values($1,$2,$3,$4,$5,$6,true,now()+interval '1 day','pending') returning id,project_id,mime_type,size_bytes,upload_status",[id,q.user.sub,projectId||null,key,contentType,sizeBytes]);
  s.status(201).json({asset:row.rows[0],uploadUrl,method:'PUT',headers:{'Content-Type':contentType},expiresIn:300});
 }catch(error){if(error.message?.includes('user_storage_quota_exceeded'))return s.status(413).json({error:'storage_quota_exceeded'});throw error;}
});
app.post('/api/assets/:id/complete',auth,db,async(q,s)=>{
 if(!b2)return s.status(503).json({error:'object_storage_not_configured'});
 const found=await pool.query("select id,storage_key,size_bytes from assets where id=$1 and user_id=$2 and upload_status='pending'",[q.params.id,q.user.sub]);if(!found.rowCount)return s.status(404).json({error:'pending_asset_not_found'});
 try{const head=await b2.send(new HeadObjectCommand({Bucket:b2Bucket,Key:found.rows[0].storage_key}));if(Number(head.ContentLength)!==Number(found.rows[0].size_bytes)){await pool.query("update assets set upload_status='failed' where id=$1",[q.params.id]);return s.status(413).json({error:'uploaded_size_mismatch'});}const r=await pool.query("update assets set is_temporary=false,expires_at=null,upload_status='ready' where id=$1 and user_id=$2 returning id,project_id,mime_type,size_bytes,upload_status",[q.params.id,q.user.sub]);s.json({asset:r.rows[0]});}catch{return s.status(409).json({error:'uploaded_object_not_found'});}
});
app.get('/api/assets/:id/download-url',auth,db,async(q,s)=>{
 if(!b2)return s.status(503).json({error:'object_storage_not_configured'});
 const r=await pool.query("select storage_key,mime_type from assets where id=$1 and user_id=$2 and upload_status='ready'",[q.params.id,q.user.sub]);if(!r.rowCount)return s.status(404).json({error:'asset_not_found'});
 const url=await getSignedUrl(b2,new GetObjectCommand({Bucket:b2Bucket,Key:r.rows[0].storage_key,ResponseContentType:r.rows[0].mime_type}),{expiresIn:300});s.json({url,expiresIn:300});
});
app.delete('/api/assets/:id',auth,db,async(q,s)=>{
 const r=await pool.query('select storage_key from assets where id=$1 and user_id=$2',[q.params.id,q.user.sub]);if(!r.rowCount)return s.status(404).json({error:'asset_not_found'});
 if(b2)await b2.send(new DeleteObjectCommand({Bucket:b2Bucket,Key:r.rows[0].storage_key}));
 await pool.query('delete from assets where id=$1 and user_id=$2',[q.params.id,q.user.sub]);s.status(204).end();
});

app.get('/api/wallet/packs',db,async(_q,s)=>{const r=await pool.query('select id,name,amount_minor,credits,currency from credit_packs where enabled=true order by sort_order,amount_minor');s.json({packs:r.rows})});
app.post('/api/payments/checkout',auth,requireVerifiedEmail,userActionLimit('payment-checkout',6,60*60*1000),db,async(q,s)=>{
 const{provider,packId}=q.body||{};
 if(!['paystack','flutterwave'].includes(provider)||typeof packId!=='string')return s.status(400).json({error:'valid_provider_and_pack_required'});
 const secret=provider==='paystack'?process.env.PAYSTACK_SECRET_KEY:process.env.FLUTTERWAVE_SECRET_KEY;
 if(!secret)return s.status(503).json({error:'payment_provider_not_configured'});
 const packResult=await pool.query('select * from credit_packs where id=$1 and enabled=true',[packId]);
 if(!packResult.rowCount)return s.status(404).json({error:'credit_pack_unavailable'});
 const pack=packResult.rows[0];if(pack.currency!=='NGN')return s.status(400).json({error:'unsupported_currency'});
 const reference='craftos_'+randomUUID().replaceAll('-','');
 const created=await pool.query("insert into payment_transactions(user_id,provider,reference,amount_minor,currency,credit_amount,status) values($1,$2,$3,$4,$5,$6,'pending') returning id",[q.user.sub,provider,reference,pack.amount_minor,pack.currency,pack.credits]);
 try{
  const base=process.env.APP_BASE_URL||'https://craftos-mrdk-mrdk.onrender.com';
  let endpoint,body,headers={'Content-Type':'application/json'};
  if(provider==='paystack'){endpoint='https://api.paystack.co/transaction/initialize';headers.Authorization='Bearer '+secret;body={email:q.user.email,amount:Number(pack.amount_minor),currency:pack.currency,reference,callback_url:base+'/wallet'};}
  else{endpoint='https://api.flutterwave.com/v3/payments';headers.Authorization='Bearer '+secret;body={tx_ref:reference,amount:Number(pack.amount_minor)/100,currency:pack.currency,redirect_url:base+'/wallet',customer:{email:q.user.email},customizations:{title:'CraftOS credits',description:pack.name}};}
  const response=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify(body)});const result=await response.json();
  const url=provider==='paystack'?result?.data?.authorization_url:result?.data?.link;
  if(!response.ok||!url)throw new Error('payment_initialization_failed');
  await pool.query('update payment_transactions set provider_payload=$2 where id=$1',[created.rows[0].id,result]);
  s.status(201).json({reference,url,provider});
 }catch(error){await pool.query("update payment_transactions set status='failed',provider_payload=$2 where id=$1",[created.rows[0].id,{error:error.message}]);s.status(502).json({error:'payment_initialization_failed'});}
});
app.post('/api/webhooks/paystack',db,async(q,s)=>{
 const secret=process.env.PAYSTACK_SECRET_KEY;if(!secret)return s.status(503).end();
 const expected=createHmac('sha512',secret).update(q.rawBody??'').digest('hex');
 if(!safeEqual(q.headers['x-paystack-signature'],expected))return s.status(401).json({error:'invalid_webhook_signature'});
 const event=q.body;if(event?.event!=='charge.success'||!event?.data?.reference)return s.status(200).json({received:true});
 const verified=await fetch('https://api.paystack.co/transaction/verify/'+encodeURIComponent(event.data.reference),{headers:{Authorization:'Bearer '+secret}}).then(r=>r.json()).catch(()=>null);
 const data=verified?.data;if(!verified?.status||data?.status!=='success')return s.status(400).json({error:'payment_not_verified'});
 const ok=await settleVerifiedPayment('paystack',data.reference,data.amount,data.currency,event);
 if(!ok)return s.status(409).json({error:'payment_mismatch_or_unknown_reference'});
 s.json({received:true});
});
app.post('/api/webhooks/flutterwave',db,async(q,s)=>{
 const secret=process.env.FLUTTERWAVE_SECRET_KEY,signature=q.headers['verif-hash'];if(!secret)return s.status(503).end();
 if(!safeEqual(signature,secret))return s.status(401).json({error:'invalid_webhook_signature'});
 const id=q.body?.data?.id;if(!id)return s.status(200).json({received:true});
 const verified=await fetch('https://api.flutterwave.com/v3/transactions/'+encodeURIComponent(id)+'/verify',{headers:{Authorization:'Bearer '+secret}}).then(r=>r.json()).catch(()=>null);
 const data=verified?.data;if(verified?.status!=='success'||data?.status!=='successful'||!data?.tx_ref)return s.status(400).json({error:'payment_not_verified'});
 const ok=await settleVerifiedPayment('flutterwave',data.tx_ref,Math.round(Number(data.amount)*100),data.currency,q.body);
 if(!ok)return s.status(409).json({error:'payment_mismatch_or_unknown_reference'});
 s.json({received:true});
});

app.get('/api/wallet',auth,db,async(q,s)=>{await grantDailyCredits(q.user.sub);const r=await pool.query("select bucket,coalesce(sum(amount) filter(where expires_at is null or expires_at>now()),0)::bigint balance from credit_ledger where user_id=$1 group by bucket",[q.user.sub]);s.json({balances:r.rows})});
app.get('/api/wallet/transactions',auth,db,async(q,s)=>{const r=await pool.query('select id,bucket,entry_type,amount,description,reference,created_at from credit_ledger where user_id=$1 order by created_at desc limit 50',[q.user.sub]);s.json({transactions:r.rows})});
app.get('/api/lesson-progress',auth,db,async(q,s)=>{const r=await pool.query('select lesson_id,completed_at from lesson_progress where user_id=$1 and completed_at is not null',[q.user.sub]);s.json({progress:r.rows})});
app.put('/api/lessons/:id/progress',auth,db,async(q,s)=>{const completed=q.body?.completed;if(typeof completed!=='boolean')return s.status(400).json({error:'completed_boolean_required'});const lesson=await pool.query('select id from lessons where id=$1 and published=true',[q.params.id]);if(!lesson.rowCount)return s.status(404).json({error:'lesson_not_found'});const r=await pool.query('insert into lesson_progress(user_id,lesson_id,completed_at) values($1,$2,case when $3 then now() else null end) on conflict(user_id,lesson_id) do update set completed_at=case when $3 then coalesce(lesson_progress.completed_at,now()) else null end,updated_at=now() returning lesson_id,completed_at',[q.user.sub,q.params.id,completed]);s.json({progress:r.rows[0]})});
app.get('/api/lessons',db,async(_q,s)=>{const r=await pool.query('select id,title,cohort,summary,content,sort_order from lessons where published=true order by sort_order');s.json({lessons:r.rows})});
app.get('/api/admin/earn/claims',auth,admin,db,async(_q,s)=>{const r=await pool.query("select c.id,c.provider,c.status,c.active_watch_seconds,c.created_at,c.verified_at,c.reviewed_at,c.review_notes,c.fraud_flags,c.risk_score,u.email from earn_claims c join users u on u.id=c.user_id order by case when c.status='pending' then 0 else 1 end,c.created_at desc limit 200");s.json({claims:r.rows});});
app.put('/api/admin/earn/claims/:id/review',auth,admin,db,async(q,s)=>{const{status,notes='',fraudFlags=[],riskScore=0}=q.body||{};if(!['verified','rejected'].includes(status)||typeof notes!=='string'||notes.length>1000||!Array.isArray(fraudFlags)||fraudFlags.length>20||fraudFlags.some(x=>typeof x!=='string'||x.length>80)||!Number.isInteger(Number(riskScore))||Number(riskScore)<0||Number(riskScore)>100)return s.status(400).json({error:'invalid_review_payload'});const client=await pool.connect();try{await client.query('begin');const found=await client.query("update earn_claims set status=$2,reviewed_by=$3,reviewed_at=now(),review_notes=$4,fraud_flags=$5,risk_score=$6,verified_at=case when $2='verified' then now() else null end where id=$1 and status='pending' returning id,user_id,provider,status,reviewed_at,review_notes,fraud_flags,risk_score",[q.params.id,status,q.user.sub,notes.trim(),JSON.stringify(fraudFlags),Number(riskScore)]);if(!found.rowCount){await client.query('rollback');return s.status(409).json({error:'claim_not_pending_or_not_found'});}await client.query("insert into admin_audit_log(actor_user_id,action,target,metadata) values($1,$2,$3,$4)",[q.user.sub,'earn_claim.review',q.params.id,{status,riskScore:Number(riskScore),fraudFlags}]);await client.query('commit');s.json({claim:found.rows[0]});}catch{await client.query('rollback');s.status(500).json({error:'earn_claim_review_failed'});}finally{client.release();}});
app.get('/api/admin/overview',auth,admin,db,async(_q,s)=>{const r=await pool.query('select (select count(*) from users) users,(select count(*) from projects where archived_at is null) projects,(select count(*) from payment_transactions) payments');s.json({overview:r.rows[0]})});
app.get('/api/admin/packs',auth,admin,db,async(_q,s)=>{const r=await pool.query('select id,name,amount_minor,credits,currency,enabled,sort_order from credit_packs order by sort_order,amount_minor');s.json({packs:r.rows})});
app.put('/api/admin/packs/:id',auth,admin,db,async(q,s)=>{const{name,amountMinor,credits,currency='NGN',enabled=false,sortOrder=0}=q.body||{};if(!/^[a-z0-9_-]{2,40}$/.test(q.params.id)||!name||!Number.isSafeInteger(Number(amountMinor))||Number(amountMinor)<=0||!Number.isSafeInteger(Number(credits))||Number(credits)<=0||currency!=='NGN')return s.status(400).json({error:'invalid_credit_pack'});const r=await pool.query('insert into credit_packs(id,name,amount_minor,credits,currency,enabled,sort_order) values($1,$2,$3,$4,$5,$6,$7) on conflict(id) do update set name=excluded.name,amount_minor=excluded.amount_minor,credits=excluded.credits,currency=excluded.currency,enabled=excluded.enabled,sort_order=excluded.sort_order returning *',[q.params.id,String(name).slice(0,80),amountMinor,credits,currency,Boolean(enabled),Number(sortOrder)||0]);await pool.query('insert into admin_audit_log(actor_user_id,action,target,metadata) values($1,$2,$3,$4)',[q.user.sub,'credit_pack.upsert',q.params.id,{enabled:Boolean(enabled)}]);s.json({pack:r.rows[0]})});
app.get('/api/admin/config',auth,admin,db,async(_q,s)=>{const r=await pool.query('select key,value,updated_at from admin_config order by key');s.json({config:r.rows})});
app.put('/api/admin/config/:key',auth,admin,db,async(q,s)=>{const allowed=new Set(['ai_jobs_enabled','earn_claims_enabled','free_daily_credit_amount','daily_gpu_spend_cap','gpu_endpoint_url','ai_task_credit_costs','free_project_limit','free_storage_limit_bytes']);if(!allowed.has(q.params.key))return s.status(400).json({error:'unsupported_config_key'});if(q.params.key==='ai_task_credit_costs'){const costs=q.body?.value,keys=new Set(['illustration','component_edit','frame_sequence','scene_animation','continuation','storyboard']);if(!costs||typeof costs!=='object'||Array.isArray(costs)||Object.entries(costs).some(([key,value])=>!keys.has(key)||!Number.isSafeInteger(value)||Number(value)<0))return s.status(400).json({error:'invalid_ai_task_credit_costs'});}const r=await pool.query('insert into admin_config(key,value,updated_by) values($1,$2,$3) on conflict(key) do update set value=excluded.value,updated_by=excluded.updated_by,updated_at=now() returning key,value,updated_at',[q.params.key,q.body?.value,q.user.sub]);await pool.query('insert into admin_audit_log(actor_user_id,action,target,metadata) values($1,$2,$3,$4)',[q.user.sub,'config.update',q.params.key,{value:q.body?.value}]);s.json({config:r.rows[0]})});
app.use(['/auth/sign-in','/auth/consent'],(_q,s,n)=>{s.setHeader('Content-Security-Policy',"frame-ancestors 'none'");s.setHeader('Cache-Control','no-store');s.setHeader('Referrer-Policy','no-referrer');n();});
app.use(express.static(root));app.get('*',async(q,s,n)=>{if(q.path.startsWith('/api/'))return n();try{s.type('html').send(await readFile(path.join(root,'index.html'),'utf8'))}catch{s.status(503).send('CraftOS frontend is building.')}});
app.use((e,_q,s,_n)=>{console.error('request_failed',e?.message||'unknown');s.status(500).json({error:'internal_server_error'})});

let gpuWorkerBusy=false;
let lastPollinationsRequestAt=0;


async function syncGpuRenderJobs(){
 if(gpuWorkerBusy||!pool)return;
 gpuWorkerBusy=true;
 try{

  const provider=resolveAIProviderConfig();
  const endpoint=provider.endpoint||'';
  const configRows=await pool.query("select key,value from admin_config where key=any($1::text[])",[['ai_jobs_enabled','daily_gpu_spend_cap']]);
  const config=Object.fromEntries(configRows.rows.map(x=>[x.key,x.value]));
  const timedOut=await pool.query("update gpu_render_jobs set status='failed',error_message='Provider job timed out after 24 hours',updated_at=now(),completed_at=now() where status in('queued','submitted','running') and updated_at<now()-interval '24 hours' returning id");
  for(const job of timedOut.rows)await finalizeAIJobCredits(job.id,'failed');
  try{const pendingFinalizations=await pool.query("select j.id,j.status from gpu_render_jobs j join ai_job_credit_holds h on h.job_id=j.id where h.status='held' and j.status in('succeeded','failed','cancelled') limit 50");for(const job of pendingFinalizations.rows)await finalizeAIJobCredits(job.id,job.status);}catch(error){if(error.code!=='42P01')throw error;}
  if (provider.mode === 'kaggle-batch') return;\n  if(!(config.ai_jobs_enabled===true||config.ai_jobs_enabled==='true')||!provider.configured)return;
  const cap=Number(config.daily_gpu_spend_cap||0);
  if(provider.mode==='pollinations'&&Date.now()-lastPollinationsRequestAt<45000)return;
  if(!(cap>0))return;
  const spentResult=await pool.query("select coalesce(sum(actual_cost),0)::numeric spent from gpu_render_jobs where created_at>=date_trunc('day',now())");
  const spent=Number(spentResult.rows[0].spent||0),remaining=Math.max(0,cap-spent);
  if(remaining>0){
   const claimed=await pool.query("update gpu_render_jobs set status='submitted',started_at=coalesce(started_at,now()),updated_at=now() where id=(select id from gpu_render_jobs where status='queued' order by created_at for update skip locked limit 1) returning id,project_id,user_id,request_payload");
   if(claimed.rowCount){
    const job=claimed.rows[0];
    try{
     let requestPayload=job.request_payload||{};
     const referenceIds=Array.isArray(requestPayload.characterReferenceIds)?requestPayload.characterReferenceIds:[];
     if(referenceIds.length){
      if(!b2)throw new Error('character_reference_storage_not_configured');
      const assets=await pool.query("select id,mime_type,storage_key from assets where id=any($1::uuid[]) and user_id=$2 and upload_status='ready' and is_temporary=false",[referenceIds,job.user_id]);
      if(assets.rowCount!==referenceIds.length)throw new Error('character_reference_asset_not_found');
      const characterReferences=await Promise.all(assets.rows.map(async asset=>({id:asset.id,mimeType:asset.mime_type,url:await getSignedUrl(b2,new GetObjectCommand({Bucket:b2Bucket,Key:asset.storage_key,ResponseContentType:asset.mime_type}),{expiresIn:3600})})));
      requestPayload={...requestPayload,characterReferences};
     }
     let data,providerId='';
     if(provider.mode==='pollinations'){
      if(requestPayload.taskType!=='illustration')throw new Error('pollinations_only_supports_illustration');
      lastPollinationsRequestAt=Date.now();
      data=await createPollinationsIllustrationPatch({jobId:job.id,prompt:requestPayload.prompt,baseRevision:requestPayload.baseRevision,sceneSettings:requestPayload.sceneSettings,scene:requestPayload.scene});
      providerId=String(data.id||'');
     }else{
      const providerHeaders={'Content-Type':'application/json'};if(provider.token)providerHeaders.Authorization='Bearer '+provider.token;
      const response=await fetch(endpoint+'/jobs',{method:'POST',headers:providerHeaders,body:JSON.stringify({jobId:job.id,projectId:job.project_id,...requestPayload,budgetRemaining:remaining,providerMode:provider.mode}),signal:AbortSignal.timeout(20000)});
      if(!response.ok)throw new Error('gpu_provider_submit_'+response.status);
      data=await response.json();providerId=String(data.id||data.jobId||'');
     }
     const allowed=new Set(['submitted','queued','running','succeeded','failed','cancelled']);
     let status=data.status==='queued'?'submitted':allowed.has(data.status)?data.status:(providerId?'submitted':'failed');
     const invalidAIOutput=!!job.request_payload?.taskType&&status==='succeeded'&&!hasValidAIProviderPatch(data.projectPatch,job.request_payload.baseRevision);
     if(invalidAIOutput)status='failed';
     const outputUrl=typeof data.outputUrl==='string'&&data.outputUrl.startsWith('https://')?data.outputUrl:null;
     const actualCost=provider.isFree?0:(Number.isFinite(Number(data.actualCost??data.cost))?Math.max(0,Number(data.actualCost??data.cost)):0);
     const estimatedCost=Number.isFinite(Number(data.estimatedCost))?Math.max(0,Number(data.estimatedCost)):0;
     await pool.query("update gpu_render_jobs set provider_job_id=$2,status=$3,progress=$4,output_url=$5,error_message=$6,estimated_cost=$7,actual_cost=$8,provider_payload=$9,updated_at=now(),completed_at=case when $3 in('succeeded','failed','cancelled') then now() else null end where id=$1",[job.id,providerId||null,status,Math.max(0,Math.min(100,Number(data.progress)||0)),outputUrl,String(invalidAIOutput?'provider_missing_or_invalid_editable_project_patch':data.error||'').slice(0,500),estimatedCost,actualCost,data]);
     if(['succeeded','failed','cancelled'].includes(status))await finalizeAIJobCredits(job.id,status);
    }catch(error){await pool.query("update gpu_render_jobs set status='failed',error_message=$2,updated_at=now(),completed_at=now() where id=$1",[job.id,String(error.message||'provider_error').slice(0,500)]);await finalizeAIJobCredits(job.id,'failed');}
   }
  }
  const active=await pool.query("select id,provider_job_id,request_payload from gpu_render_jobs where status in('submitted','running') and provider_job_id is not null order by updated_at limit 8");
  for(const job of active.rows){
   try{
    const pollHeaders={};if(provider.token)pollHeaders.Authorization='Bearer '+provider.token;
    const response=await fetch(endpoint+'/jobs/'+encodeURIComponent(job.provider_job_id),{headers:pollHeaders,signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new Error('gpu_provider_poll_'+response.status);
    const data=await response.json(),allowed=new Set(['submitted','queued','running','succeeded','failed','cancelled']);let status=data.status==='queued'?'submitted':allowed.has(data.status)?data.status:'running';
    const invalidAIOutput=!!job.request_payload?.taskType&&status==='succeeded'&&!hasValidAIProviderPatch(data.projectPatch,job.request_payload.baseRevision);
    if(invalidAIOutput)status='failed';
    const outputUrl=typeof data.outputUrl==='string'&&data.outputUrl.startsWith('https://')?data.outputUrl:null;
    const actualCost=Number.isFinite(Number(data.actualCost??data.cost))?Math.max(0,Number(data.actualCost??data.cost)):0;
    await pool.query("update gpu_render_jobs set status=$2,progress=$3,output_url=coalesce($4,output_url),error_message=$5,actual_cost=greatest(actual_cost,$6),provider_payload=$7,updated_at=now(),completed_at=case when $2 in('succeeded','failed','cancelled') then now() else null end where id=$1",[job.id,status,Math.max(0,Math.min(100,Number(data.progress)||0)),outputUrl,String(invalidAIOutput?'provider_missing_or_invalid_editable_project_patch':data.error||'').slice(0,500),actualCost,data]);
    if(['succeeded','failed','cancelled'].includes(status))await finalizeAIJobCredits(job.id,status);
   }catch(error){console.warn('gpu_job_poll_failed',job.id,error.message);}
  }
 }catch(error){console.warn('gpu_worker_cycle_failed',error.message);}finally{gpuWorkerBusy=false;}
}

async function cleanupExpiredAssets(){
 if(!pool)return;
 try{
  const expired=await pool.query("select id,storage_key from assets where is_temporary=true and expires_at<now() limit 100");
  for(const asset of expired.rows){try{if(b2)await b2.send(new DeleteObjectCommand({Bucket:b2Bucket,Key:asset.storage_key}));await pool.query('delete from assets where id=$1',[asset.id]);}catch(error){console.error('asset_cleanup_failed',asset.id,error.message);}}
 }catch(error){console.error('asset_cleanup_query_failed',error.message);}
}

setTimeout(()=>void cleanupExpiredAssets(),15000);setInterval(()=>void cleanupExpiredAssets(),60*60*1000).unref();
setTimeout(()=>void syncGpuRenderJobs(),20000);setInterval(()=>void syncGpuRenderJobs(),15000).unref();
app.listen(PORT,'0.0.0.0',()=>console.log('CraftOS listening on '+PORT));
