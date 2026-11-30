// Read-only npm security checks. Never installs, upgrades or edits dependencies.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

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
export function scan(root,{inventory=false}={}) {
 const {lock,lockSha256}=validateLock(root),results={};
 if(inventory){
  const {data,status}=npm(['ls','--all','--omit=dev','--json'],root);
  if(status!==0||data.problems?.length)throw Error('INSTALLED_INVENTORY_INVALID');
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
 return {format:'seedtrade-dependency-security-v1',status:'SCANNED',checkedUTC:new Date().toISOString(),lockSha256,inventoryVerified:inventory,...results};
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
  const report=scan(root,{inventory:mode==='gate'||mode==='runtime'});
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
