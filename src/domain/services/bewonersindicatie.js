// Domain Service: eerste inschatting van de energierekening voor een gemiddelde woning.
import { AANNAMES } from '../model/aannames.js'
import { strategieVan } from '../model/routes.js'

// Eerste inschatting voor een gemiddelde woning in het gebied. Alle bedragen per jaar.
export function bewonersIndicatie(gebied, aannames = AANNAMES) {
  const velden = ['jaarlastenWoning', 'gasVoor', 'elekVoor', 'gasNa', 'elekNa']
  if (!velden.every((veld) => Number.isFinite(gebied[veld]))) return null
  const gasKosten = (gj) => (gj / aannames.gjPerM3Gas) * aannames.gasprijs
  const stroomKosten = (gj) => gj * aannames.kwhPerGj * aannames.stroomprijs
  const warmtenet = ['S2', 'S3'].includes(strategieVan(gebied.variant))

  const energieVoor = gasKosten(gebied.gasVoor) + stroomKosten(gebied.elekVoor)
  // Bij een warmtenet geldt het 'niet meer dan anders'-principe: de warmte kost
  // ongeveer wat het aardgas kostte. Daarom tellen we die gasrekening gewoon door.
  const warmte = warmtenet ? gasKosten(gebied.gasVoor) : 0
  const energieNa = gasKosten(gebied.gasNa) + stroomKosten(gebied.elekNa) + warmte
  const energieBesparing = energieVoor - energieNa
  const netto = energieBesparing - gebied.jaarlastenWoning

  return {
    energieVoor,
    energieNa,
    energieBesparing,
    jaarlasten: gebied.jaarlastenWoning,
    netto,
    horizon: Object.fromEntries([10, 20, 30].map((jaren) => [jaren, netto * jaren])),
    warmtenet,
  }
}
