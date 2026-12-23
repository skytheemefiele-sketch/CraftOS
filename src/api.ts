const TOKEN_KEY='craftos.session';
export type CraftUser={id:string;email:string;displayName:string;role:string;emailVerified?:boolean;verificationSent?:boolean};
export function getToken(){return localStorage.getItem(TOKEN_KEY)}
export async function apiRequest<T>(path:string,init:RequestInit={}):Promise<T>{
 const token=getToken();
 const response=await fetch(path,{...init,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{}),...init.headers}});
 if(!response.ok){const body=await response.json().catch(()=>({}));throw new Error(body.error||`request_failed_${response.status}`)}
 return response.status===204?undefined as T:response.json();
}
export async function authenticate(email:string,password:string,displayName?:string,register=false){
 const result=await apiRequest<{user:CraftUser;token:string;verificationSent?:boolean}>(register?'/api/auth/register':'/api/auth/login',{method:'POST',body:JSON.stringify({email,password,displayName})});
 localStorage.setItem(TOKEN_KEY,result.token);return {...result.user,verificationSent:result.verificationSent};
}
export async function currentUser(){return apiRequest<{user:CraftUser}>('/api/me').then(r=>r.user)}
export async function requestPasswordReset(email:string){return apiRequest<{ok:boolean}>('/api/auth/password-reset/request',{method:'POST',body:JSON.stringify({email})})}
export async function completePasswordReset(token:string,password:string){return apiRequest<{ok:boolean}>('/api/auth/password-reset/complete',{method:'POST',body:JSON.stringify({token,password})})}
export async function completeGoogleSignIn(code:string){const result=await apiRequest<{token:string;user:CraftUser}>('/api/auth/google/exchange',{method:'POST',body:JSON.stringify({code})});localStorage.setItem(TOKEN_KEY,result.token);return result.user}
export async function requestEmailVerification(){return apiRequest<{ok:boolean;alreadyVerified?:boolean}>('/api/auth/email-verification/request',{method:'POST'})}
export async function completeEmailVerification(token:string){return apiRequest<{ok:boolean}>('/api/auth/email-verification/complete',{method:'POST',body:JSON.stringify({token})})}
export async function signOut(){try{await apiRequest<void>('/api/auth/logout',{method:'POST'})}finally{localStorage.removeItem(TOKEN_KEY)}}
export type CloudProject={id:string;name:string;aspect_ratio:string;revision:number;updated_at:string};
export async function listCloudProjects(){return apiRequest<{projects:CloudProject[]}>('/api/projects').then(r=>r.projects)}
export async function getCloudProject(id:string){return apiRequest<{project:CloudProject & {document:unknown}}>(`/api/projects/${encodeURIComponent(id)}`).then(r=>r.project)}
export async function updateCloudProject(id:string,document:unknown,revision:number,name?:string){return apiRequest<{project:CloudProject}>(`/api/projects/${encodeURIComponent(id)}`,{method:'PUT',body:JSON.stringify({document,revision,name})}).then(r=>r.project)}
export type Lesson={id:string;title:string;cohort:string;summary:string;sort_order:number;content:{duration_minutes?:number;objectives?:string[];steps?:{title:string;detail:string}[];exercise?:string;checklist?:string[]}};
export async function getLessonProgress(){return apiRequest<{progress:{lesson_id:string;completed_at:string}[]}>('/api/lesson-progress').then(r=>r.progress)}
export async function setLessonProgress(id:string,completed:boolean){return apiRequest<{progress:{lesson_id:string;completed_at:string|null}}>(`/api/lessons/${encodeURIComponent(id)}/progress`,{method:'PUT',body:JSON.stringify({completed})}).then(r=>r.progress)}
export async function getLessons(){return apiRequest<{lessons:Lesson[]}>('/api/lessons').then(r=>r.lessons)}
export type WalletBalance={bucket:'free_daily'|'promo'|'base';balance:string|number};
export async function getWallet(){return apiRequest<{balances:WalletBalance[]}>('/api/wallet').then(r=>r.balances)}
export type WalletTransaction={id:string;bucket:string;entry_type:string;amount:string|number;description:string;reference:string|null;created_at:string};
export type CreditPack={id:string;name:string;amount_minor:number|string;credits:number|string;currency:string};
export async function getCreditPacks(){return apiRequest<{packs:CreditPack[]}>('/api/wallet/packs').then(r=>r.packs)}
export async function startCreditCheckout(packId:string,provider:'paystack'|'flutterwave'){return apiRequest<{reference:string;url:string;provider:string}>('/api/payments/checkout',{method:'POST',body:JSON.stringify({packId,provider})})}
export async function getWalletTransactions(){return apiRequest<{transactions:WalletTransaction[]}>('/api/wallet/transactions').then(r=>r.transactions)}
export async function archiveCloudProject(id:string){return apiRequest<void>(`/api/projects/${encodeURIComponent(id)}`,{method:'DELETE'})}
export async function createCloudProject(name:string,document:unknown){return apiRequest<{project:CloudProject}>('/api/projects',{method:'POST',body:JSON.stringify({name,document})}).then(r=>r.project)}

export type CraftAsset={id:string;project_id:string|null;mime_type:string;size_bytes:number|string;upload_status:string;created_at:string};
export async function listAssets(){return apiRequest<{assets:CraftAsset[]}>('/api/assets').then(r=>r.assets)}
export async function uploadAsset(file:File){const ticket=await apiRequest<{asset:CraftAsset;uploadUrl:string;method:'PUT';headers:Record<string,string>}>('/api/assets/upload-url',{method:'POST',body:JSON.stringify({name:file.name,contentType:file.type,sizeBytes:file.size})});const uploaded=await fetch(ticket.uploadUrl,{method:'PUT',headers:ticket.headers,body:file});if(!uploaded.ok)throw new Error('asset_upload_failed');return apiRequest<{asset:CraftAsset}>('/api/assets/'+encodeURIComponent(ticket.asset.id)+'/complete',{method:'POST'}).then(r=>r.asset)}
export async function getAssetUrl(id:string){return apiRequest<{url:string}>(`/api/assets/${encodeURIComponent(id)}/download-url`).then(r=>r.url)}
export async function deleteAsset(id:string){return apiRequest<void>(`/api/assets/${encodeURIComponent(id)}`,{method:'DELETE'})}
export type GpuRenderJob={id:string;project_id:string;status:'queued'|'submitted'|'running'|'succeeded'|'failed'|'cancelled';progress:number;output_url?:string|null;error_message?:string;created_at:string};
export async function createGpuRenderJob(projectId:string,outputFormat:'mp4'|'webm'='mp4',requestKey=crypto.randomUUID()){return apiRequest<{job:GpuRenderJob}>('/api/render/jobs',{method:'POST',body:JSON.stringify({projectId,outputFormat,requestKey})}).then(r=>r.job)}
export async function getGpuRenderJob(id:string){return apiRequest<{job:GpuRenderJob}>(`/api/render/jobs/${encodeURIComponent(id)}`).then(r=>r.job)}
