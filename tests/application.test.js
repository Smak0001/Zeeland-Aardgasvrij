// Tests voor de application-laag: de composables van de pagina's, zonder browser.
// Ze krijgen hun gegevens via de poort, hier van een adapter die de bestanden van schijf leest
// (tests/helpers/bestandsBronnen.js), aangevuld met nep-functies waar een test zelf iets wil bepalen.
import assert from 'node:assert/strict'
import test from 'node:test'
import { effectScope, nextTick } from 'vue'
import { useAdresZoeken } from '../src/application/useAdresZoeken.js'
import { useHomepage } from '../src/application/useHomepage.js'
import { useKansenkaart } from '../src/application/useKansenkaart.js'
import { useWoning } from '../src/application/useWoning.js'
import { codeVan } from '../src/domain/model/gebieden.js'
import { KLASSEN } from '../src/domain/model/kansklassen.js'
import { puntInRingen } from '../src/domain/services/geometrie.js'
import { bestandsBronnen } from './helpers/bestandsBronnen.js'

// Een composable hoort in een component; in een test geeft effectScope dezelfde opruimregels.
function inScope(maak) {
  const scope = effectScope()
  const resultaat = scope.run(maak)
  return { resultaat, stop: () => scope.stop() }
}

const wacht = (ms) => new Promise((klaar) => setTimeout(klaar, ms))
const MIDDELBURG = { lat: 51.4988, lon: 3.6110 }

async function kansenkaart(extra) {
  const { resultaat: kaart, stop } = inScope(() => useKansenkaart(bestandsBronnen(extra)))
  await kaart.laad()
  return { kaart, stop }
}

test('kansenkaart: laadt alle buurten en telt de klassen op', async () => {
  const { kaart, stop } = await kansenkaart()
  assert.equal(kaart.laden, false)
  assert.equal(kaart.laadFout, false)
  assert.ok(kaart.gefilterd.length > 400)
  const perKlasse = KLASSEN.reduce((som, { key }) => som + kaart.aantalPerKlasse.get(key), 0)
  assert.equal(perKlasse, kaart.gefilterd.length)
  assert.equal(kaart.gemeenten.length, 13)
  assert.ok(kaart.heeftBouwjaren && kaart.heeftLabels)
  stop()
})

test('kansenkaart: de ranglijst is gesorteerd en toont eerst de top 10', async () => {
  const { kaart, stop } = await kansenkaart()
  const scores = kaart.ranglijst.map(({ cijfers }) => cijfers.kansScore)
  assert.deepEqual(scores, [...scores].sort((a, b) => b - a))
  assert.equal(kaart.getoondeRanglijst.length, 10)
  assert.ok(kaart.heeftTop)
  kaart.toonAlles = true
  assert.equal(kaart.getoondeRanglijst.length, kaart.ranglijst.length)
  stop()
})

test('kansenkaart: filters op gemeente, route en zoekterm werken samen', async () => {
  const { kaart, stop } = await kansenkaart()
  kaart.gemeentecode = 'GM0687'
  assert.ok(kaart.gefilterd.length > 0)
  assert.ok(kaart.gefilterd.every((feature) => feature.properties.gemeentecode === 'GM0687'))
  const perRoute = [...kaart.aantalPerRoute.values()].reduce((som, aantal) => som + aantal, 0)
  assert.ok(perRoute <= kaart.gefilterd.length)

  kaart.route = 'warmtenet'
  assert.ok(kaart.gefilterd.every((feature) => kaart.routeBij(feature) === 'warmtenet'))
  assert.equal(kaart.gefilterd.length, kaart.aantalPerRoute.get('warmtenet'))

  kaart.route = ''
  kaart.zoekterm = 'GRIFFIOEN'
  assert.ok(kaart.gefilterd.length > 0)
  assert.ok(kaart.gefilterd.every((feature) => feature.properties.buurtnaam.toLowerCase().includes('griffioen')))
  assert.ok(kaart.heeftFilters)

  kaart.wisAlleFilters()
  assert.equal(kaart.heeftFilters, false)
  stop()
})

test('kansenkaart: een gebied dat wegvalt door een filter is niet meer geselecteerd', async () => {
  const { kaart, stop } = await kansenkaart()
  const middelburg = kaart.gefilterd.find((feature) => feature.properties.gemeentecode === 'GM0687')
  kaart.selecteerGebied(middelburg)
  assert.equal(codeVan(kaart.geselecteerdGebied), codeVan(middelburg))
  assert.ok(kaart.geselecteerdeCijfers.klasse)

  kaart.gemeentecode = 'GM0654'
  await nextTick()
  assert.equal(kaart.geselecteerdeCode, null)
  stop()
})

test('kansenkaart: wisselen van niveau of route zet de keuzes terug', async () => {
  const { kaart, stop } = await kansenkaart()
  kaart.route = 'hybride'
  kaart.vergelijk = 'all-electric'
  await nextTick()
  assert.equal(kaart.route, '', 'het filter op goedkoopste route past niet bij één route voor heel Zeeland')

  kaart.zoekterm = 'Griffioen'
  kaart.selecteerGebied(kaart.gefilterd[0])
  kaart.niveau = 'wijk'
  await nextTick()
  assert.equal(kaart.geselecteerdeCode, null)
  assert.equal(kaart.zoekterm, '')
  assert.ok(kaart.gefilterd.every((feature) => feature.properties.niveau === 'wijk'))
  stop()
})

test('kansenkaart: vergelijken op route laat zien wat het meer kost dan de goedkoopste route', async () => {
  const { kaart, stop } = await kansenkaart()
  kaart.vergelijk = 'all-electric'
  const gebied = kaart.ranglijst.find(({ cijfers }) => cijfers.goedkoopsteKosten != null)
  kaart.selecteerGebied(gebied.feature)
  assert.ok(kaart.meerkostenRoute >= -1e-9)
  stop()
})

test('kansenkaart: een gemengde wijk krijgt de verdeling over de routes', async () => {
  const { kaart, stop } = await kansenkaart()
  kaart.niveau = 'wijk'
  await nextTick()
  const gemengd = kaart.gefilterd.find((feature) => Object.keys(kaart.cijfersBij(feature)?.routeVerdeling ?? {}).length > 1)
  kaart.selecteerGebied(gemengd)
  const aandelen = kaart.routeVerdeling.map(({ aandeel }) => aandeel)
  assert.ok(Math.abs(aandelen.reduce((som, aandeel) => som + aandeel, 0) - 1) < 1e-9)
  assert.deepEqual(aandelen, [...aandelen].sort((a, b) => b - a))
  stop()
})

test('kansenkaart: mijn locatie vindt de buurt, of legt uit waarom niet', async () => {
  const { kaart, stop } = await kansenkaart({ bepaalLocatie: async () => MIDDELBURG })
  kaart.gemeentecode = 'GM0654'
  const gevonden = await kaart.zoekMijnLocatie()
  assert.equal(gevonden.feature.properties.gemeentecode, 'GM0687')
  assert.equal(kaart.gemeentecode, '', 'de filters worden gewist, zodat de buurt zichtbaar is')
  assert.match(kaart.locatieMelding, /^Je bent in .*, Middelburg/)
  stop()

  const buiten = await kansenkaart({ bepaalLocatie: async () => ({ lat: 52.37, lon: 4.9 }) })
  assert.equal(await buiten.kaart.zoekMijnLocatie(), null)
  assert.match(buiten.kaart.locatieMelding, /buiten Zeeland/)
  buiten.stop()

  const geweigerd = await kansenkaart({ bepaalLocatie: async () => { throw Object.assign(new Error('nee'), { reden: 'geweigerd' }) } })
  assert.equal(await geweigerd.kaart.zoekMijnLocatie(), null)
  assert.match(geweigerd.kaart.locatieMelding, /geen toestemming/)
  assert.equal(geweigerd.kaart.locatieZoeken, false)
  geweigerd.stop()
})

test('kansenkaart: als de data niet laadt, staat er een fout en geen half beeld', async () => {
  const { kaart, stop } = await kansenkaart({ laadKansen: async () => { throw new Error('offline') } })
  assert.equal(kaart.laadFout, true)
  assert.equal(kaart.laden, false)
  assert.equal(kaart.gefilterd.length, 0)
  stop()
})

test('woningclusters: worden pas geladen als ze aan staan en volgen de filters', async () => {
  let geladen = 0
  const bronnen = bestandsBronnen()
  const { kaart, stop } = await kansenkaart({ laadClusters: async () => { geladen++; return bronnen.laadClusters() } })
  assert.equal(geladen, 0)
  kaart.clusters.tonen = true
  await nextTick()
  await wacht(0)
  assert.equal(geladen, 1)
  const alle = kaart.clusters.zichtbaar.length
  assert.ok(alle > 0)

  kaart.clusters.type = 'appartementen'
  assert.ok(kaart.clusters.zichtbaar.every((cluster) => cluster.type === 'appartementen'))
  kaart.clusters.alleenOverGrens = true
  assert.ok(kaart.clusters.zichtbaar.every((cluster) => cluster.overBuurtgrenzen))

  const gekozen = kaart.clusters.zichtbaar[0]
  kaart.selecteerCluster(gekozen)
  assert.ok(kaart.clusterBuurten.length > 0)
  assert.ok(kaart.clusterBuurten.every((item) => item.aantal > 0))

  kaart.clusters.type = 'grondgebonden'
  await nextTick()
  assert.equal(kaart.clusters.geselecteerdId, null, 'een cluster die wegvalt is niet meer geselecteerd')

  kaart.wisAlleFilters()
  assert.equal(kaart.clusters.zichtbaar.length, alle)
  stop()
})

// Een punt dat zeker in de eerste cluster ligt, zodat de test niet van één coördinaat afhangt.
async function puntInEersteCluster() {
  const [cluster] = await bestandsBronnen().laadClusters()
  const [x, y] = cluster.ringen[0][0]
  for (const dx of [0.0002, -0.0002]) {
    for (const dy of [0.0002, -0.0002]) {
      if (puntInRingen([x + dx, y + dy], cluster.ringen)) return { cluster, punt: [x + dx, y + dy] }
    }
  }
  throw new Error('geen punt gevonden')
}

test('mijn woning: haalt adres, gebouw, label, buurt en cluster op', async () => {
  const { cluster, punt } = await puntInEersteCluster()
  const adres = {
    id: 'a1', weergavenaam: 'Teststraat 1, Middelburg', verblijfsobject: '0687010000009743',
    buurtcode: 'BU06871008', gemeentecode: '0687', positie: punt,
  }
  const { resultaat: woning, stop } = inScope(() => useWoning(bestandsBronnen({
    zoekAdres: async (id) => (id === 'a1' ? adres : null),
    haalGebouw: async () => ({ bouwjaar: 1968, adressenInPand: 6, gebruiksdoel: ['woonfunctie'] }),
  })))
  assert.equal(await woning.laad('a1'), true)
  assert.equal(woning.adres.value.weergavenaam, adres.weergavenaam)
  assert.equal(woning.labelLetter.value, 'D')
  assert.equal(woning.periode.value.key, '1946-1974')
  assert.equal(woning.appartement.value, true)
  assert.equal(woning.buurt.value.code, 'BU06871008')
  assert.ok(woning.buurt.value.klasse, 'de buurt heeft dezelfde scores als op de kansenkaart')
  assert.equal(woning.cluster.value.id, cluster.id)
  assert.ok(woning.aanpak.value.length > 0)
  assert.equal(woning.geenWoning.value, false)
  stop()
})

test('mijn woning: een onderdeel dat mislukt, houdt de rest niet tegen', async () => {
  const { resultaat: woning, stop } = inScope(() => useWoning(bestandsBronnen({
    zoekAdres: async () => ({ id: 'a2', weergavenaam: 'Ergens 2', verblijfsobject: 'x', buurtcode: 'BU06871008', gemeentecode: '0687', positie: null }),
    haalGebouw: async () => { throw new Error('BAG plat') },
    laadLabelsVanGemeente: async () => { throw new Error('geen labels') },
  })))
  assert.equal(await woning.laad('a2'), true)
  assert.equal(woning.gebouw.value, null)
  assert.equal(woning.label.value, undefined, 'onbekend, niet "geen label"')
  assert.ok(woning.buurt.value)
  assert.equal(woning.fout.value, '')
  stop()
})

test('mijn woning: een onbekend adres of een netwerkfout geeft een duidelijke melding', async () => {
  const onbekend = inScope(() => useWoning(bestandsBronnen({ zoekAdres: async () => null })))
  assert.equal(await onbekend.resultaat.laad('x'), false)
  assert.match(onbekend.resultaat.fout.value, /niet gevonden/)
  onbekend.stop()

  const offline = inScope(() => useWoning(bestandsBronnen({ zoekAdres: async () => { throw new Error('offline') } })))
  assert.equal(await offline.resultaat.laad('x'), false)
  assert.match(offline.resultaat.fout.value, /internetverbinding/)
  assert.equal(offline.resultaat.laden.value, false)
  offline.stop()
})

test('adres zoeken: zoekt pas na drie tekens en een korte pauze, en kiest met het toetsenbord', async () => {
  const gezocht = []
  const gekozen = []
  const { resultaat: zoeker, stop } = inScope(() => useAdresZoeken({
    zoekSuggesties: async (term) => {
      gezocht.push(term)
      return [{ id: '1', weergavenaam: `${term} 1` }, { id: '2', weergavenaam: `${term} 2` }]
    },
    onKies: (suggestie) => gekozen.push(suggestie.id),
  }))
  zoeker.zoekterm.value = 'La'
  await nextTick()
  await wacht(300)
  assert.deepEqual(gezocht, [])

  // Doortypen binnen de pauze: alleen de laatste zoekterm telt.
  zoeker.zoekterm.value = 'Lan'
  await nextTick()
  await wacht(100)
  zoeker.zoekterm.value = 'Lange'
  await nextTick()
  await wacht(300)
  assert.deepEqual(gezocht, ['Lange'], 'tijdens het typen wordt niet bij elke letter gezocht')
  assert.equal(zoeker.suggesties.value.length, 2)

  const toets = (key) => zoeker.onKey({ key, preventDefault() {} })
  toets('ArrowDown')
  toets('ArrowDown')
  assert.equal(zoeker.actief.value, 1)
  toets('Enter')
  assert.deepEqual(gekozen, ['2'])
  assert.equal(zoeker.zoekterm.value, 'Lange 2')
  assert.equal(zoeker.suggesties.value.length, 0)
  stop()
})

test('homepage: kerncijfers en de mini-kaart komen via de poort', async () => {
  const { resultaat: home, stop } = inScope(() => useHomepage(bestandsBronnen()))
  assert.equal(home.kaartvoorbeeld, 'data/zeeland-kansen-preview.svg')
  await home.laad()
  assert.ok(home.cijfers.value.woningen > 0)
  assert.ok(home.cijfers.value.kansrijkeBuurten <= home.cijfers.value.buurten)
  stop()

  const offline = inScope(() => useHomepage(bestandsBronnen({ laadKansen: async () => { throw new Error('offline') } })))
  await offline.resultaat.laad()
  assert.equal(offline.resultaat.cijfers.value, null, 'zonder cijfers blijft de homepage bruikbaar')
  offline.stop()
})
