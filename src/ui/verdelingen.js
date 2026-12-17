// Profielen uit het domein omzetten naar de items van <Verdeling>.
import { BOUWPERIODEN } from '../domain/model/bouwperioden.js'
import { LABELS } from '../domain/model/energielabels.js'
import { LABEL_KLEUREN, PERIODE_KLEUREN } from './kleuren.js'

export function bouwjaarItems(profiel) {
  return BOUWPERIODEN.map((periode, index) => ({
    key: periode.key, label: periode.label, aandeel: profiel.aandelen[periode.key], kleur: PERIODE_KLEUREN[index], uitleg: periode.uitleg,
  }))
}

export function labelItems(profiel) {
  return LABELS.map((label) => ({
    key: label, label, ariaLabel: `Label ${label}`, aandeel: profiel.aandelen[label], kleur: LABEL_KLEUREN[label],
  }))
}
