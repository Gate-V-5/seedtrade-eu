import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {activeInsights,insightState,insightDate,insightDateRange,filterInsightHtml,filterInsightSitemap} from '../shared/insightsLifecycle.mjs';
const articles=JSON.parse(readFileSync(new URL('../src/generated/insights.json',import.meta.url))).articles;

test('Passenger cannot bypass runtime retirement through a source public sitemap',()=>{
 assert.equal(existsSync(new URL('../public/sitemap.xml',import.meta.url)),false);
});
test('Euroseeds is retired while ongoing INTERPOM and all unrelated featured publications remain',()=>{
 const current=activeInsights(articles,'2026-11-30T15:00:00Z');assert.equal(current.length,4);assert(!current.some(a=>a.slug.startsWith('euroseeds')));assert(current.some(a=>a.slug.startsWith('interpom')));assert(current.some(a=>a.category==='PARTNER INSIGHT'));
});
test('INTERPOM remains throughout its verified Belgian end date, then retires at local midnight',()=>{
 const a=articles.find(a=>a.slug.startsWith('interpom'));assert(insightState(a,'2026-12-01T22:59:59Z').active);assert(!insightState(a,'2026-12-01T23:00:00Z').active);
});
test('Toronto uses its own civil end date rather than the European server timezone',()=>{
 const a=articles.find(a=>a.slug.startsWith('isf-'));assert(insightState(a,'2027-05-20T03:59:59Z').active);assert(!insightState(a,'2027-05-20T04:00:00Z').active);
});
test('missing dates or zones are flagged without inventing an expiry; ISTA date remains unchanged',()=>{
 const a=articles.find(a=>a.slug.startsWith('ista'));assert.equal(insightState(a,'2026-12-14T23:00:00Z').review,'VERIFIED_EVENT_TIMEZONE_REQUIRED');assert(insightState(a,'2026-12-14T23:00:00Z').active);assert.equal(insightState({slug:'fixture',category:'EVENT'}).review,'VERIFIED_EVENT_END_DATE_REQUIRED');
});
test('partner and research replacements must be explicitly authorized, never inferred from another publication',()=>{
 const a={slug:'first',category:'PARTNER INSIGHT'},b={slug:'other',category:'PARTNER INSIGHT'};assert.equal(activeInsights([a,b]).length,2);
 assert(insightState({...a,lifecycle:{state:'SUPERSEDED',replacementSlug:'other'}}).active);
 const superseded={...a,lifecycle:{state:'SUPERSEDED',replacementSlug:'approved',ownerAuthorizationRef:'fixture-owner',replacementApprovalRef:'fixture-replacement'}};
 assert(insightState(superseded).active);assert(!activeInsights([superseded,{slug:'approved',category:'PARTNER INSIGHT',classification:'PUBLIC_SAFE'}]).includes(superseded));assert(activeInsights([superseded,{slug:'approved',classification:'PRIVATE'}]).includes(superseded));
 assert(insightState({slug:'research',category:'RESEARCH'}).active);
 assert(!insightState({slug:'research',category:'RESEARCH',lifecycle:{state:'WITHDRAWN',ownerAuthorizationRef:'fixture-owner'}}).active);
});
test('server removal targets Insights cards and sitemap URLs without touching News or calendar records',()=>{
 const slug='euroseeds-2026-congress-valencia',html=`<html><head></head><body><article data-insight-slug="${slug}"><h3>old</h3></article><article data-news-slug="${slug}">News archive</article></body></html>`;
 const result=filterInsightHtml(html,articles,'2026-11-30T12:00:00Z');assert(!result.includes('<h3>old'));assert(result.includes('News archive'));assert(result.includes('seedtrade-insights-now'));
 const xml=`<urlset><url><loc>https://seedtrade.eu/insights/${slug}</loc></url><url><loc>https://seedtrade.eu/events</loc></url><url><loc>https://seedtrade.eu/news/${slug}</loc></url></urlset>`;
 const sitemap=filterInsightSitemap(xml,articles,'2026-11-30T12:00:00Z');assert(!sitemap.includes('/insights/'+slug));assert(sitemap.includes('/news/'+slug));assert(sitemap.includes('/events'));
});
test('dates are concise and locale-aware in all five languages',()=>{
 assert.equal(insightDate('2026-11-18','EN'),'18 Nov 2026');
 assert.equal(insightDateRange({startDate:'2027-05-17',endDate:'2027-05-19'},'EN'),'17–19 May 2027');
 for(const language of ['EN','DE','FR','ES','IT']){assert(insightDate('2026-11-18',language).includes('2026'));assert(insightDateRange({startDate:'2027-05-17',endDate:'2027-05-19'},language).includes('2027'))}
});
