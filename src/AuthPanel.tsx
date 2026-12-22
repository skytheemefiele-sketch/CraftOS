import { useEffect, useState, type FormEvent } from 'react';
import { authenticate, currentUser, getToken, signOut, type CraftUser } from './api';

export default function AuthPanel(){
 const [user,setUser]=useState<CraftUser|null>(null);
 const [open,setOpen]=useState(false);
 const [register,setRegister]=useState(false);
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [displayName,setDisplayName]=useState('');
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 useEffect(()=>{if(getToken())currentUser().then(setUser).catch(()=>signOut().catch(()=>undefined));},[]);
 async function submit(e:FormEvent){
  e.preventDefault();setBusy(true);setError('');
  try{setUser(await authenticate(email,password,displayName,register));window.dispatchEvent(new Event('craftos-auth-change'));setPassword('');setOpen(false);}
  catch(err){setError(err instanceof Error?err.message:'Could not sign in');}
  finally{setBusy(false);}
 }
 async function logout(){await signOut();setUser(null);window.dispatchEvent(new Event('craftos-auth-change'));setOpen(false);}
 return <div className="auth-area">
  {user?<button className="auth-trigger" onClick={()=>setOpen(v=>!v)}>{user.displayName||user.email} <span>⌄</span></button>:<button className="auth-trigger" onClick={()=>setOpen(v=>!v)}>Sign in <span>↗</span></button>}
  {open&&<div className="auth-popover">
   {user?<><b>Signed in</b><p>{user.email}</p><button className="auth-submit" onClick={logout}>Sign out</button></>:<>
    <div className="auth-title"><b>{register?'Create your creator account':'Welcome back'}</b><small>{register?'Save projects to your CraftOS account.':'Sign in to sync and access your account.'}</small></div>
    <form onSubmit={submit}>
     {register&&<input value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="Display name" maxLength={80}/>}
     <input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email address" required/>
     <input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Password (10+ characters)" minLength={10} required/>
     {error&&<p className="auth-error">{error}</p>}
     <button className="auth-submit" disabled={busy}>{busy?'Please wait…':register?'Create account':'Sign in'}</button>
    </form>
    <button className="auth-switch" onClick={()=>{setRegister(v=>!v);setError('')}}>{register?'Already have an account? Sign in':'New to CraftOS? Create account'}</button>
   </>}
  </div>}
 </div>
}
