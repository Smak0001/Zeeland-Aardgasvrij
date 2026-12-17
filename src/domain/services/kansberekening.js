// Domain Service: de kansberekening op basis van de PBL Startanalyse aardgasvrije buurten.
// Scores, klassen, vergelijken per route en buurten optellen tot wijken.
import { GEWICHT_KOSTEN, GEWICHT_OMVANG, klasseVan, MIN_WONINGEN } from '../model/kansklassen.js'
import { MIN_GROEN_GAS_AANDEEL, ROUTES, routeVan } from '../model/routes.js'
import { telBouwjaren } from './bouwjaren.js'
import { telLabels } from './labeltelling.js'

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
