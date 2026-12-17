// Use-cases die sitedata via de poort ophalen en met de domeinlogica samenvoegen.
// `bronnen` is het object uit de poort (poorten.js); hoe het ophalen werkt, weet deze laag niet.
import { bereidGebiedenVoor } from '../domain/services/gebieden.js'
import { voegBouwjarenToe } from '../domain/services/bouwjaren.js'
import { metScores, zeelandCijfers } from '../domain/services/kansberekening.js'
import { voegLabelsToe } from '../domain/services/labeltelling.js'

// Alles wat de kansenkaart nodig heeft: grenzen per niveau en buurten met bouwjaren en labels.
export async function laadKansenkaartData(bronnen) {
  const [buurtGebieden, wijkGebieden, kansen, bouwjaren, energielabels] = await Promise.all([
    bronnen.laadGebieden('buurt'), bronnen.laadGebieden('wijk'), bronnen.laadKansen(),
    bronnen.laadBouwjaren(), bronnen.laadEnergielabels(),
  ])
  return {
    gebieden: { buurt: bereidGebiedenVoor(buurtGebieden, 'buurt'), wijk: bereidGebiedenVoor(wijkGebieden, 'wijk') },
    buurten: voegLabelsToe(voegBouwjarenToe(kansen, bouwjaren), energielabels),
  }
}

// Buurten met dezelfde scores als op de kansenkaart, per buurtcode. Eén keer rekenen per set
// bronnen; mislukt het, dan proberen we het de volgende keer opnieuw.
const buurtKansen = new WeakMap()
export function laadBuurtKansen(bronnen) {
  if (!buurtKansen.has(bronnen)) {
    buurtKansen.set(bronnen, bronnen.laadKansen().then(metScores).catch((error) => {
      buurtKansen.delete(bronnen)
      throw error
    }))
  }
  return buurtKansen.get(bronnen)
}

export async function laadZeelandCijfers(bronnen) {
  return zeelandCijfers(await bronnen.laadKansen())
}
