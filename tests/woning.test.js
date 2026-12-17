import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { isAppartement } from '../src/domain/model/woningtypes.js'
import { puntInRingen } from '../src/domain/services/geometrie.js'
import { aanpakVoorWoning, clusterVanPunt } from '../src/domain/services/woning.js'
import {
  adresUit, gebouwUit, opzoekUrl, puntUitWkt, suggestieUrl, suggestiesUit, verblijfsobjectUrl,
} from '../src/infrastructure/pdok.js'

test('de zoek-URL beperkt tot adressen in Zeeland', () => {
  const url = new URL(suggestieUrl('  Nieuweweg 1 '))
  assert.equal(url.searchParams.get('q'), 'Nieuweweg 1')
  assert.deepEqual(url.searchParams.getAll('fq'), ['type:adres', 'provincienaam:Zeeland'])
  assert.equal(new URL(opzoekUrl('adr-1')).searchParams.get('id'), 'adr-1')
  assert.equal(new URL(verblijfsobjectUrl('0654010000000395')).searchParams.get('identificatie'), '0654010000000395')
})

test('een lookup-antwoord wordt een adres met BAG-nummer, buurt en locatie', () => {
  const adres = adresUit({
    response: {
      docs: [{
        type: 'adres', id: 'adr-1', weergavenaam: 'Nieuweweg 1, 4435AB Baarland', adresseerbaarobject_id: '0654010000000395',
        buurtcode: 'BU06540101', buurtnaam: 'Kern Baarland', gemeentecode: '0654', gemeentenaam: 'Borsele',
        centroide_ll: 'POINT(3.88208751 51.40854966)',
      }],
    },
  })
  assert.equal(adres.verblijfsobject, '0654010000000395')
  assert.equal(adres.buurtcode, 'BU06540101')
  assert.deepEqual(adres.positie, [3.88208751, 51.40854966])
  assert.equal(adresUit({ response: { docs: [] } }), null)
  assert.equal(adresUit({ response: { docs: [{ type: 'weg' }] } }), null)
  assert.deepEqual(suggestiesUit({ response: { docs: [{ id: 'a', weergavenaam: 'X', score: 1 }] } }), [{ id: 'a', weergavenaam: 'X' }])
  assert.equal(puntUitWkt('geen punt'), null)
})

test('een punt in een gat van een cluster ligt er niet in', () => {
  const buiten = [[0, 0], [3, 0], [3, 3], [0, 3], [0, 0]]
  const gat = [[1, 1], [2, 1], [2, 2], [1, 2], [1, 1]]
  assert.ok(puntInRingen([0.5, 0.5], [buiten, gat]))
  assert.ok(!puntInRingen([1.5, 1.5], [buiten, gat]))
  assert.ok(!puntInRingen([5, 5], [buiten, gat]))
  const clusters = [{ id: 'C1', ringen: [buiten, gat] }]
  assert.equal(clusterVanPunt([0.5, 0.5], clusters).id, 'C1')
  assert.equal(clusterVanPunt([1.5, 1.5], clusters), null)
  assert.equal(clusterVanPunt(null, clusters), null)
})

test('de aanpak volgt eerst het label en anders het bouwjaar', () => {
  assert.match(aanpakVoorWoning({ bouwjaar: 1930, energieklasse: 'A+' })[0], /al goed geïsoleerd/)
  assert.match(aanpakVoorWoning({ bouwjaar: 2010, energieklasse: 'F' })[0], /Isoleer eerst/)
  assert.match(aanpakVoorWoning({ bouwjaar: 1970, energieklasse: 'C' })[0], /beperkt na-isoleren/)
  assert.match(aanpakVoorWoning({ bouwjaar: 1965 })[0], /isolatie-eisen/)
  assert.deepEqual(aanpakVoorWoning({}), [])
  assert.equal(aanpakVoorWoning({ bouwjaar: 2005, appartement: true }).length, 2)
  assert.ok(isAppartement(4) && !isAppartement(3) && !isAppartement(null))
})

test('de labelbestanden per gemeente bevatten BAG-nummers van die gemeente', () => {
  const map = new URL('../public/data/energielabels/', import.meta.url)
  const bestanden = readdirSync(map)
  assert.equal(bestanden.length, 13)
  for (const bestand of bestanden) {
    const gemeente = bestand.replace('.json', '')
    const labels = JSON.parse(readFileSync(new URL(bestand, map)))
    for (const [id, [klasse, jaar]] of Object.entries(labels)) {
      assert.ok(id.startsWith(gemeente) && id.length === 16, id)
      assert.match(klasse, /^[A-G]/)
      assert.ok(jaar >= 2000 && jaar <= 2030, `${id}: ${jaar}`)
    }
  }
})

test('BAG-verblijfsobject en pand worden gebouwgegevens', () => {
  const gebouw = gebouwUit(
    { properties: { oppervlakte: 120, gebruiksdoel: ['woonfunctie'], status: 'Verblijfsobject in gebruik' } },
    { properties: { bouwjaar: 1968, aantal_verblijfsobjecten: 1 }, geometry: { type: 'Polygon', coordinates: [] } },
  )
  assert.equal(gebouw.bouwjaar, 1968)
  assert.equal(gebouw.adressenInPand, 1)
  assert.equal(gebouwUit({ properties: {} }, null).bouwjaar, null)
})
