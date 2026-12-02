// Buurten en wijken als GeoJSON-features: zoeken, filteren en het gebied bij een locatie.
import { puntInPolygoon } from './geometrie.js'

export const NIVEAUS = {
  buurt: { code: 'buurtcode', name: 'buurtnaam', singular: 'buurt', plural: 'buurten' },
  wijk: { code: 'wijkcode', name: 'wijknaam', singular: 'wijk', plural: 'wijken' },
}

// Werkt voor features die met `bereidGebiedenVoor` een niveau hebben gekregen.
export function codeVan(feature) {
  return feature.properties[NIVEAUS[feature.properties.niveau].code]
}

export function naamVan(feature) {
  return feature.properties[NIVEAUS[feature.properties.niveau].name]
}

// Geeft elk feature zijn niveau mee en sorteert op naam en daarna gemeente.
export function bereidGebiedenVoor(features, niveau) {
  const { name } = NIVEAUS[niveau]
  return features
    .map((feature) => ({ ...feature, properties: { ...feature.properties, niveau } }))
    .sort((a, b) => a.properties[name].localeCompare(b.properties[name], 'nl')
      || a.properties.gemeentenaam.localeCompare(b.properties.gemeentenaam, 'nl'))
}

function normalize(value) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('nl').trim()
}

export function filterNeighborhoods(features, municipalityCode, query, nameKey = 'buurtnaam') {
  const search = normalize(query)
  return features.filter(({ properties }) =>
    (!municipalityCode || properties.gemeentecode === municipalityCode)
    && (!search || normalize(properties[nameKey]).includes(search)))
}

export function findAreaAt(features, longitude, latitude) {
  const point = [longitude, latitude]
  return features.find(({ geometry }) => (geometry.type === 'Polygon'
    ? puntInPolygoon(point, geometry.coordinates)
    : geometry.coordinates.some((polygon) => puntInPolygoon(point, polygon)))) ?? null
}

export function getMunicipalities(features) {
  const municipalities = new Map(features.map(({ properties }) =>
    [properties.gemeentecode, { code: properties.gemeentecode, name: properties.gemeentenaam }]))
  return [...municipalities.values()].sort((a, b) => a.name.localeCompare(b.name, 'nl'))
}
