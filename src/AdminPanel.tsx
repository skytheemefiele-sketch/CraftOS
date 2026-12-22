import { useEffect, useState } from 'react';
import { apiRequest } from './api';

type ConfigRow={key:string;value:unknown;updated_at?:string};
type Overview={users:number;projects:number;payments:number};
type Pack={id:string;name:string;amount_minor:number;credits:number;currency:string;enabled:boolean;sort_order:number};
const flagKeys=['ai_jobs_enabled','earn_claims_enabled'];
export default function AdminPanel(){
 const [overview,setOverview]=useState<Overview|null>(null);
 const [config,setConfig]=useState<ConfigRow[]>([]);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState('');
 const [packs,setPacks]=useState<Pack[]>([]);
 const [draft,setDraft]=useState<Pack>({id:'',name:'',amount_minor:0,credits:0,currency:'NGN',enabled:false,sort_order:0});
 async function load(){
  setError('');
  try{
   const [o,c,p]=await Promise.all([
    apiRequest<{overview:Overview}>('/api/admin/overview'),
    apiRequest<{config:ConfigRow[]}>('/api/admin/config'),
    apiRequest<{packs:Pack[]}>('/api/admin/packs')
   ]);
   setOverview(o.overview);setConfig(c.config);setPacks(p.packs);
  }catch(e){setError(e instanceof Error?e.message:'Admin access unavailable');}
 }
 useEffect(()=>{load()},[]);
 async function update(key:string,value:unknown){
  setBusy(key);setError('');
  try{await apiRequest('/api/admin/config/'+encodeURIComponent(key),{method:'PUT',body:JSON.stringify({value})});await load();}
  catch(e){setError(e instanceof Error?e.message:'Could not update configuration');}
  finally{setBusy('');}
 }
 async function savePack(){setBusy('pack');setError('');try{await apiRequest('/api/admin/packs/'+encodeURIComponent(draft.id),{method:'PUT',body:JSON.stringify({name:draft.name,amountMinor:draft.amount_minor,credits:draft.credits,currency:'NGN',enabled:draft.enabled,sortOrder:draft.sort_order})});setDraft({id:'',name:'',amount_minor:0,credits:0,currency:'NGN',enabled:false,sort_order:0});await load();}catch(e){setError(e instanceof Error?e.message:'Could not save credit pack');}finally{setBusy('');}}
 const value=(key:string)=>config.find(x=>x.key===key)?.value;
 return <section className="hub-section admin-panel">
  <div className="hub-section-head"><div><small>OPERATIONS</small><h2>Admin control room</h2></div><span className="admin-lock">ROLE RESTRICTED</span></div>
  {error&&<div className="admin-error">{error==='admin_required'?'This account does not have the admin role.':error==='authentication_required'||error==='session_expired'?'Sign in with an administrator account to continue.':error}</div>}
  {overview&&<div className="admin-stats"><div><small>USERS</small><b>{overview.users}</b></div><div><small>PROJECTS</small><b>{overview.projects}</b></div><div><small>PAYMENTS</small><b>{overview.payments}</b></div></div>}
  <div className="admin-controls"><h3>Feature switches</h3>{flagKeys.map(key=><div className="admin-row" key={key}><div><b>{key}</b><small>{key==='ai_jobs_enabled'?'Enable provider-backed AI jobs. Keep off until GPU and billing controls are ready.':'Enable verified earning claims. Keep off until provider checks and fraud controls are live.'}</small></div><button disabled={busy===key||value(key)===undefined} className={value(key)===true?'enabled':''} onClick={()=>update(key,value(key)!==true)}>{busy===key?'Saving…':value(key)===true?'Enabled':'Disabled'}</button></div>)}</div>
  <div className="admin-controls"><h3>Credit packs</h3><p>Set prices and credit quantities here after payment credentials are configured.</p><div className="admin-pack-form"><input placeholder="Pack ID (e.g. starter)" value={draft.id} onChange={e=>setDraft(v=>({...v,id:e.target.value}))}/><input placeholder="Display name" value={draft.name} onChange={e=>setDraft(v=>({...v,name:e.target.value}))}/><input type="number" min="1" placeholder="Price in kobo" value={draft.amount_minor||''} onChange={e=>setDraft(v=>({...v,amount_minor:Number(e.target.value)}))}/><input type="number" min="1" placeholder="Credits" value={draft.credits||''} onChange={e=>setDraft(v=>({...v,credits:Number(e.target.value)}))}/><label><input type="checkbox" checked={draft.enabled} onChange={e=>setDraft(v=>({...v,enabled:e.target.checked}))}/> Published</label><button disabled={busy==='pack'||!draft.id||!draft.name||draft.amount_minor<=0||draft.credits<=0} onClick={()=>void savePack()}>{busy==='pack'?'Saving…':'Save pack'}</button></div>{packs.map(pack=><div className="admin-row" key={pack.id}><div><b>{pack.name} · {pack.id}</b><small>₦{(pack.amount_minor/100).toLocaleString()} · {pack.credits.toLocaleString()} credits</small></div><button onClick={()=>setDraft(pack)}>Edit</button><strong>{pack.enabled?'Published':'Hidden'}</strong></div>)}</div>
  <div className="admin-controls"><h3>Configured limits</h3>{['free_project_limit','free_storage_limit_bytes','free_daily_credit_amount','daily_gpu_spend_cap'].map(key=><div className="admin-row" key={key}><div><b>{key}</b><small>{key==='free_daily_credit_amount'?'Credits granted once per UTC day; zero disables daily grants.':'Stored in Neon admin_config.'}</small></div><input className="admin-number" type="number" min="0" defaultValue={String(value(key)??0)} onBlur={event=>{const next=Number(event.target.value);if(Number.isSafeInteger(next)&&next>=0&&next!==Number(value(key)))void update(key,next);}}/></div>)}</div>
 </section>
}
