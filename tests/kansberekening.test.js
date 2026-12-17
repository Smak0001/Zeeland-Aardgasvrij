import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { BOUWPERIODEN, bouwperiodeVanJaar } from '../src/domain/model/bouwperioden.js'
import { klasseVan } from '../src/domain/model/kansklassen.js'
import { routeVan, routeVanGebied, strategieVan } from '../src/domain/model/routes.js'
import { bewonersIndicatie } from '../src/domain/services/bewonersindicatie.js'
import { bouwjaarProfiel, voegBouwjarenToe } from '../src/domain/services/bouwjaren.js'
import { aggregeerWijken, beoordeel, metRoute, percentielRangen, zeelandCijfers } from '../src/domain/services/kansberekening.js'

const kansen = JSON.parse(readFileSync(new URL('../public/data/zeeland-kansen.json', import.meta.url)))
const kaart = JSON.parse(readFileSync(new URL('../public/data/zeeland-buurten-2026.geojson', import.meta.url)))

const buurt = (code, kosten, woningen, extra = {}) => ({ code, kosten, woningen, ...extra })

test('percentielrang loopt van 0 tot 1 en geeft gelijke waarden dezelfde rang', () => {
  const rang = percentielRangen([30, 10, 20, 20, 40])
  assert.equal(rang(10), 0)
  assert.equal(rang(40), 1)
  assert.equal(rang(20), 0.375)
  assert.equal(percentielRangen([5])(5), 0.5)
})

test('kansScore weegt goedkope kosten voor 70% en het aantal woningen voor 30%', () => {
  const scores = beoordeel([buurt('A', 100, 50), buurt('B', 200, 100), buurt('C', 300, 150)])
  assert.deepEqual(
    ['A', 'B', 'C'].map((code) => Number(scores.get(code).kansScore.toFixed(2))),
    [0.7, 0.5, 0.3],
  )
  assert.equal(scores.get('A').kostenScore, 1)
  assert.equal(scores.get('C').omvangScore, 1)
})

test('klassen volgen de afgesproken grenzen', () => {
  assert.equal(klasseVan({ kosten: -10, kansScore: 0.1 }), 'zeer-kansrijk')
  assert.equal(klasseVan({ kosten: 0, kansScore: 0.1 }), 'zeer-kansrijk')
  assert.equal(klasseVan({ kosten: 50, kansScore: 0.66 }), 'kansrijk')
  assert.equal(klasseVan({ kosten: 50, kansScore: 0.33 }), 'mogelijk')
  assert.equal(klasseVan({ kosten: 50, kansScore: 0.329 }), 'minder-kansrijk')
  assert.equal(klasseVan({ kosten: 50, kansScore: null }), 'onbekend')
})

test('gebieden zonder kosten of met minder dan 10 woningen zijn onbekend en tellen niet mee in de rang', () => {
  const scores = beoordeel([buurt('A', 100, 50), buurt('B', 200, 50), buurt('C', 5, 9), buurt('D', null, 500)])
  assert.equal(scores.get('C').klasse, 'onbekend')
  assert.equal(scores.get('D').klasse, 'onbekend')
  assert.equal(scores.get('A').kostenScore, 1)
  assert.equal(scores.get('B').kostenScore, 0)
})

test('een wijk telt de meerkosten van zijn buurten op en deelt door de woningequivalenten', () => {
  const [wijk] = aggregeerWijken([
    buurt('BU1', 100, 10, { wijkcode: 'WK1', wijknaam: 'Wijk', weq: 10, kostenTotaal: 1000, variant: 's1a' }),
    buurt('BU2', 400, 30, { wijkcode: 'WK1', wijknaam: 'Wijk', weq: 30, kostenTotaal: 12000, variant: 's4b' }),
    buurt('BU3', null, 5, { wijkcode: 'WK1', wijknaam: 'Wijk', weq: 5, kostenTotaal: null, variant: null }),
  ])
  assert.equal(wijk.kosten, 13000 / 40)
  assert.equal(wijk.woningen, 45)
  assert.equal(wijk.variant, 's4b')
  assert.equal(wijk.aantalBuurten, 3)
  assert.deepEqual(wijk.routeVerdeling, { hybride: 0.75, 'all-electric': 0.25 })
  assert.equal(wijk.route, 'hybride')
})

test('een wijk krijgt de route met de meeste woningen, ook als die over varianten verspreid zijn', () => {
  const [wijk] = aggregeerWijken([
    buurt('BU1', 100, 30, { wijkcode: 'WK1', wijknaam: 'Wijk', weq: 30, kostenTotaal: 3000, variant: 's2d' }),
    buurt('BU2', 100, 30, { wijkcode: 'WK1', wijknaam: 'Wijk', weq: 30, kostenTotaal: 3000, variant: 's3g' }),
    buurt('BU3', 100, 40, { wijkcode: 'WK1', wijknaam: 'Wijk', weq: 40, kostenTotaal: 4000, variant: 's4b' }),
  ])
  assert.equal(wijk.variant, 's4b')
  assert.equal(wijk.route, 'warmtenet')
  assert.equal(routeVanGebied(wijk), 'warmtenet')
  assert.equal(routeVanGebied({ variant: 's1a' }), 'all-electric')
})

test('vergelijken op één route geeft elk gebied de kosten van die route', () => {
  const routes = {
    'all-electric': { variant: 's1a', kosten: 300, kostenTotaal: 3000, jaarlastenWoning: 900, gasNa: 0, elekNa: 20 },
    warmtenet: null,
    hybride: { variant: 's4b', kosten: 100, kostenTotaal: 1000, jaarlastenWoning: 500, gasNa: 10, elekNa: 15, groenGas: false },
  }
  const origineel = [buurt('BU1', 100, 10, { variant: 's4b', kostenTotaal: 1000, routes })]
  assert.equal(metRoute(origineel, ''), origineel)

  const [allElectric] = metRoute(origineel, 'all-electric')
  assert.equal(allElectric.kosten, 300)
  assert.equal(allElectric.variant, 's1a')
  assert.equal(allElectric.jaarlastenWoning, 900)
  assert.equal(allElectric.goedkoopsteKosten, 100)
  assert.equal(allElectric.goedkoopsteVariant, 's4b')

  const [warmtenet] = metRoute(origineel, 'warmtenet')
  assert.equal(warmtenet.kosten, null)
  assert.equal(beoordeel([warmtenet]).get('BU1').klasse, 'onbekend')

  // Zonder groen gas is hybride geen optie, ook al lijkt het goedkoper.
  const [hybride] = metRoute(origineel, 'hybride')
  assert.equal(hybride.groenGas, false)
  assert.equal(hybride.kosten, null)
  const metGroenGas = [{ ...origineel[0], routes: { ...routes, hybride: { ...routes.hybride, groenGas: true } } }]
  assert.equal(metRoute(metGroenGas, 'hybride')[0].kosten, 100)
  assert.equal(origineel[0].kosten, 100, 'het origineel blijft ongewijzigd')
})

test('een wijk in de hybride vergelijking telt welk deel van de woningen groen gas krijgt', () => {
  const extra = { wijkcode: 'WK1', wijknaam: 'Wijk', weq: 10, kostenTotaal: 1000, variant: 's4b' }
  const [wijk] = aggregeerWijken([
    buurt('BU1', 100, 30, { ...extra, groenGas: true }),
    buurt('BU2', 100, 10, { ...extra, groenGas: false }),
  ])
  assert.equal(wijk.groenGasAandeel, 0.75)
  assert.equal(wijk.kosten, 2000 / 20)
  const [weinigGroenGas] = aggregeerWijken([
    buurt('BU1', 100, 10, { ...extra, groenGas: true }),
    buurt('BU2', 100, 30, { ...extra, groenGas: false }),
  ])
  assert.equal(weinigGroenGas.groenGasAandeel, 0.25)
  assert.equal(weinigGroenGas.kosten, null, 'minder dan de helft groen gas: hybride is geen route voor de wijk')
  assert.equal(aggregeerWijken([buurt('BU1', 100, 30, extra)])[0].groenGasAandeel, undefined)
})

test('het kansenbestand bevat per buurt de kosten van elke route, en de goedkoopste klopt', () => {
  for (const item of kansen.buurten.filter((b) => b.kosten !== null)) {
    const eigen = item.routes[routeVan(item.variant)]
    assert.equal(eigen?.kosten, item.kosten, `${item.code}: kosten van de eigen route wijken af`)
    for (const route of ['all-electric', 'warmtenet', 'hybride']) {
      if (item.routes[route]) assert.equal(routeVan(item.routes[route].variant), route, `${item.code} ${route}`)
    }
  }
})

test('routes groeperen de PBL-strategieën zoals een warmteplan dat doet', () => {
  assert.equal(routeVan('s1b'), 'all-electric')
  assert.equal(routeVan('s2d'), 'warmtenet')
  assert.equal(routeVan('s3g'), 'warmtenet')
  assert.equal(routeVan('s4b'), 'hybride')
  assert.equal(routeVan(null), null)
})

test('elke buurt met kosten heeft een route', () => {
  for (const item of kansen.buurten) {
    if (item.kosten !== null) assert.ok(routeVan(item.variant), `${item.code} zonder route`)
  }
})

test('de bewonersindicatie rekent gasbesparing min extra stroom min jaarlasten', () => {
  const aannames = { gasprijs: 1, stroomprijs: 0.5, gjPerM3Gas: 0.1, kwhPerGj: 100 }
  const indicatie = bewonersIndicatie({
    variant: 's1a', jaarlastenWoning: 200, gasVoor: 30, elekVoor: 10, gasNa: 0, elekNa: 15,
  }, aannames)
  // Voor: 300 m³ × €1 + 1000 kWh × €0,50 = €800. Na: 1500 kWh × €0,50 = €750.
  assert.equal(indicatie.energieBesparing, 50)
  assert.equal(indicatie.netto, -150)
  assert.equal(indicatie.horizon[20], -3000)
  assert.equal(bewonersIndicatie({ variant: 's1a' }), null)
})

test('bij een warmtenet kost de warmte evenveel als het oude aardgas', () => {
  const indicatie = bewonersIndicatie({
    variant: 's2d', jaarlastenWoning: 0, gasVoor: 30, elekVoor: 10, gasNa: 0, elekNa: 10,
  }, { gasprijs: 1, stroomprijs: 0.5, gjPerM3Gas: 0.1, kwhPerGj: 100 })
  assert.equal(indicatie.energieBesparing, 0)
  assert.equal(indicatie.warmtenet, true)
})

test('strategiecodes worden herkend uit de PBL-variant', () => {
  assert.equal(strategieVan('s2d'), 'S2')
  assert.equal(strategieVan('s4b'), 'S4')
  assert.equal(strategieVan('Ref2030'), null)
  assert.equal(strategieVan(null), null)
})

test('het kansenbestand dekt elke buurt op de kaart en gebruikt de PBL-laagste kosten', () => {
  const codes = new Set(kansen.buurten.map((item) => item.code))
  for (const feature of kaart.features) assert.ok(codes.has(feature.id), `${feature.id} ontbreekt`)
  for (const item of kansen.buurten) {
    assert.ok(Number.isInteger(item.woningen))
    if (item.kosten !== null) assert.ok(strategieVan(item.variant), `${item.code} zonder strategie`)
  }
})

test('de Zeeuwse kerncijfers tellen woningen, kansrijke buurten en routes op', () => {
  const cijfers = zeelandCijfers([
    buurt('A', 100, 50, { variant: 's2d' }),
    buurt('B', 200, 100, { variant: 's4b' }),
    buurt('C', 300, 150, { variant: 's1a' }),
    buurt('D', null, 5, { variant: null }),
  ])
  assert.equal(cijfers.woningen, 305)
  assert.equal(cijfers.buurten, 4)
  // Alleen A heeft een kansScore van 0,66 of hoger (0,7).
  assert.equal(cijfers.kansrijkeBuurten, 1)
  assert.equal(cijfers.kansrijkeWoningen, 50)
  assert.deepEqual(cijfers.woningenPerRoute, { warmtenet: 50, 'all-electric': 150, hybride: 100 })
})

test('de kerncijfers kloppen met het kansenbestand', () => {
  const cijfers = zeelandCijfers(kansen.buurten)
  assert.equal(cijfers.buurten, kaart.features.length)
  const perRoute = Object.values(cijfers.woningenPerRoute).reduce((som, aantal) => som + aantal, 0)
  assert.ok(perRoute <= cijfers.woningen)
  assert.ok(cijfers.kansrijkeWoningen < cijfers.woningen)
})

test('de mini-kaart op de homepage tekent elke wijk', () => {
  const svg = readFileSync(new URL('../public/data/zeeland-kansen-preview.svg', import.meta.url), 'utf8')
  const wijken = JSON.parse(readFileSync(new URL('../public/data/zeeland-wijken-2026.geojson', import.meta.url)))
  assert.match(svg, /^<svg /)
  assert.equal(svg.match(/<path /g).length, wijken.features.length)
  assert.ok(svg.length < 200_000, 'de mini-kaart moet klein blijven voor de homepage')
})

test('bouwjaren vallen in de juiste periode en onmogelijke jaren tellen als onbekend', () => {
  assert.equal(bouwperiodeVanJaar(1945).key, 'voor-1946')
  assert.equal(bouwperiodeVanJaar(1946).key, '1946-1974')
  assert.equal(bouwperiodeVanJaar(1974).key, '1946-1974')
  assert.equal(bouwperiodeVanJaar(1975).key, '1975-1991')
  assert.equal(bouwperiodeVanJaar(1992).key, 'vanaf-1992')
  assert.equal(bouwperiodeVanJaar(1005, 2026), null)
  assert.equal(bouwperiodeVanJaar(9999, 2026), null)
  assert.equal(bouwperiodeVanJaar(null), null)
})

test('het bouwjaarprofiel geeft aandelen en de periode met de meeste woningen', () => {
  const [a, b] = voegBouwjarenToe(
    [buurt('A', 100, 50, { wijkcode: 'W1', weq: 50 }), buurt('B', 200, 30, { wijkcode: 'W1', weq: 30 })],
    { A: { perioden: [10, 30, 10, 0] }, B: { perioden: [0, 0, 5, 25] } },
  )
  assert.deepEqual(a.bouwjaren, { 'voor-1946': 10, '1946-1974': 30, '1975-1991': 10, 'vanaf-1992': 0 })
  const profiel = bouwjaarProfiel(a)
  assert.equal(profiel.meeste, '1946-1974')
  assert.equal(profiel.aandelen['1946-1974'], 0.6)
  assert.equal(profiel.totaal, 50)

  // Een wijk telt de woningen van zijn buurten op.
  const [wijk] = aggregeerWijken([a, b])
  assert.deepEqual(wijk.bouwjaren, { 'voor-1946': 10, '1946-1974': 30, '1975-1991': 15, 'vanaf-1992': 25 })
  assert.equal(bouwjaarProfiel(wijk).meeste, '1946-1974')

  // Zonder BAG-gegevens is er geen profiel, en de kaart werkt gewoon verder.
  assert.equal(bouwjaarProfiel(voegBouwjarenToe([buurt('C', 1, 1)], {})[0]), null)
  assert.equal(bouwjaarProfiel(voegBouwjarenToe([buurt('C', 1, 1)], undefined)[0]), null)
})

test('het bouwjarenbestand dekt de buurten op de kaart', () => {
  const bouwjaren = JSON.parse(readFileSync(new URL('../public/data/zeeland-bouwjaren.json', import.meta.url)))
  assert.deepEqual(bouwjaren.metadata.perioden.map(({ key }) => key), BOUWPERIODEN.map(({ key }) => key))
  const codes = kaart.features.map(({ properties }) => properties.buurtcode)
  assert.deepEqual(Object.keys(bouwjaren.buurten).sort(), [...codes].sort())
  const totaal = Object.values(bouwjaren.buurten).reduce((som, item) => som + item.perioden.reduce((a, b) => a + b, 0), 0)
  const pbl = kansen.buurten.reduce((som, item) => som + item.woningen, 0)
  // BAG en PBL tellen woningen net anders, maar ze moeten in dezelfde orde liggen.
  assert.ok(Math.abs(totaal - pbl) / pbl < 0.15, `BAG ${totaal} tegenover PBL ${pbl} woningen`)
})
