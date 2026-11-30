#!/usr/bin/env node
import {confirmedCalendarEvents} from '../src/eventsCalendar.mjs'
/** Create unique SEO route shells and fail-closed noindex private shells. */
import fs from 'node:fs/promises'
import {insightEventSchema} from '../src/partnerInsights.mjs'
import {insightState} from '../shared/insightsLifecycle.mjs'
import {listingTitle} from '../src/listingMetadata.mjs'
import {publicNewsItems} from '../src/news.mjs'
import {validateDailyNews} from './validate_daily_news.mjs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')

const readJson = async relative => JSON.parse(await fs.readFile(path.join(root, relative), 'utf8'))
const market = await readJson('src/generated/market_public.json')
const catalogueRoutes = await readJson('src/generated/market_catalogue_routes.json')
const insights = await readJson('src/generated/insights.json')
const eventRegister = await readJson('src/data/events_calendar.json')
const partnerVisuals = await readJson('src/data/partner_visuals.json')
const news = await readJson('src/generated/news.json')
const newsSources = await readJson('src/data/news_sources.json')
const newsErrors = validateDailyNews(news, newsSources)
if (newsErrors.length) throw new Error(`Unsafe/invalid News publication: ${newsErrors.join('; ')}`)
const publicNews = publicNewsItems(news.items, newsSources).filter(item => item.publication_date <= news.as_of)
const marketplace = await readJson('src/generated/rfqs_public.json')

const routes = [
  ['production-intelligence', 'Seed Production Intelligence', 'Official European seed multiplication and certification evidence by species, country, metric and year.', true],
  ['market', 'European Seed Market Catalogue', 'Browse European commercial seed categories and individual seed markets.', true],
  ['trade-pulse', 'EU Seed Trade Pulse', 'Verified EU internal, import and export seed trade volume, value and activity intelligence.', true],
  ['weather-evidence', 'Weather & Seed Risk coverage', 'Map and list of 23 monitored European seed-production regions; weather exposure is not validated production impact.', true],
  ['methodology', 'SeedTrade data methodology', 'How SeedTrade validates official trade data, representative prices and evidence status.', true],
  ['about', 'About SeedTrade', 'EU Seed Market Intelligence for professional market participants.', true],
  ['privacy', 'Privacy Policy', 'SeedTrade privacy information.', true],
  ['terms', 'Terms of Use', 'SeedTrade terms of use.', true],
  ['confidentiality', 'Commercial Confidentiality', 'How commercially sensitive information is controlled.', true],
  ['disclaimer', 'Market Intelligence Disclaimer', 'Important limitations of derived market intelligence.', true],
  ['events', 'European Seed Industry Events', 'Verified seed-industry congresses, training and technology events in an interactive annual calendar.', true],
  ['insights', 'Research & Partner Insights', 'European seed research, events and transparently labelled partner insights.', true],
  ['news', 'European Seed Market News', 'Verified, source-linked developments across the European seed chain.', true],
  ['buying-requests', 'Active Seed Marketplace Listings', 'Verified PUBLIC_SAFE seed offers and buying requests; sensitive company and contact details remain private.', true],
]

for (const route of catalogueRoutes.filter(x=>x.path!=='/market')) routes.push([route.path.slice(1),route.title,route.description,true])
for (const crop of market.crops) routes.push([
  `market/${crop.slug}`,
  `${crop.crop} market data`,
  `Representative price, trade volume and evidence status for ${crop.crop}.`,
  true,
])
for (const article of insights.articles) routes.push([
  `insights/${article.slug}`,
  article.seo.title,
  article.seo.description,
  insightState(article,undefined,undefined,insights.articles).active,
])
routes.push(['insights/_retired','Publication unavailable','SeedTrade.eu information.',false])
for (const item of publicNews) routes.push([
  `news/${item.slug}`,
  `${item.headline} | SeedTrade.eu`,
  item.summary,
  true,
])
for (const listing of marketplace.items) routes.push([
  `buying-requests/${listing.slug}`,
  listingTitle(listing),
  `Active PUBLIC_SAFE ${listing.species_common_name} seed offer: ${listing.quantity} ${listing.quantity_unit}, ${listing.incoterm} ${listing.location}.`,
  true,
])
for (const [route,title] of [['b2b/register','SeedTrade company registration'],['b2b/verify-email','SeedTrade email confirmation'],['b2b/account','SeedTrade company account'],['b2b/reset-password','SeedTrade password recovery'],['b2b/admin','SEEDTRADE.EU Administration']]) routes.push([route,title,'Private B2B application page.',false])

for (const privateRoute of ['rfq', 'offer', 'account', 'admin']) routes.push([
  privateRoute,
  'SeedTrade private application',
  'Private application route.',
  false,
])

const articleByRoute = new Map(insights.articles.filter(a=>insightState(a,undefined,undefined,insights.articles).active).map(item => [`insights/${item.slug}`, item]))
const newsByRoute = new Map(publicNews.map(item => [`news/${item.slug}`, item]))
const cropByRoute = new Map(market.crops.map(item => [`market/${item.slug}`, item]))

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#x27;')
}

function replaceOnce(source, pattern, replacement) {
  if (!pattern.test(source)) throw new Error(`Required HTML tag not found: ${pattern}`)
  return source.replace(pattern, replacement)
}

// Public AppV2 is lazy only to isolate B2B initialization. Its static CSS must still
// be present for the existing no-JavaScript public rendering.
const manifest = JSON.parse(await fs.readFile(path.join(dist,'.vite/manifest.json'),'utf8'))
const publicCss = new Set(), visited = new Set()
function collectPublicCss(key) {
  if (visited.has(key)) return
  visited.add(key)
  const entry = manifest[key]
  if (!entry) throw new Error('Missing public build manifest entry')
  for (const child of entry.imports || []) collectPublicCss(child)
  for (const css of entry.css || []) publicCss.add(css)
}
collectPublicCss('src/AppV2.jsx')
const originalShell = await fs.readFile(path.join(dist,'index.html'),'utf8')
const cssLinks = [...publicCss].filter(css => !originalShell.includes('href="/'+css+'"')).map(css => '<link rel="stylesheet" crossorigin href="/'+css+'">').join('\n    ')
const publicShell = cssLinks ? originalShell.replace(/(?=<link rel="stylesheet")/, cssLinks+'\n    ') : originalShell
await fs.writeFile(path.join(dist,'index.html'),publicShell,'utf8')

const source = publicShell
for (const [route, title, description, indexable] of routes) {
  const canonical = `https://seedtrade.eu/${route}`
  let page = source
  page = replaceOnce(page, /<title>.*?<\/title>/is, `<title>${escapeHtml(title)}</title>`)
  page = replaceOnce(page, /<meta\s+name="description"[^>]*>/is, `<meta name="description" content="${escapeHtml(description)}">`)
  page = replaceOnce(page, /<meta\s+name="robots"[^>]*>/is, `<meta name="robots" content="${indexable ? 'index,follow' : 'noindex,nofollow'}">`)
  page = replaceOnce(page, /<link\s+rel="canonical"[^>]*>/is, `<link rel="canonical" href="${canonical}">`)
  page = replaceOnce(page, /<meta\s+property="og:title"[^>]*>/is, `<meta property="og:title" content="${escapeHtml(title)}">`)
  page = replaceOnce(page, /<meta\s+property="og:description"[^>]*>/is, `<meta property="og:description" content="${escapeHtml(description)}">`)
  page = replaceOnce(page, /<meta\s+property="og:url"[^>]*>/is, `<meta property="og:url" content="${canonical}">`)

  const structured = []
  if (route === 'market' || route === 'trade-pulse' || cropByRoute.has(route)) {
    const crop = cropByRoute.get(route)
    structured.push({
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: title,
      description,
      url: canonical,
      creator: { '@type': 'Organization', name: 'SeedTrade.eu' },
      isBasedOn: 'Eurostat COMEXT DS-045409',
      temporalCoverage: crop ? crop.latest_completed_period : market.latest_completed_period,
      license: 'https://ec.europa.eu/eurostat/about-us/policies/copyright',
    })
  }
  if(route==='events')structured.push({'@context':'https://schema.org','@type':'CollectionPage',name:'European Seed Industry Events',url:canonical,mainEntity:{'@type':'ItemList',itemListElement:confirmedCalendarEvents(eventRegister).map((event,index)=>({'@type':'ListItem',position:index+1,item:{'@type':'Event',name:event.name,startDate:event.start_date,endDate:event.end_date,url:event.official_url,eventAttendanceMode:'https://schema.org/'+(event.format==='ONLINE'?'OnlineEventAttendanceMode':'OfflineEventAttendanceMode'),organizer:{'@type':'Organization',name:event.organizer},location:event.format==='ONLINE'?{'@type':'VirtualLocation',url:event.official_url}:{'@type':'Place',name:[event.city,event.country].filter(Boolean).join(', ')}}}))}})
  if (articleByRoute.has(route)) {
    const article = articleByRoute.get(route)
    structured.push({
      '@context': 'https://schema.org',
      '@type': article.seo.structured_data_type,
      name: article.title,
      headline: article.title,
      description: article.summary,
      datePublished: article.publication_date,
      dateModified: article.updated_date ?? article.publication_date,
      url: article.seo.canonical,
      publisher: { '@type': 'Organization', name: 'SeedTrade.eu' },
      ...(partnerVisuals[article.slug] ? {image:'https://seedtrade.eu'+partnerVisuals[article.slug].src} : {}),
    })
    const event=insightEventSchema(article,partnerVisuals[article.slug]); if(event)structured.push(event)
  }
  if (newsByRoute.has(route)) {
    const item = newsByRoute.get(route)
    const visual=JSON.parse(await fs.readFile(path.join(root,'src/data/news_visuals.json'),'utf8'))[item.slug]
    structured.push({
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      headline: item.headline,
      description: item.summary,
      datePublished: item.publication_date,
      ...(item.updated_at ? {dateModified:item.updated_at}:{}),
      inLanguage:'en',
      author:{'@type':'Organization',name:'SEEDTRADE.EU'},
      ...(visual?.kind==='EDITORIAL_PHOTOGRAPH' ? {image:'https://seedtrade.eu'+visual.src}:{}),
      url: item.canonical_url,
      publisher: { '@type': 'Organization', name: 'SeedTrade.eu' },
    })
  }
  for (const item of structured) {
    const json = JSON.stringify(item, null, 2).replaceAll('</', '<\\/')
    page = page.replace('</head>', `<script type="application/ld+json">${json}</script></head>`)
  }

  const target = path.join(dist, route, 'index.html')
  await fs.mkdir(path.dirname(target), { recursive: true })
  await fs.writeFile(target, page, 'utf8')
}

process.stdout.write(`prerendered ${routes.filter(([, , , indexable]) => indexable).length} public routes and 4 noindex private routes\n`)
