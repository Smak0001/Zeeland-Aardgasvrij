// De databestanden van de site zelf (public/data). Elk bestand wordt één keer opgehaald
// en gedeeld tussen pagina's; mislukt het, dan proberen we het de volgende keer opnieuw.
// Hier wordt ook gecontroleerd of een bestand de vorm heeft die de rest verwacht.
import { haalJson } from './http.js'

const cache = new Map()

export function dataUrl(bestand) {
  return `${import.meta.env.BASE_URL}data/${bestand}`
}

function laad(bestand) {
  if (!cache.has(bestand)) {
    cache.set(bestand, haalJson(dataUrl(bestand)).catch((error) => {
      cache.delete(bestand)
      throw error
    }))
  }
  return cache.get(bestand)
}

const GEBIEDSBESTANDEN = {
  buurt: 'zeeland-buurten-2026.geojson',
  wijk: 'zeeland-wijken-2026.geojson',
}

export async function laadGebieden(niveau) {
  const data = await laad(GEBIEDSBESTANDEN[niveau])
  if (data.type !== 'FeatureCollection' || !Array.isArray(data.features) || !data.features.length) {
    throw new Error('Ongeldig kaartbestand')
  }
  return data.features
}

// PBL-cijfers per buurt.
export async function laadKansen() {
  const data = await laad('zeeland-kansen.json')
  if (!Array.isArray(data.buurten)) throw new Error('Ongeldig kansenbestand')
  return data.buurten
}

// Bouwjaren en energielabels per buurt zijn een extraatje: ontbreekt het bestand, dan null.
export function laadBouwjaren() {
  return laad('zeeland-bouwjaren.json').then((data) => data.buurten ?? null, () => null)
}

export function laadEnergielabels() {
  return laad('zeeland-energielabels.json').then((data) => data.buurten ?? null, () => null)
}

export async function laadClusters() {
  const data = await laad('zeeland-clusters.json')
  if (!Array.isArray(data.clusters)) throw new Error('Ongeldig clusterbestand')
  return data.clusters
}

// Energielabels per verblijfsobject (BAG-nummer) voor één gemeente.
export function laadLabelsVanGemeente(gemeentecode) {
  return laad(`energielabels/${gemeentecode}.json`)
}

// De mini-kaart van de homepage, getekend door scripts/build-preview-map.mjs.
export function kaartvoorbeeldUrl() {
  return dataUrl('zeeland-kansen-preview.svg')
}
