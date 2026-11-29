import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {JSDOM} from 'jsdom'
import {parseConsent,parseSessionRejection,publicAnalyticsPage,CONSENT_DAYS,CONSENT_KEY,REJECTION_COOKIE,GA4_MEASUREMENT_ID} from '../src/legal/analyticsPolicy.mjs'
import {consentCopy} from '../src/legal/consentCopy.mjs'
let scenario=0
async function browser(work,{grant=null,rejection=null,blockedStorage=false}={}){
 const dom=new JSDOM('<!doctype html><body></body>',{url:'https://seedtrade.eu/market?token=DO_NOT_SEND#private'}),saved=Object.fromEntries(['window','document','location'].map(k=>[k,globalThis[k]]));
 Object.assign(globalThis,{window:dom.window,document:dom.window.document,location:dom.window.location});dom.window.setInterval=()=>1
 if(grant)dom.window.localStorage.setItem(CONSENT_KEY,grant)
 if(rejection)dom.window.document.cookie=REJECTION_COOKIE+'='+encodeURIComponent(rejection)+'; Path=/; Secure; SameSite=Lax'
 if(blockedStorage)Object.defineProperty(dom.window,'localStorage',{get(){throw Error('Blocked storage')}})
 const policy=await import('../src/legal/analyticsPolicy.mjs?scenario='+ ++scenario)
 try{await work(policy,dom)}finally{dom.window.close();for(const [k,v]of Object.entries(saved)){if(v===undefined)delete globalThis[k];else globalThis[k]=v}}
}
const grantAt=now=>JSON.stringify({version:1,analytics:'granted',recordedAt:now,expiresAt:now+CONSENT_DAYS*86400000})
test('only a valid affirmative record can persist analytics consent; legacy/malformed/expired records fail closed',()=>{
 const now=Date.now();assert.equal(parseConsent(grantAt(now),now).analytics,'granted')
 for(const raw of [null,'granted','denied','{}',JSON.stringify({version:1,analytics:'denied',recordedAt:now}),grantAt(now+1),grantAt(now-(CONSENT_DAYS+1)*86400000)])assert.equal(parseConsent(raw,now),null)
 assert.equal(parseSessionRejection(JSON.stringify({version:1,analytics:'denied',recordedAt:now}),now).analytics,'denied');assert.equal(parseSessionRejection(grantAt(now),now),null)
})
test('eligible public descriptors omit all search/fragment/form information and reduce referrers to origin',()=>{
 const p=publicAnalyticsPage('/market','DE',true,'https://person:secret@example.org/path?email=private#token')
 assert.deepEqual(p,{page_location:'https://seedtrade.eu/market',page_title:'Market Intelligence | SEEDTRADE.EU',page_referrer:'https://example.org/',language:'de'})
 for(const path of ['/b2b/admin','/b2b/account','/b2b/verify-email','/b2b/reset-password','/admin','/market?token=secret','/news/alice@example.org','/unknown'])assert.equal(publicAnalyticsPage(path,'en',true),null)
 assert(publicAnalyticsPage('/b2b/register','en',true));assert.equal(publicAnalyticsPage('/market','en',false),null)
})
test('new visitors and untrusted historical consent cannot create a tag or frame',async()=>{
 for(const raw of [null,'granted','unknown',JSON.stringify({analytics:'granted'})])await browser(p=>{p.initializeConsent();p.setAnalyticsPage('/market','EN',true);assert.equal(p.getConsent(),null);assert.equal(document.querySelector('iframe'),null);assert.equal(p.track('page_view'),false)}, {grant:raw})
})
test('rejection is a session cookie, dismissible state and never a persistent grant',async()=>{
 await browser((p,dom)=>{p.setAnalyticsPage('/market','EN',true);p.saveConsent('denied');assert.equal(p.getConsent().analytics,'denied');assert.equal(window.localStorage.getItem(CONSENT_KEY),null);assert.equal(document.querySelector('iframe'),null);const cookie=dom.cookieJar.getCookiesSync('https://seedtrade.eu/').find(c=>c.key===REJECTION_COOKIE);assert(cookie);assert.equal(cookie.expiryTime(),Infinity)})
})
test('session rejection survives a document reload, while a new session without that cookie prompts again',async()=>{
 const rejection=JSON.stringify({version:1,analytics:'denied',recordedAt:Date.now()});await browser(p=>{p.initializeConsent();assert.equal(p.getConsent().analytics,'denied');assert.equal(p.loadGTM(),false)},{rejection});await browser(p=>{p.initializeConsent();assert.equal(p.getConsent(),null)})
})
test('affirmative consent persists, creates only one runtime, and keeps standard GA identifiers on later page initialization',async()=>{
 await browser(p=>{p.setAnalyticsPage('/market','EN',true);p.saveConsent('granted');assert.equal(JSON.parse(window.localStorage.getItem(CONSENT_KEY)).analytics,'granted');p.loadGTM();p.setAnalyticsPage('/market','DE',true);assert.equal(document.querySelectorAll('#seedtrade-analytics-runtime').length,1);assert.equal(document.querySelectorAll('script[src*="google"]').length,0);assert.equal(document.querySelector('iframe').referrerPolicy,'no-referrer')})
 await browser(p=>{document.cookie='_ga=GA1.1.test; Path=/; Secure';p.initializeConsent();assert(document.cookie.includes('_ga='));p.setAnalyticsPage('/market','EN',true);assert.equal(document.querySelectorAll('iframe').length,1);assert(document.cookie.includes('_ga='))},{grant:grantAt(Date.now())})
})
test('withdrawal removes the persistent grant and analytics cookies, preserves essential cookies and records a session denial',async()=>{
 await browser(p=>{p.setAnalyticsPage('/market','EN',true);p.saveConsent('granted');document.cookie='_ga=test; Path=/; Domain=.seedtrade.eu; Secure';document.cookie='_ga_TFLL2QHGMJ=test; Path=/; Secure';document.cookie='necessary_session=keep; Path=/; Secure';let notified;p.subscribeConsent(v=>{notified=v});p.saveConsent('denied');assert.equal(notified.analytics,'denied');assert.equal(window.localStorage.getItem(CONSENT_KEY),null);assert.equal(document.querySelector('iframe'),null);assert(!document.cookie.includes('_ga'));assert(document.cookie.includes('necessary_session=keep'));assert(document.cookie.includes(REJECTION_COOKIE+'='))})
})
test('private routes cannot run analytics even with an affirmative preference',async()=>{
 for(const path of ['/b2b/account','/b2b/admin','/b2b/verify-email','/b2b/reset-password'])await browser(p=>{p.setAnalyticsPage(path,'EN',true);assert.equal(document.querySelector('iframe'),null);assert.equal(p.getConsent().analytics,'granted')},{grant:grantAt(Date.now())})
})
test('unavailable storage stays denied until an explicit action and never prevents rejection',async()=>{
 await browser(p=>{p.setAnalyticsPage('/market','EN',true);assert.equal(document.querySelector('iframe'),null);p.saveConsent('granted');assert(document.querySelector('iframe'));p.saveConsent('denied');assert.equal(document.querySelector('iframe'),null);assert.equal(p.getConsent().analytics,'denied')},{blockedStorage:true})
})
test('standard engagement uses focused visible public-page time and stops immediately on withdrawal',async()=>{
 await browser(p=>{
  let now=0,focused=true,visible='visible';Object.defineProperty(window.performance,'now',{value:()=>now});document.hasFocus=()=>focused;Object.defineProperty(document,'visibilityState',{get:()=>visible,configurable:true})
  p.setAnalyticsPage('/market','EN',true);p.saveConsent('granted');const element=document.querySelector('iframe'),engagement=[]
  element.contentWindow.seedtradeAnalytics={start(){},engage(ms){engagement.push(ms)},stop(){},flush(){}}
  element.onload();now=12000;focused=false;window.dispatchEvent(new window.Event('blur'));assert.deepEqual(engagement,[12000])
  now=20000;focused=true;window.dispatchEvent(new window.Event('focus'));now=24000;visible='hidden';document.dispatchEvent(new window.Event('visibilitychange'));assert.deepEqual(engagement,[12000,4000])
  p.saveConsent('denied');now=50000;window.dispatchEvent(new window.Event('pagehide'));assert.deepEqual(engagement,[12000,4000])
 })
})
test('all five banner/disclosure localizations retain the correct tag identity and consent choices',()=>{
 for(const language of ['EN','DE','FR','ES','IT']){const c=consentCopy[language];for(const k of ['title','body','accept','reject','privacy','update','archive','source'])assert(c[k]?.trim());assert.equal(c.paragraphs.length,5);assert(c.paragraphs.join(' ').includes(GA4_MEASUREMENT_ID));assert(c.paragraphs.join(' ').includes(REJECTION_COOKIE));assert(!c.paragraphs.join(' ').includes('\uFFFD'))}
 assert.equal(consentCopy.EN.body,'We use essential cookies to operate our website and optional analytics cookies to understand visitor activity and improve SEEDTRADE.EU.')
 const runtime=fs.readFileSync('public/analytics-runtime.html','utf8');assert.equal((runtime.match(/G-TFLL2QHGMJ/g)||[]).length,1);assert(runtime.includes('allow_google_signals:false'));assert(runtime.includes('send_page_view:false'))
})
