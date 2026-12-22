import { useEffect, useState } from 'react';
import { apiRequest } from './api';

type ConfigRow={key:string;value:unknown;updated_at?:string};
type Overview={users:number;projects:number;payments:number};
const flagKeys=['ai_jobs_enabled','earn_claims_enabled'];
export default function AdminPanel(){
 const [overview,setOverview]=useState<Overview|null>(null);
 const [config,setConfig]=useState<ConfigRow[]>([]);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState('');
 async function load(){
  setError('');
  try{
   const [o,c]=await Promise.all([
    apiRequest<{overview:Overview}>('/api/admin/overview'),
    apiRequest<{config:ConfigRow[]}>('/api/admin/config')
   ]);
   setOverview(o.overview);setConfig(c.config);
  }catch(e){setError(e instanceof Error?e.message:'Admin access unavailable');}
 }
 useEffect(()=>{load()},[]);
 async function update(key:string,value:unknown){
  setBusy(key);setError('');
  try{await apiRequest('/api/admin/config/'+encodeURIComponent(key),{method:'PUT',body:JSON.stringify({value})});await load();}
  catch(e){setError(e instanceof Error?e.message:'Could not update configuration');}
  finally{setBusy('');}
 }
 const value=(key:string)=>config.find(x=>x.key===key)?.value;
 return <section className="hub-section admin-panel">
  <div className="hub-section-head"><div><small>OPERATIONS</small><h2>Admin control room</h2></div><span className="admin-lock">ROLE RESTRICTED</span></div>
  {error&&<div className="admin-error">{error==='admin_required'?'This account does not have the admin role.':error==='authentication_required'||error==='session_expired'?'Sign in with an administrator account to continue.':error}</div>}
  {overview&&<div className="admin-stats"><div><small>USERS</small><b>{overview.users}</b></div><div><small>PROJECTS</small><b>{overview.projects}</b></div><div><small>PAYMENTS</small><b>{overview.payments}</b></div></div>}
  <div className="admin-controls"><h3>Feature switches</h3>{flagKeys.map(key=><div className="admin-row" key={key}><div><b>{key}</b><small>{key==='ai_jobs_enabled'?'Enable provider-backed AI jobs. Keep off until GPU and billing controls are ready.':'Enable verified earning claims. Keep off until provider checks and fraud controls are live.'}</small></div><button disabled={busy===key||value(key)===undefined} className={value(key)===true?'enabled':''} onClick={()=>update(key,value(key)!==true)}>{busy===key?'Saving…':value(key)===true?'Enabled':'Disabled'}</button></div>)}</div>
  <div className="admin-controls"><h3>Configured limits</h3>{['free_project_limit','free_storage_limit_bytes','daily_gpu_spend_cap'].map(key=><div className="admin-row" key={key}><div><b>{key}</b><small>Stored in Neon admin_config.</small></div><strong>{value(key)===undefined?'—':String(value(key))}</strong></div>)}</div>
 </section>
}
