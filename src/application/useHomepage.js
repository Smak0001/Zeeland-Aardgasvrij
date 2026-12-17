// De homepage: kerncijfers van Zeeland en de mini-kaart.
import { shallowRef } from 'vue'
import { gebruikBronnen } from './gebruikBronnen.js'
import { laadZeelandCijfers } from './kansenData.js'

export function useHomepage(bronnen = gebruikBronnen()) {
  const cijfers = shallowRef(null)
  const kaartvoorbeeld = bronnen.kaartvoorbeeldUrl()

  async function laad() {
    try {
      cijfers.value = await laadZeelandCijfers(bronnen)
    } catch {
      // Zonder cijfers blijft de rest van de homepage gewoon bruikbaar.
    }
  }

  return { cijfers, kaartvoorbeeld, laad }
}
