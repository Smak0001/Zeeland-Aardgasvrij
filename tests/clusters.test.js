import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { CLUSTER_INSTELLINGEN, aanpakVoorCluster, beschrijfCluster, groeiClusters, maakVakjes, mediaan, naarGraden, naarMeters, overBuurtgrenzen, randen } from '../src/domain/services/clusters.js'

const clusterData = JSON.parse(readFileSync(new URL('../public/data/zeeland-clusters.json', import.meta.url)))
const kaart = JSON.parse(readFileSync(new URL('../public/data/zeeland-buurten-2026.geojson', import.meta.url)))

// Woningen midden in vakje (i, j) van het raster, ver weg van echte coördinaten is niet nodig.
const BASIS = naarMeters([3.8, 51.5]).map((waarde) => Math.floor(waarde / 100))
function woningenIn(i, j, aantal, bouwjaar, extra = {}) {
  const positie = naarGraden([(BASIS[0] + i + 0.5) * 100, (BASIS[1] + j + 0.5) * 100])
  return Array.from({ length: aantal }, () => ({ positie, bouwjaar, appartement: false, buurt: 'BU1', ...extra }))
}

test('de projectie naar meters en terug geeft dezelfde plek', () => {
  const [lon, lat] = naarGraden(naarMeters([3.61, 51.49]))
  assert.ok(Math.abs(lon - 3.61) < 1e-9 && Math.abs(lat - 51.49) < 1e-9)
  assert.equal(mediaan([1970, 1960, 1980, 2000]), 1975)
  assert.equal(mediaan([]), null)
})

test('aangrenzende vakjes van hetzelfde type en bouwjaar vormen samen één cluster', () => {
  const vakjes = maakVakjes([...woningenIn(0, 0, 20, 1970), ...woningenIn(1, 0, 20, 1972), ...woningenIn(2, 0, 20, 1968)])
  const clusters = groeiClusters(vakjes)
  assert.equal(clusters.length, 1)
  assert.equal(clusters[0].vakjes.length, 3)
})

test('een ander bouwjaar of een ander type begint een nieuwe cluster', () => {
  const vakjes = maakVakjes([
    ...woningenIn(0, 0, 40, 1970),
    ...woningenIn(1, 0, 40, 2000),
    ...woningenIn(2, 0, 40, 2001, { appartement: true }),
  ])
  const clusters = groeiClusters(vakjes)
  assert.equal(clusters.length, 3)
  assert.deepEqual(clusters.map((cluster) => cluster.type).sort(), ['appartementen', 'grondgebonden', 'grondgebonden'])
})

test('vakjes die niet aan elkaar grenzen of maar met een hoek raken zijn aparte clusters', () => {
  const clusters = groeiClusters(maakVakjes([...woningenIn(0, 0, 40, 1970), ...woningenIn(1, 1, 40, 1970)]))
  assert.equal(clusters.length, 2)
})

test('gemengde vakjes en kleine clusters tellen niet mee', () => {
  const gemengd = [...woningenIn(0, 0, 20, 1900), ...woningenIn(0, 0, 20, 2010)]
  assert.equal(groeiClusters(maakVakjes(gemengd)).length, 0)
  assert.equal(groeiClusters(maakVakjes(woningenIn(0, 0, CLUSTER_INSTELLINGEN.minWoningen - 1, 1970))).length, 0)
})

test('een cluster kan niet blijven doorgroeien naar steeds jongere woningen', () => {
  // Elk vakje is 5 jaar jonger dan het vorige: buren lijken op elkaar, de uiteinden niet.
  const woningen = [0, 1, 2, 3, 4, 5, 6].flatMap((i) => woningenIn(i, 0, 20, 1950 + i * 5))
  const clusters = groeiClusters(maakVakjes(woningen))
  assert.ok(clusters.length > 1)
  for (const cluster of clusters) {
    const medianen = cluster.vakjes.map((vakje) => vakje.mediaan)
    assert.ok(Math.max(...medianen) - Math.min(...medianen) <= CLUSTER_INSTELLINGEN.maxSpreidingJaren)
  }
})

test('de rand van een groep vakjes volgt alleen de buitenkant', () => {
  const ringOf = (cellen) => randen(cellen.map(([i, j]) => ({ i, j })))
  assert.deepEqual(ringOf([[0, 0], [1, 0]]).map((ring) => ring.length), [5]) // rechthoek: 4 hoeken + sluitpunt
  assert.deepEqual(ringOf([[0, 0], [1, 0], [0, 1]]).map((ring) => ring.length), [7]) // L-vorm: 6 hoeken
  // Een ring van 8 vakjes rond een leeg midden: buitenrand en gat.
  const ring = []
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (i !== 1 || j !== 1) ring.push([i, j])
  assert.equal(ringOf(ring).length, 2)
})

test('een clusterbeschrijving telt woningen per buurt en geeft de bouwjaren zonder uitschieters', () => {
  const woningen = [
    ...woningenIn(0, 0, 18, 1970, { buurt: 'BU1' }),
    ...woningenIn(1, 0, 18, 1972, { buurt: 'BU2' }),
    ...woningenIn(1, 0, 1, 2020, { buurt: 'BU2' }),
  ]
  const [cluster] = groeiClusters(maakVakjes(woningen), { ...CLUSTER_INSTELLINGEN, minWoningen: 10 })
  const beschrijving = beschrijfCluster(cluster)
  assert.equal(beschrijving.woningen, 37)
  assert.deepEqual(beschrijving.buurten, { BU2: 19, BU1: 18 })
  assert.equal(beschrijving.jaarTot, 1972)
  assert.ok(overBuurtgrenzen(beschrijving))
  const [lon, lat] = beschrijving.ringen[0][0]
  assert.ok(lon > 3.79 && lon < 3.81 && lat > 51.49 && lat < 51.51, 'ringen staan in graden rond Zeeland')
})

test('de aanpak volgt het bouwjaar en noemt bij appartementen een collectieve oplossing', () => {
  assert.match(aanpakVoorCluster({ mediaan: 1965, type: 'grondgebonden' })[0], /na-isoleren/)
  assert.match(aanpakVoorCluster({ mediaan: 2005, type: 'grondgebonden' })[0], /Bouwbesluit/)
  assert.equal(aanpakVoorCluster({ mediaan: 1985, type: 'grondgebonden' }).length, 1)
  assert.match(aanpakVoorCluster({ mediaan: 1985, type: 'appartementen' })[1], /warmtenet/)
})

test('het clusterbestand bevat samenhangende clusters binnen Zeeland met bestaande buurten', () => {
  const { clusters, metadata } = clusterData
  const buurtcodes = new Set(kaart.features.map((feature) => feature.id))
  assert.ok(clusters.length > 100)
  assert.ok(clusters.some((cluster) => cluster.overBuurtgrenzen))
  for (const cluster of clusters) {
    assert.ok(cluster.woningen >= metadata.instellingen.minWoningen, cluster.id)
    assert.ok(cluster.jaarTot - cluster.jaarVan <= metadata.instellingen.maxSpreidingCluster, cluster.id)
    for (const code of Object.keys(cluster.buurten)) assert.ok(buurtcodes.has(code), `${cluster.id}: ${code}`)
    for (const [lon, lat] of cluster.ringen.flat()) assert.ok(lon > 3.3 && lon < 4.3 && lat > 51.2 && lat < 51.8, cluster.id)
  }
})
