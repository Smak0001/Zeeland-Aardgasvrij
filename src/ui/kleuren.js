// Alle kleuren van de site. Ze horen bij de weergave, niet bij het domein; ook het script
// voor de voorbeeldkaart (scripts/build-preview-map.mjs) haalt de klassekleuren hier op.
import { BOUWPERIODEN } from '../domain/model/bouwperioden.js'
import { periodeVanCluster } from '../domain/services/clusters.js'

// Per kansklasse, van donkerblauw (zeer kansrijk) naar oranje; grijs zonder gegevens.
export const KLASSE_KLEUREN = {
  'zeer-kansrijk': '#08519c',
  kansrijk: '#6baed6',
  mogelijk: '#fdae6b',
  'minder-kansrijk': '#d94801',
  onbekend: '#bdbdbd',
}

// De gebruikelijke kleuren van het energielabel, van groen naar rood.
export const LABEL_KLEUREN = {
  A: '#00a651', B: '#4cb848', C: '#bfd730', D: '#fff200', E: '#fdb913', F: '#f37021', G: '#ed1c24',
}

// Van warm (oud, vaak slecht geïsoleerd) naar koel (nieuw); los van de kansklassekleuren.
export const PERIODE_KLEUREN = ['#7a4e2d', '#c08a4d', '#8fb9a8', '#2f6f73']

// Volgorde en kleuren van de routebalk op de homepage.
export const ROUTE_KLEUREN = { hybride: '#7fbfbd', warmtenet: '#006984', 'all-electric': '#233d5a' }

export function clusterKleur(cluster) {
  return PERIODE_KLEUREN[BOUWPERIODEN.findIndex((periode) => periode.key === periodeVanCluster(cluster))] ?? '#666'
}

// Tekst op een labelkleur: donker op de lichte (gele) labels, anders wit.
export function tekstOpLabel(letter) {
  return ['C', 'D', 'E'].includes(letter) ? '#1f2933' : '#fff'
}
