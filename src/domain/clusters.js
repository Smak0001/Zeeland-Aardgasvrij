// Woningclusters: groepen woningen die bij elkaar liggen, ongeveer even oud zijn en van
// hetzelfde type zijn, los van de CBS-buurtgrenzen. Voor zo'n groep past vaak één aanpak
// (bijvoorbeeld een rij jaren-70-woningen die eerst na-geïsoleerd moet worden, of een paar
// appartementencomplexen die samen op een warmtenet kunnen).
//
// Werkwijze: we leggen een raster van vakjes over Zeeland, berekenen per vakje het
// mediane bouwjaar en het type, en laten vanuit de vakjes met de meeste woningen een
// cluster groeien over aangrenzende vakjes die erop lijken.
// Alles in dit bestand is pure rekenlogica, zodat het los te testen is.
import { labelProfiel, labelsUitArray } from './energielabels.js'
import { bouwperiodeVanJaar } from './opportunities.js'

export const CLUSTER_INSTELLINGEN = {
  vakje: 100, // meter
  maxVerschilJaren: 8, // vakje mag zoveel jaar afwijken van het startvakje
  maxSpreidingJaren: 15, // verschil tussen oudste en jongste vakje in één cluster
  maxSpreidingCluster: 20, // jaren tussen 10e en 90e percentiel van de woningen; daarboven is het gemengd
  minWoningen: 30, // kleinere clusters laten we weg
  appartementVanaf: 4, // een pand met zoveel woningen of meer telt als appartementencomplex
}

export const WONINGTYPES = {
  grondgebonden: 'Grondgebonden woningen',
  appartementen: 'Appartementen',
}

// Eenvoudige projectie naar meters rond Zeeland; nauwkeurig genoeg voor vakjes van 100 m.
const LAT0 = 51.5
const M_PER_GRAAD_LAT = 110_574
const M_PER_GRAAD_LON = 111_320 * Math.cos((LAT0 * Math.PI) / 180)

export function naarMeters([lon, lat]) {
  return [lon * M_PER_GRAAD_LON, lat * M_PER_GRAAD_LAT]
}

export function naarGraden([x, y]) {
  return [x / M_PER_GRAAD_LON, y / M_PER_GRAAD_LAT]
}

export function mediaan(waarden) {
  if (!waarden.length) return null
  const gesorteerd = [...waarden].sort((a, b) => a - b)
  const midden = gesorteerd.length >> 1
  return gesorteerd.length % 2 ? gesorteerd[midden] : (gesorteerd[midden - 1] + gesorteerd[midden]) / 2
}

export function percentiel(gesorteerd, p) {
  if (!gesorteerd.length) return null
  return gesorteerd[Math.min(gesorteerd.length - 1, Math.max(0, Math.round(p * (gesorteerd.length - 1))))]
}

// woningen: [{ positie: [lon, lat], bouwjaar: number|null, appartement: boolean, buurt: string|null }]
export function maakVakjes(woningen, grootte = CLUSTER_INSTELLINGEN.vakje) {
  const vakjes = new Map()
  for (const woning of woningen) {
    const [x, y] = naarMeters(woning.positie)
    const i = Math.floor(x / grootte)
    const j = Math.floor(y / grootte)
    const sleutel = `${i},${j}`
    if (!vakjes.has(sleutel)) vakjes.set(sleutel, { sleutel, i, j, woningen: [] })
    vakjes.get(sleutel).woningen.push(woning)
  }
  for (const vakje of vakjes.values()) {
    const jaren = vakje.woningen.map((woning) => woning.bouwjaar).filter(Number.isFinite).sort((a, b) => a - b)
    vakje.mediaan = mediaan(jaren)
    vakje.spreiding = jaren.length ? percentiel(jaren, 0.9) - percentiel(jaren, 0.1) : null
    const appartementen = vakje.woningen.filter((woning) => woning.appartement).length
    vakje.type = appartementen * 2 > vakje.woningen.length ? 'appartementen' : 'grondgebonden'
  }
  return vakjes
}

const BUREN = [[1, 0], [-1, 0], [0, 1], [0, -1]]

// Een vakje met woningen uit heel verschillende jaren (een oude dorpskern met nieuwbouw
// ertussen) is gemengd en hoort in geen enkele cluster.
function samenhangend(vakje, instellingen) {
  return vakje.mediaan !== null && vakje.spreiding <= instellingen.maxSpreidingCluster
}

// Laat clusters groeien vanuit de vakjes met de meeste woningen. Een buurvakje komt erbij
// als het hetzelfde type heeft, niet te veel afwijkt van het startvakje en de cluster
// als geheel niet te veel jaren gaat beslaan.
export function groeiClusters(vakjes, instellingen = CLUSTER_INSTELLINGEN) {
  const toegewezen = new Set()
  const clusters = []
  const starters = [...vakjes.values()]
    .filter((vakje) => samenhangend(vakje, instellingen))
    .sort((a, b) => b.woningen.length - a.woningen.length || a.sleutel.localeCompare(b.sleutel))

  for (const start of starters) {
    if (toegewezen.has(start.sleutel)) continue
    const leden = [start]
    toegewezen.add(start.sleutel)
    let oudste = start.mediaan
    let jongste = start.mediaan
    for (let k = 0; k < leden.length; k++) {
      for (const [di, dj] of BUREN) {
        const buur = vakjes.get(`${leden[k].i + di},${leden[k].j + dj}`)
        if (!buur || toegewezen.has(buur.sleutel) || !samenhangend(buur, instellingen) || buur.type !== start.type) continue
        if (Math.abs(buur.mediaan - start.mediaan) > instellingen.maxVerschilJaren) continue
        if (Math.max(jongste, buur.mediaan) - Math.min(oudste, buur.mediaan) > instellingen.maxSpreidingJaren) continue
        oudste = Math.min(oudste, buur.mediaan)
        jongste = Math.max(jongste, buur.mediaan)
        toegewezen.add(buur.sleutel)
        leden.push(buur)
      }
    }
    const woningen = leden.flatMap((vakje) => vakje.woningen)
    const jaren = woningen.map((woning) => woning.bouwjaar).filter(Number.isFinite).sort((a, b) => a - b)
    const spreiding = percentiel(jaren, 0.9) - percentiel(jaren, 0.1)
    if (woningen.length >= instellingen.minWoningen && spreiding <= instellingen.maxSpreidingCluster) {
      clusters.push({ type: start.type, vakjes: leden })
    }
  }
  return clusters
}

// De buitenrand van een groep vakjes als ringen van hoekpunten (in rastercoördinaten).
// Randen die maar bij één vakje horen liggen op de buitenkant; die rijgen we aan elkaar.
// Gaten in een cluster worden ook een ring; met de 'evenodd'-vulregel van Leaflet worden
// die vanzelf als gat getekend.
export function randen(vakjes) {
  const binnen = new Set(vakjes.map((vakje) => `${vakje.i},${vakje.j}`))
  const volgende = new Map()
  const voegToe = (van, naar) => {
    const sleutel = van.join(',')
    if (!volgende.has(sleutel)) volgende.set(sleutel, [])
    volgende.get(sleutel).push(naar)
  }
  // Randen tegen de klok in rond elk vakje; alleen waar geen buurvakje ligt.
  for (const { i, j } of vakjes) {
    if (!binnen.has(`${i},${j - 1}`)) voegToe([i, j], [i + 1, j])
    if (!binnen.has(`${i + 1},${j}`)) voegToe([i + 1, j], [i + 1, j + 1])
    if (!binnen.has(`${i},${j + 1}`)) voegToe([i + 1, j + 1], [i, j + 1])
    if (!binnen.has(`${i - 1},${j}`)) voegToe([i, j + 1], [i, j])
  }
  const ringen = []
  for (const [startSleutel, uitgangen] of volgende) {
    while (uitgangen.length) {
      const ring = [startSleutel.split(',').map(Number)]
      let punt = uitgangen.pop()
      while (punt.join(',') !== startSleutel) {
        ring.push(punt)
        punt = volgende.get(punt.join(',')).pop()
      }
      ring.push(ring[0])
      ringen.push(vereenvoudig(ring))
    }
  }
  return ringen
}

// Haalt tussenpunten op rechte stukken weg, zodat het bestand kleiner wordt.
function vereenvoudig(ring) {
  const punten = ring.slice(0, -1)
  const over = punten.filter((punt, index) => {
    const vorige = punten[(index - 1 + punten.length) % punten.length]
    const volgende = punten[(index + 1) % punten.length]
    return (punt[0] - vorige[0]) * (volgende[1] - punt[1]) !== (punt[1] - vorige[1]) * (volgende[0] - punt[0])
  })
  return [...over, over[0]]
}

// Samenvatting van een cluster voor de kaart.
export function beschrijfCluster(cluster, grootte = CLUSTER_INSTELLINGEN.vakje) {
  const woningen = cluster.vakjes.flatMap((vakje) => vakje.woningen)
  const jaren = woningen.map((woning) => woning.bouwjaar).filter(Number.isFinite).sort((a, b) => a - b)
  const buurten = {}
  for (const woning of woningen) if (woning.buurt) buurten[woning.buurt] = (buurten[woning.buurt] ?? 0) + 1
  return {
    type: cluster.type,
    woningen: woningen.length,
    appartementen: woningen.filter((woning) => woning.appartement).length,
    mediaan: mediaan(jaren),
    // Het middelste 80% van de bouwjaren; uitschieters (één nieuw huis) tellen niet mee.
    jaarVan: percentiel(jaren, 0.1),
    jaarTot: percentiel(jaren, 0.9),
    buurten: Object.fromEntries(Object.entries(buurten).sort((a, b) => b[1] - a[1])),
    ringen: randen(cluster.vakjes).map((ring) => ring.map(([i, j]) => naarGraden([i * grootte, j * grootte])
      .map((waarde) => Number(waarde.toFixed(5))))),
  }
}

// Een cluster die over meer dan één CBS-buurt ligt: precies wat de buurtkaart niet laat zien.
export function overBuurtgrenzen(cluster, drempel = 0.1) {
  return Object.values(cluster.buurten).filter((aantal) => aantal >= cluster.woningen * drempel).length > 1
}

// Wat het bouwjaar en type vaak betekenen voor de aanpak. Een eerste richting, geen advies:
// de woningen zelf moeten nog bekeken worden.
export function aanpakVoorCluster(cluster) {
  const punten = []
  if (cluster.mediaan < 1975) {
    punten.push('Gebouwd voordat er isolatie-eisen waren. Reken op na-isoleren (spouwmuur, dak, vloer en glas) en op aandacht voor ventilatie voordat een warmtepomp goed werkt.')
  } else if (cluster.mediaan < 1992) {
    punten.push('Gebouwd met de eerste isolatie-eisen. Vaak is beperkt na-isoleren genoeg; let vooral op het glas en de ventilatie.')
  } else {
    punten.push('Gebouwd onder het Bouwbesluit en meestal goed geïsoleerd. Vaak kan de cv-ketel zonder grote verbouwing worden vervangen door een warmtepomp.')
  }
  if (cluster.type === 'appartementen') {
    punten.push('Veel woningen dicht op elkaar in complexen. Daardoor interessant voor een warmtenet of een collectieve warmtepomp; de eigenaar, VvE of woningcorporatie is dan het eerste aanspreekpunt.')
  }
  return punten
}

export function clusterTitel(cluster) {
  const periode = cluster.jaarVan === cluster.jaarTot ? `${cluster.jaarVan}` : `${cluster.jaarVan}–${cluster.jaarTot}`
  return `${WONINGTYPES[cluster.type]} · ${periode}`
}

// De bouwperiode (key uit BOUWPERIODEN) van het mediane bouwjaar.
export function periodeVanCluster(cluster) {
  return bouwperiodeVanJaar(Math.round(cluster.mediaan))?.key ?? null
}

// Het labelprofiel van een cluster uit het databestand, of null zonder labels.
export function labelProfielVanCluster(cluster) {
  return cluster.labels ? labelProfiel(labelsUitArray(cluster.labels), cluster.woningen) : null
}
