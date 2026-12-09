(function(root){
'use strict';
const statuses=['pending','reviewed','unfollowed','skipped','kept'];
function normalize(v){if(typeof v!=='string')return '';v=v.trim().replace(/^@/,'').toLowerCase();return /^[a-z0-9._]{1,30}$/.test(v)?v:'';}
function fromHref(h){try{const u=new URL(h);if(!['instagram.com','www.instagram.com'].includes(u.hostname)||u.protocol!=='https:')return '';const p=u.pathname.split('/').filter(Boolean);return normalize(p[0]==='_u'?p[1]:p.length===1?p[0]:'');}catch{return '';}}
function extract(data,kind){
const key=kind==='following'?'relationships_following':'relationships_followers';
let rows=Array.isArray(data)?data:data?.[key];
if(!Array.isArray(rows))throw Error('صيغة ملف '+kind+' غير صحيحة.');
const users=new Set();
for(const [i,row] of rows.entries()){
if(!row||typeof row!=='object')throw Error('سجل غير صالح رقم '+(i+1));
const entries=Array.isArray(row.string_list_data)?row.string_list_data:[];
const names=new Set();
for(const entry of entries){
const value=normalize(entry?.value),href=fromHref(entry?.href);
if(value&&href&&value!==href)throw Error('تعارض اسم الحساب والرابط في السجل '+(i+1));
if(value||href)names.add(value||href);
}
const title=normalize(row.title);
if(!names.size&&title)names.add(title);
if(names.size!==1)throw Error('تعذر تحديد حساب واحد في السجل '+(i+1)+'؛ أعد تصدير البيانات.');
users.add([...names][0]);
}
return {users:[...users],ignored:0};
}
function initial(){return {version:1,accounts:[],records:Object.create(null),current:null,counts:{followers:0,following:0},importedAt:null};}
function merge(state,followers,following){const clean=list=>{const names=list.map(normalize);if(names.some(u=>!u))throw Error('اسم حساب غير صالح');return [...new Set(names)];};const set=new Set(clean(followers));following=clean(following);const accounts=following.filter(u=>!set.has(u));return {...state,accounts,counts:{followers:set.size,following:new Set(following).size},current:accounts.includes(state.current)?state.current:accounts.find(u=>!state.records[u]||state.records[u].status==='pending')||accounts[0]||null,importedAt:new Date().toISOString()};}
function validate(s){if(!s||s.version!==1||!Array.isArray(s.accounts)||!s.records||typeof s.records!=='object'||Array.isArray(s.records))throw Error('نسخة احتياطية غير صالحة.');const out=initial();out.accounts=[...new Set(s.accounts.map(normalize).filter(Boolean))];for(const [name,r] of Object.entries(s.records)){if(normalize(name)!==name||!r||!statuses.includes(r.status)||!(r.at===null||typeof r.at==='string'&&Number.isFinite(Date.parse(r.at))))throw Error('سجل المراجعة غير صالح.');out.records[name]={status:r.status,at:r.at};}out.current=out.accounts.includes(s.current)?s.current:out.accounts[0]||null;if(s.counts&&['followers','following'].every(k=>Number.isSafeInteger(s.counts[k])&&s.counts[k]>=0))out.counts=s.counts;out.importedAt=typeof s.importedAt==='string'?s.importedAt:null;return out;}
const api={normalize,fromHref,extract,initial,merge,validate,statuses};if(typeof module!=='undefined')module.exports=api;else root.ReviewCore=api;
})(globalThis);
