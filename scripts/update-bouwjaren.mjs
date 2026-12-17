import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { leesBuurtgrenzen } from './lib/grenzen.mjs'
import { gebiedOpLocatie } from '../src/domain/services/gebieden.js'
import { BOUWPERIODEN, bouwperiodeVanJaar } from '../src/domain/model/bouwperioden.js'

// Bouwjaar van de woningen per buurt, uit de BAG (Kadaster) via PDOK.
// Een woning is een verblijfsobject met een woonfunctie; het bouwjaar staat bij het pand
// waar het in ligt. We koppelen die twee en tellen per buurt hoeveel woningen er in elke
// bouwperiode vallen. Bron: https://api.pdok.nl/kadaster/bag/ogc/v2 (CC0)
const api = 'https://api.pdok.nl/kadaster/bag/ogc/v2/collections'
const cacheDirectory = new URL('../data/bag/', import.meta.url)
const refresh = process.argv.includes('--vernieuw')
await mkdir(cacheDirectory, { recursive: true })

// Woningen die bestaan of verbouwd worden; ingetrokken en niet-gerealiseerde objecten niet.
const BESTAANDE_STATUSSEN = new Set([
  'Verblijfsobject in gebruik',
  'Verblijfsobject in gebruik (niet ingemeten)',
  'Verbouwing verblijfsobject',
  'Verblijfsobject buiten gebruik',
])

// Volledige grenzen, zodat woningen vlak bij een buurtgrens in de goede buurt vallen.
const buurtData = await leesBuurtgrenzen()
const buurten = buurtData.features

// Zeeland in tegels van 0,1 graad, zodat we meerdere tegels tegelijk kunnen ophalen.
const bounds = [Infinity, Infinity, -Infinity, -Infinity]
for (const { geometry } of buurten) {
  for (const polygon of geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates) {
    for (const [x, y] of polygon[0]) {
      bounds[0] = Math.min(bounds[0], x); bounds[1] = Math.min(bounds[1], y)
      bounds[2] = Math.max(bounds[2], x); bounds[3] = Math.max(bounds[3], y)
    }
  }
}
const step = 0.1
const tiles = []
for (let x = Math.floor(bounds[0] / step) * step; x < bounds[2]; x += step) {
  for (let y = Math.floor(bounds[1] / step) * step; y < bounds[3]; y += step) {
    tiles.push([x, y, x + step, y + step].map((value) => Number(value.toFixed(4))))
  }
}

async function fetchJson(url) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { headers: { accept: 'application/geo+json' }, signal: AbortSignal.timeout(120_000) })
      if (response.ok) return await response.json()
      if (attempt >= 5 || (response.status < 500 && response.status !== 429)) {
        throw new Error(`PDOK gaf ${response.status} voor ${url}`)
      }
    } catch (error) {
      if (attempt >= 5) throw error
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 2000))
  }
}

// Haalt alle pagina's van één tegel op en bewaart alleen de velden die we nodig hebben.
// Met `isActueel` kan een tegel uit een oudere versie van dit script opnieuw worden opgehaald.
async function fetchTile(collection, tile, extraQuery, pick, isActueel = () => true) {
  const name = `${collection}-${tile.join('_')}.json`
  const file = new URL(name, cacheDirectory)
  if (!refresh && existsSync(file)) {
    const cached = JSON.parse(await readFile(file, 'utf8'))
    if (isActueel(cached)) return cached
  }
  const items = []
  let url = `${api}/${collection}/items?f=json&limit=1000&bbox=${tile.join(',')}${extraQuery}`
  while (url) {
    const page = await fetchJson(url)
    for (const feature of page.features) items.push(pick(feature))
    url = page.links.find((link) => link.rel === 'next')?.href
  }
  await writeFile(file, JSON.stringify(items))
  return items
}

async function inParallel(items, limit, task) {
  const results = []
  let next = 0
  let done = 0
  await Promise.all(Array.from({ length: limit }, async () => {
    while (next < items.length) {
      const index = next++
      results[index] = await task(items[index])
      if (++done % 10 === 0 || done === items.length) console.log(`  ${done}/${items.length} tegels`)
    }
  }))
  return results.flat()
}

console.log(`Woningen ophalen (${tiles.length} tegels)…`)
const verblijfsobjecten = (await inParallel(tiles, 6, (tile) => fetchTile('verblijfsobject', tile, '&provincie_naam=Zeeland',
  ({ id, properties, geometry }) => [
    id,
    properties.status,
    (properties.gebruiksdoel ?? '').split(',').includes('woonfunctie'),
    (properties['pand.href'] ?? []).map((href) => href.split('/').pop()),
    geometry.coordinates.map((value) => Number(value.toFixed(6))),
    // Het BAG-nummer van 16 cijfers; daarmee koppelen we de energielabels van EP-Online.
    properties.identificatie,
  ],
  // Tegels van voor het BAG-nummer hebben 5 velden per woning; die halen we opnieuw op.
  (cached) => cached.every((item) => item.length >= 6))))
// Een object op een tegelrand komt twee keer terug; we tellen het één keer.
const woningen = [...new Map(verblijfsobjecten
  .filter(([, status, woonfunctie]) => woonfunctie && BESTAANDE_STATUSSEN.has(status))
  .map((item) => [item[0], item])).values()]
console.log(`${woningen.length} woningen in de BAG`)

console.log('Panden ophalen…')
const pandTiles = tiles.filter((tile) => woningen.some(([, , , , [x, y]]) => x >= tile[0] && x <= tile[2] && y >= tile[1] && y <= tile[3]))
const panden = new Map(await inParallel(pandTiles, 6, (tile) => fetchTile('pand', tile, '',
  ({ id, properties }) => [id, properties.bouwjaar ?? null])))

// Snelle eerste selectie op omhullende rechthoek, daarna de precieze punt-in-polygoontest.
const boxes = buurten.map((feature) => {
  const box = [Infinity, Infinity, -Infinity, -Infinity]
  for (const polygon of feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates) {
    for (const [x, y] of polygon[0]) {
      box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y)
      box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y)
    }
  }
  return { feature, box }
})

const result = new Map(buurten.map(({ properties }) => [properties.buurtcode, { perioden: BOUWPERIODEN.map(() => 0), onbekend: 0 }]))
let buitenBuurt = 0
for (const [, , , pandIds, [x, y]] of woningen) {
  const candidates = boxes.filter(({ box }) => x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3]).map(({ feature }) => feature)
  const buurt = gebiedOpLocatie(candidates, x, y)
  if (!buurt) { buitenBuurt++; continue }
  // Ligt een woning in meer panden, dan nemen we het oudste bekende bouwjaar.
  const jaren = pandIds.map((id) => panden.get(id)).filter(Number.isFinite)
  const index = jaren.length ? BOUWPERIODEN.indexOf(bouwperiodeVanJaar(Math.min(...jaren))) : -1
  const telling = result.get(buurt.properties.buurtcode)
  if (index < 0) telling.onbekend++
  else telling.perioden[index]++
}

const totals = BOUWPERIODEN.map((_, index) => [...result.values()].reduce((sum, item) => sum + item.perioden[index], 0))
BOUWPERIODEN.forEach((periode, index) => console.log(`${periode.label}: ${totals[index]} woningen`))
console.log(`Zonder (geldig) bouwjaar: ${[...result.values()].reduce((sum, item) => sum + item.onbekend, 0)}`)
console.log(`Buiten een buurtgrens (bijvoorbeeld op het water): ${buitenBuurt}`)

const output = {
  metadata: {
    title: 'BAG bouwjaren van woningen — Zeeuwse buurten',
    source: 'https://api.pdok.nl/kadaster/bag/ogc/v2',
    license: 'CC0',
    retrievedAt: new Date().toISOString(),
    perioden: BOUWPERIODEN.map(({ key, label }) => ({ key, label })),
    fields: {
      perioden: 'aantal woningen (verblijfsobjecten met woonfunctie) per bouwperiode, in de volgorde van metadata.perioden',
      onbekend: 'woningen waarvan het pand geen geldig bouwjaar heeft',
    },
  },
  buurten: Object.fromEntries([...result].sort(([a], [b]) => a.localeCompare(b))),
}
await writeFile(new URL('../public/data/zeeland-bouwjaren.json', import.meta.url), JSON.stringify(output))
console.log(`${result.size} buurten opgeslagen in public/data/zeeland-bouwjaren.json`)
