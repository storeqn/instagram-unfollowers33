const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const C=require('../core');
// Exercise the actual launcher with an OS boundary that rejects the custom scheme.
const vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../app.js'),'utf8');
for(const userAgent of ['iPhone','Android']){
const elements=Object.fromEntries(['retryProfile','retryWeb'].map(k=>[k,{}]));let attempts=[],notice='',timer;
const sandbox={navigator:{userAgent},$:id=>elements[id],message:s=>notice=s,document:{hidden:false},location:{assign:url=>{attempts.push(url);throw Error('OS blocked');}},clearTimeout:()=>{},setTimeout:fn=>{timer=fn;}};
vm.createContext(sandbox);
vm.runInContext(source.slice(source.indexOf('function profile('),source.indexOf("$('retryProfile').onclick")),sandbox);
vm.runInContext("launchProfile('test.user')",sandbox);timer();
assert.deepEqual(attempts,['instagram://user?username=test.user']);assert.equal(elements.retryWeb.href,'https://www.instagram.com/test.user/');assert.equal(elements.retryProfile.hidden,false);assert.match(notice,/فتح الحساب مجدداً/);
}
(async()=>{
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
for(const device of [
 {userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',isMobile:true},
 {userAgent:'Mozilla/5.0 (Linux; Android 14)',isMobile:true},
 {userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X)',ipad:true}
]){
const context=await browser.newContext({...device,viewport:{width:390,height:844}});
let state=C.merge(C.initial(),[],['alice','bob','carol','dave']);state.records.legacy={status:'unfollowed',at:'2026-01-01T00:00:00Z'};
await context.addInitScript(({state,ipad})=>{if(!localStorage.getItem('unfollowers-pro-v1'))localStorage.setItem('unfollowers-pro-v1',JSON.stringify(state));if(ipad){Object.defineProperty(navigator,'platform',{value:'MacIntel'});Object.defineProperty(navigator,'maxTouchPoints',{value:5});}},{state,ipad:device.ipad});
const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:3000/');
assert.equal(await page.locator('#open').getAttribute('href'),'instagram://user?username=alice');
assert.equal(await page.locator('#web').getAttribute('href'),'https://www.instagram.com/alice/');
// Stub the OS boundary only: no installed Instagram exists in this Linux browser.
await page.evaluate(()=>{window.launches=[];launchProfile=u=>launches.push(appProfile(u));});
await page.click('#methodLink');await page.fill('#profileUrl','https://www.instagram.com/Test.User/');await page.click('#checkProfile');assert.equal(await page.evaluate(()=>launches.pop()),'instagram://user?username=test.user');
await page.click('#start');assert.deepEqual(await page.evaluate(()=>launches),['instagram://user?username=alice']);
await page.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('pageshow'));});
assert.equal(await page.locator('#username').textContent(),'@bob');
assert.equal(await page.evaluate(()=>state.records.alice),undefined);
await page.check('#auto');await page.click('#open');
await page.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('pageshow'));});
assert.equal(await page.locator('#username').textContent(),'@carol');
assert.equal(await page.evaluate(()=>launches.length),3);
await page.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pageshow'));});
assert.equal(await page.evaluate(()=>launches.length),3); // no recursive auto chain
await page.click('#open');await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
await page.reload();await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
assert.equal(await page.evaluate(()=>state.records.legacy.status),'unfollowed');
assert.equal(await page.evaluate(()=>Object.keys(state.records).length),1);
await page.evaluate(()=>navigator.serviceWorker.ready);
await page.waitForFunction(()=>navigator.serviceWorker.controller);
assert.deepEqual(await page.evaluate(()=>caches.keys()),['unfollowers-pro-shell-v2']);
await context.setOffline(true);await page.reload();assert.equal(await page.locator('#username').textContent(),'@dave');
await context.setOffline(false);
assert.deepEqual(errors,[]);
await context.close();
}
await browser.close();console.log('PASS: iOS/Android/iPad links, synchronous click paths, deduplicated return, bounded auto, reload recovery, preserved records, v2 cache and offline.');
})().catch(e=>{console.error(e);process.exit(1)});
