import express from 'express';
import helmet from 'helmet';
import pg from 'pg';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const app=express(),{Pool}=pg,PORT=Number(process.env.PORT||10000),JWT_SECRET=process.env.JWT_SECRET;
const pool=process.env.DATABASE_URL?new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.NODE_ENV==='production'?{rejectUnauthorized:false}:undefined,max:5,idleTimeoutMillis:30000,connectionTimeoutMillis:10000}):null;
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../dist');
app.disable('x-powered-by');app.set('trust proxy',1);app.use(helmet({contentSecurityPolicy:false}));app.use(express.json({limit:'12mb'}));
const db=(_q,s,n)=>pool?n():s.status(503).json({error:'database_not_configured'});
const authRateWindows=new Map();
function authRateLimit(q,s,n){const now=Date.now(),key=q.ip||q.socket.remoteAddress||'unknown',windowMs=15*60*1000;let entry=authRateWindows.get(key);if(!entry||now-entry.startedAt>=windowMs){entry={startedAt:now,count:0};authRateWindows.set(key,entry);}if(entry.count>=12){s.set('Retry-After',String(Math.ceil((windowMs-(now-entry.startedAt))/1000)));return s.status(429).json({error:'too_many_auth_attempts'});}entry.count++;if(authRateWindows.size>5000)for(const[k,v]of authRateWindows)if(now-v.startedAt>=windowMs)authRateWindows.delete(k);n();}
const hashToken = token => createHash('sha256').update(token).digest('hex');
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
  const session=await pool.query('select 1 from user_sessions where user_id=$1 and token_hash=$2 and revoked_at is null and expires_at>now()',[claims.sub,hashToken(token)]);
  if(!session.rowCount)return s.status(401).json({error:'session_expired'});
  q.user=claims;n();
 }catch{return s.status(401).json({error:'invalid_session'})}
}
const admin=(q,s,n)=>q.user?.role==='admin'?n():s.status(403).json({error:'admin_required'});
async function enforceProjectStorage(userId,document,excludeProjectId){
 const usage=await pool.query("select (coalesce((select sum(octet_length(document::text)) from projects where user_id=$1 and archived_at is null and ($2::uuid is null or id<>$2)),0)+coalesce((select sum(size_bytes) from assets where user_id=$1),0))::bigint used,coalesce((select (value#>>'{}')::bigint from admin_config where key='free_storage_limit_bytes'),52428800)::bigint quota",[userId,excludeProjectId||null]);
 const incoming=Buffer.byteLength(JSON.stringify(document??{}));
 if(Number(usage.rows[0].used)+incoming>Number(usage.rows[0].quota))throw Object.assign(new Error('storage_quota_exceeded'),{code:'STORAGE_QUOTA'});
}
app.get('/healthz',async(_q,s)=>{try{if(pool)await pool.query('select 1');s.json({status:'ok',database:pool?'connected':'not_configured'})}catch{s.status(503).json({status:'degraded',database:'unavailable'})}});
app.get('/api/config',async(_q,s)=>{let flags={ai_jobs_enabled:false,earn_claims_enabled:false};if(pool)try{const r=await pool.query("select key,value from admin_config where key=any($1::text[])",[['ai_jobs_enabled','earn_claims_enabled']]);for(const x of r.rows)flags[x.key]=x.value===true||x.value==='true'}catch{}s.json({product:'CraftOS',version:'0.2.0',flags})});
app.post('/api/auth/register',authRateLimit,db,async(q,s)=>{const{email,password,displayName}=q.body||{};if(!email||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<10)return s.status(400).json({error:'valid_email_and_10_character_password_required'});if(!JWT_SECRET)return s.status(503).json({error:'auth_not_configured'});try{const h=await bcrypt.hash(password,12),r=await pool.query("insert into users(email,display_name,password_hash,role) values(lower($1),$2,$3,case when lower($1)=lower(coalesce($4,'')) and $4<>'' then 'admin' else 'creator' end) returning id,email,display_name,role",[email,String(displayName||'').slice(0,80),h,process.env.ADMIN_EMAIL||'']),u=r.rows[0],token=await issueSession(u);s.status(201).json({user:{id:u.id,email:u.email,displayName:u.display_name},token})}catch(e){if(e.code==='23505')return s.status(409).json({error:'email_already_registered'});s.status(500).json({error:'registration_failed'})}});
app.post('/api/auth/login',authRateLimit,db,async(q,s)=>{const{email,password}=q.body||{};if(!email||!password||!JWT_SECRET)return s.status(400).json({error:'credentials_required'});const r=await pool.query("select id,email,display_name,role,password_hash from users where email=lower($1) and status='active'",[email]),u=r.rows[0];if(!u||!await bcrypt.compare(password,u.password_hash))return s.status(401).json({error:'invalid_credentials'});const token=await issueSession(u);s.json({user:{id:u.id,email:u.email,displayName:u.display_name},token})});
app.get('/api/me',auth,db,async(q,s)=>{const r=await pool.query('select id,email,display_name,role,created_at from users where id=$1 and status=\'active\'',[q.user.sub]);if(!r.rowCount)return s.status(404).json({error:'user_not_found'});const u=r.rows[0];s.json({user:{id:u.id,email:u.email,displayName:u.display_name,role:u.role,createdAt:u.created_at}})});
app.post('/api/auth/logout',auth,db,async(q,s)=>{const t=(q.headers.authorization||'').replace(/^Bearer\s+/i,'');await pool.query('update user_sessions set revoked_at=now() where user_id=$1 and token_hash=$2 and revoked_at is null',[q.user.sub,hashToken(t)]);s.status(204).end()});
app.get('/api/projects/:id',auth,db,async(q,s)=>{const r=await pool.query('select id,name,aspect_ratio,document,revision,updated_at from projects where id=$1 and user_id=$2 and archived_at is null',[q.params.id,q.user.sub]);if(!r.rowCount)return s.status(404).json({error:'project_not_found'});s.json({project:r.rows[0]})});
app.put('/api/projects/:id',auth,db,async(q,s)=>{const{name,aspectRatio,document,revision}=q.body||{};if(!Number.isInteger(revision)||revision<1)return s.status(400).json({error:'revision_required'});if(document!==undefined)try{await enforceProjectStorage(q.user.sub,document,q.params.id)}catch(e){if(e.code==='STORAGE_QUOTA')return s.status(413).json({error:'storage_quota_exceeded'});throw e;}const r=await pool.query('update projects set name=coalesce($3,name),aspect_ratio=coalesce($4,aspect_ratio),document=coalesce($5,document),revision=revision+1 where id=$1 and user_id=$2 and archived_at is null and revision=$6 returning id,name,aspect_ratio,document,revision,updated_at',[q.params.id,q.user.sub,name?.slice(0,100),aspectRatio,document,revision]);if(!r.rowCount)return s.status(409).json({error:'project_conflict_or_not_found'});s.json({project:r.rows[0]})});
app.delete('/api/projects/:id',auth,db,async(q,s)=>{const r=await pool.query('update projects set archived_at=now() where id=$1 and user_id=$2 and archived_at is null returning id',[q.params.id,q.user.sub]);if(!r.rowCount)return s.status(404).json({error:'project_not_found'});s.status(204).end()});
app.get('/api/projects',auth,db,async(q,s)=>{const r=await pool.query('select id,name,aspect_ratio,revision,updated_at from projects where user_id=$1 and archived_at is null order by updated_at desc limit 50',[q.user.sub]);s.json({projects:r.rows})});
app.post('/api/projects',auth,db,async(q,s)=>{const{name,aspectRatio='9:16',document={}}=q.body||{};if(!name||typeof name!=='string')return s.status(400).json({error:'project_name_required'});try{await enforceProjectStorage(q.user.sub,document,null)}catch(e){if(e.code==='STORAGE_QUOTA')return s.status(413).json({error:'storage_quota_exceeded'});throw e;}const limit=await pool.query("select coalesce((select (value#>>'{}')::int from admin_config where key='free_project_limit'),5) as n");const c=await pool.query('select count(*)::int total from projects where user_id=$1 and archived_at is null',[q.user.sub]);if(c.rows[0].total>=limit.rows[0].n)return s.status(409).json({error:'free_project_limit_reached'});const r=await pool.query('insert into projects(user_id,name,aspect_ratio,document) values($1,$2,$3,$4) returning id,name,aspect_ratio,revision,document,updated_at',[q.user.sub,name.slice(0,100),aspectRatio,document]);s.status(201).json({project:r.rows[0]})});
app.get('/api/wallet',auth,db,async(q,s)=>{const r=await pool.query('select bucket,coalesce(sum(amount),0)::bigint balance from credit_ledger where user_id=$1 group by bucket',[q.user.sub]);s.json({balances:r.rows})});
app.get('/api/wallet/transactions',auth,db,async(q,s)=>{const r=await pool.query('select id,bucket,entry_type,amount,description,reference,created_at from credit_ledger where user_id=$1 order by created_at desc limit 50',[q.user.sub]);s.json({transactions:r.rows})});
app.get('/api/lessons',db,async(_q,s)=>{const r=await pool.query('select id,title,cohort,summary,content,sort_order from lessons where published=true order by sort_order');s.json({lessons:r.rows})});
app.get('/api/admin/overview',auth,admin,db,async(_q,s)=>{const r=await pool.query('select (select count(*) from users) users,(select count(*) from projects where archived_at is null) projects,(select count(*) from payment_transactions) payments');s.json({overview:r.rows[0]})});
app.get('/api/admin/config',auth,admin,db,async(_q,s)=>{const r=await pool.query('select key,value,updated_at from admin_config order by key');s.json({config:r.rows})});
app.put('/api/admin/config/:key',auth,admin,db,async(q,s)=>{const allowed=new Set(['ai_jobs_enabled','earn_claims_enabled','daily_gpu_spend_cap','gpu_endpoint_url','free_project_limit','free_storage_limit_bytes']);if(!allowed.has(q.params.key))return s.status(400).json({error:'unsupported_config_key'});const r=await pool.query('insert into admin_config(key,value,updated_by) values($1,$2,$3) on conflict(key) do update set value=excluded.value,updated_by=excluded.updated_by,updated_at=now() returning key,value,updated_at',[q.params.key,q.body?.value,q.user.sub]);await pool.query('insert into admin_audit_log(actor_user_id,action,target,metadata) values($1,$2,$3,$4)',[q.user.sub,'config.update',q.params.key,{value:q.body?.value}]);s.json({config:r.rows[0]})});
app.use(express.static(root));app.get('*',async(q,s,n)=>{if(q.path.startsWith('/api/'))return n();try{s.type('html').send(await readFile(path.join(root,'index.html'),'utf8'))}catch{s.status(503).send('CraftOS frontend is building.')}});
app.use((e,_q,s,_n)=>{console.error('request_failed',e?.message||'unknown');s.status(500).json({error:'internal_server_error'})});
app.listen(PORT,'0.0.0.0',()=>console.log('CraftOS listening on '+PORT));
