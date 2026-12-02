// Use-cases die sitedata ophalen en met de domeinlogica samenvoegen.
import { bereidGebiedenVoor } from '../domain/neighborhoods.js'
import { metScores, voegBouwjarenToe, zeelandCijfers } from '../domain/opportunities.js'
import { voegLabelsToe } from '../domain/energielabels.js'
import {
  laadBouwjaren, laadEnergielabels, laadGebieden, laadKansen,
} from '../infrastructure/siteData.js'

// Alles wat de kansenkaart nodig heeft: grenzen per niveau en buurten met bouwjaren en labels.
export async function laadKansenkaartData() {
  const [buurtGebieden, wijkGebieden, kansen, bouwjaren, energielabels] = await Promise.all([
    laadGebieden('buurt'), laadGebieden('wijk'), laadKansen(), laadBouwjaren(), laadEnergielabels(),
  ])
  return {
    features: { buurt: bereidGebiedenVoor(buurtGebieden, 'buurt'), wijk: bereidGebiedenVoor(wijkGebieden, 'wijk') },
    buurten: voegLabelsToe(voegBouwjarenToe(kansen, bouwjaren), energielabels),
  }
}

// Buurten met dezelfde scores als op de kansenkaart, per buurtcode.
let buurtKansen
export function laadBuurtKansen() {
  buurtKansen ??= laadKansen().then(metScores).catch((error) => {
    buurtKansen = null
    throw error
  })
  return buurtKansen
}

export async function laadZeelandCijfers() {
  return zeelandCijfers(await laadKansen())
}
