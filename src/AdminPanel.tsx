import { useEffect, useState } from 'react';
import { apiRequest } from './api';

type ConfigRow={key:string;value:unknown;updated_at?:string};
type Overview={users:number;projects:number;payments:number};
type Pack={id:string;name:string;amount_minor:number;credits:number;currency:string;enabled:boolean;sort_order:number};
type EarnClaim={id:string;provider:string;status:string;active_watch_seconds:number;created_at:string;verified_at:string|null;reviewed_at:string|null;review_notes:string;fraud_flags:string[];risk_score:number;email:string};
type GpuJob={id:string;status:string;progress:number;estimated_cost:number|string;actual_cost:number|string;error_message:string;created_at:string;email:string};
const flagKeys=['ai_jobs_enabled','earn_claims_enabled'];
const aiTaskKeys=['illustration','component_edit','frame_sequence','scene_animation','continuation','storyboard'];
export default function AdminPanel(){
 const [overview,setOverview]=useState<Overview|null>(null);
 const [config,setConfig]=useState<ConfigRow[]>([]);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState('');
 const [packs,setPacks]=useState<Pack[]>([]);
 const [claims,setClaims]=useState<EarnClaim[]>([]);
 const [gpuJobs,setGpuJobs]=useState<GpuJob[]>([]);
 const [reviewNotes,setReviewNotes]=useState<Record<string,string>>({});
 const [draft,setDraft]=useState<Pack>({id:'',name:'',amount_minor:0,credits:0,currency:'NGN',enabled:false,sort_order:0});
 const [aiCostsDraft,setAiCostsDraft]=useState<Record<string,number>>({});
 async function load(){
  setError('');
  try{
   const [o,c,p,e,g]=await Promise.all([
    apiRequest<{overview:Overview}>('/api/admin/overview'),
    apiRequest<{config:ConfigRow[]}>('/api/admin/config'),
    apiRequest<{packs:Pack[]}>('/api/admin/packs'),
    apiRequest<{claims:EarnClaim[]}>('/api/admin/earn/claims'),
    apiRequest<{jobs:GpuJob[]}>('/api/admin/render/jobs')
   ]);
   setOverview(o.overview);setConfig(c.config);setPacks(p.packs);setClaims(e.claims);setGpuJobs(g.jobs);
  }catch(e){setError(e instanceof Error?e.message:'Admin access unavailable');}
 }
 useEffect(()=>{load()},[]);
 useEffect(()=>{const raw=config.find(item=>item.key==='ai_task_credit_costs')?.value;if(raw&&typeof raw==='object'&&!Array.isArray(raw))setAiCostsDraft(Object.fromEntries(Object.entries(raw as Record<string,unknown>).map(([key,value])=>[key,Number(value)||0])));},[config]);
 async function update(key:string,value:unknown){
  setBusy(key);setError('');
  try{await apiRequest('/api/admin/config/'+encodeURIComponent(key),{method:'PUT',body:JSON.stringify({value})});await load();}
  catch(e){setError(e instanceof Error?e.message:'Could not update configuration');}
  finally{setBusy('');}
 }
 async function savePack(){setBusy('pack');setError('');try{await apiRequest('/api/admin/packs/'+encodeURIComponent(draft.id),{method:'PUT',body:JSON.stringify({name:draft.name,amountMinor:draft.amount_minor,credits:draft.credits,currency:'NGN',enabled:draft.enabled,sortOrder:draft.sort_order})});setDraft({id:'',name:'',amount_minor:0,credits:0,currency:'NGN',enabled:false,sort_order:0});await load();}catch(e){setError(e instanceof Error?e.message:'Could not save credit pack');}finally{setBusy('');}}
 async function reviewClaim(id:string,status:'verified'|'rejected'){setBusy(id);setError('');try{await apiRequest('/api/admin/earn/claims/'+encodeURIComponent(id)+'/review',{method:'PUT',body:JSON.stringify({status,notes:reviewNotes[id]||'',fraudFlags:[],riskScore:0})});await load();}catch(e){setError(e instanceof Error?e.message:'Could not review claim');}finally{setBusy('');}}
 const value=(key:string)=>config.find(x=>x.key===key)?.value;
 return <section className="hub-section admin-panel">
  <div className="hub-section-head"><div><small>OPERATIONS</small><h2>Admin control room</h2></div><span className="admin-lock">ROLE RESTRICTED</span></div>
  {error&&<div className="admin-error">{error==='admin_required'?'This account does not have the admin role.':error==='authentication_required'||error==='session_expired'?'Sign in with an administrator account to continue.':error}</div>}
  {overview&&<div className="admin-stats"><div><small>USERS</small><b>{overview.users}</b></div><div><small>PROJECTS</small><b>{overview.projects}</b></div><div><small>PAYMENTS</small><b>{overview.payments}</b></div></div>}
  <div className="admin-controls"><h3>Feature switches</h3>{flagKeys.map(key=><div className="admin-row" key={key}><div><b>{key}</b><small>{key==='ai_jobs_enabled'?'Enable provider-backed AI jobs only after provider credentials, task credit costs and daily spend cap are configured.':'Enable verified earning claims. Keep off until provider checks and fraud controls are live.'}</small></div><button disabled={busy===key||value(key)===undefined} className={value(key)===true?'enabled':''} onClick={()=>update(key,value(key)!==true)}>{busy===key?'Saving…':value(key)===true?'Enabled':'Disabled'}</button></div>)}</div>
  <div className="admin-controls"><h3>AI task credit costs</h3><p>Set the credit hold required before each AI job is queued. Failed or cancelled jobs are refunded. Set every task to a positive integer before enabling AI jobs.</p>{aiTaskKeys.map(task=><div className="admin-row" key={task}><div><b>{task}</b><small>Credits held when this task starts</small></div><input className="admin-number" type="number" min="1" step="1" value={aiCostsDraft[task]??0} onChange={event=>setAiCostsDraft(value=>({...value,[task]:Number(event.target.value)}))} onBlur={()=>{const next=aiCostsDraft[task];if(Number.isSafeInteger(next)&&next>=0&&next!==Number((value('ai_task_credit_costs') as Record<string,number>|undefined)?.[task]??0))void update('ai_task_credit_costs',{...aiCostsDraft,[task]:next});}}/></div>)}</div>
  <div className="admin-controls"><h3>Credit packs</h3><p>Set prices and credit quantities here after payment credentials are configured.</p><div className="admin-pack-form"><input placeholder="Pack ID (e.g. starter)" value={draft.id} onChange={e=>setDraft(v=>({...v,id:e.target.value}))}/><input placeholder="Display name" value={draft.name} onChange={e=>setDraft(v=>({...v,name:e.target.value}))}/><input type="number" min="1" placeholder="Price in kobo" value={draft.amount_minor||''} onChange={e=>setDraft(v=>({...v,amount_minor:Number(e.target.value)}))}/><input type="number" min="1" placeholder="Credits" value={draft.credits||''} onChange={e=>setDraft(v=>({...v,credits:Number(e.target.value)}))}/><label><input type="checkbox" checked={draft.enabled} onChange={e=>setDraft(v=>({...v,enabled:e.target.checked}))}/> Published</label><button disabled={busy==='pack'||!draft.id||!draft.name||draft.amount_minor<=0||draft.credits<=0} onClick={()=>void savePack()}>{busy==='pack'?'Saving…':'Save pack'}</button></div>{packs.map(pack=><div className="admin-row" key={pack.id}><div><b>{pack.name} · {pack.id}</b><small>₦{(pack.amount_minor/100).toLocaleString()} · {pack.credits.toLocaleString()} credits</small></div><button onClick={()=>setDraft(pack)}>Edit</button><strong>{pack.enabled?'Published':'Hidden'}</strong></div>)}</div>
  <div className="admin-controls"><h3>Earn claim review</h3><p>Manual verification queue. Approving a claim records verification only; it does not issue a payout or credit grant.</p>{claims.length===0?<small>No claims in the review queue.</small>:claims.map(claim=><div className="admin-row" key={claim.id}><div><b>{claim.provider} · {claim.email}</b><small>{claim.status} · {new Date(claim.created_at).toLocaleString()} · {claim.active_watch_seconds}s active watch · risk {claim.risk_score}/100</small>{claim.fraud_flags?.length>0&&<small>Flags: {claim.fraud_flags.join(', ')}</small>}{claim.review_notes&&<small>Review: {claim.review_notes}</small>}{claim.status==='pending'&&<input placeholder="Review notes (optional)" value={reviewNotes[claim.id]||''} onChange={event=>setReviewNotes(v=>({...v,[claim.id]:event.target.value}))}/>}</div>{claim.status==='pending'?<><button disabled={busy===claim.id} onClick={()=>void reviewClaim(claim.id,'verified')}>Verify</button><button disabled={busy===claim.id} onClick={()=>void reviewClaim(claim.id,'rejected')}>Reject</button></>:<strong>{claim.status}</strong>}</div>)}</div>
  <div className="admin-controls"><h3>GPU render queue</h3><p>Provider-backed jobs and reported spend. Jobs stay queued while rendering is disabled or the provider is not configured.</p>{gpuJobs.length===0?<small>No remote render jobs yet.</small>:gpuJobs.map(job=><div className="admin-row" key={job.id}><div><b>{job.status} · {job.email}</b><small>{job.progress}% · estimated {Number(job.estimated_cost).toFixed(4)} · actual {Number(job.actual_cost).toFixed(4)} · {new Date(job.created_at).toLocaleString()}</small>{job.error_message&&<small>{job.error_message}</small>}</div><strong>{job.id.slice(0,8)}</strong></div>)}</div>
  <div className="admin-controls"><h3>Configured limits</h3>{['free_project_limit','free_storage_limit_bytes','free_daily_credit_amount','daily_gpu_spend_cap'].map(key=><div className="admin-row" key={key}><div><b>{key}</b><small>{key==='free_daily_credit_amount'?'Credits granted once per UTC day; zero disables daily grants.':'Stored in Neon admin_config.'}</small></div><input className="admin-number" type="number" min="0" defaultValue={String(value(key)??0)} onBlur={event=>{const next=Number(event.target.value);if(Number.isSafeInteger(next)&&next>=0&&next!==Number(value(key)))void update(key,next);}}/></div>)}</div>
 </section>
}
