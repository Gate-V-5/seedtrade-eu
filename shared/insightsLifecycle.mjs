// Insights-only policy. News and the separate Events calendar are untouched.
export const insightLifecycle={
 events:{
  'euroseeds-2026-congress-valencia':{startDate:'2026-10-25',endDate:'2026-10-28',timeZone:'Europe/Madrid',location:'Valencia, Spain',source:'https://euroseedscongress.com/'},
  'interpom-2026-europe-potato-value-chain':{startDate:'2026-11-29',endDate:'2026-12-01',timeZone:'Europe/Brussels',location:'Kortrijk, Belgium',city:'Kortrijk',country:'BE',source:'https://www.interpom.be/en/plan-your-visit/practical-informationen/'},
  'isf-world-seed-congress-toronto-2027':{timeZone:'America/Toronto',city:'Toronto',country:'CA'},
 },
 retirements:{}
};
export function insightNow(){return globalThis.__SEEDTRADE_INSIGHTS_NOW__||new Date().toISOString()}
export function insightEventDetails(article,policy=insightLifecycle){return article.category==='EVENT'?{...article.event,...policy.events?.[article.slug]}:null}
export function insightState(article,now=insightNow(),policy=insightLifecycle,inventory=[article]){
 const rule=policy.retirements?.[article.slug]||article.lifecycle;
 if(rule?.ownerAuthorizationRef&&rule.state==='WITHDRAWN')return {active:false,reason:rule.state};
 if(rule?.ownerAuthorizationRef&&rule.state==='SUPERSEDED'&&rule.replacementSlug&&rule.replacementApprovalRef){
  const replacement=inventory.find(a=>a.slug===rule.replacementSlug&&a.slug!==article.slug&&a.classification==='PUBLIC_SAFE'&&a.publication_eligible!==false);
  if(replacement)return {active:false,reason:rule.state};
  return {active:true,review:'APPROVED_PUBLIC_REPLACEMENT_REQUIRED'};
 }
 if(article.category!=='EVENT')return {active:true};
 const event=insightEventDetails(article,policy);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(event?.endDate||''))return {active:true,review:'VERIFIED_EVENT_END_DATE_REQUIRED'};
 // A date-only online listing with no verified zone is explicitly flagged,
 // never assigned an invented zone or retired prematurely.
 if(!event.timeZone)return {active:true,review:'VERIFIED_EVENT_TIMEZONE_REQUIRED'};
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:event.timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now));
 return {active:day<=event.endDate,reason:day>event.endDate?'EVENT_ENDED':undefined};
}
export const activeInsights=(articles,now=insightNow(),policy=insightLifecycle)=>articles.filter(a=>insightState(a,now,policy,articles).active);
const dateText=text=>text.replace(/\s+/gu,' ').replace(/\s*–\s*/gu,'–');
export function insightDate(value,language='EN'){
 if(!value)return '';
 return dateText(new Intl.DateTimeFormat(language==='EN'?'en-GB':language.toLowerCase(),{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z')));
}
export function insightDateRange(event,language='EN'){
 if(!event?.startDate)return '';
 const fmt=new Intl.DateTimeFormat(language==='EN'?'en-GB':language.toLowerCase(),{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
 const start=new Date(event.startDate+'T12:00:00Z'),end=new Date((event.endDate||event.startDate)+'T12:00:00Z');
 return dateText(event.endDate&&event.endDate!==event.startDate?fmt.formatRange(start,end):fmt.format(start));
}
export function filterInsightHtml(html,articles,now=insightNow()){
 for(const article of articles)if(!insightState(article,now,insightLifecycle,articles).active){
  const slug=article.slug.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  html=html.replace(new RegExp('<article\\b[^>]*data-insight-slug="'+slug+'"[^>]*>[\\s\\S]*?</article>','g'),'');
 }
 return html.replace('</head>','<meta name="seedtrade-insights-now" content="'+new Date(now).toISOString()+'"></head>');
}
export function filterInsightSitemap(xml,articles,now=insightNow()){
 for(const a of articles)if(!insightState(a,now,insightLifecycle,articles).active){const target='https://seedtrade.eu/insights/'+a.slug;xml=xml.replace(/\s*<url>[\s\S]*?<\/url>/g,row=>row.includes('<loc>'+target+'</loc>')?'':row)}
 return xml;
}
