// De adapters die samen de poort `Bronnen` uit de application-laag invullen: de databestanden
// van de site, PDOK en BAG, en de locatie van de browser. Deze ring kent de application-laag
// (hij implementeert diens poort), maar de application-laag kent deze ring niet.
import { controleerBronnen } from '../application/poorten.js'
import { bepaalLocatie } from './geolocatie.js'
import { haalGebouw, zoekAdres, zoekSuggesties } from './pdok.js'
import {
  kaartvoorbeeldUrl, laadBouwjaren, laadClusters, laadEnergielabels, laadGebieden, laadKansen, laadLabelsVanGemeente,
} from './siteData.js'

/** @returns {import('../application/poorten.js').Bronnen} */
export function maakBronnen() {
  return controleerBronnen({
    laadGebieden, laadKansen, laadBouwjaren, laadEnergielabels, laadClusters, laadLabelsVanGemeente, kaartvoorbeeldUrl,
    zoekSuggesties, zoekAdres, haalGebouw,
    bepaalLocatie,
  })
}
