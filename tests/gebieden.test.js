import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import test from 'node:test'
import { filterGebieden, gebiedOpLocatie, gemeentenVan } from '../src/domain/services/gebieden.js'

const collection = JSON.parse(readFileSync(new URL('../public/data/zeeland-buurten-2026.geojson', import.meta.url)))
const features = collection.features

test('de bron bevat unieke buurtgrenzen uit alle dertien Zeeuwse gemeenten', () => {
  assert.equal(collection.type, 'FeatureCollection')
  assert.equal(collection.metadata.year, 2026)
  assert.deepEqual(gemeentenVan(features).map(({ code }) => code).sort(), [
    'GM0654', 'GM0664', 'GM0677', 'GM0678', 'GM0687', 'GM0703', 'GM0715',
    'GM0716', 'GM0717', 'GM0718', 'GM1676', 'GM1695', 'GM1714',
  ].sort())
  assert.equal(new Set(features.map((feature) => feature.id)).size, features.length)
  for (const feature of features) {
    assert.match(feature.properties.buurtcode, /^BU\d{8}$/)
    assert.ok(feature.properties.buurtnaam)
    assert.ok(['Polygon', 'MultiPolygon'].includes(feature.geometry.type))
    assert.ok(feature.geometry.coordinates.length)
  }
})

test('een gemeentefilter toont uitsluitend de buurten van die gemeente', () => {
  const results = filterGebieden(features, 'GM0687', '')
  assert.ok(results.length > 0)
  assert.ok(results.every(({ properties }) => properties.gemeentenaam === 'Middelburg (Z.)'))
  assert.equal(filterGebieden(features, '', '').length, features.length)
})

test('zoeken werkt onafhankelijk van hoofdletters en combineert met een gemeente', () => {
  const results = filterGebieden(features, 'GM0687', '  GRIFFIOEN  ')
  assert.ok(results.length > 0)
  assert.ok(results.every(({ properties }) => properties.gemeentecode === 'GM0687'
    && properties.buurtnaam.toLowerCase().includes('griffioen')))
  assert.deepEqual(filterGebieden(features, '', 'een-buurt-die-niet-bestaat'), [])
})

test('een locatie wordt gekoppeld aan de buurt waarin hij ligt', () => {
  // Het Abdijplein in Middelburg.
  const abdij = gebiedOpLocatie(features, 3.6114, 51.5003)
  assert.equal(abdij?.properties.buurtcode, 'BU06870003')
  // Brussel ligt buiten Zeeland.
  assert.equal(gebiedOpLocatie(features, 4.3517, 50.8503), null)
})

test('een gat in een buurt (bijvoorbeeld water) telt niet als binnen de buurt', () => {
  const square = (size) => [[0, 0], [size, 0], [size, size], [0, size], [0, 0]]
  const donut = { properties: {}, geometry: { type: 'Polygon', coordinates: [square(10), square(4)] } }
  assert.equal(gebiedOpLocatie([donut], 2, 2), null)
  assert.equal(gebiedOpLocatie([donut], 7, 7), donut)
})

test('de kaartbestanden van de site zijn vereenvoudigd en blijven klein', () => {
  for (const laag of ['buurten', 'wijken']) {
    const bestand = new URL(`../public/data/zeeland-${laag}-2026.geojson`, import.meta.url)
    const collectie = JSON.parse(readFileSync(bestand))
    assert.ok(collectie.metadata.vereenvoudigd, `${laag}: gemaakt met npm run data:update of data:vereenvoudig`)
    assert.ok(statSync(bestand).size < 2_000_000, `${laag}: meer dan 2 MB; is het bestand per ongeluk volledig?`)
  }
})
