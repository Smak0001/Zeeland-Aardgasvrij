// Alles over één woning: adres zoeken via de PDOK Locatieserver, gebouwgegevens uit de BAG,
// het energielabel uit EP-Online en de buurt en cluster uit de eigen data.
// Dit bestand bevat alleen pure functies (URL's maken, antwoorden omzetten, rekenen),
// zodat het los te testen is; de pagina doet de verzoeken zelf.
import { aanpakVoorCluster } from './clusters.js'
import { labelVan } from './energielabels.js'
import { bouwperiodeVanJaar } from './opportunities.js'

export const LOCATIESERVER = 'https://api.pdok.nl/bzk/locatieserver/search/v3_1'
export const BAG = 'https://api.pdok.nl/kadaster/bag/ogc/v2/collections'

// Vanaf zoveel adressen in één pand spreken we van een appartementencomplex, net als bij de clusters.
export const APPARTEMENT_VANAF = 4

export function suggestUrl(zoekterm, rows = 8) {
  const params = new URLSearchParams({ q: zoekterm.trim(), rows: String(rows) })
  params.append('fq', 'type:adres')
  params.append('fq', 'provincienaam:Zeeland')
  return `${LOCATIESERVER}/suggest?${params}`
}

export function lookupUrl(id) {
  return `${LOCATIESERVER}/lookup?${new URLSearchParams({ id })}`
}

export function verblijfsobjectUrl(identificatie) {
  return `${BAG}/verblijfsobject/items?${new URLSearchParams({ f: 'json', identificatie })}`
}

// 'POINT(3.88 51.40)' -> [3.88, 51.40]
export function puntUitWkt(wkt) {
  const match = /POINT\(\s*(-?[\d.]+)\s+(-?[\d.]+)\s*\)/.exec(wkt ?? '')
  return match ? [Number(match[1]), Number(match[2])] : null
}

export function suggestiesUit(antwoord) {
  return (antwoord?.response?.docs ?? []).map(({ id, weergavenaam }) => ({ id, weergavenaam }))
}

// Het antwoord van /lookup naar de velden die we gebruiken.
export function adresUit(antwoord) {
  const doc = antwoord?.response?.docs?.[0]
  if (!doc || doc.type !== 'adres') return null
  return {
    id: doc.id,
    weergavenaam: doc.weergavenaam,
    verblijfsobject: doc.adresseerbaarobject_id ?? null,
    buurtcode: doc.buurtcode ?? null,
    buurtnaam: doc.buurtnaam ?? null,
    wijkcode: doc.wijkcode ?? null,
    gemeentecode: doc.gemeentecode ?? null,
    gemeentenaam: doc.gemeentenaam ?? null,
    positie: puntUitWkt(doc.centroide_ll),
  }
}

// Ligt het punt binnen de ringen? Met de even-oneven-regel, net zoals de kaart de clusters
// tekent: een punt in een gat ligt er niet in.
export function puntInRingen([x, y], ringen) {
  let binnen = false
  for (const ring of ringen) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i]
      const [xj, yj] = ring[j]
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) binnen = !binnen
    }
  }
  return binnen
}

export function clusterVanPunt(positie, clusters) {
  if (!positie) return null
  return clusters?.find((cluster) => puntInRingen(positie, cluster.ringen)) ?? null
}

export function isAppartement(aantalAdressenInPand) {
  return aantalAdressenInPand >= APPARTEMENT_VANAF
}

// Wat bouwjaar, label en type vaak betekenen. Het label zegt meer dan het bouwjaar, want
// veel oudere woningen zijn al na-geïsoleerd; zonder label vallen we terug op het bouwjaar.
export function aanpakVoorWoning({ bouwjaar, energieklasse, appartement }) {
  const punten = []
  const label = labelVan(energieklasse)
  if (['A', 'B'].includes(label)) {
    punten.push(`Met label ${energieklasse} is de woning al goed geïsoleerd. Vaak kan de cv-ketel zonder grote verbouwing worden vervangen door een (hybride) warmtepomp.`)
  } else if (['C', 'D'].includes(label)) {
    punten.push(`Met label ${energieklasse} is er nog wat te winnen. Vaak is beperkt na-isoleren genoeg (bijvoorbeeld glas, dak of vloer) voordat een warmtepomp goed werkt.`)
  } else if (label) {
    punten.push(`Met label ${energieklasse} kost verwarmen veel energie. Isoleer eerst (spouwmuur, dak, vloer en glas) en let op ventilatie; daarna pas een warmtepomp.`)
  } else if (bouwperiodeVanJaar(bouwjaar)) {
    punten.push(...aanpakVoorCluster({ mediaan: bouwjaar, type: 'grondgebonden' }))
  }
  if (appartement) {
    punten.push('De woning ligt in een gebouw met meerdere woningen. Een collectieve oplossing, zoals een warmtenet of een gedeelde warmtepomp, regel je samen met de VvE of de verhuurder.')
  }
  return punten
}
