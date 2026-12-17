// Bewaakt het onion-model: elke afhankelijkheid wijst naar binnen, naar het domein.
//
//          ┌──────────────── ui ─────────────── infrastructure ───────────────┐   buitenste ring
//          │   ┌──────────────────── application ────────────────────────┐    │   use-cases + poort
//          │   │   ┌──────────────── domain/services ──────────────┐     │    │   berekeningen
//          │   │   │            domain/model (kern)                │     │    │   begrippen
//
// main.js is de composition root: de enige plek die alle ringen kent en ze aan elkaar koppelt.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { BRON_FUNCTIES, controleerBronnen } from '../src/application/poorten.js'
import { laadKansenkaartData, laadZeelandCijfers } from '../src/application/kansenData.js'
import { maakBronnen } from '../src/infrastructure/bronnen.js'
import { bestandsBronnen } from './helpers/bestandsBronnen.js'

const SRC = fileURLToPath(new URL('../src/', import.meta.url))

// Van binnen naar buiten. Een ring mag alleen uit zichzelf en uit de ringen erbinnen importeren.
const RINGEN = ['domain/model', 'domain/services', 'application', 'buiten']
// De twee delen van de buitenste ring kennen elkaar niet: de UI praat via de application-laag.
const BUITEN = ['infrastructure', 'ui']
const COMPOSITIE = 'main.js'

// Bibliotheken per ring. Het domein is puur JavaScript; de application-laag gebruikt alleen de
// reactiviteit van Vue; de adapters in de infrastructuur hebben niets met de UI te maken.
const PAKKETTEN = {
  'domain/model': [],
  'domain/services': [],
  application: ['vue'],
  infrastructure: [],
  ui: null, // alles
}
// Rechtstreeks de buitenwereld aanspreken mag alleen in de buitenste ring.
const BUITENWERELD = /\bfetch\(|\bnavigator\.|\bdocument\.|\bwindow\.|\blocalStorage\b|import\.meta\.env/

function bestanden(map) {
  return readdirSync(map).flatMap((naam) => {
    const pad = join(map, naam)
    return statSync(pad).isDirectory() ? bestanden(pad) : [pad]
  })
}

// 'domain/model', 'domain/services', 'application', 'infrastructure', 'ui' of 'main.js'.
function deelVan(pad) {
  const rel = relative(SRC, pad).split(sep).join('/')
  if (rel === COMPOSITIE) return COMPOSITIE
  if (rel.startsWith('domain/model/')) return 'domain/model'
  if (rel.startsWith('domain/services/')) return 'domain/services'
  const map = rel.split('/')[0]
  if (['application', 'infrastructure', 'ui'].includes(map)) return map
  // App.vue, router.js en de opmaak horen bij de UI.
  if (['App.vue', 'router.js'].includes(rel) || rel.startsWith('assets/')) return 'ui'
  return null
}

const ringVan = (deel) => (BUITEN.includes(deel) ? 'buiten' : deel)

// Alle imports: `import x from '...'`, `export ... from '...'`, `import '...'` en `import('...')`.
function importsVan(bron) {
  const patronen = [/\bfrom\s+['"]([^'"]+)['"]/g, /\bimport\s+['"]([^'"]+)['"]/g, /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g]
  return patronen.flatMap((patroon) => [...bron.matchAll(patroon)].map((match) => match[1]))
}

const code = bestanden(SRC).filter((pad) => /\.(js|vue)$/.test(pad))

test('elk bestand in src hoort bij een ring', () => {
  for (const pad of code) assert.ok(deelVan(pad), `${relative(SRC, pad)} hoort bij geen enkele ring`)
})

test('afhankelijkheden wijzen alleen naar binnen', () => {
  for (const pad of code) {
    const deel = deelVan(pad)
    if (deel === COMPOSITIE) continue
    for (const spec of importsVan(readFileSync(pad, 'utf8'))) {
      if (!spec.startsWith('.')) continue
      const doel = deelVan(resolve(dirname(pad), spec))
      const naam = relative(SRC, pad)
      assert.notEqual(doel, COMPOSITIE, `${naam} importeert de composition root`)
      assert.ok(
        RINGEN.indexOf(ringVan(doel)) <= RINGEN.indexOf(ringVan(deel)),
        `${naam} (${deel}) importeert ${spec} uit een ring verder naar buiten (${doel})`,
      )
      if (ringVan(deel) === 'buiten' && ringVan(doel) === 'buiten') {
        assert.equal(doel, deel, `${naam} (${deel}) importeert ${spec} uit ${doel}: die kennen elkaar niet`)
      }
    }
  }
})

test('elke ring gebruikt alleen de bibliotheken die erbij horen', () => {
  for (const pad of code) {
    const toegestaan = PAKKETTEN[deelVan(pad)]
    if (!toegestaan) continue
    for (const spec of importsVan(readFileSync(pad, 'utf8'))) {
      if (spec.startsWith('.')) continue
      const pakket = spec.split('/')[0]
      assert.ok(toegestaan.includes(pakket), `${relative(SRC, pad)} gebruikt ${spec}`)
    }
  }
})

test('alleen de buitenste ring spreekt de browser of het netwerk aan', () => {
  for (const pad of code) {
    if (ringVan(deelVan(pad)) === 'buiten' || deelVan(pad) === COMPOSITIE) continue
    assert.doesNotMatch(readFileSync(pad, 'utf8'), BUITENWERELD, `${relative(SRC, pad)} spreekt de buitenwereld aan`)
  }
})

test('de infrastructuur vult de hele poort in', () => {
  const bronnen = maakBronnen()
  for (const naam of BRON_FUNCTIES) assert.equal(typeof bronnen[naam], 'function', naam)
  assert.throws(() => controleerBronnen({ ...bronnen, zoekAdres: undefined }), /zoekAdres/)
})

// Een adapter die de bestanden van schijf leest (tests/helpers): de use-cases werken ermee zonder
// één regel te veranderen. Zo test je de application-laag los van de rest.
test('de use-cases werken met elke adapter die de poort invult', async () => {
  const bronnen = bestandsBronnen()
  const data = await laadKansenkaartData(bronnen)
  assert.ok(data.gebieden.buurt.length > 0 && data.gebieden.wijk.length > 0)
  assert.equal(data.gebieden.buurt[0].properties.niveau, 'buurt')
  assert.ok(data.buurten.some((buurt) => buurt.bouwjaren) && data.buurten.some((buurt) => buurt.labels))
  const cijfers = await laadZeelandCijfers(bronnen)
  assert.equal(cijfers.buurten, data.buurten.length)
  assert.ok(cijfers.kansrijkeWoningen <= cijfers.woningen)
})
