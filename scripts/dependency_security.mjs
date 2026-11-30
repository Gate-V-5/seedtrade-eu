// Read-only npm security checks. Never installs, upgrades or edits dependencies.
import {readFileSync,writeFileSync,mkdirSync,readdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

export const ranks={info:0,low:1,moderate:2,high:3,critical:4};
const sha=data=>createHash('sha256').update(data).digest('hex');
export function validateLock(root) {
 const manifest=JSON.parse(readFileSync(resolve(root,'package.json'))),raw=readFileSync(resolve(root,'package-lock.json'));
 const lock=JSON.parse(raw);if(lock.lockfileVersion!==3||!lock.packages?.[''])throw Error('LOCKFILE_V3_REQUIRED');
 for(const field of ['dependencies','devDependencies','optionalDependencies']){
  const a=manifest[field]??{},b=lock.packages[''][field]??{};
  if(JSON.stringify(Object.entries(a).sort())!==JSON.stringify(Object.entries(b).sort()))throw Error('MANIFEST_LOCK_MISMATCH');
 }
 for(const [path,row] of Object.entries(lock.packages))if(path&&!row.link&&(!row.version||!row.integrity?.startsWith('sha512-')))throw Error('LOCK_INTEGRITY_MISSING:'+path);
 return {lock,lockSha256:sha(raw.toString().replace(/\r\n/g,'\n'))};
}
export function flatten(audit,lock,scope) {
 const findings=[];
 for(const [name,v] of Object.entries(audit.vulnerabilities))for(const via of v.via.filter(x=>typeof x==='object')){
  const versions=[...new Set((v.nodes??[]).map(p=>lock.packages[p]?.version).filter(Boolean))];
  findings.push({package:name,versions,advisory:via.url?.split('/').pop()??String(via.source),url:via.url,severity:via.severity,range:via.range,
   patched:typeof v.fixAvailable==='object'?v.fixAvailable.version:v.fixAvailable?'Available; resolve outside affected range':null,scope});
 }
 return findings.sort((a,b)=>(a.package+a.advisory).localeCompare(b.package+b.advisory));
}
export function newlySevere(current,baseline=[]) {
 return current.filter(f=>(ranks[f.severity]??0)>=3&&!baseline.some(b=>b.package===f.package&&b.advisory===f.advisory&&(ranks[b.severity]??0)>=(ranks[f.severity]??0)));
}
function npm(args,root) {
 const cli=process.env.npm_execpath||process.env.SEEDTRADE_NPM_CLI;
 const command=cli?process.execPath:process.platform==='win32'?'npm.cmd':'npm';
 const result=spawnSync(command,cli?[cli,...args]:args,{cwd:root,encoding:'utf8',timeout:90000,maxBuffer:8*1024*1024,shell:!cli&&process.platform==='win32',env:{...process.env,npm_config_update_notifier:'false'}});
 if(result.error)throw Error('NPM_SCANNER_EXECUTION_FAILED');
 let data;try{data=JSON.parse(result.stdout)}catch{throw Error('NPM_SCANNER_INVALID_RESPONSE')}
 return {data,status:result.status};
}
export function scan(root,{inventory=false,packaged=false}={}) {
 const {lock,lockSha256}=validateLock(root),results={};
 let inventoryWarnings=[];
 if(inventory){
  const {data,status}=npm(['ls','--all','--omit=dev','--json'],root);
  inventoryWarnings=data.problems??[];
  if((status!==0||inventoryWarnings.length)&&!packaged)throw Error('INSTALLED_INVENTORY_INVALID');
  if(packaged&&status!==0&&data.error?.code!=='ELSPROBLEMS')throw Error('INSTALLED_INVENTORY_INVALID');
  // Compare every installed package with the sealed lock, including build/dev packages.
  for(const [path,row]of Object.entries(lock.packages))if(path){
   let installed;try{installed=JSON.parse(readFileSync(resolve(root,path,'package.json')))}catch(e){if(e.code==='ENOENT')continue;throw e}
   if(installed.version!==row.version)throw Error('INSTALLED_LOCK_VERSION_MISMATCH:'+path);
  }
 }
 for(const scope of ['full','production']){
  const {data,status}=npm(['audit','--json',...(scope==='production'?['--omit=dev']:[])],root);
  if(![0,1].includes(status)||data.error||!data.metadata?.vulnerabilities||!data.vulnerabilities||data.auditReportVersion!==2)throw Error('ADVISORY_SERVICE_UNAVAILABLE');
  results[scope]={counts:data.metadata.vulnerabilities,findings:flatten(data,lock,scope)};
 }
 return {format:'seedtrade-dependency-security-v1',status:'SCANNED',checkedUTC:new Date().toISOString(),lockSha256,inventoryVerified:inventory&&!inventoryWarnings.length,inventoryWarnings,...results};
}
export function installedPackages(root){
 const rows=[];
 function visit(directory){
  if(!existsSync(directory))return;
  for(const entry of readdirSync(directory,{withFileTypes:true})){
   if(entry.name.startsWith('.')||!entry.isDirectory())continue;
   const path=resolve(directory,entry.name);
   if(entry.name.startsWith('@')){visit(path);continue}
   const p=JSON.parse(readFileSync(resolve(path,'package.json')));
   if(!p.name||!p.version)throw Error('INSTALLED_PACKAGE_IDENTITY_MISSING');
   rows.push({path,name:p.name,version:p.version});visit(resolve(path,'node_modules'));
  }
 }
 visit(resolve(root,'node_modules'));return rows;
}
export async function scanPackaged(root){
 const report=scan(root,{inventory:true,packaged:true}),rows=installedPackages(root),payload={};
 for(const p of rows){payload[p.name]??=[];if(!payload[p.name].includes(p.version))payload[p.name].push(p.version)}
 // The existing API artifact retains a type-only peer omission and a legacy
 // package. Audit every actually installed version, including nested packages,
 // through npm's documented bulk endpoint rather than treating its old lock as
 // a complete inventory. No files in the release are modified.
 const response=await fetch('https://registry.npmjs.org/-/npm/v1/security/advisories/bulk',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error('INSTALLED_ADVISORY_SERVICE_UNAVAILABLE');
 const advisories=await response.json();if(!advisories||Array.isArray(advisories)||typeof advisories!=='object'||advisories.error)throw Error('INSTALLED_ADVISORY_INVALID_RESPONSE');
 const cli=process.env.npm_execpath||process.env.SEEDTRADE_NPM_CLI;if(!cli)throw Error('NPM_CLI_REQUIRED');
 const semver=createRequire(resolve(cli))('semver'),findings=[];
 for(const [name,list]of Object.entries(advisories)){
  if(!Array.isArray(list))throw Error('INSTALLED_ADVISORY_INVALID_RESPONSE');
  for(const a of list){
   if(!Object.hasOwn(ranks,a.severity)||typeof a.vulnerable_versions!=='string'||typeof a.url!=='string')throw Error('INSTALLED_ADVISORY_INVALID_RESPONSE');
   const versions=(payload[name]??[]).filter(v=>semver.satisfies(v,a.vulnerable_versions));if(!versions.length)continue;
   findings.push({package:name,versions,advisory:a.url.split('/').pop(),url:a.url,severity:a.severity,range:a.vulnerable_versions,patched:null,scope:'installed'});
  }
 }
 report.installed={inventory:rows.map(({name,version})=>({name,version})),findings,counts:counts(findings)};
 for(const scope of ['full','production']){
  const merged=new Map(report[scope].findings.map(f=>[f.package+'|'+f.advisory,f]));
  for(const f of findings){const key=f.package+'|'+f.advisory,old=merged.get(key);merged.set(key,{...f,scope,patched:old?.patched??null,versions:[...new Set([...f.versions,...(old?.versions??[])])]})}
  report[scope].findings=[...merged.values()];report[scope].counts=counts(report[scope].findings);
 }
 report.installedInventoryAudited=true;return report;
}
function counts(findings){
 const packages=new Map();for(const f of findings)if(!packages.has(f.package)||ranks[f.severity]>ranks[packages.get(f.package)])packages.set(f.package,f.severity);
 const counts={info:0,low:0,moderate:0,high:0,critical:0,total:packages.size};for(const severity of packages.values())counts[severity]++;return counts;
}
export function gate(report,baseline){
 const introduced=newlySevere(report.production.findings,baseline.production?.findings);
 if(introduced.length)throw Error('NEW_HIGH_CRITICAL_PRODUCTION:'+introduced.map(f=>f.package+'/'+f.advisory).join(','));
 return introduced;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const mode=process.argv[2]??'scan',root=resolve(process.argv[3]??'.');
 const baselinePath=resolve(root,'config/dependency-security-baseline.json');
 let baseline;try{baseline=JSON.parse(readFileSync(baselinePath))}catch{}
 try{
  const report=mode==='runtime'?await scanPackaged(root):scan(root,{inventory:mode==='gate'});
  if(mode==='gate'){
   if(!baseline)throw Error('SECURITY_BASELINE_REQUIRED');
   gate(report,baseline);
  }
  if(process.argv[4]){const path=resolve(process.argv[4]);mkdirSync(dirname(path),{recursive:true});writeFileSync(path,JSON.stringify(report,null,2)+'\n')}
  console.log(JSON.stringify(report));
 }catch(error){
  // Bounded outage fallback only for the identical lock and a recent clean scan.
  const temporary=['ADVISORY_SERVICE_UNAVAILABLE','NPM_SCANNER_INVALID_RESPONSE','NPM_SCANNER_EXECUTION_FAILED'].includes(error.message);
  let match=false;try{match=validateLock(root).lockSha256===baseline?.lockSha256}catch{}
  const age=Date.now()-Date.parse(baseline?.checkedUTC);
  if(mode==='gate'&&temporary&&match&&age>=0&&age<72*3600000&&baseline?.status==='SCANNED'&&baseline?.production?.counts?.high===0&&baseline?.production?.counts?.critical===0){
   console.error('SECURITY_SCAN_UNAVAILABLE: using verified identical-lock evidence under 72h; no fresh clean result claimed.');
  }else{console.error('SECURITY_CHECK_FAILED:'+error.message);process.exitCode=1}
 }
}
