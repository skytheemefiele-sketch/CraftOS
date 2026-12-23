import { useEffect, useState, type FormEvent } from 'react';
import { authenticate, completeEmailVerification, completeGoogleSignIn, completePasswordReset, currentUser, getToken, requestEmailVerification, requestPasswordReset, signOut, type CraftUser } from './api';

export default function AuthPanel(){
 const [user,setUser]=useState<CraftUser|null>(null);
 const [open,setOpen]=useState(()=>Boolean(new URLSearchParams(window.location.search).get('reset')));
 const [register,setRegister]=useState(false);
 const [forgot,setForgot]=useState(false);
 const [resetToken,setResetToken]=useState(()=>new URLSearchParams(window.location.search).get('reset')||'');
 const [resetPassword,setResetPassword]=useState('');
 const [notice,setNotice]=useState('');
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [displayName,setDisplayName]=useState('');
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 useEffect(()=>{if(getToken())currentUser().then(setUser).catch(()=>signOut().catch(()=>undefined));},[]);
 useEffect(()=>{const token=new URLSearchParams(window.location.search).get('verify');if(!token)return;completeEmailVerification(token).then(()=>{setNotice('Email verified successfully.');return getToken()?currentUser().then(setUser):undefined;}).catch(err=>setError(err instanceof Error?err.message:'Could not verify email')).finally(()=>{const url=new URL(window.location.href);url.searchParams.delete('verify');window.history.replaceState({},'',url.pathname+url.search+url.hash);setOpen(true);});},[]);
 useEffect(()=>{const params=new URLSearchParams(window.location.search),code=params.get('google_code'),googleError=params.get('google_error');if(code){completeGoogleSignIn(code).then(next=>{setUser(next);setNotice('Signed in with Google.');window.dispatchEvent(new Event('craftos-auth-change'));}).catch(err=>setError(err instanceof Error?err.message:'Google sign-in failed')).finally(()=>{const url=new URL(window.location.href);url.searchParams.delete('google_code');url.searchParams.delete('google_error');window.history.replaceState({},'',url.pathname+url.search+url.hash);setOpen(true);});}else if(googleError){setError('Google sign-in could not be completed. Please try again.');const url=new URL(window.location.href);url.searchParams.delete('google_error');window.history.replaceState({},'',url.pathname+url.search+url.hash);setOpen(true);}},[]);
 async function submit(e:FormEvent){
  e.preventDefault();setBusy(true);setError('');
  try{const signedIn=await authenticate(email,password,displayName,register);setUser(signedIn);window.dispatchEvent(new Event('craftos-auth-change'));setPassword('');setNotice(register?(signedIn.verificationSent?'Account created. Check your inbox to verify your email.':'Account created, but the verification email could not be sent. Check email delivery configuration and try resending.'):'Signed in successfully.');setOpen(true);}
  catch(err){setError(err instanceof Error?err.message:'Could not sign in');}
  finally{setBusy(false);}
 }
 async function sendReset(e:FormEvent){e.preventDefault();setBusy(true);setError('');setNotice('');try{await requestPasswordReset(email);setNotice('If an account exists for that email, a reset link has been sent.');}catch(err){setError(err instanceof Error?err.message:'Could not request password reset');}finally{setBusy(false);}}
 async function finishReset(e:FormEvent){e.preventDefault();setBusy(true);setError('');try{await completePasswordReset(resetToken,resetPassword);setResetToken('');setResetPassword('');window.history.replaceState({},'',window.location.pathname);setForgot(false);setRegister(false);setNotice('Password updated. You can now sign in.');}catch(err){setError(err instanceof Error?err.message:'Could not reset password');}finally{setBusy(false);}}
 async function resendVerification(){setBusy(true);setError('');setNotice('');try{await requestEmailVerification();setNotice('Verification email sent. Check your inbox.');}catch(err){setError(err instanceof Error?err.message:'Could not send verification email');}finally{setBusy(false);}}
 async function logout(){await signOut();setUser(null);window.dispatchEvent(new Event('craftos-auth-change'));setOpen(false);}
 return <div className="auth-area">
  {user?<button className="auth-trigger" onClick={()=>setOpen(v=>!v)}>{user.displayName||user.email} <span>⌄</span></button>:<button className="auth-trigger" onClick={()=>setOpen(v=>!v)}>Sign in <span>↗</span></button>}
  {open&&<div className="auth-popover">
   {user?<><b>Signed in</b><p>{user.email}</p>{user.emailVerified===false&&<><p className="auth-error">Email not verified yet.</p><button className="auth-submit" onClick={resendVerification} disabled={busy}>{busy?'Sending…':'Resend verification email'}</button></>}{notice&&<p className="auth-success">{notice}</p>}{error&&<p className="auth-error">{error}</p>}<button className="auth-submit" onClick={logout}>Sign out</button></>:resetToken?<>
    <div className="auth-title"><b>Choose a new password</b><small>Reset links expire after 30 minutes.</small></div><form onSubmit={finishReset}><input type="password" value={resetPassword} onChange={e=>setResetPassword(e.target.value)} placeholder="New password (10+ characters)" minLength={10} required/>{error&&<p className="auth-error">{error}</p>}<button className="auth-submit" disabled={busy}>{busy?'Updating…':'Update password'}</button></form>
   </>:forgot?<><div className="auth-title"><b>Reset your password</b><small>We’ll email you a secure reset link.</small></div><form onSubmit={sendReset}><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email address" required/>{error&&<p className="auth-error">{error}</p>}{notice&&<p className="auth-success">{notice}</p>}<button className="auth-submit" disabled={busy}>{busy?'Sending…':'Send reset link'}</button></form><button className="auth-switch" onClick={()=>{setForgot(false);setNotice('');setError('')}}>Back to sign in</button></>:<>
    <div className="auth-title"><b>{register?'Create your creator account':'Welcome back'}</b><small>{register?'Save projects to your CraftOS account.':'Sign in to sync and access your account.'}</small></div>
    <button className="auth-submit" type="button" onClick={()=>{window.location.href='/api/auth/google/start';}}>Continue with Google</button>
    <form onSubmit={submit}>
     {register&&<input value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="Display name" maxLength={80}/>}
     <input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email address" required/>
     <input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Password (10+ characters)" minLength={10} required/>
     {error&&<p className="auth-error">{error}</p>}{notice&&<p className="auth-success">{notice}</p>}
     <button className="auth-submit" disabled={busy}>{busy?'Please wait…':register?'Create account':'Sign in'}</button>
    </form>
    {!register&&<button className="auth-switch" onClick={()=>{setForgot(true);setError('');setNotice('')}}>Forgot password?</button>}<button className="auth-switch" onClick={()=>{setRegister(v=>!v);setError('');setNotice('')}}>{register?'Already have an account? Sign in':'New to CraftOS? Create account'}</button>
   </>}
  </div>}
 </div>
}
