import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const news=JSON.parse(fs.readFileSync('src/generated/news.json')),presentation=JSON.parse(fs.readFileSync('src/data/news_presentation.json'))
export function validateTopNewsCardImages(cards=presentation.top_news_photographs||{},visuals=JSON.parse(fs.readFileSync('src/data/news_visuals.json'))){
 const digest=b=>createHash('sha256').update(b).digest('hex')
 for(const [slug,card] of Object.entries(cards)){
  const v=visuals[slug];assert.equal(v?.kind,'EDITORIAL_PHOTOGRAPH');assert.equal(v.classification,'PUBLIC_SAFE')
  for(const key of ['original_local_path','original_sha256','original_source_url','licence','licence_url','creator'])assert.equal(card[key],v[key],`Card must retain approved photo identity and rights: ${slug} ${key}`)
  assert.equal(digest(fs.readFileSync(card.original_local_path)),card.original_sha256)
  assert.ok(card.changes&&card.object_position&&card.sizes);assert.equal(card.width/card.height,16/9)
  assert.ok(card.source_focal_point.x>=0&&card.source_focal_point.x<=1&&card.source_focal_point.y>=0&&card.source_focal_point.y<=1)
  const c=card.crop;assert.ok(c.x>=0&&c.y>=0&&c.x+c.width<=c.sourceWidth+.001&&c.y+c.height<=c.sourceHeight+.001);assert.ok(Math.abs(c.width/c.height-16/9)<.001)
  assert.deepEqual(card.variants.map(v=>v.width),[400,800,1280]);assert.equal(card.src,card.variants.at(-1).src)
  for(const variant of card.variants){
   assert.match(variant.src,/^\/editorial\/top-news\/[a-z0-9.-]+\.webp$/);assert.equal(variant.width/variant.height,16/9);assert.ok(variant.width<=c.sourceWidth)
   const b=fs.readFileSync('public'+variant.src);assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');assert.equal(b.length,variant.bytes);assert.ok(b.length<600000);assert.equal(digest(b),variant.sha256);assert.ok(variant.src.includes(variant.sha256.slice(0,12)))
  }
 }
 return Object.keys(cards).length
}
validateTopNewsCardImages()
for(const item of news.items){
 for(const source of item.sources||[{url:item.source_url}]){
  if(!source.url)continue
  assert.ok(/^https:\/\//.test(source.url),'Only verified HTTPS references')
  const ref=presentation.sources[source.url];assert.ok(ref,`Reference presentation requires source review: ${item.slug}`)
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(ref.verified_at));assert.ok(ref.title===null||typeof ref.title==='string')
  assert.ok(ref.publication_date===null||(/^\d{4}-\d{2}-\d{2}$/.test(ref.publication_date)&&!isNaN(Date.parse(ref.publication_date))))
 }
}
// Run after prerender: validate the visible public editorial output, not internal datasets.
for(const item of news.items){
 const html=fs.readFileSync(`dist/news/${item.slug}/index.html`,'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
 const main=html.match(/<main\b[^>]*>[\s\S]*?<\/main>/)?.[0]||'';assert.ok(main)
 const visible=main.replace(/<[^>]+>/g,'')
 assert.ok(!/PUBLIC_SAFE|OFFICIAL_DATA|OFFICIAL_SOURCE|PUBLIC_SOURCE|Checked \d|Market Signal|quantitative engine/.test(visible),`Internal code in editorial UI: ${item.slug}`)
 assert.ok(main.includes('news-references'));assert.ok(!main.includes('evidence-labels'))
}
console.log(`News presentation build gate PASS: reviewed reference records and all ${news.items.length} clean editorial pages; data/provenance remains internal.`)
