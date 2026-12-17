// Adressuggesties terwijl je typt, met toetsenbordbediening voor de keuzelijst.
import { onScopeDispose, ref, watch } from 'vue'
import { gebruikBronnen } from './gebruikBronnen.js'

const MIN_TEKENS = 3
const PAUZE = 250 // ms, zodat we niet bij elke letter zoeken

// huidigAdres: functie die de naam van het getoonde adres geeft; daarvoor zoeken we niet opnieuw.
// onKies: wordt aangeroepen met de gekozen suggestie.
// zoekSuggesties: uit de poort (poorten.js), tenzij een test er zelf een meegeeft.
export function useAdresZoeken({ huidigAdres = () => null, onKies, zoekSuggesties = gebruikBronnen().zoekSuggesties } = {}) {
  const zoekterm = ref('')
  const suggesties = ref([])
  const actief = ref(-1)
  const zoeken = ref(false)
  let gekozen = null
  let timer
  let request = new AbortController()
  onScopeDispose(() => {
    clearTimeout(timer)
    request.abort()
  })

  watch(zoekterm, (waarde) => {
    clearTimeout(timer)
    actief.value = -1
    if (waarde.trim().length < MIN_TEKENS || waarde === gekozen || waarde === huidigAdres()) {
      suggesties.value = []
      return
    }
    timer = setTimeout(async () => {
      request.abort()
      request = new AbortController()
      zoeken.value = true
      try {
        const gevonden = await zoekSuggesties(waarde, request.signal)
        if (waarde === zoekterm.value) suggesties.value = gevonden
      } catch {
        suggesties.value = []
      } finally {
        zoeken.value = false
      }
    }, PAUZE)
  })

  function kies(suggestie) {
    suggesties.value = []
    gekozen = suggestie.weergavenaam
    zoekterm.value = suggestie.weergavenaam
    onKies?.(suggestie)
  }

  function onKey(event) {
    const aantal = suggesties.value.length
    if (!aantal) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      actief.value = (actief.value + 1) % aantal
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      actief.value = (actief.value - 1 + aantal) % aantal
    } else if (event.key === 'Enter') {
      event.preventDefault()
      kies(suggesties.value[Math.max(actief.value, 0)])
    } else if (event.key === 'Escape') {
      suggesties.value = []
    }
  }

  return { zoekterm, suggesties, actief, zoeken, kies, onKey }
}
