// Alles over één woning wat je kunt afleiden zonder iets op te halen: type, cluster en aanpak.
// Het ophalen zelf (PDOK, BAG) staat in infrastructure/pdok.js.
import { aanpakVoorCluster } from './clusters.js'
import { labelVan } from './energielabels.js'
import { puntInRingen } from './geometrie.js'
import { bouwperiodeVanJaar } from './opportunities.js'

export { puntInRingen }

// Vanaf zoveel adressen in één pand spreken we van een appartementencomplex, net als bij de clusters.
export const APPARTEMENT_VANAF = 4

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
