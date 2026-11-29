import test from 'node:test'
import assert from 'node:assert/strict'
import {formatHeroTradeValue} from '../src/heroPresentation.mjs'
import {heroPolishRows} from '../src/i18n/heroPolishMessages.js'
import {messages} from '../src/i18n/messages.js'

test('English million formatting changes only the compact suffix, retaining dynamic precision',()=>{
 for(const n of [0,1290,1000000,656166121,912345678,1000000000]){
  const parts=new Intl.NumberFormat('en-GB',{style:'currency',currency:'EUR',notation:'compact',maximumFractionDigits:1}).formatToParts(n)
  assert.equal(formatHeroTradeValue(n,'EN'),parts.map(p=>p.type==='compact'&&p.value==='m'?'M':p.value).join(''))
 }
 assert.equal(formatHeroTradeValue(656166121,'EN'),'€656.2M')
 assert.notEqual(formatHeroTradeValue(912345678,'EN'),formatHeroTradeValue(656166121,'EN'))
})
test('other languages retain their original Intl currency presentation',()=>{
 for(const [lang,locale] of [['DE','de-DE'],['FR','fr-FR'],['ES','es-ES'],['IT','it-IT']])for(const n of [0,1290,1000000,656166121,1000000000])assert.equal(formatHeroTradeValue(n,lang),new Intl.NumberFormat(locale,{style:'currency',currency:'EUR',notation:'compact',maximumFractionDigits:1}).format(n))
})
test('concise labels and secondary trade scope have complete, intact translations',()=>{
 for(const row of heroPolishRows){assert.equal(row.length,5);for(let i=0;i<4;i++){assert.equal(messages[['DE','FR','ES','IT'][i]][row[0]],row[i+1]);assert(!/[?\uFFFD]/.test(row[i+1]));assert(row[i+1].trim())}}
 assert.equal(messages.DE['Intra-EU seed trade volume'],'EU-interne Saatgutmenge')
})
