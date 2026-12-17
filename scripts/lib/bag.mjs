import { readdir, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { APPARTEMENT_VANAF } from '../../src/domain/model/woningtypes.js'
import { leesBuurtgrenzen } from './grenzen.mjs'
import { gebiedOpLocatie } from '../../src/domain/services/gebieden.js'
import { bouwperiodeVanJaar } from '../../src/domain/model/bouwperioden.js'

// Leest de woningen uit de BAG-tegels die `npm run data:bouwjaren` in data/bag/ bewaart,
// met bouwjaar, pand en buurt. Gedeeld door de scripts voor clusters en energielabels.
const cacheDirectory = new URL('../../data/bag/', import.meta.url)

export const BESTAANDE_STATUSSEN = new Set([
  'Verblijfsobject in gebruik',
  'Verblijfsobject in gebruik (niet ingemeten)',
  'Verbouwing verblijfsobject',
  'Verblijfsobject buiten gebruik',
])

export async function leesBagWoningen({ appartementVanaf = APPARTEMENT_VANAF } = {}) {
  if (!existsSync(cacheDirectory)) throw new Error('Geen BAG-tegels gevonden. Draai eerst npm run data:bouwjaren.')
  const files = await readdir(cacheDirectory)
  const read = async (prefix) => (await Promise.all(files.filter((name) => name.startsWith(`${prefix}-`))
    .map(async (name) => JSON.parse(await readFile(new URL(name, cacheDirectory), 'utf8'))))).flat()

  const verblijfsobjecten = new Map((await read('verblijfsobject'))
    .filter(([, status, woonfunctie]) => woonfunctie && BESTAANDE_STATUSSEN.has(status))
    .map((item) => [item[0], item]))
  const bouwjaren = new Map(await read('pand'))

  // Hoeveel woningen er in elk pand liggen: veel woningen in één pand = appartementencomplex.
  const woningenPerPand = new Map()
  for (const [, , , pandIds] of verblijfsobjecten.values()) {
    for (const id of pandIds) woningenPerPand.set(id, (woningenPerPand.get(id) ?? 0) + 1)
  }

  const buurtData = await leesBuurtgrenzen()
  const boxes = buurtData.features.map((feature) => {
    const box = [Infinity, Infinity, -Infinity, -Infinity]
    for (const polygon of feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates) {
      for (const [x, y] of polygon[0]) {
        box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y)
        box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y)
      }
    }
    return { feature, box }
  })

  const woningen = [...verblijfsobjecten.values()].map(([, , , pandIds, [x, y], identificatie]) => {
    const candidates = boxes.filter(({ box }) => x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3]).map(({ feature }) => feature)
    // Zoals bij de bouwjaren per buurt: het oudste geldige bouwjaar als een woning in meer panden ligt.
    const jaren = pandIds.map((id) => bouwjaren.get(id)).filter((jaar) => bouwperiodeVanJaar(jaar))
    return {
      id: identificatie ?? null,
      positie: [x, y],
      bouwjaar: jaren.length ? Math.min(...jaren) : null,
      appartement: pandIds.some((id) => woningenPerPand.get(id) >= appartementVanaf),
      buurt: gebiedOpLocatie(candidates, x, y)?.properties.buurtcode ?? null,
    }
  })
  return { woningen, buurten: buurtData.features, panden: bouwjaren.size }
}
