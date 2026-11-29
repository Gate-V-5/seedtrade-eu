export const GA4_MEASUREMENT_ID='G-TFLL2QHGMJ'
export const NON_ESSENTIAL_ANALYTICS_ENABLED=true // Capability, never consent.
export const CONSENT_KEY='seedtrade_cookie_preferences_v1'
export const REJECTION_COOKIE='seedtrade_analytics_rejected'
export const consentConfig=Object.freeze({version:1,acceptedDays:180,rejectionPersistence:'session',rejectionDays:180})
export const CONSENT_DAYS=consentConfig.acceptedDays
const DAY=86400000
let preference=null,initialized=false,page=null,frame=null,generation=0,lastPage=null
let engagementStarted=null,engagementMilliseconds=0,engagementTimer=null
const listeners=new Set()
const clock=()=>window.performance.now()
function pauseEngagement(){if(engagementStarted!==null){engagementMilliseconds+=Math.max(0,clock()-engagementStarted);engagementStarted=null}}
function resumeEngagement(){
 if(preference?.analytics==='granted'&&page&&frame&&document.visibilityState==='visible'&&document.hasFocus()){
  if(engagementStarted===null)engagementStarted=clock()
  // Flush GA4's standard engagement event while the consenting page is alive;
  // child-frame teardown during native navigation must not lose the duration.
  if(engagementTimer===null)engagementTimer=window.setInterval(()=>{if(engagementStarted!==null)flushEngagement()},10000)
 }
}
function flushEngagement(){
 pauseEngagement();const elapsed=Math.round(engagementMilliseconds);engagementMilliseconds=0
 if(elapsed>0&&preference?.analytics==='granted'&&page){try{frame?.contentWindow.seedtradeAnalytics?.engage(elapsed)}catch{}}
 resumeEngagement()
}

export function parseConsent(raw,now=Date.now()){
 try{const p=JSON.parse(raw);return p?.version===consentConfig.version&&p.analytics==='granted'&&Number.isFinite(p.recordedAt)&&p.recordedAt<=now&&Number.isFinite(p.expiresAt)&&p.expiresAt===p.recordedAt+CONSENT_DAYS*DAY&&p.expiresAt>now?p:null}catch{return null}
}
export function parseSessionRejection(raw,now=Date.now()){
 try{const p=JSON.parse(raw);return p?.version===consentConfig.version&&p.analytics==='denied'&&Number.isFinite(p.recordedAt)&&p.recordedAt<=now?p:null}catch{return null}
}
function readPreference(){
 try{const cookie=document.cookie.split(';').map(s=>s.trim()).find(s=>s.startsWith(REJECTION_COOKIE+'='));const denial=cookie?parseSessionRejection(decodeURIComponent(cookie.slice(REJECTION_COOKIE.length+1))):null;if(denial)return denial}catch{}
 try{return parseConsent(window.localStorage.getItem(CONSENT_KEY))}catch{return null}
}
function setRejectionCookie(value){
 const duration=value?(consentConfig.rejectionPersistence==='session'?'':`; Max-Age=${consentConfig.rejectionDays*86400}`):'; Max-Age=0'
 document.cookie=`${REJECTION_COOKIE}=${value?encodeURIComponent(JSON.stringify(value)):''}; Path=/; SameSite=Lax; Secure${duration}`
}
export function publicAnalyticsPage(path,language='en',knownPublic=false,referrer=''){
 if(!knownPublic||typeof path!=='string')return null
 path=path.replace(/\/$/,'')||'/'
 const names={'/':'Homepage','/market':'Market Intelligence','/trade-pulse':'Trade Pulse','/weather-evidence':'Weather and Seed Risk','/production-intelligence':'Seed Production','/news':'News','/insights':'Industry Insights and Events','/events':'Events','/methodology':'Methodology','/about':'About','/privacy':'Privacy Notice','/terms':'B2B Terms','/confidentiality':'Commercial Confidentiality','/disclaimer':'Market Disclaimer','/buying-requests':'Marketplace','/b2b/register':'Member Registration'}
 let title=names[path]
 if(!title&&/^\/(?:news|insights|buying-requests|market)\/(?:[a-z0-9-]+\/)*[a-z0-9-]+$/.test(path))title=path.startsWith('/news/')?'News article':path.startsWith('/insights/')?'Industry insight':path.startsWith('/buying-requests/')?'Public Marketplace listing':'Market Intelligence'
 if(!title)return null
 let safeReferrer='';try{const u=new URL(referrer);if(['http:','https:'].includes(u.protocol))safeReferrer=u.origin+'/'}catch{}
 return{page_location:'https://seedtrade.eu'+path,page_title:title+' | SEEDTRADE.EU',page_referrer:safeReferrer,language:['en','de','fr','es','it'].includes(language.toLowerCase())?language.toLowerCase():'en'}
}
export function getConsent(){return preference}
export function subscribeConsent(callback){listeners.add(callback);return()=>listeners.delete(callback)}
function notify(){for(const callback of listeners)callback(preference)}
export function removeAnalyticsCookies(doc=globalThis.document,location=globalThis.location){
 if(!doc||!location)return
 const names=doc.cookie.split(';').map(v=>v.trim().split('=')[0]).filter(n=>/^_ga(?:_|$)|^_gid$|^_gat(?:_|$)/.test(n))
 const host=location.hostname,parts=host.split('.'),domains=['',host,'.'+host]
 for(let i=1;i<parts.length-1;i++)domains.push(parts.slice(i).join('.'),'.'+parts.slice(i).join('.'))
 const paths=new Set(['/']);let current='';for(const part of location.pathname.split('/').filter(Boolean)){current+='/'+part;paths.add(current);paths.add(current+'/')}
 for(const name of names)for(const domain of domains)for(const path of paths)doc.cookie=`${name}=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=${path}; SameSite=Lax; Secure${domain?'; Domain='+domain:''}`
}
function stop(clearCookies=false){
 engagementStarted=null;engagementMilliseconds=0
 if(engagementTimer!==null){window.clearInterval(engagementTimer);engagementTimer=null}
 generation++;lastPage=null
 if(frame){try{frame.contentWindow.seedtradeAnalytics?.stop()}catch{}frame.remove();frame=null}
 if(clearCookies)removeAnalyticsCookies()
}
function synchronize(){
 if(preference?.analytics!=='granted'){stop(true);return false}
 if(!page){stop();return false}
 if(frame){if(frame.contentWindow?.seedtradeAnalytics&&lastPage!==page.page_location){frame.contentWindow.seedtradeAnalytics.page(page);lastPage=page.page_location}return true}
 const epoch=++generation,element=document.createElement('iframe');frame=element
 element.id='seedtrade-analytics-runtime';element.title='Optional analytics';element.setAttribute('aria-hidden','true');element.tabIndex=-1;element.referrerPolicy='no-referrer'
 element.setAttribute('sandbox','allow-scripts allow-same-origin');element.style.cssText='position:absolute;left:-9999px;width:1px;height:1px;border:0;pointer-events:none'
 element.onload=()=>{if(epoch!==generation||element!==frame||preference?.analytics!=='granted'||!page)return;const runtime=element.contentWindow.seedtradeAnalytics;if(runtime){runtime.start(page);lastPage=page.page_location;resumeEngagement()}}
 element.src='/analytics-runtime.html';document.body.appendChild(element);return true
}
export function initializeConsent(){
 if(initialized||typeof window==='undefined')return
 initialized=true;preference=readPreference()
 window.addEventListener('storage',event=>{if(event.key!==CONSENT_KEY&&event.key!==null)return;preference=readPreference();synchronize();notify()})
 // A preference expires while a tab is open as well as on the next visit.
 window.setInterval(()=>{if(preference?.analytics==='granted'&&!parseConsent(JSON.stringify(preference))){preference=readPreference();stop(true);notify()}},60000)
 window.addEventListener('focus',()=>{pauseEngagement();resumeEngagement()})
 window.addEventListener('blur',flushEngagement)
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushEngagement();else resumeEngagement()})
 window.addEventListener('pagehide',()=>{flushEngagement();try{frame?.contentWindow.seedtradeAnalytics?.flush()}catch{}})
 synchronize();notify()
}
export function setAnalyticsPage(path,language,knownPublic){
 initializeConsent();const next=publicAnalyticsPage(path,language,knownPublic,typeof document==='undefined'?'':document.referrer);if(page?.page_location!==next?.page_location)flushEngagement();page=next;return synchronize()
}
export function saveConsent(analytics){
 if(!['granted','denied'].includes(analytics))return false
 initializeConsent();const now=Date.now();preference={version:consentConfig.version,analytics,recordedAt:now,...(analytics==='granted'?{expiresAt:now+CONSENT_DAYS*DAY}:{})}
 if(analytics==='denied'){
  // Session cookie is shared by ordinary same-site tabs, without a persistent rejection record.
  setRejectionCookie(preference);try{window.localStorage.removeItem(CONSENT_KEY)}catch{}
 }else{
  setRejectionCookie(null);try{window.localStorage.setItem(CONSENT_KEY,JSON.stringify(preference))}catch{/* Explicit current-page consent remains effective when storage is unavailable. */}
 }
 synchronize();notify();return true
}
export function loadGTM(){initializeConsent();return synchronize()}
// Historical editorial/custom hooks stay inert; only standard GA4 page/session/engagement measurements are enabled.
export function track(){return false}
