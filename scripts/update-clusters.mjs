import { readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { leesBagWoningen } from './lib/bag.mjs'
import { CLUSTER_INSTELLINGEN, beschrijfCluster, groeiClusters, maakVakjes, overBuurtgrenzen } from '../src/domain/services/clusters.js'
import { LABELS } from '../src/domain/model/energielabels.js'

// Woningclusters over de buurtgrenzen heen, uit de BAG-tegels die
// `npm run data:bouwjaren` in data/bag/ bewaart. Uitleg van de werkwijze: src/domain/services/clusters.js.
// Staan de energielabels per woning er (`npm run data:energielabels`), dan tellen we die per cluster.
const { woningen, buurten, panden } = await leesBagWoningen({ appartementVanaf: CLUSTER_INSTELLINGEN.appartementVanaf })
console.log(`${woningen.length} woningen, ${panden} panden`)

const labelFile = new URL('../data/ep-online/zeeland-labels.json', import.meta.url)
const labels = existsSync(labelFile) ? JSON.parse(await readFile(labelFile, 'utf8')) : null
console.log(labels ? `${Object.keys(labels).length} energielabels per woning` : 'Geen energielabels gevonden; clusters zonder labels')
for (const woning of woningen) woning.label = labels?.[woning.id] ?? null

const buurtInfo = new Map(buurten.map(({ properties }) => [properties.buurtcode, properties]))
const vakjes = maakVakjes(woningen)
const clusters = groeiClusters(vakjes)
  .map((cluster) => {
    const beschrijving = beschrijfCluster(cluster)
    if (!labels) return beschrijving
    const telling = LABELS.map(() => 0)
    for (const vakje of cluster.vakjes) {
      for (const woning of vakje.woningen) if (woning.label) telling[LABELS.indexOf(woning.label)]++
    }
    return { ...beschrijving, labels: telling }
  })
  .sort((a, b) => b.woningen - a.woningen)
  .map((cluster, index) => {
    const hoofdbuurt = buurtInfo.get(Object.keys(cluster.buurten)[0])
    return {
      id: `C${String(index + 1).padStart(4, '0')}`,
      gemeentecode: hoofdbuurt?.gemeentecode ?? null,
      gemeente: hoofdbuurt?.gemeentenaam ?? null,
      overBuurtgrenzen: overBuurtgrenzen(cluster),
      ...cluster,
    }
  })

const inCluster = clusters.reduce((som, cluster) => som + cluster.woningen, 0)
console.log(`${vakjes.size} vakjes van ${CLUSTER_INSTELLINGEN.vakje} m, ${clusters.length} clusters`)
console.log(`${inCluster} van ${woningen.length} woningen in een cluster (${Math.round((inCluster / woningen.length) * 100)}%)`)
console.log(`${clusters.filter((cluster) => cluster.overBuurtgrenzen).length} clusters liggen over een buurtgrens`)

const output = {
  metadata: {
    title: 'Woningclusters naar bouwjaar en type — Zeeland',
    source: 'https://api.pdok.nl/kadaster/bag/ogc/v2' + (labels ? ' en https://www.ep-online.nl (RVO)' : ''),
    license: labels ? 'BAG: CC0; energielabels: EP-Online (RVO)' : 'CC0',
    retrievedAt: new Date().toISOString(),
    instellingen: CLUSTER_INSTELLINGEN,
    fields: {
      type: 'grondgebonden of appartementen (meer dan de helft van de woningen in een pand met minstens appartementVanaf woningen)',
      woningen: 'aantal woningen (verblijfsobjecten met woonfunctie) in de cluster',
      appartementen: 'waarvan in een appartementencomplex',
      mediaan: 'mediane bouwjaar',
      jaarVan: '10e percentiel van de bouwjaren',
      jaarTot: '90e percentiel van de bouwjaren',
      buurten: 'aantal woningen per CBS-buurtcode',
      overBuurtgrenzen: 'true als minstens twee buurten elk 10% of meer van de woningen hebben',
      ringen: 'buitenranden en gaten als ringen van [lon, lat]; teken met de even-oneven-regel',
      ...(labels && { labels: 'aantal woningen met energielabel A (inclusief A+ en beter) t/m G, in die volgorde' }),
    },
  },
  clusters,
}
await writeFile(new URL('../public/data/zeeland-clusters.json', import.meta.url), JSON.stringify(output))
console.log(`${clusters.length} clusters opgeslagen in public/data/zeeland-clusters.json`)
