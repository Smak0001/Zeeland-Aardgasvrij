// Domain Service: bouwjaren per gebied tellen en samenvatten.
import { BOUWPERIODEN } from '../model/bouwperioden.js'

// Voegt de BAG-telling (arrays in de volgorde van BOUWPERIODEN) als object toe aan elke buurt.
export function voegBouwjarenToe(buurten, bouwjaren) {
  return buurten.map((buurt) => {
    const telling = bouwjaren?.[buurt.code]
    if (!telling) return { ...buurt, bouwjaren: null }
    return {
      ...buurt,
      bouwjaren: Object.fromEntries(BOUWPERIODEN.map((periode, index) => [periode.key, telling.perioden[index] ?? 0])),
    }
  })
}

// Telt de bouwjaren van een groep buurten op (voor een wijk).
export function telBouwjaren(items) {
  const metData = items.filter((item) => item.bouwjaren)
  if (!metData.length) return null
  return Object.fromEntries(BOUWPERIODEN.map(({ key }) => [key, metData.reduce((som, item) => som + item.bouwjaren[key], 0)]))
}

// Aandeel woningen per periode (0–1) en de periode met de meeste woningen.
export function bouwjaarProfiel(gebied) {
  const telling = gebied?.bouwjaren
  const totaal = telling ? Object.values(telling).reduce((som, aantal) => som + aantal, 0) : 0
  if (!totaal) return null
  const aandelen = Object.fromEntries(BOUWPERIODEN.map(({ key }) => [key, telling[key] / totaal]))
  const meeste = BOUWPERIODEN.reduce((beste, periode) => (telling[periode.key] > telling[beste.key] ? periode : beste)).key
  return { totaal, aandelen, meeste }
}
