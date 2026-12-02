// Kansberekening op basis van de PBL Startanalyse aardgasvrije buurten.
// Alles in dit bestand is pure rekenlogica, zodat het los te testen is.
import { telLabels } from './energielabels.js'

export const MIN_WONINGEN = 10
export const GEWICHT_KOSTEN = 0.7
export const GEWICHT_OMVANG = 0.3

export const KLASSEN = [
  { key: 'zeer-kansrijk', label: 'Zeer kansrijk', color: '#08519c', uitleg: 'Aardgasvrij is hier goedkoper dan doorgaan met aardgas.' },
  { key: 'kansrijk', label: 'Kansrijk', color: '#6baed6', uitleg: 'Kansscore 66 of hoger.' },
  { key: 'mogelijk', label: 'Mogelijk', color: '#fdae6b', uitleg: 'Kansscore 33 tot 66.' },
  { key: 'minder-kansrijk', label: 'Minder kansrijk', color: '#d94801', uitleg: 'Kansscore lager dan 33.' },
  { key: 'onbekend', label: 'Onbekend', color: '#bdbdbd', uitleg: 'Te weinig woningen (minder dan 10) of geen gegevens.' },
]
export const KLASSE_PER_KEY = new Map(KLASSEN.map((klasse) => [klasse.key, klasse]))

export const STRATEGIEEN = {
  S1: 'Elektrische warmtepomp per woning (all-electric)',
  S2: 'Warmtenet met middelhoge of hoge temperatuur',
  S3: 'Warmtenet met lage temperatuur',
  S4: 'Hybride warmtepomp met groen gas',
}

// Bouwperioden volgen de isolatie-eisen: vanaf 1975 golden er voor het eerst eisen,
// vanaf 1992 (Bouwbesluit) strengere. Voor 1946 is vooral vooroorlogse bouw.
export const BOUWPERIODEN = [
  { key: 'voor-1946', label: 'Vóór 1946', tot: 1946, uitleg: 'vooroorlogs, vaak zonder spouwmuur' },
  { key: '1946-1974', label: '1946–1974', tot: 1975, uitleg: 'naoorlogse bouw, nog zonder isolatie-eisen' },
  { key: '1975-1991', label: '1975–1991', tot: 1992, uitleg: 'eerste isolatie-eisen' },
  { key: 'vanaf-1992', label: '1992 en later', tot: Infinity, uitleg: 'Bouwbesluit, meestal goed geïsoleerd' },
]

// De BAG gebruikt onmogelijke jaren (bijvoorbeeld 1005 of 9999) als het bouwjaar onbekend is.
export function bouwperiodeVanJaar(jaar, ditJaar = new Date().getFullYear()) {
  if (!Number.isInteger(jaar) || jaar < 1200 || jaar > ditJaar + 5) return null
  return BOUWPERIODEN.find((periode) => jaar < periode.tot)
}

// Voegt de BAG-telling (arrays in de volgorde van BOUWPERIODEN) als object toe aan elke buurt.
export function voegBouwjarenToe(buurten, bouwjaren) {
  return buurten.map((buurt) => {
    const telling = bouwjaren?.[buurt.code]
    if (!telling) return { ...buurt, bouwjaren: null }
    return {
      ...buurt,
      bouwjaren: Object.fromEntries(BOUWPERIODEN.map((periode, index) => [periode.key, telling.perioden[index] ?? 0])),
    }
  })
}

// Telt de bouwjaren van een groep buurten op (voor een wijk).
function telBouwjaren(items) {
  const metData = items.filter((item) => item.bouwjaren)
  if (!metData.length) return null
  return Object.fromEntries(BOUWPERIODEN.map(({ key }) => [key, metData.reduce((som, item) => som + item.bouwjaren[key], 0)]))
}

// Aandeel woningen per periode (0–1) en de periode met de meeste woningen.
export function bouwjaarProfiel(gebied) {
  const telling = gebied?.bouwjaren
  const totaal = telling ? Object.values(telling).reduce((som, aantal) => som + aantal, 0) : 0
  if (!totaal) return null
  const aandelen = Object.fromEntries(BOUWPERIODEN.map(({ key }) => [key, telling[key] / totaal]))
  const meeste = BOUWPERIODEN.reduce((beste, periode) => (telling[periode.key] > telling[beste.key] ? periode : beste)).key
  return { totaal, aandelen, meeste }
}

// Gemeenten kiezen in hun warmteplan een route per wijk. S2 en S3 zijn voor hen
// allebei een collectief warmtenet; het verschil zit in temperatuur en bron.
export const ROUTES = {
  warmtenet: { label: 'Warmtenet', strategieen: ['S2', 'S3'] },
  'all-electric': { label: 'All-electric', strategieen: ['S1'] },
  hybride: { label: 'Hybride (groen gas)', strategieen: ['S4'] },
}

// Labels B en D zijn het isolatieniveau waar PBL de woningen in die variant naartoe brengt.
export const VARIANTEN = {
  s1a: 'Luchtwarmtepomp; woningen isoleren tot label B',
  s1b: 'Bodemwarmtepomp; woningen isoleren tot label B',
  s2a: 'Warmtenet op restwarmte; woningen isoleren tot label B',
  s2b: 'Warmtenet op aardwarmte (alleen waar beschikbaar); woningen isoleren tot label B',
  s2c: 'Warmtenet op aardwarmte; woningen isoleren tot label B',
  s2d: 'Warmtenet op restwarmte; woningen isoleren tot label D',
  s2e: 'Warmtenet op aardwarmte (alleen waar beschikbaar); woningen isoleren tot label D',
  s2f: 'Warmtenet op aardwarmte; woningen isoleren tot label D',
  s3a: 'Lagetemperatuur-warmtenet (30 °C); woningen isoleren tot label B',
  s3b: 'Warmtenet met warmte-koudeopslag (15 °C); woningen isoleren tot label B',
  s3c: 'Warmtenet met warmte-koudeopslag (15/70 °C); woningen isoleren tot label B',
  s3d: 'Warmtenet met warmte-koudeopslag (15/50 °C); woningen isoleren tot label B',
  s3e: 'Warmtenet met warmte uit oppervlaktewater; woningen isoleren tot label B',
  s3f: 'Lagetemperatuur-warmtenet (30/70 °C); woningen isoleren tot label D',
  s3g: 'Warmtenet met warmte-koudeopslag (15 °C); woningen isoleren tot label D',
  s3h: 'Warmtenet met warmte-koudeopslag (15/70 °C); woningen isoleren tot label D',
  s4a: 'Hybride warmtepomp met groen gas; woningen isoleren tot label B',
  s4b: 'Hybride warmtepomp met groen gas; woningen isoleren tot label D',
}

// Aannames voor de bewonersindicatie. Dit zijn geen PBL-cijfers: pas ze aan als er
// actuelere consumentenprijzen (inclusief belastingen) beschikbaar zijn.
export const AANNAMES = {
  gasprijs: 1.3, // euro per m³
  stroomprijs: 0.28, // euro per kWh
  gjPerM3Gas: 0.03165, // verbrandingswaarde aardgas (Groningen-equivalent)
  kwhPerGj: 277.78,
}

export function strategieVan(variant) {
  const match = /^s([1-4])/i.exec(variant ?? '')
  return match ? `S${match[1]}` : null
}

export function routeVan(variant) {
  const strategie = strategieVan(variant)
  return Object.keys(ROUTES).find((route) => ROUTES[route].strategieen.includes(strategie)) ?? null
}

// Een buurt heeft één route; een wijk de route met de meeste woningen.
export function routeVanGebied(gebied) {
  return gebied.route !== undefined ? gebied.route : routeVan(gebied.variant)
}

// Altijd PBL's goedkoopste route, ook als met `metRoute` één route voor heel Zeeland wordt vergeleken.
export function goedkoopsteRouteVan(gebied) {
  if (!gebied) return null
  if (gebied.goedkoopsteRoute !== undefined) return gebied.goedkoopsteRoute
  return routeVanGebied(gebied.goedkoopsteVariant !== undefined ? { variant: gebied.goedkoopsteVariant } : gebied)
}

// Wat de vergeleken route meer (of minder) kost dan de goedkoopste route van PBL.
// Telt maar een deel van de wijk mee (groen gas), dan zijn de bedragen niet te vergelijken.
export function meerkostenTovGoedkoopste(gebied) {
  if (!Number.isFinite(gebied?.kosten) || !Number.isFinite(gebied?.goedkoopsteKosten)) return null
  if (gebied.groenGasAandeel < 1) return null
  return gebied.kosten - gebied.goedkoopsteKosten
}

const ROUTE_VELDEN = ['variant', 'kosten', 'kostenTotaal', 'jaarlastenWoning', 'gasNa', 'elekNa']

// Doet alsof elke buurt dezelfde route volgt ('appels met appels'): de kosten en
// energiecijfers worden die van die route. Zonder route blijft PBL's goedkoopste route staan.
// De goedkoopste kosten blijven bewaard, zodat het verschil zichtbaar is.
// Hybride telt alleen waar PBL groen gas toewijst, net als in PBL's eigen keuze: zonder
// groen gas lijkt hybride vaak het goedkoopst, maar dat gas is er dan niet.
export function metRoute(buurten, route) {
  if (!route) return buurten
  return buurten.map((buurt) => {
    const groenGas = buurt.routes?.[route]?.groenGas
    const cijfers = groenGas === false ? null : buurt.routes?.[route]
    return {
      ...buurt,
      ...Object.fromEntries(ROUTE_VELDEN.map((veld) => [veld, cijfers?.[veld] ?? null])),
      groenGas,
      goedkoopsteKosten: buurt.kosten,
      goedkoopsteVariant: buurt.variant,
    }
  })
}

// Percentielrang tussen 0 (laagste waarde) en 1 (hoogste waarde). Gelijke waarden
// krijgen dezelfde, gemiddelde rang zodat de volgorde in de data niet uitmaakt.
export function percentielRangen(waarden) {
  const gesorteerd = [...waarden].sort((a, b) => a - b)
  const n = gesorteerd.length
  const rangen = new Map()
  for (let i = 0; i < n;) {
    let j = i
    while (j + 1 < n && gesorteerd[j + 1] === gesorteerd[i]) j++
    rangen.set(gesorteerd[i], n === 1 ? 0.5 : (i + j) / 2 / (n - 1))
    i = j + 1
  }
  return (waarde) => rangen.get(waarde)
}

function heeftData(gebied) {
  return Number.isFinite(gebied.kosten) && gebied.woningen >= MIN_WONINGEN
}

export function klasseVan({ kosten, kansScore }) {
  if (kansScore == null) return 'onbekend'
  if (kosten <= 0) return 'zeer-kansrijk'
  if (kansScore >= 0.66) return 'kansrijk'
  if (kansScore >= 0.33) return 'mogelijk'
  return 'minder-kansrijk'
}

// Geeft voor elk gebied de scores en de klasse terug. De rangen worden alleen
// bepaald over gebieden met bruikbare data, binnen dezelfde set (buurten óf wijken).
export function beoordeel(gebieden) {
  const bruikbaar = gebieden.filter(heeftData)
  const kostenRang = percentielRangen(bruikbaar.map((gebied) => gebied.kosten))
  const omvangRang = percentielRangen(bruikbaar.map((gebied) => gebied.woningen))

  return new Map(gebieden.map((gebied) => {
    if (!heeftData(gebied)) {
      return [gebied.code, { kostenScore: null, omvangScore: null, kansScore: null, klasse: 'onbekend' }]
    }
    const kostenScore = 1 - kostenRang(gebied.kosten)
    const omvangScore = omvangRang(gebied.woningen)
    const kansScore = GEWICHT_KOSTEN * kostenScore + GEWICHT_OMVANG * omvangScore
    return [gebied.code, { kostenScore, omvangScore, kansScore, klasse: klasseVan({ kosten: gebied.kosten, kansScore }) }]
  }))
}

// Map van code naar gebied met scores en klasse erbij.
export function metScores(gebieden) {
  const scores = beoordeel(gebieden)
  return new Map(gebieden.map((gebied) => [gebied.code, { ...gebied, ...scores.get(gebied.code) }]))
}

function gewogenGemiddelde(items, veld, gewicht) {
  const bruikbaar = items.filter((item) => Number.isFinite(item[veld]) && item[gewicht] > 0)
  const totaal = bruikbaar.reduce((som, item) => som + item[gewicht], 0)
  return totaal ? bruikbaar.reduce((som, item) => som + item[veld] * item[gewicht], 0) / totaal : null
}

export const MIN_GROEN_GAS_AANDEEL = 0.5

// Alleen in de hybride vergelijking: welk deel van de woningen PBL groen gas toewijst.
// Krijgt minder dan de helft groen gas, dan is hybride geen route voor de hele wijk en
// zou de wijk anders met al zijn woningen meetellen voor de kosten van een klein deel.
function groenGasVanWijk(items, woningen) {
  if (!items.some((buurt) => buurt.groenGas !== undefined)) return {}
  const groenGasAandeel = woningen ? items.filter((buurt) => buurt.groenGas).reduce((som, buurt) => som + buurt.woningen, 0) / woningen : 0
  return groenGasAandeel < MIN_GROEN_GAS_AANDEEL ? { groenGasAandeel, kosten: null } : { groenGasAandeel }
}

// Een wijk krijgt de kosten die ontstaan als elke buurt zijn eigen goedkoopste route
// volgt: de totale meerkosten gedeeld door alle woningequivalenten met data.
export function aggregeerWijken(buurten) {
  const perWijk = new Map()
  for (const buurt of buurten) {
    if (!perWijk.has(buurt.wijkcode)) perWijk.set(buurt.wijkcode, [])
    perWijk.get(buurt.wijkcode).push(buurt)
  }
  return [...perWijk].map(([code, items]) => {
    const metKosten = items.filter((buurt) => Number.isFinite(buurt.kostenTotaal) && buurt.weq > 0)
    const weqMetKosten = metKosten.reduce((som, buurt) => som + buurt.weq, 0)
    const woningenPerStrategie = new Map()
    for (const buurt of metKosten) {
      woningenPerStrategie.set(buurt.variant, (woningenPerStrategie.get(buurt.variant) ?? 0) + buurt.woningen)
    }
    const variant = [...woningenPerStrategie].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
    const woningen = items.reduce((som, buurt) => som + buurt.woningen, 0)
    // Aandeel woningen per route, zodat zichtbaar is dat een wijk gemengd kan zijn.
    const routeWoningen = {}
    for (const [buurtVariant, aantal] of woningenPerStrategie) {
      const route = routeVan(buurtVariant)
      routeWoningen[route] = (routeWoningen[route] ?? 0) + aantal
    }
    const woningenMetRoute = Object.values(routeWoningen).reduce((som, aantal) => som + aantal, 0)
    const routeVerdeling = Object.fromEntries(Object.entries(routeWoningen)
      .map(([route, aantal]) => [route, woningenMetRoute ? aantal / woningenMetRoute : 0])
      .sort((a, b) => b[1] - a[1]))
    return {
      code,
      naam: items[0].wijknaam,
      gemeentecode: items[0].gemeentecode,
      gemeente: items[0].gemeente,
      woningen,
      weq: items.reduce((som, buurt) => som + buurt.weq, 0),
      kosten: weqMetKosten ? metKosten.reduce((som, buurt) => som + buurt.kostenTotaal, 0) / weqMetKosten : null,
      variant,
      route: Object.keys(routeVerdeling)[0] ?? null,
      routeVerdeling,
      aantalBuurten: items.length,
      jaarlastenWoning: gewogenGemiddelde(items, 'jaarlastenWoning', 'woningen'),
      gasVoor: gewogenGemiddelde(items, 'gasVoor', 'woningen'),
      elekVoor: gewogenGemiddelde(items, 'elekVoor', 'woningen'),
      gasNa: gewogenGemiddelde(items, 'gasNa', 'woningen'),
      elekNa: gewogenGemiddelde(items, 'elekNa', 'woningen'),
      bouwjaren: telBouwjaren(items),
      labels: telLabels(items),
      ...groenGasVanWijk(items, woningen),
    }
  })
}

// Buurten en wijken met scores, zoals de kansenkaart ze toont. Zonder route volgt elke
// buurt zijn eigen goedkoopste route; met route doet alles alsof heel Zeeland die kiest.
// Scores worden binnen dezelfde set bepaald: buurten tegen buurten, wijken tegen wijken.
export function kansenPerNiveau(buurten, route = '') {
  const metGekozenRoute = metRoute(buurten, route)
  const wijken = aggregeerWijken(metGekozenRoute)
  if (route) {
    const goedkoopst = new Map(aggregeerWijken(buurten).map((wijk) => [wijk.code, wijk]))
    for (const wijk of wijken) {
      wijk.goedkoopsteKosten = goedkoopst.get(wijk.code)?.kosten ?? null
      wijk.goedkoopsteRoute = goedkoopst.get(wijk.code)?.route ?? null
    }
  }
  return { buurt: metScores(metGekozenRoute), wijk: metScores(wijken) }
}

// Kerncijfers voor heel Zeeland, op buurtniveau, voor de homepage.
export function zeelandCijfers(buurten) {
  const scores = beoordeel(buurten)
  const kansrijk = buurten.filter((buurt) => ['zeer-kansrijk', 'kansrijk'].includes(scores.get(buurt.code).klasse))
  const woningenPerRoute = Object.fromEntries(Object.keys(ROUTES).map((route) => [route, 0]))
  for (const buurt of buurten) {
    const route = routeVan(buurt.variant)
    if (route) woningenPerRoute[route] += buurt.woningen
  }
  const som = (items) => items.reduce((totaal, buurt) => totaal + buurt.woningen, 0)
  return {
    woningen: som(buurten),
    buurten: buurten.length,
    kansrijkeBuurten: kansrijk.length,
    kansrijkeWoningen: som(kansrijk),
    woningenPerRoute,
  }
}

// Eerste inschatting voor een gemiddelde woning in het gebied. Alle bedragen per jaar.
export function bewonersIndicatie(gebied, aannames = AANNAMES) {
  const velden = ['jaarlastenWoning', 'gasVoor', 'elekVoor', 'gasNa', 'elekNa']
  if (!velden.every((veld) => Number.isFinite(gebied[veld]))) return null
  const gasKosten = (gj) => (gj / aannames.gjPerM3Gas) * aannames.gasprijs
  const stroomKosten = (gj) => gj * aannames.kwhPerGj * aannames.stroomprijs
  const warmtenet = ['S2', 'S3'].includes(strategieVan(gebied.variant))

  const energieVoor = gasKosten(gebied.gasVoor) + stroomKosten(gebied.elekVoor)
  // Bij een warmtenet geldt het 'niet meer dan anders'-principe: de warmte kost
  // ongeveer wat het aardgas kostte. Daarom tellen we die gasrekening gewoon door.
  const warmte = warmtenet ? gasKosten(gebied.gasVoor) : 0
  const energieNa = gasKosten(gebied.gasNa) + stroomKosten(gebied.elekNa) + warmte
  const energieBesparing = energieVoor - energieNa
  const netto = energieBesparing - gebied.jaarlastenWoning

  return {
    energieVoor,
    energieNa,
    energieBesparing,
    jaarlasten: gebied.jaarlastenWoning,
    netto,
    horizon: Object.fromEntries([10, 20, 30].map((jaren) => [jaren, netto * jaren])),
    warmtenet,
  }
}
