import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {execFileSync} from 'node:child_process';
import {validateTopNewsCardImages} from '../scripts/validate_news_presentation.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),presentation=read('src/data/news_presentation.json'),cards=presentation.top_news_photographs,visuals=read('src/data/news_visuals.json'),base='d02ef93ab3e0fe774838c65b5c41f51f597cbb53';
test('all original news, translations, photographs, rights, archives and Insights remain byte-identical',()=>{
 for(const p of ['src/generated/news.json','src/data/news_visuals.json','src/data/news_sources.json','src/data/news_publication_receipts.json','docs/news-photography-v1/LICENSE_EVIDENCE.json','src/generated/insights.json','src/PartnerInsights.jsx','src/PartnerInsights.css','src/data/partner_visuals.json','src/data/partner_audience.json','src/data/events_calendar.json','src/legal/analyticsPolicy.mjs','public/sitemap.xml'])assert.deepEqual(fs.readFileSync(p),execFileSync('git',['show',base+':'+p]),p)
 const old=JSON.parse(execFileSync('git',['show',base+':src/data/news_presentation.json']));assert.deepEqual(Object.fromEntries(Object.entries(presentation).filter(([key])=>key!=='top_news_photographs')),old)
 for(const [slug,v] of Object.entries(visuals)){if(!cards[slug])continue;for(const p of [v.original_local_path,'public'+v.src])assert.deepEqual(fs.readFileSync(p),execFileSync('git',['show',base+':'+p],{maxBuffer:32*1024*1024}),p)}
})
test('four presentation mappings preserve approved originals and twelve bounded licensed responsive assets',()=>{assert.equal(validateTopNewsCardImages(),4);assert.equal(Object.values(cards).flatMap(v=>v.variants).length,12)})
test('photo substitution, licence changes, invalid focal points, unsafe asset paths and altered hashes fail closed',()=>{
 const slug=Object.keys(cards)[0];for(const mutate of [v=>v.original_sha256='0'.repeat(64),v=>v.licence='Unverified',v=>v.source_focal_point.x=2,v=>v.variants[0].src='/editorial/../../secret.webp',v=>v.variants[0].sha256='0'.repeat(64)]){const changed=structuredClone(cards);mutate(changed[slug]);assert.throws(()=>validateTopNewsCardImages(changed,visuals))}
})
