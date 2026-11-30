import test from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,mkdirSync,copyFileSync,writeFileSync,readFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {spawnSync} from 'node:child_process';
test('dependency identity stays identical without history, with shallow metadata and after unrelated releases; changed locks require review',()=>{
 const root=mkdtempSync(join(tmpdir(),'seedtrade-identity-'));
 try{
  for(const dir of ['scripts','config'])mkdirSync(join(root,dir));
  for(const file of ['package.json','package-lock.json','scripts/dependency_security.mjs','scripts/dependency_security_release.mjs','config/dependency-security-source.json'])copyFileSync(new URL('../'+file,import.meta.url),join(root,file));
  const run=()=>spawnSync(process.execPath,['scripts/dependency_security_release.mjs'],{cwd:root,encoding:'utf8'});
  let result=run();assert.equal(result.status,0,result.stderr);const first=readFileSync(join(root,'dist/data/dependency-security-release.json'),'utf8');
  mkdirSync(join(root,'.git'));writeFileSync(join(root,'.git','shallow'),'f'.repeat(40));result=run();assert.equal(result.status,0,result.stderr);assert.equal(readFileSync(join(root,'dist/data/dependency-security-release.json'),'utf8'),first);
  writeFileSync(join(root,'config/dependency-security-source.json'),JSON.stringify({revision:'0'.repeat(40),lockSha256:'0'.repeat(64)}));result=run();assert.notEqual(result.status,0);assert.match(result.stderr,/DEPENDENCY_SOURCE_REVIEW_REQUIRED/);
 }finally{rmSync(root,{recursive:true,force:true})}
});
