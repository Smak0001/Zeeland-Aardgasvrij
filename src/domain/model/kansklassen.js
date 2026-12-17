// Domain Model: de kansklassen, de gewichten en de drempels van de kansscore.

// Een gebied met minder woningen krijgt geen score; de kansscore weegt kosten zwaarder dan omvang.
export const MIN_WONINGEN = 10
export const GEWICHT_KOSTEN = 0.7
export const GEWICHT_OMVANG = 0.3

// Grenzen tussen de klassen, op de kansscore van 0 tot 1.
export const GRENS_KANSRIJK = 0.66
export const GRENS_MOGELIJK = 0.33

// De kansscore zoals de site hem toont: 0 tot 100.
export const alsPunten = (waarde) => Math.round(waarde * 100)

// De kleuren staan in de UI (ui/kleuren.js): het domein gaat over betekenis, niet over opmaak.
export const KLASSEN = [
  { key: 'zeer-kansrijk', label: 'Zeer kansrijk', uitleg: 'Aardgasvrij is hier goedkoper dan doorgaan met aardgas.' },
  { key: 'kansrijk', label: 'Kansrijk', uitleg: `Kansscore ${alsPunten(GRENS_KANSRIJK)} of hoger.` },
  { key: 'mogelijk', label: 'Mogelijk', uitleg: `Kansscore ${alsPunten(GRENS_MOGELIJK)} tot ${alsPunten(GRENS_KANSRIJK)}.` },
  { key: 'minder-kansrijk', label: 'Minder kansrijk', uitleg: `Kansscore lager dan ${alsPunten(GRENS_MOGELIJK)}.` },
  { key: 'onbekend', label: 'Onbekend', uitleg: `Te weinig woningen (minder dan ${MIN_WONINGEN}) of geen gegevens.` },
]

export const KLASSE_PER_KEY = new Map(KLASSEN.map((klasse) => [klasse.key, klasse]))

export function klasseVan({ kosten, kansScore }) {
  if (kansScore == null) return 'onbekend'
  if (kosten <= 0) return 'zeer-kansrijk'
  if (kansScore >= GRENS_KANSRIJK) return 'kansrijk'
  if (kansScore >= GRENS_MOGELIJK) return 'mogelijk'
  return 'minder-kansrijk'
}
