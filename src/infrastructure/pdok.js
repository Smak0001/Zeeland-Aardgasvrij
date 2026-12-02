// Adres zoeken via de PDOK Locatieserver en gebouwgegevens uit de BAG.
// De URL-bouwers en omzetters zijn puur en los te testen; de zoek- en haal-functies doen de verzoeken.
import { fetchJson } from './http.js'

export const LOCATIESERVER = 'https://api.pdok.nl/bzk/locatieserver/search/v3_1'
export const BAG = 'https://api.pdok.nl/kadaster/bag/ogc/v2/collections'
const TIMEOUT = 20_000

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

// Verblijfsobject en pand uit de BAG naar de velden die we gebruiken.
export function gebouwUit(verblijfsobject, pand) {
  return {
    oppervlakte: verblijfsobject.properties.oppervlakte,
    gebruiksdoel: verblijfsobject.properties.gebruiksdoel,
    status: verblijfsobject.properties.status,
    bouwjaar: pand?.properties.bouwjaar ?? null,
    adressenInPand: pand?.properties.aantal_verblijfsobjecten ?? null,
    pandGeometrie: pand?.geometry ?? null,
  }
}

export async function zoekSuggesties(zoekterm, signal) {
  return suggestiesUit(await fetchJson(suggestUrl(zoekterm), { signal, timeout: TIMEOUT }))
}

export async function zoekAdres(id, signal) {
  return adresUit(await fetchJson(lookupUrl(id), { signal, timeout: TIMEOUT }))
}

export async function haalGebouw(identificatie, signal) {
  const antwoord = await fetchJson(verblijfsobjectUrl(identificatie), { signal, timeout: TIMEOUT })
  const verblijfsobject = antwoord.features?.[0]
  if (!verblijfsobject) return null
  const pandUrl = verblijfsobject.properties['pand.href']?.[0]
  const pand = pandUrl ? await fetchJson(`${pandUrl}?f=json`, { signal, timeout: TIMEOUT }) : null
  return gebouwUit(verblijfsobject, pand)
}
