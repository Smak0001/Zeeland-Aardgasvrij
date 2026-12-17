import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { LABELS, labelVan } from '../src/domain/model/energielabels.js'
import { labelProfiel, telLabels, voegLabelsToe } from '../src/domain/services/labeltelling.js'
import { aggregeerWijken } from '../src/domain/services/kansberekening.js'

test('A+ en beter tellen als A; onbekende waarden geven geen label', () => {
  assert.equal(labelVan('A++++'), 'A')
  assert.equal(labelVan('A'), 'A')
  assert.equal(labelVan('G'), 'G')
  assert.equal(labelVan(''), null)
  assert.equal(labelVan(undefined), null)
})

test('het labelprofiel geeft aandelen, dekking en de grootste groep', () => {
  const profiel = labelProfiel({ A: 10, B: 10, C: 5, D: 5, E: 20, F: 30, G: 20 }, 200)
  assert.equal(profiel.metLabel, 100)
  assert.equal(profiel.dekking, 0.5)
  assert.equal(profiel.aandelen.F, 0.3)
  assert.equal(profiel.groep, 'slecht')
  assert.ok(Math.abs(profiel.groepen.goed - 0.2) < 1e-9)
  assert.equal(labelProfiel({ A: 0 }, 10), null)
  assert.equal(labelProfiel(null, 10), null)
})

test('labels per buurt worden objecten en een wijk telt ze op', () => {
  const [buurt, zonder] = voegLabelsToe([{ code: 'BU1' }, { code: 'BU2' }], { BU1: [1, 2, 3, 4, 5, 6, 7] })
  assert.deepEqual(buurt.labels, { A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7 })
  assert.equal(zonder.labels, null)
  assert.deepEqual(telLabels([buurt, buurt, zonder]).G, 14)

  const extra = { wijkcode: 'WK1', wijknaam: 'Wijk', weq: 10, kostenTotaal: 1000, variant: 's1a', kosten: 100, woningen: 10 }
  const [wijk] = aggregeerWijken([{ ...buurt, ...extra }, { ...zonder, ...extra }])
  assert.equal(wijk.labels.A, 1)
})

const bestand = new URL('../public/data/zeeland-energielabels.json', import.meta.url)
test('het labelbestand telt per bestaande buurt de woningen per label', { skip: !existsSync(bestand) && 'geen labelbestand' }, () => {
  const data = JSON.parse(readFileSync(bestand))
  const kaart = JSON.parse(readFileSync(new URL('../public/data/zeeland-buurten-2026.geojson', import.meta.url)))
  const codes = new Set(kaart.features.map((feature) => feature.id))
  assert.deepEqual(data.metadata.labels, LABELS)
  for (const [code, telling] of Object.entries(data.buurten)) {
    assert.ok(codes.has(code), code)
    assert.equal(telling.length, LABELS.length)
    assert.ok(telling.every((aantal) => Number.isInteger(aantal) && aantal >= 0))
  }
})
