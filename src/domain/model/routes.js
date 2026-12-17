// Domain Model: de strategieën en varianten van PBL en de routes die gemeenten kiezen.

export const STRATEGIEEN = {
  S1: 'Elektrische warmtepomp per woning (all-electric)',
  S2: 'Warmtenet met middelhoge of hoge temperatuur',
  S3: 'Warmtenet met lage temperatuur',
  S4: 'Hybride warmtepomp met groen gas',
}

// Gemeenten kiezen in hun warmteplan een route per wijk. S2 en S3 zijn voor hen
// allebei een collectief warmtenet; het verschil zit in temperatuur en bron.
export const ROUTES = {
  warmtenet: { label: 'Warmtenet', strategieen: ['S2', 'S3'] },
  'all-electric': { label: 'All-electric', strategieen: ['S1'] },
  hybride: { label: 'Hybride (groen gas)', strategieen: ['S4'] },
}

// Labels B en D zijn het isolatieniveau waar PBL de woningen in die variant naartoe brengt.
export const VARIANTEN = {
  s1a: 'Luchtwarmtepomp; woningen isoleren tot label B',
  s1b: 'Bodemwarmtepomp; woningen isoleren tot label B',
  s2a: 'Warmtenet op restwarmte; woningen isoleren tot label B',
  s2b: 'Warmtenet op aardwarmte (alleen waar beschikbaar); woningen isoleren tot label B',
  s2c: 'Warmtenet op aardwarmte; woningen isoleren tot label B',
  s2d: 'Warmtenet op restwarmte; woningen isoleren tot label D',
  s2e: 'Warmtenet op aardwarmte (alleen waar beschikbaar); woningen isoleren tot label D',
  s2f: 'Warmtenet op aardwarmte; woningen isoleren tot label D',
  s3a: 'Lagetemperatuur-warmtenet (30 °C); woningen isoleren tot label B',
  s3b: 'Warmtenet met warmte-koudeopslag (15 °C); woningen isoleren tot label B',
  s3c: 'Warmtenet met warmte-koudeopslag (15/70 °C); woningen isoleren tot label B',
  s3d: 'Warmtenet met warmte-koudeopslag (15/50 °C); woningen isoleren tot label B',
  s3e: 'Warmtenet met warmte uit oppervlaktewater; woningen isoleren tot label B',
  s3f: 'Lagetemperatuur-warmtenet (30/70 °C); woningen isoleren tot label D',
  s3g: 'Warmtenet met warmte-koudeopslag (15 °C); woningen isoleren tot label D',
  s3h: 'Warmtenet met warmte-koudeopslag (15/70 °C); woningen isoleren tot label D',
  s4a: 'Hybride warmtepomp met groen gas; woningen isoleren tot label B',
  s4b: 'Hybride warmtepomp met groen gas; woningen isoleren tot label D',
}

export function strategieVan(variant) {
  const match = /^s([1-4])/i.exec(variant ?? '')
  return match ? `S${match[1]}` : null
}

export function routeVan(variant) {
  const strategie = strategieVan(variant)
  return Object.keys(ROUTES).find((route) => ROUTES[route].strategieen.includes(strategie)) ?? null
}

// Een buurt heeft één route; een wijk de route met de meeste woningen.
export function routeVanGebied(gebied) {
  return gebied.route !== undefined ? gebied.route : routeVan(gebied.variant)
}

// Altijd PBL's goedkoopste route, ook als met `metRoute` één route voor heel Zeeland wordt vergeleken.
export function goedkoopsteRouteVan(gebied) {
  if (!gebied) return null
  if (gebied.goedkoopsteRoute !== undefined) return gebied.goedkoopsteRoute
  return routeVanGebied(gebied.goedkoopsteVariant !== undefined ? { variant: gebied.goedkoopsteVariant } : gebied)
}

export const MIN_GROEN_GAS_AANDEEL = 0.5
