import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gate,flatten,validateLock,newlySevere} from '../scripts/dependency_security.mjs';

const f={package:'synthetic-package',advisory:'GHSA-fixture-only',severity:'high',versions:['1.0.0'],scope:'production'};
test('new high/critical production findings block; unchanged high and moderate/dev findings do not',()=>{
 assert.throws(()=>gate({production:{findings:[f]}},{production:{findings:[]}}),/NEW_HIGH_CRITICAL/);
 assert.deepEqual(gate({production:{findings:[f]}},{production:{findings:[f]}}),[]);
 assert.deepEqual(gate({production:{findings:[{...f,severity:'moderate'}]},full:{findings:[f]}},{production:{findings:[]}}),[]);
 assert.equal(newlySevere([{...f,severity:'critical'}],[f]).length,1);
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
