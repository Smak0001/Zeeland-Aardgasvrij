// Een adapter voor de poort uit src/application/poorten.js die de databestanden van schijf
// leest in plaats van via de browser. Zo draaien de use-cases in Node zonder één regel te
// veranderen. Functies die een test zelf wil bepalen, geef je mee als `extra`.
import { readFileSync } from 'node:fs'
import { controleerBronnen } from '../../src/application/poorten.js'

const cache = new Map()
function lees(bestand) {
  if (!cache.has(bestand)) cache.set(bestand, JSON.parse(readFileSync(new URL(`../../public/data/${bestand}`, import.meta.url))))
  return cache.get(bestand)
}

const nietGebruikt = (naam) => () => { throw new Error(`${naam} hoort in deze test niet aangeroepen te worden`) }

export function bestandsBronnen(extra = {}) {
  return controleerBronnen({
    laadGebieden: async (niveau) => lees(niveau === 'buurt' ? 'zeeland-buurten-2026.geojson' : 'zeeland-wijken-2026.geojson').features,
    laadKansen: async () => lees('zeeland-kansen.json').buurten,
    laadBouwjaren: async () => lees('zeeland-bouwjaren.json').buurten,
    laadEnergielabels: async () => lees('zeeland-energielabels.json').buurten,
    laadClusters: async () => lees('zeeland-clusters.json').clusters,
    laadLabelsVanGemeente: async (gemeentecode) => lees(`energielabels/${gemeentecode}.json`),
    kaartvoorbeeldUrl: () => 'data/zeeland-kansen-preview.svg',
    zoekSuggesties: nietGebruikt('zoekSuggesties'),
    zoekAdres: nietGebruikt('zoekAdres'),
    haalGebouw: nietGebruikt('haalGebouw'),
    bepaalLocatie: nietGebruikt('bepaalLocatie'),
    ...extra,
  })
}
