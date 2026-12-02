// Getallen en bedragen weergeven zoals in Nederland gebruikelijk.
export const euro = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
export const euroCent = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 })
export const number = new Intl.NumberFormat('nl-NL')
export const heelGetal = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 })

// Een aandeel tussen 0 en 1 als '42%'.
export function percent(aandeel) {
  return `${Math.round(aandeel * 100)}%`
}

// Een score tussen 0 en 1 als getal van 0 tot 100.
export function score(waarde) {
  return Math.round(waarde * 100)
}
