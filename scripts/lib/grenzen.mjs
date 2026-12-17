// CBS-grenzen in twee versies:
// - volledig, in data/cbs/ (niet in git): voor de scripts die woningen aan buurten koppelen;
// - vereenvoudigd, in public/data/: voor de site, ruim 80% kleiner en sneller op een telefoon.
// Vereenvoudigen gebeurt met mapshaper, dat gedeelde grenzen gedeeld houdt: er ontstaan geen
// gaten of overlappen tussen buurten.
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import mapshaper from 'mapshaper'

export const JAAR = 2026
export const VOLLEDIG = new URL('../../data/cbs/', import.meta.url)
export const SITE = new URL('../../public/data/', import.meta.url)

// Punten die minder dan 5 meter van de lijn afwijken vallen weg. Op het zoomniveau waarop de
// site een buurt toont (tot 14) is dat minder dan één pixel. 5 decimalen is ongeveer 1 meter.
export const INTERVAL_METER = 5
export const DECIMALEN = 5

export const bestandsnaam = (laag) => `zeeland-${laag}-${JAAR}.geojson`

export async function vereenvoudig(collectie) {
  const invoer = JSON.stringify({ type: 'FeatureCollection', features: collectie.features })
  const uitvoer = await mapshaper.applyCommands(
    `-i in.json -simplify interval=${INTERVAL_METER} keep-shapes -o out.json precision=${10 ** -DECIMALEN}`,
    { 'in.json': invoer },
  )
  const features = JSON.parse(uitvoer['out.json']).features
  // Alleen de geometrie verandert; volgorde, codes en eigenschappen blijven precies gelijk.
  if (features.length !== collectie.features.length) throw new Error('Vereenvoudigen veranderde het aantal gebieden')
  return {
    ...collectie,
    metadata: {
      ...collectie.metadata,
      coordinatePrecision: DECIMALEN,
      vereenvoudigd: { intervalMeter: INTERVAL_METER, decimalen: DECIMALEN, gereedschap: 'mapshaper' },
    },
    features: collectie.features.map((feature, index) => {
      if (features[index].id !== feature.id) throw new Error(`Volgorde veranderd bij ${feature.id}`)
      return { ...feature, geometry: features[index].geometry }
    }),
  }
}

// De buurtgrenzen voor de scripts: volledig als ze er zijn, anders de versie van de site.
export async function leesBuurtgrenzen() {
  const volledig = new URL(bestandsnaam('buurten'), VOLLEDIG)
  if (existsSync(volledig)) return JSON.parse(await readFile(volledig, 'utf8'))
  console.warn('Let op: data/cbs/ ontbreekt, we gebruiken de vereenvoudigde grenzen. Draai eerst `npm run data:update`.')
  return JSON.parse(await readFile(new URL(bestandsnaam('buurten'), SITE), 'utf8'))
}
