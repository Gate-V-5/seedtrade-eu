const locales={EN:'en-GB',DE:'de-DE',FR:'fr-FR',ES:'es-ES',IT:'it-IT'}

// Preserve Intl precision and locale conventions; only English million suffixes change.
export function formatHeroTradeValue(value,language='EN'){
 const formatter=new Intl.NumberFormat(locales[language]||locales.EN,{style:'currency',currency:'EUR',notation:'compact',maximumFractionDigits:1})
 return formatter.formatToParts(value).map(part=>language==='EN'&&part.type==='compact'&&part.value==='m'?'M':part.value).join('')
}
