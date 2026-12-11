'use strict';
const C=ReviewCore,$=id=>document.getElementById(id),KEY='unfollowers-pro-v1';
let analysisValid=false;
let state=C.initial(),page=0,session=false,departure=null,hidden=false,installPrompt=null,storageBlocked=false;
const sessionVisited=new Set();
const labels={pending:'لم تتم مراجعتها',reviewed:'تمت مراجعتها',unfollowed:'ألغيت متابعتها يدوياً',skipped:'تم تخطيها',kept:'الاحتفاظ بالمتابعة'};
function message(text){$('message').textContent=text;}
try{const raw=localStorage.getItem(KEY);if(raw){const stored=JSON.parse(raw);state=C.validate(stored);analysisValid=stored.analysisRevision===4;state.analysisRevision=stored.analysisRevision;state.originalOrder=Array.isArray(stored.originalOrder)?stored.originalOrder.filter(u=>state.accounts.includes(u)):state.accounts.slice();if(new Set(state.originalOrder).size!==state.accounts.length)state.originalOrder=state.accounts.slice();state.orderMode=stored.orderMode;}}catch{storageBlocked=true;message('تعذّر قراءة الحفظ السابق. لم نستبدله. استورد نسخة احتياطية أو صدّر البيانات المتاحة قبل المتابعة.');}
function save(next=state){if(storageBlocked){message('الحفظ السابق غير قابل للقراءة. استورد نسخة احتياطية صالحة لاستعادة الحفظ دون استبداله بقائمة فارغة.');return false;}try{localStorage.setItem(KEY,JSON.stringify(next));state=next;return true;}catch{message('تعذّر الحفظ على الجهاز. قد تكون المساحة ممتلئة أو التخزين محظوراً. صدّر نسخة احتياطية قبل إغلاق الموقع.');return false;}}
function status(u){return state.records[u]?.status||'pending';}
function pending(){return state.accounts.filter(u=>status(u)==='pending');}
function select(u){if(!save({...state,current:u}))return false;render();return true;}
function nextPending(){const list=pending(),i=state.accounts.indexOf(state.current);return list.find(u=>state.accounts.indexOf(u)>i)||list[0]||null;}
function reorder(mode){
if(!analysisValid){message('حلّل الملفات أولاً.');return;}
const accounts=[...state.accounts];
if(mode==='random'){for(let i=accounts.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[accounts[i],accounts[j]]=[accounts[j],accounts[i]];}}
else {const original=state.originalOrder||accounts;const available=new Set(accounts);accounts.splice(0,accounts.length,...original.filter(u=>available.has(u)));}
const current=accounts.find(u=>status(u)==='pending')||accounts[0]||null;
if(!save({...state,accounts,current,orderMode:mode,originalOrder:state.originalOrder||state.accounts}))return;
session=false;departure=null;sessionVisited.clear();rememberNavigation();page=0;$('sort').value='original';render();message(mode==='random'?'تم خلط الحسابات عشوائياً مع حفظ المراجعات السابقة.':'تم استعادة ترتيب الملف مع حفظ المراجعات السابقة.');
}
$('randomOrder').onclick=()=>reorder('random');$('originalOrder').onclick=()=>reorder('original');
function navigate(step){const i=state.accounts.indexOf(state.current),u=state.accounts[i+step];if(u)select(u);}
function render(){const accounts=analysisValid?state.accounts:[],done=accounts.filter(u=>status(u)!=='pending').length,skipped=accounts.filter(u=>status(u)==='skipped').length;
$('fc').textContent=state.counts.followers;$('fg').textContent=state.counts.following;$('nf').textContent=accounts.length;$('progressText').textContent=`${done} مكتملة · ${accounts.length-done} متبقية · ${skipped} متخطاة`;$('percent').textContent=accounts.length?Math.round(done/accounts.length*100)+'٪':'0٪';$('progress').max=accounts.length||1;$('progress').value=done;
const u=analysisValid?state.current:null;$('currentCard').hidden=!u;$('empty').hidden=!!u;$('start').disabled=!analysisValid||!pending().length;$('start').textContent=session?'استئناف المراجعة':'بدء المراجعة';
if(u){$('position').textContent=`الحساب ${accounts.indexOf(u)+1} من ${accounts.length}`;$('username').textContent='@'+u;const r=state.records[u];$('recordDate').textContent=labels[status(u)]+(r?.at?' · '+new Date(r.at).toLocaleString('ar'):'');$('open').href=appProfile(u);$('web').href=profile(u);if(!$('retryProfile').hidden){$('retryProfile').href=appProfile(u);$('retryWeb').href=profile(u);}$('prev').disabled=accounts.indexOf(u)<=0;$('next').disabled=accounts.indexOf(u)>=accounts.length-1;}
renderList();}
function renderList(){let list=(analysisValid?state.accounts:[]).filter(u=>u.includes($('search').value.trim().toLowerCase().replace(/^@/,'')));const f=$('filter').value;if(f!=='all')list=list.filter(u=>f==='done'?status(u)!=='pending':status(u)===f);const sort=$('sort').value;if(sort==='asc'||sort==='desc')list.sort((a,b)=>sort==='asc'?a.localeCompare(b):b.localeCompare(a));if(sort==='recent')list.sort((a,b)=>(state.records[b]?.at||'').localeCompare(state.records[a]?.at||''));const pages=Math.max(1,Math.ceil(list.length/50));page=Math.min(page,pages-1);$('listCount').textContent=`${list.length} حساب · عرض 50 حساباً كحد أقصى لكل صفحة`;$('pageInfo').textContent=`${page+1} / ${pages}`;$('pagePrev').disabled=page===0;$('pageNext').disabled=page>=pages-1;const frag=document.createDocumentFragment();for(const u of list.slice(page*50,page*50+50)){const li=document.createElement('li'),info=document.createElement('div'),name=document.createElement('b'),detail=document.createElement('small'),view=document.createElement('button');info.className='account';name.dir='ltr';name.textContent='@'+u;detail.textContent=labels[status(u)];info.append(name,detail);view.textContent='مراجعة';view.onclick=()=>{if(select(u))$('review').scrollIntoView({behavior:'smooth',block:'start'});};li.append(info,view);if(status(u)!=='pending'){const reset=document.createElement('button');reset.textContent='إعادة للقائمة';reset.onclick=()=>{save({...state,records:{...state.records,[u]:{status:'pending',at:null}}});render();};li.append(reset);}frag.append(li);}$('list').replaceChildren(frag);}
function profile(u){return 'https://www.instagram.com/'+encodeURIComponent(u)+'/';}
function appProfile(u){return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?'instagram://user?username='+encodeURIComponent(u):profile(u);}
// All native launches remain synchronous with the user's click. Never fall back automatically.
let launchTimer=null;
function launchProfile(u){
const native=appProfile(u).startsWith('instagram:');
$('retryProfile').hidden=false;$('retryProfile').href=appProfile(u);$('retryWeb').href=profile(u);$('retryWeb').hidden=false;
const retry=()=>message('إذا لم يفتح Instagram، اضغط «فتح الحساب مجدداً» أو استخدم رابط الويب الاحتياطي. قد يتطلب iOS ضغطة مباشرة.');
clearTimeout(launchTimer);
if(native)launchTimer=setTimeout(()=>{if(!document.hidden)retry();},1500);
try{location.assign(appProfile(u));}catch{clearTimeout(launchTimer);retry();}
}
$('retryProfile').onclick=e=>{e.preventDefault();const u=parseProfileInput($('retryProfile').href.replace('instagram://user?username=',''));if(u){if(u===state.current)openProfile();else launchProfile(u);}};
function parseProfileInput(value){let v=value.trim();if(v.startsWith('@'))v=v.slice(1);if(/^https?:\/\//i.test(v)){try{const url=new URL(v);if(url.protocol!=='https:'||!['instagram.com','www.instagram.com'].includes(url.hostname))return null;const segments=url.pathname.split('/').filter(Boolean);if(segments.length!==1)return null;v=segments[0];}catch{return null;}}return C.normalize(v)||null;}
function setMethod(method){const link=method==='link';$('linkMethod').hidden=!link;$('fileMethod').hidden=link;$('methodLink').classList.toggle('selected',link);$('methodFiles').classList.toggle('selected',!link);$('methodLink').setAttribute('aria-pressed',String(link));$('methodFiles').setAttribute('aria-pressed',String(!link));}
$('methodLink').onclick=()=>setMethod('link');$('methodFiles').onclick=()=>setMethod('files');$('checkProfile').onclick=()=>{const u=parseProfileInput($('profileUrl').value);if(!u){message('أدخل اسم مستخدم صحيحاً أو رابط حساب Instagram رسمي بصيغة https.');return;}message('تم التحقق من صيغة الرابط فقط. لا يمكن استخراج قوائم المتابعين من الرابط وحده؛ استخدم ملفات التصدير للمقارنة.');launchProfile(u);};
const NAV_KEY=KEY+'-navigation';
function rememberNavigation(){try{sessionStorage.setItem(NAV_KEY,JSON.stringify({session,departure,hidden,visited:[...sessionVisited],auto:$('auto').checked}));}catch{/* Review data remains in localStorage. */}}
try{const nav=JSON.parse(sessionStorage.getItem(NAV_KEY)||'null');if(nav&&Array.isArray(nav.visited)){session=nav.session===true;departure=nav.departure&&state.accounts.includes(nav.departure.user)?nav.departure:null;hidden=nav.hidden===true;nav.visited.filter(u=>state.accounts.includes(u)).forEach(u=>sessionVisited.add(u));$('auto').checked=nav.auto===true;}}catch{}
$('auto').onchange=rememberNavigation;
function openProfile(automatic=false){if(!analysisValid||!state.current)return;if(!save())return;departure={user:state.current,handled:false,automatic};hidden=false;rememberNavigation();launchProfile(state.current);}
$('open').onclick=e=>{e.preventDefault();openProfile();};
$('start').onclick=()=>{const u=status(state.current)==='pending'?state.current:nextPending();if(!u)return;if(select(u)){sessionVisited.clear();session=true;openProfile();}};
function returnToSite(){if(!departure||departure.handled||!hidden)return;departure.handled=true;const previous=departure.user,automatic=departure.automatic;departure=null;hidden=false;clearTimeout(launchTimer);sessionVisited.add(previous);rememberNavigation();if(!session)return;const available=pending().filter(u=>!sessionVisited.has(u));const index=state.accounts.indexOf(previous);const u=available.find(u=>state.accounts.indexOf(u)>index)||available[0];if(!u||u===previous){message('عدت إلى الموقع. أكّد قرارك للحساب الحالي؛ فتحه لا يسجل إلغاء متابعة.');return;}if(!select(u))return;$('open').textContent='فتح الحساب التالي';message('عدت إلى الموقع. الحساب السابق لم يُسجّل كمكتمل. يمكنك مراجعته لاحقاً. اضغط «فتح الحساب التالي» إذا لم ينتقل النظام.');if($('auto').checked&&!automatic){openProfile(true);}}
function leaveSite(){if(departure){hidden=true;clearTimeout(launchTimer);rememberNavigation();}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)leaveSite();else returnToSite();});window.addEventListener('pagehide',leaveSite);window.addEventListener('pageshow',()=>{if(!document.hidden)returnToSite();});
document.querySelectorAll('[data-status]').forEach(button=>button.onclick=()=>{const u=state.current;if(!u)return;const records={...state.records,[u]:{status:button.dataset.status,at:new Date().toISOString()}};if(!save({...state,records}))return;const next=nextPending();if(next)select(next);else render();$('open').textContent='فتح الحساب التالي';message(next?'تم حفظ قرارك. الحساب التالي جاهز.':'اكتملت مراجعة القائمة. يمكنك إعادة أي حساب إلى المراجعة.');});
$('prev').onclick=()=>navigate(-1);$('next').onclick=()=>navigate(1);
for(const id of ['search','filter','sort'])$(id).addEventListener(id==='search'?'input':'change',()=>{page=0;renderList();});$('pagePrev').onclick=()=>{page--;renderList();};$('pageNext').onclick=()=>{page++;renderList();};
async function readFiles(files,kind){
if(!files.length)throw Error('اختر ملفات المتابعين والمتابَعين أولاً.');
const users=new Set(),parts=new Set();let plain=false;
for(const file of files){
const match=file.name.replace(/\s*\(\d+\)(?=\.json$)/i,'').match(new RegExp('^'+kind+'(?:_([1-9][0-9]*))?\\.json$','i'));
if(!match)throw Error('ملف في الحقل الخطأ أو اسم غير معروف: '+file.name);
if(match[1]){const n=Number(match[1]);if(!Number.isSafeInteger(n)||parts.has(n))throw Error('جزء مكرر أو غير صالح: '+file.name);parts.add(n);}else{if(plain)throw Error('ملف مكرر: '+file.name);plain=true;}
if(file.size>50*1024*1024)throw Error('الملف أكبر من 50 ميغابايت.');
let data;try{data=JSON.parse((await file.text()).replace(/^\uFEFF/,''));}catch{throw Error('ملف JSON غير صالح: '+file.name);}
let result;try{result=C.extract(data,kind);}catch(e){throw Error(file.name+': '+e.message);}
result.users.forEach(u=>users.add(u));
}
if(plain&&parts.size)throw Error('لا تخلط الملف الكامل مع الأجزاء المرقمة.');
if(parts.size&&Math.max(...parts)!==parts.size)throw Error('أجزاء ناقصة من ملفات '+kind+'؛ اختر جميع الأجزاء بدءاً من 1.');
return {users:[...users],ignored:0};
}
$('analyze').onclick=async()=>{$('analyze').disabled=true;analysisValid=false;render();try{const followers=await readFiles($('followers').files,'followers'),following=await readFiles($('following').files,'following');const next=C.merge(state,followers.users,following.users);next.analysisRevision=4;next.originalOrder=[...next.accounts];next.orderMode='original';if(!save(next))return;analysisValid=true;session=false;departure=null;rememberNavigation();page=0;render();message(`نتيجة ملفات التصدير: ${state.accounts.length} حساب غير متبادل، و${state.counts.following-state.accounts.length} حساب متبادل. تأكد من رفع جميع الأجزاء ومن اختيار كل الوقت عند التصدير. النتائج ليست فحصاً لحظياً.`);}catch(e){message('لم يتم تحديث النتائج؛ أُخفيت القائمة السابقة منعاً للالتباس. '+e.message);}finally{$('analyze').disabled=false;}};
$('export').onclick=()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='unfollowers-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('backup').onchange=async()=>{const file=$('backup').files[0];if(!file)return;try{if(file.size>50*1024*1024)throw Error('النسخة الاحتياطية كبيرة جداً.');const incoming=C.validate(JSON.parse(await file.text()));const records=Object.assign(Object.create(null),state.records);for(const [u,r] of Object.entries(incoming.records)){if(!records[u]||(r.at||'')>(records[u].at||''))records[u]=r;}const base=state.importedAt?state:incoming;storageBlocked=false;if(save({...base,records})){session=false;departure=null;rememberNavigation();render();message('تم دمج النسخة الاحتياطية مع الاحتفاظ بأحدث قرار لكل حساب.');}}catch(e){message('تعذّر استيراد النسخة الاحتياطية: '+e.message);}finally{$('backup').value='';}};
window.addEventListener('storage',e=>{if(e.key===KEY&&e.newValue){try{state=C.validate(JSON.parse(e.newValue));analysisValid=false;session=false;departure=null;rememberNavigation();render();message('تم تحديث التقدم من نافذة أخرى.');}catch{message('تعذّر قراءة التحديث من النافذة الأخرى.');}}});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});$('install').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;}else $('installDialog').showModal();};$('closeInstall').onclick=()=>$('installDialog').close();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{reg.update().catch(()=>{});}).catch(()=>message('تعذّر تجهيز العمل دون اتصال. يمكنك الاستمرار متصلاً بالإنترنت.'));
if(!analysisValid&&state.importedAt)message('أعد تحليل ملفات التصدير لإظهار القائمة وفق النسخة الجديدة.');
render();
