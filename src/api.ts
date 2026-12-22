const TOKEN_KEY='craftos.session';
export type CraftUser={id:string;email:string;displayName:string;role:string};
export function getToken(){return localStorage.getItem(TOKEN_KEY)}
export async function apiRequest<T>(path:string,init:RequestInit={}):Promise<T>{
 const token=getToken();
 const response=await fetch(path,{...init,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{}),...init.headers}});
 if(!response.ok){const body=await response.json().catch(()=>({}));throw new Error(body.error||`request_failed_${response.status}`)}
 return response.status===204?undefined as T:response.json();
}
export async function authenticate(email:string,password:string,displayName?:string,register=false){
 const result=await apiRequest<{user:CraftUser;token:string}>(register?'/api/auth/register':'/api/auth/login',{method:'POST',body:JSON.stringify({email,password,displayName})});
 localStorage.setItem(TOKEN_KEY,result.token);return result.user;
}
export async function currentUser(){return apiRequest<{user:CraftUser}>('/api/me').then(r=>r.user)}
export async function signOut(){try{await apiRequest<void>('/api/auth/logout',{method:'POST'})}finally{localStorage.removeItem(TOKEN_KEY)}}
export type CloudProject={id:string;name:string;aspect_ratio:string;revision:number;updated_at:string};
export async function listCloudProjects(){return apiRequest<{projects:CloudProject[]}>('/api/projects').then(r=>r.projects)}
export async function getCloudProject(id:string){return apiRequest<{project:CloudProject & {document:unknown}}>(`/api/projects/${encodeURIComponent(id)}`).then(r=>r.project)}
export async function updateCloudProject(id:string,document:unknown,revision:number,name?:string){return apiRequest<{project:CloudProject}>(`/api/projects/${encodeURIComponent(id)}`,{method:'PUT',body:JSON.stringify({document,revision,name})}).then(r=>r.project)}
export type Lesson={id:string;title:string;cohort:string;summary:string;sort_order:number;content:{duration_minutes?:number;objectives?:string[];steps?:{title:string;detail:string}[];exercise?:string;checklist?:string[]}};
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
