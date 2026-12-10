import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {matchAdvisories,mergeFindings,publicSource,supplementaryScan,advisoryRange,versionTools,parseMaintainerHtml,parseMaintainerList} from '../scripts/supplementary_advisories.mjs';
const advisory=(name,id,range,severity='high')=>({ghsa_id:id,severity,state:'published',html_url:'https://github.com/'+id,vulnerabilities:[{package:{ecosystem:'npm',name},vulnerable_version_range:range,patched_versions:'fixed'}]});
test('known ws branches and both Nodemailer advisories match actual versions and patched boundaries',()=>{
 const ws='>= 5.0.0 < 5.2.9, >= 6.0.0 < 6.2.8, >= 7.0.0 < 7.5.15, >= 8.0.0 < 8.23.2';
 for(const [version,expected]of [['5.2.8',1],['5.2.9',0],['6.2.7',1],['6.2.8',0],['7.5.14',1],['7.5.15',0],['8.23.0',1],['8.23.1',1],['8.23.2',0],['9.0.0',0]])assert.equal(matchAdvisories([{name:'ws',version}], [advisory('ws','GHSA-w7p6-25gg-jppr',ws)]).full.length,expected,version);
 const mail=[advisory('nodemailer','GHSA-qmf5-h269-h7pm','<= 10.6.4','medium'),advisory('nodemailer','GHSA-w5r8-mmxv-957g','>= 3.0.0, <= 10.6.2','medium')];
 assert.equal(matchAdvisories([{name:'nodemailer',version:'10.3.1'}],mail).full.length,2);assert.equal(matchAdvisories([{name:'nodemailer',version:'10.6.5'}],mail).full.length,0);
 assert.equal(versionTools().satisfies('1.5.0',advisoryRange('>= 1.0.0, < 2.0.0')),true);
 assert.equal(versionTools().satisfies('2.0.0-beta.1',advisoryRange('<2')),false);
 assert.throws(()=>advisoryRange('invalid'),/RANGE_INVALID/);
});
test('transitive dev and production versions remain scoped; duplicate source findings merge',()=>{
 const a=advisory('ws','GHSA-fixture','<8.23.2');const r=matchAdvisories([{name:'ws',version:'8.23.0',dev:true},{name:'ws',version:'7.0.0',dev:false}],[a]);
 assert.deepEqual(r.production[0].versions,['7.0.0']);assert.deepEqual(r.full[0].versions,['7.0.0','8.23.0']);
 const merged=mergeFindings(r.full,[{...r.full[0],sources:['npm']}]);assert.equal(merged.length,1);assert.deepEqual(merged[0].sources,['github-authoritative','npm']);
 assert.equal(matchAdvisories([{name:'ws',version:'8.23.0'}],[{...a,withdrawn_at:'2026-01-01'}]).full.length,0);
});
test('failed sources, malformed payloads and exhausted pagination cannot become clean scans',async()=>{
 const row={name:'ws',version:'8.23.0'};
 await assert.rejects(supplementaryScan([row],{get:async()=>{throw Error('SOURCE_OFFLINE')}}),/SOURCE_OFFLINE/);
 await assert.rejects(supplementaryScan([row],{get:async url=>({fetchedAt:Date.now(),data:url.includes('registry')?{name:'ws',version:'8.23.0',repository:'https://github.com/websockets/ws'}:{}})}),/RESPONSE_INVALID/);
 await assert.rejects(supplementaryScan([row],{get:async url=>({fetchedAt:Date.now(),data:url.includes('registry')?{name:'ws',version:'8.23.0',repository:'https://github.com/websockets/ws'}:[],next:url.includes('registry')?null:url})}),/PAGINATION_LIMIT/);
});
test('successful public cache is bounded; stale refresh and HTTP failures stay errors',async()=>{
 const cacheDir=mkdtempSync(join(tmpdir(),'seedtrade-advisory-test-'));let now=1000,calls=0;
 try{
  const fetcher=async()=>{calls++;return {ok:true,status:200,headers:new Headers(),json:async()=>[]}};
  const opts={cacheDir,now:()=>now,fetcher};const url='https://api.github.com/repos/fixture/repo/security-advisories';
  await publicSource(opts)(url);await publicSource(opts)(url);assert.equal(calls,1);
  now+=3600001;await assert.rejects(publicSource({...opts,fetcher:async()=>{throw Error('offline')}})(url),/REQUEST_FAILED/);
  await assert.rejects(publicSource({...opts,fetcher:async()=>({ok:false,status:403})})(url),/HTTP_403/);
 }finally{rmSync(cacheDir,{recursive:true,force:true})}
});
test('one repository supplies multiple transitive packages and paginated advisories',async()=>{
 const seen=[];const get=async url=>{seen.push(url);return {fetchedAt:Date.now(),data:url.includes('registry')?{name:url.includes('/ws/')?'ws':'fixture',version:'1.0.0',repository:'https://github.com/owner/repo'}:url.includes('page=2')?[advisory('fixture','GHSA-second','<2')]:[advisory('ws','GHSA-first','<2')],next:url.endsWith('security-advisories?per_page=100')?url+'&page=2':null}};
 const r=await supplementaryScan([{name:'ws',version:'1.0.0'},{name:'fixture',version:'1.0.0',dev:true}],{get});assert.equal(r.full.length,2);assert.equal(r.production.length,1);assert.equal(r.repositoriesChecked,1);assert.equal(seen.length,4);
});
test('public maintainer HTML retains exact ranges and proves empty lists or pagination',()=>{
 const html='<html><span title="Severity: high">High</span>GHSA-w7p6-25gg-jppr<h2>Package</h2><span class="f4 color-fg-default text-bold">ws</span><a href="/advisories?query=ecosystem%3Anpm">npm</a><h2>Affected versions</h2><div>&gt;=8 &lt;8.23.2</div><h2>Patched versions</h2><div>8.23.2</div></html>';
 const a=parseMaintainerHtml(html,'https://github.com/websockets/ws/security/advisories/GHSA-w7p6-25gg-jppr');assert.equal(a.vulnerabilities[0].vulnerable_version_range,'>=8 <8.23.2');assert.equal(a.vulnerabilities[0].package.ecosystem,'npm');
 assert.throws(()=>parseMaintainerHtml(html.replace('Patched versions','Unsupported heading'),a.html_url),/FIELDS_MISSING/);
 const empty='<html>There aren&#39;t any published security advisories<div class="paginate-container"></div></html>';assert.deepEqual(parseMaintainerList(empty,'https://github.com/owner/repo/security/advisories').links,[]);
 assert.throws(()=>parseMaintainerList('<html><div class="paginate-container"></div></html>','https://github.com/owner/repo/security/advisories'),/EMPTY_NOT_CONFIRMED/);
 const list='<html><a href="/owner/repo/security/advisories/GHSA-fixture">fixture</a><div class="paginate-container"><a class="next_page" rel="next" href="?page=2">Next</a></div></html>';assert.match(parseMaintainerList(list,'https://github.com/owner/repo/security/advisories').next,/page=2/);
});
test('API rate limit succeeds only after an authoritative HTML fallback completes',async()=>{
 const get=async url=>{
  if(url.includes('registry'))return {fetchedAt:Date.now(),data:{name:'ws',version:'8.23.0',repository:'https://github.com/websockets/ws'}};
  if(url.includes('api.github')){const e=Error('rate');e.rateLimited=true;throw e;}
  return {fetchedAt:Date.now(),data:{html:'<html>There aren&#39;t any published security advisories<div class="paginate-container"></div></html>'}};
 };
 const report=await supplementaryScan([{name:'ws',version:'8.23.0'}],{get});assert.equal(report.fallbacks.length,1);
 await assert.rejects(supplementaryScan([{name:'ws',version:'8.23.0'}],{get:async url=>{if(url.includes('github.com/')&&!url.includes('api.github'))throw Error('HTML_OFFLINE');return get(url)}}),/HTML_OFFLINE/);
});
