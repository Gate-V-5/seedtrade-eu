import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync,mkdirSync,copyFileSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gate,flatten,validateLock,newlySevere,installedPackages} from '../scripts/dependency_security.mjs';

const f={package:'synthetic-package',advisory:'GHSA-fixture-only',severity:'high',versions:['1.0.0'],scope:'production'};
test('new high/critical production findings block; unchanged high and moderate/dev findings do not',()=>{
 assert.throws(()=>gate({production:{findings:[f]}},{production:{findings:[]}}),/NEW_HIGH_CRITICAL/);
 assert.deepEqual(gate({production:{findings:[f]}},{production:{findings:[f]}}),[]);
 assert.deepEqual(gate({production:{findings:[{...f,severity:'moderate'}]},full:{findings:[f]}},{production:{findings:[]}}),[]);
 assert.equal(newlySevere([{...f,severity:'critical'}],[f]).length,1);
});
test('packaged runtime inventory includes nested and unused package versions',()=>{
 const root=mkdtempSync(join(tmpdir(),'seedtrade-installed-'));
 try{
  for(const [path,name,version]of [['node_modules/parent','parent','1.0.0'],['node_modules/parent/node_modules/child','child','2.0.0'],['node_modules/unused','unused','3.0.0']]){
   mkdirSync(join(root,path),{recursive:true});writeFileSync(join(root,path,'package.json'),JSON.stringify({name,version}));
  }
  assert.deepEqual(installedPackages(root).map(p=>p.name+'@'+p.version).sort(),['child@2.0.0','parent@1.0.0','unused@3.0.0']);
 }finally{rmSync(root,{recursive:true,force:true})}
});
test('existing editorial handoff builds work without Git, while changed unreviewed locks fail',()=>{
 const root=mkdtempSync(join(tmpdir(),'seedtrade-handoff-'));
 try{
  for(const dir of ['scripts','config'])mkdirSync(join(root,dir));
  for(const file of ['package.json','package-lock.json','scripts/dependency_security.mjs','scripts/dependency_security_release.mjs','config/dependency-security-source.json'])copyFileSync(new URL('../'+file,import.meta.url),join(root,file));
  let result=spawnSync(process.execPath,['scripts/dependency_security_release.mjs'],{cwd:root,encoding:'utf8'});assert.equal(result.status,0,result.stderr);
  const identity=JSON.parse(readFileSync(join(root,'dist/data/dependency-security-release.json')));assert.equal(identity.lockSha256,validateLock(root).lockSha256);
  writeFileSync(join(root,'config/dependency-security-source.json'),JSON.stringify({revision:'0'.repeat(40),lockSha256:'0'.repeat(64)}));
  result=spawnSync(process.execPath,['scripts/dependency_security_release.mjs'],{cwd:root,encoding:'utf8'});assert.notEqual(result.status,0);assert.match(result.stderr,/NON_GIT_DEPENDENCY_SOURCE_REVIEW_REQUIRED/);
 }finally{rmSync(root,{recursive:true,force:true})}
});
test('npm findings retain advisory, installed version, severity and available patch',()=>{
 const rows=flatten({vulnerabilities:{x:{via:[{url:'https://github.com/advisories/GHSA-fixture-only',severity:'high',range:'<2'}],nodes:['node_modules/x'],fixAvailable:{version:'2.0.0'}}}},{packages:{'node_modules/x':{version:'1.0.0'}}},'full');
 assert.deepEqual(rows[0].versions,['1.0.0']);assert.equal(rows[0].patched,'2.0.0');assert.equal(rows[0].advisory,'GHSA-fixture-only');
});
test('manifest drift and lock integrity gaps fail without claiming a successful scan',()=>{
 const root=mkdtempSync(join(tmpdir(),'seedtrade-security-'));
 try{
  writeFileSync(join(root,'package.json'),JSON.stringify({dependencies:{x:'1'}}));
  writeFileSync(join(root,'package-lock.json'),JSON.stringify({lockfileVersion:3,packages:{'':{dependencies:{x:'2'}}}}));
  assert.throws(()=>validateLock(root),/MANIFEST_LOCK_MISMATCH/);
  writeFileSync(join(root,'package-lock.json'),JSON.stringify({lockfileVersion:3,packages:{'':{dependencies:{x:'1'}},'node_modules/x':{version:'1'}}}));
  assert.throws(()=>validateLock(root),/LOCK_INTEGRITY_MISSING/);
 }finally{rmSync(root,{recursive:true,force:true})}
});
