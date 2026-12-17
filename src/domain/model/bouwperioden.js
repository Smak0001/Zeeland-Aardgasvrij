// Domain Model: de bouwperioden van woningen, afgestemd op de isolatie-eisen.

// Bouwperioden volgen de isolatie-eisen: vanaf 1975 golden er voor het eerst eisen,
// vanaf 1992 (Bouwbesluit) strengere. Voor 1946 is vooral vooroorlogse bouw.
export const BOUWPERIODEN = [
  { key: 'voor-1946', label: 'Vóór 1946', tot: 1946, uitleg: 'vooroorlogs, vaak zonder spouwmuur' },
  { key: '1946-1974', label: '1946–1974', tot: 1975, uitleg: 'naoorlogse bouw, nog zonder isolatie-eisen' },
  { key: '1975-1991', label: '1975–1991', tot: 1992, uitleg: 'eerste isolatie-eisen' },
  { key: 'vanaf-1992', label: '1992 en later', tot: Infinity, uitleg: 'Bouwbesluit, meestal goed geïsoleerd' },
]

// De BAG gebruikt onmogelijke jaren (bijvoorbeeld 1005 of 9999) als het bouwjaar onbekend is.
export function bouwperiodeVanJaar(jaar, ditJaar = new Date().getFullYear()) {
  if (!Number.isInteger(jaar) || jaar < 1200 || jaar > ditJaar + 5) return null
  return BOUWPERIODEN.find((periode) => jaar < periode.tot)
}
