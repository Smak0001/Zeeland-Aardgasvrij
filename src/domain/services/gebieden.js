// Domain Service: buurten en wijken als GeoJSON-features voorbereiden, zoeken, filteren
// en het gebied bij een locatie vinden.
import { NIVEAUS } from '../model/gebieden.js'
import { puntInPolygoon } from './geometrie.js'

// Geeft elk feature zijn niveau mee en sorteert op naam en daarna gemeente.
export function bereidGebiedenVoor(features, niveau) {
  const { naamVeld } = NIVEAUS[niveau]
  return features
    .map((feature) => ({ ...feature, properties: { ...feature.properties, niveau } }))
    .sort((a, b) => a.properties[naamVeld].localeCompare(b.properties[naamVeld], 'nl')
      || a.properties.gemeentenaam.localeCompare(b.properties.gemeentenaam, 'nl'))
}

function normaliseer(waarde) {
  return waarde.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('nl').trim()
}

export function filterGebieden(features, gemeentecode, zoekterm, naamVeld = 'buurtnaam') {
  const zoek = normaliseer(zoekterm)
  return features.filter(({ properties }) =>
    (!gemeentecode || properties.gemeentecode === gemeentecode)
    && (!zoek || normaliseer(properties[naamVeld]).includes(zoek)))
}

export function gebiedOpLocatie(features, lengtegraad, breedtegraad) {
  const punt = [lengtegraad, breedtegraad]
  return features.find(({ geometry }) => (geometry.type === 'Polygon'
    ? puntInPolygoon(punt, geometry.coordinates)
    : geometry.coordinates.some((polygon) => puntInPolygoon(punt, polygon)))) ?? null
}

export function gemeentenVan(features) {
  const gemeenten = new Map(features.map(({ properties }) =>
    [properties.gemeentecode, { code: properties.gemeentecode, naam: properties.gemeentenaam }]))
  return [...gemeenten.values()].sort((a, b) => a.naam.localeCompare(b.naam, 'nl'))
}
