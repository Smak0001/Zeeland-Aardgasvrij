// Kleuren die alleen voor de weergave bestaan. De kleuren van de kansklassen en energielabels
// staan in het domein, omdat ook de scripts (voorbeeldkaart) ze gebruiken.
import { BOUWPERIODEN } from '../domain/opportunities.js'
import { periodeVanCluster } from '../domain/clusters.js'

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
