// Public authoritative advisories. Never installs packages or reads credentials.
import {readFileSync,writeFileSync,mkdirSync,renameSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
const ranks={info:0,low:1,moderate:2,high:3,critical:4};
let semver;
export function versionTools(){
 if(semver)return semver;
 const cli=process.env.npm_execpath||process.env.SEEDTRADE_NPM_CLI;
 if(cli)return semver=createRequire(resolve(cli))('semver');
 for(const p of [join(dirname(process.execPath),'node_modules/npm/package.json'),join(dirname(process.execPath),'../lib/node_modules/npm/package.json')])try{return semver=createRequire(p)('semver')}catch{}
 const q=spawnSync(process.platform==='win32'?'npm.cmd':'npm',['prefix','-g'],{encoding:'utf8',shell:process.platform==='win32'});
 if(q.status!==0)throw Error('SEMVER_ENGINE_UNAVAILABLE');
 const prefix=q.stdout.trim();
 for(const p of [join(prefix,'node_modules/npm/package.json'),join(prefix,'lib/node_modules/npm/package.json')])try{return semver=createRequire(p)('semver')}catch{}
 throw Error('SEMVER_ENGINE_UNAVAILABLE');
}
export function advisoryRange(raw){
 if(typeof raw!=='string'||!raw.trim())throw Error('ADVISORY_RANGE_MISSING');
 // Maintainer GHSA uses commas between separate release branches. A comma
 // between a lone lower bound and an upper bound is instead conjunction.
 let result='';for(const part of raw.split(',')){
  const s=part.trim();if(!s)throw Error('ADVISORY_RANGE_INVALID');
  result+=result?(/^</.test(s)&&/^>=?\s*\S+$/.test(result.split(' || ').at(-1))?' ':' || ')+s:s;
 }
 if(!versionTools().validRange(result))throw Error('ADVISORY_RANGE_INVALID:'+raw);
 return result;
}
export function mergeFindings(...lists){
 const map=new Map();for(const f of lists.flat()){
  const key=f.package+'|'+f.advisory,old=map.get(key);
  map.set(key,{...old,...f,severity:old&&ranks[old.severity]>ranks[f.severity]?old.severity:f.severity,patched:f.patched??old?.patched??null,versions:[...new Set([...(old?.versions??[]),...f.versions])].sort(),sources:[...new Set([...(old?.sources??[]),...(f.sources??['npm'])])].sort()});
 }return [...map.values()].sort((a,b)=>(a.package+a.advisory).localeCompare(b.package+b.advisory));
}
export function findingCounts(findings){
 const packages=new Map();for(const f of findings)if(!packages.has(f.package)||ranks[f.severity]>ranks[packages.get(f.package)])packages.set(f.package,f.severity);
 const counts={info:0,low:0,moderate:0,high:0,critical:0,total:packages.size};for(const severity of packages.values())counts[severity]++;return counts;
}
export function matchAdvisories(rows,advisories){
 const found=[];for(const a of advisories){
  if(a.withdrawn_at||a.state&&a.state!=='published')continue;
  if(typeof a.ghsa_id!=='string'||!Array.isArray(a.vulnerabilities))throw Error('ADVISORY_RESPONSE_INVALID');
  for(const v of a.vulnerabilities){
   if(v.package?.ecosystem!=='npm')continue;
   const candidates=rows.filter(r=>r.name===v.package.name);if(!candidates.length)continue;
   const severity=a.severity==='medium'?'moderate':a.severity;if(!Object.hasOwn(ranks,severity))throw Error('ADVISORY_SEVERITY_INVALID');
   const range=advisoryRange(v.vulnerable_version_range);
   for(const scope of ['full','production']){
    const versions=[...new Set(candidates.filter(r=>(scope==='full'||!r.dev)&&versionTools().satisfies(r.version,range)).map(r=>r.version))];if(!versions.length)continue;
    found.push({package:v.package.name,versions,advisory:a.ghsa_id,url:a.html_url,severity,range:v.vulnerable_version_range,patched:v.patched_versions??v.first_patched_version??null,scope,sources:['github-authoritative']});
   }
  }
 }return {full:mergeFindings(found.filter(f=>f.scope==='full')),production:mergeFindings(found.filter(f=>f.scope==='production'))};
}
export function githubRepository(value){
 const url=typeof value==='string'?value:value?.url;
 const match=url?.match(/(?:github\.com[/:])([\w.-]+\/[\w.-]+)/i);return match?match[1].replace(/\.git$/,''):null;
}
export function publicSource({fetcher=fetch,cacheDir=process.env.SEEDTRADE_ADVISORY_CACHE||join(tmpdir(),'seedtrade-advisory-cache-v1-'+(process.getuid?.()??'operator')),now=()=>Date.now()}={}){
 const memo=new Map();
 return async function get(url){
  if(!/^https:\/\/(api\.github\.com|github\.com|registry\.npmjs\.org)\//.test(url))throw Error('ADVISORY_SOURCE_NOT_ALLOWED');
  if(memo.has(url))return memo.get(url);
  const operation=(async()=>{
   const key=createHash('sha256').update(url).digest('hex'),file=join(cacheDir,key+'.json');
   try{const c=JSON.parse(readFileSync(file));if(c.url===url&&Number.isFinite(c.fetchedAt)&&now()-c.fetchedAt>=0&&now()-c.fetchedAt<3600000&&c.data!==undefined)return {...c,cached:true}}catch{}
   let response;try{response=await fetcher(url,{headers:{Accept:new URL(url).hostname==='github.com'?'text/html':'application/json','User-Agent':'Seedtrade-Security-Maintenance'},signal:AbortSignal.timeout(20000),redirect:'follow'})}catch(error){throw Error('SUPPLEMENTARY_SOURCE_REQUEST_FAILED:'+url+':'+(error.cause?.code||error.cause?.message||error.name))}
   if(response.url&&new URL(response.url).hostname!==new URL(url).hostname)throw Error('ADVISORY_REDIRECT_ORIGIN_INVALID');
   if(!response.ok){const error=Error('SUPPLEMENTARY_SOURCE_HTTP_'+response.status+':'+url);error.rateLimited=response.status===429||response.status===403&&response.headers?.get('x-ratelimit-remaining')==='0';throw error;}
   let data;try{data=new URL(url).hostname==='github.com'?{html:await response.text()}:await response.json()}catch{throw Error('SUPPLEMENTARY_SOURCE_INVALID_RESPONSE')}
   const result={url,fetchedAt:now(),data,next:response.headers.get('link')?.match(/<([^>]+)>; rel="next"/)?.[1]??null};
   // Cache only successful requests. Cache age is reported and never extended
   // on a failed refresh. No stale fallback may turn a failed scan into clean.
   mkdirSync(cacheDir,{recursive:true});const temp=file+'.'+process.pid+'.tmp';writeFileSync(temp,JSON.stringify(result),{mode:0o600});renameSync(temp,file);return {...result,cached:false};
  })();memo.set(url,operation);return operation;
 };
}
function htmlText(raw){return raw.replace(/<[^>]*>/g,' ').replace(/&#(x[\da-f]+|\d+);/gi,(_,n)=>String.fromCodePoint(n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):Number(n))).replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&').replaceAll('&quot;','"').replace(/\s+/g,' ').trim();}
export function parseMaintainerHtml(html,url){
 if(typeof html!=='string'||!html.includes('</html>'))throw Error('ADVISORY_HTML_INCOMPLETE');
 const id=new URL(url).pathname.split('/').at(-1);if(!/^GHSA-[a-z0-9-]+$/i.test(id))throw Error('ADVISORY_HTML_ID_INVALID');
 if(!html.includes(id))throw Error('ADVISORY_HTML_ID_MISMATCH');
 if(/This advisory has been withdrawn/i.test(htmlText(html)))return {ghsa_id:id,withdrawn_at:'withdrawn'};
 const severity=html.match(/title="Severity: (low|moderate|medium|high|critical)"/i)?.[1]?.toLowerCase();if(!severity)throw Error('ADVISORY_HTML_SEVERITY_MISSING');
 const sections=html.split(/<h2\b[^>]*>Package<\/h2>/i).slice(1);if(!sections.length)throw Error('ADVISORY_HTML_PACKAGES_MISSING');
 const vulnerabilities=[];
 for(const section of sections){
  const body=section.split(/<h2\b[^>]*>Description<\/h2>/i)[0];
  const name=body.match(/<span\b[^>]*class="[^"]*f4 color-fg-default text-bold[^"]*"[^>]*>([^<]+)<\/span>/i)?.[1];
  const range=body.match(/>Affected versions<\/h2>\s*<div\b[^>]*>([\s\S]*?)<\/div>/i)?.[1];
  const patch=body.match(/>Patched versions<\/h2>\s*<div\b[^>]*>([\s\S]*?)<\/div>/i)?.[1];
  if(!name||!range||!patch)throw Error('ADVISORY_HTML_FIELDS_MISSING');
  const npm=body.slice(0,body.indexOf('Affected versions')).includes('ecosystem%3Anpm');
  vulnerabilities.push({package:{ecosystem:npm?'npm':'other',name:htmlText(name)},vulnerable_version_range:htmlText(range),patched_versions:htmlText(patch)});
 }
 return {ghsa_id:id,severity,state:'published',html_url:url,vulnerabilities};
}
export function parseMaintainerList(html,url){
 if(typeof html!=='string'||!html.includes('</html>')||!html.includes('paginate-container'))throw Error('ADVISORY_LIST_HTML_INCOMPLETE');
 const links=[...new Set([...html.matchAll(/href="(\/[^"?#]+\/security\/advisories\/GHSA-[a-z0-9-]+)"/gi)].map(m=>'https://github.com'+m[1]))];
 if(!links.length&&!htmlText(html).includes("There aren't any published security advisories"))throw Error('ADVISORY_LIST_EMPTY_NOT_CONFIRMED');
 const pagination=html.slice(html.indexOf('paginate-container')).split('</div>')[0];
 const next=pagination.match(/<a\b[^>]*href="([^"]+)"[^>]*>\s*Next\s*<\/a>/i)?.[1]??pagination.match(/<a\b[^>]*class="[^"]*next_page[^"]*"[^>]*href="([^"]+)"/i)?.[1];
 // Fail if enabled pagination cannot be understood; never silently truncate.
 if(!next&&/<a\b[^>]*(?:rel="next"|class="[^"]*next_page)/i.test(pagination))throw Error('ADVISORY_HTML_PAGINATION_UNSUPPORTED');
 return {links,next:next?new URL(next.replaceAll('&amp;','&'),url).href:null};
}
export async function supplementaryScan(rows,{get=publicSource()}={}){
 const unique=[...new Map(rows.map(r=>[r.name+'@'+r.version,r])).values()];
 for(const r of unique)if(!r.name||!versionTools().valid(r.version))throw Error('RESOLVED_PACKAGE_IDENTITY_INVALID');
 const repositories=new Set(),globalPackages=[],coverage=[],responses=[];
 // Bound request concurrency and share repository requests across transitive
 // packages, platforms, scopes and environments using the successful cache.
 let cursor=0;
 await Promise.all(Array.from({length:Math.min(4,unique.length)},async()=>{while(cursor<unique.length){
  const r=unique[cursor++],m=await get('https://registry.npmjs.org/'+encodeURIComponent(r.name)+'/'+encodeURIComponent(r.version));responses.push(m);
  if(m.data.name!==r.name||m.data.version!==r.version)throw Error('REGISTRY_PACKAGE_IDENTITY_MISMATCH');
  const repo=githubRepository(m.data.repository);if(repo)repositories.add(repo);else globalPackages.push(r);
  coverage.push({package:r.name,version:r.version,repository:repo,source:repo?'github-maintainer':'github-global'});
 }}));
 const advisories=[],fallbacks=[];
 async function pages(url){
  let count=0;while(url){if(++count>20)throw Error('ADVISORY_PAGINATION_LIMIT');const r=await get(url);responses.push(r);if(!Array.isArray(r.data))throw Error('ADVISORY_RESPONSE_INVALID');advisories.push(...r.data);url=r.next;}
 }
 // Sequential GitHub requests stay within public API concurrency limits.
 for(const repo of [...repositories].sort()){
  try{await pages('https://api.github.com/repos/'+repo+'/security-advisories?per_page=100')}
  catch(error){
   if(!error.rateLimited)throw error;
   let url='https://github.com/'+repo+'/security/advisories',page=0;const links=new Set();
   while(url){if(++page>20)throw Error('ADVISORY_PAGINATION_LIMIT');const response=await get(url);responses.push(response);const parsed=parseMaintainerList(response.data.html,url);parsed.links.forEach(x=>links.add(x));url=parsed.next;}
   for(const link of links){const response=await get(link);responses.push(response);advisories.push(parseMaintainerHtml(response.data.html,link));}
   fallbacks.push({repository:repo,reason:'PUBLIC_API_RATE_LIMIT',replacement:'AUTHORITATIVE_GITHUB_MAINTAINER_HTML',advisories:links.size});
  }
 }
 for(const r of globalPackages)await pages('https://api.github.com/advisories?ecosystem=npm&affects='+encodeURIComponent(r.name+'@'+r.version)+'&per_page=100');
 const matched=matchAdvisories(rows,advisories);
 return {status:'SCANNED',checkedUTC:new Date().toISOString(),oldestSourceUTC:new Date(Math.min(...responses.map(r=>r.fetchedAt))).toISOString(),cacheMaxAgeSeconds:3600,publicAccess:true,packagesChecked:unique.length,repositoriesChecked:repositories.size,advisoriesRetrieved:advisories.length,coverage,fallbacks,...matched};
}
