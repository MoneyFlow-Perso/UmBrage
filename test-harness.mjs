import fs from 'fs';
const O='/mnt/user-data/outputs/';
const load=(n,out)=>{let s=fs.readFileSync(O+n,'utf8').replace(/^import .*$/gm,l=>l.includes('jpeg')?'const jpeg:any=null;':l.includes('supabase')?'const createClient:any=(...a:any[])=>(globalThis as any).mk();':'// '+l);fs.writeFileSync(out,s)};
load('umb-auto.ts','a.ts');load('umb-draft.ts','d.ts');
export const T={};let seq=0,n0=0;const now=()=>new Date(Date.now()-60000+(++n0)*20).toISOString();
function mk(){const q=(t)=>{const f=[];let op='sel',val,lim,ord,one,head;const rows=()=>T[t]??=[];
 const api={select(c,o){head=o?.head;return api},insert(v){op='ins';val=v;return api},upsert(v){op='ins';val=v;return api},update(v){op='upd';val=v;return api},delete(){op='del';return api},
 eq(k,v){f.push(r=>r[k]===v);return api},neq(k,v){f.push(r=>r[k]!==v);return api},gt(k,v){f.push(r=>r[k]>v);return api},gte(k,v){f.push(r=>r[k]>=v);return api},lt(k,v){f.push(r=>r[k]<v);return api},lte(k,v){f.push(r=>r[k]<=v);return api},
 in(k,v){f.push(r=>v.includes(r[k]));return api},is(k,v){f.push(r=>(r[k]??null)===v);return api},like(k,v){const x=v.replace(/%/g,'');f.push(r=>String(r[k]).includes(x));return api},ilike(k,v){const x=v.replace(/%/g,'').toLowerCase();f.push(r=>String(r[k]).toLowerCase().includes(x));return api},
 not(k,o,v){if(o==='like'){const x=v.replace(/%/g,'');f.push(r=>!String(r[k]).includes(x))}return api},or(){return api},contains(){return api},range(){return api},
 order(k,o){ord=[k,o?.ascending!==false];return api},limit(n){lim=n;return api},maybeSingle(){one=1;return api},single(){one=1;return api},
 then(ok,no){let d=rows().filter(r=>f.every(x=>x(r)));
  if(op==='ins'){d=[].concat(val).map(v=>{const r={id:'x'+(++seq),created_at:now(),...v};rows().push(r);return r})}
  if(op==='upd')d.forEach(r=>Object.assign(r,val));if(op==='del')T[t]=rows().filter(r=>!d.includes(r));
  if(ord)d=[...d].sort((a,b)=>(a[ord[0]]>b[ord[0]]?1:-1)*(ord[1]?1:-1));if(lim)d=d.slice(0,lim);
  return Promise.resolve({data:head?null:one?(d[0]??null):d,count:d.length,error:null}).then(ok,no)}};return api};
 return{from:q,rpc:async()=>({data:null,error:null}),auth:{getUser:async()=>({data:{user:null},error:null})}}}
globalThis.mk=mk;
let cur;const H=[];globalThis.Deno={env:{get:k=>({SUPABASE_URL:'http://x',SUPABASE_SERVICE_ROLE_KEY:'k',SUPABASE_ANON_KEY:'a',WA_ACCESS_TOKEN:'w',GEMINI_API_KEY:'g'})[k]},serve:h=>H.push(h)};
export let ai=0;const sent=[];
globalThis.fetch=async(u,o)=>{u=String(u);if(u.includes('generativelanguage')){ai++;return new Response('{}',{status:429})}
 if(u.includes('umb-draft'))return H[1](new Request(u,o));
 if(u.includes('/messages')){sent.push(JSON.parse(o.body));return new Response(JSON.stringify({messages:[{id:'w'+(++seq)}]}))}
 return new Response('{}',{status:404})};
const st=globalThis.setTimeout;globalThis.setTimeout=(f,ms,...a)=>st(f,ms===5000?0:ms,...a);
await import('./a.ts');await import('./d.ts');
const B='b1';
export function reset(){for(const k in T)delete T[k];
 T.umb_settings=[{business_id:B,auto_mode:true,timezone:'Asia/Dhaka',holding_reply:'',show_stock:true,show_sizes:true,delivery_dhaka:60,delivery_outside:120,brain_live:['pay','price','order','other','free']}];
 const P=(id,name,price,d,bn)=>({id,business_id:B,name,price,code:id,active:true,description:d,details_bn:bn,pitch:''});
 T.umb_products=[P('j','Jacket',2500,'Polyester outer with soft fleece lining. Blocks the chill.','বাইরে পলিয়েস্টার, ভেতরে নরম ফ্লিস কাপড়।'),P('h','Hoodie',1200,'',null)];
 T.umb_variants=[];T.umb_stock=[];T.umb_ai_products=T.umb_products.map(p=>({...p,product_id:p.id}));T.umb_ai_variants=[];for(const p of ['j','h'])for(const c of ['Black','Navy'])for(const z of ['M','L']){const id=p+c+z;T.umb_variants.push({id,business_id:B,product_id:p,color:c,size:z,active:true,sort:1});T.umb_stock.push({variant_id:id,business_id:B,qty:5});T.umb_ai_variants.push({business_id:B,product_id:p,color:c,size:z,in_stock:true})}
 T.umb_conversations=[{id:'c',business_id:B,customer_id:'u',channel:'whatsapp',identity_id:'i',needs_human:false}];
 T.umb_customers=[{id:'u',name:'Rahim',business_id:B}];T.umb_identities=[{id:'i',customer_id:'u',external_id:'880',channel:'whatsapp'}];
 T.umb_channel_accounts=[{business_id:B,channel:'whatsapp',active:true,account_id:'acc'}];}
export async function say(body){const id='m'+(++seq);(T.umb_messages??=[]).push({id,business_id:B,conversation_id:'c',direction:'in',status:'received',body,created_at:now()});T.umb_conversations[0].last_inbound_at=new Date().toISOString();const n=sent.length;
 const r=await(await H[0](new Request('http://x',{method:'POST',headers:{Authorization:'Bearer k'},body:JSON.stringify({message_id:id})}))).json();
 const out=sent.slice(n).map(x=>x.text?.body??x.type).join(' | ');const log=(T.umb_auto_log??[]).at(-1);
 return{out,why:log?.reason??JSON.stringify(r),err:(T.umb_webhook_log??[]).filter(x=>x.ok===false).map(x=>x.detail??x.note??x.message).at(-1)}}
export const aiCount=()=>ai;
