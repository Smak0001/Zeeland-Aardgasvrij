import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { puntInPolygoon, puntInRing, puntInRingen } from '../src/domain/geometrie.js'
import { NIVEAUS, bereidGebiedenVoor, codeVan, naamVan } from '../src/domain/neighborhoods.js'
import {
  goedkoopsteRouteVan, kansenPerNiveau, meerkostenTovGoedkoopste, metRoute, metScores,
} from '../src/domain/opportunities.js'
import { labelProfielVanCluster, periodeVanCluster } from '../src/domain/clusters.js'

const kansen = JSON.parse(readFileSync(new URL('../public/data/zeeland-kansen.json', import.meta.url)))

// De lagen mogen alleen naar binnen wijzen: ui -> application -> infrastructure/domain, en domain nergens heen.
const REGELS = {
  domain: ['domain'],
  infrastructure: ['infrastructure'],
  application: ['application', 'domain', 'infrastructure'],
}

test('elke laag importeert alleen wat hij mag', () => {
  for (const [laag, toegestaan] of Object.entries(REGELS)) {
    const map = new URL(`../src/${laag}/`, import.meta.url)
    for (const bestand of readdirSync(map)) {
      const bron = readFileSync(new URL(bestand, map), 'utf8')
      for (const [, pad] of bron.matchAll(/from '\.\.\/([^/']+)\//g)) {
        assert.ok(toegestaan.includes(pad), `${laag}/${bestand} importeert uit ${pad}`)
      }
      if (laag === 'domain') assert.doesNotMatch(bron, /from '(vue|leaflet)/, `${bestand} hoort framework-vrij te zijn`)
    }
  }
})

test('punt in ring, polygoon met gat en even-oneven over ringen', () => {
  const buiten = [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]
  const gat = [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]]
  assert.equal(puntInRing([5, 5], buiten), true)
  assert.equal(puntInRing([11, 5], buiten), false)
  assert.equal(puntInPolygoon([5, 5], [buiten, gat]), false)
  assert.equal(puntInPolygoon([2, 2], [buiten, gat]), true)
  assert.equal(puntInRingen([5, 5], [buiten, gat]), false)
  assert.equal(puntInRingen([2, 2], [buiten, gat]), true)
})

test('gebieden krijgen hun niveau en zijn op naam gesorteerd', () => {
  const features = bereidGebiedenVoor([
    { properties: { wijkcode: 'WK2', wijknaam: 'Zuid', gemeentenaam: 'A' } },
    { properties: { wijkcode: 'WK1', wijknaam: 'Noord', gemeentenaam: 'A' } },
  ], 'wijk')
  assert.deepEqual(features.map(naamVan), ['Noord', 'Zuid'])
  assert.equal(codeVan(features[0]), 'WK1')
  assert.equal(NIVEAUS.wijk.plural, 'wijken')
})

test('kansen per niveau geven scores voor buurten en wijken', () => {
  const { buurt, wijk } = kansenPerNiveau(kansen.buurten)
  assert.equal(buurt.size, kansen.buurten.length)
  assert.ok(wijk.size > 0)
  assert.deepEqual([...buurt.values()].map((item) => item.klasse), [...metScores(kansen.buurten).values()].map((item) => item.klasse))
})

test('bij een vergeleken route blijven de goedkoopste route en kosten bekend', () => {
  const { buurt, wijk } = kansenPerNiveau(kansen.buurten, 'all-electric')
  const metBeide = [...buurt.values()].find((item) => Number.isFinite(item.kosten) && Number.isFinite(item.goedkoopsteKosten))
  assert.ok(metBeide)
  assert.ok(meerkostenTovGoedkoopste(metBeide) >= -1e-9, 'een vaste route is nooit goedkoper dan de goedkoopste')
  const origineel = kansen.buurten.find((item) => item.code === metBeide.code)
  assert.equal(goedkoopsteRouteVan(metBeide), goedkoopsteRouteVan(origineel))
  assert.ok([...wijk.values()].some((item) => item.goedkoopsteRoute !== undefined))
  assert.equal(meerkostenTovGoedkoopste({ kosten: 10, goedkoopsteKosten: 5, groenGasAandeel: 0.6 }), null)
  assert.equal(metRoute(kansen.buurten, ''), kansen.buurten)
})

test('clusters krijgen een periode en een labelprofiel', () => {
  assert.equal(periodeVanCluster({ mediaan: 1968.4 }), '1946-1974')
  assert.equal(labelProfielVanCluster({ woningen: 10 }), null)
  const profiel = labelProfielVanCluster({ woningen: 10, labels: [1, 1, 0, 0, 0, 0, 8] })
  assert.equal(profiel.groep, 'slecht')
  assert.equal(profiel.metLabel, 10)
})
