// Energielabels van woningen uit EP-Online (RVO). Alles in dit bestand is pure rekenlogica.

// A+ t/m A+++++ tellen als A: voor de aanpak maakt dat verschil niet uit.
export const LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G']

// De gebruikelijke kleuren van het energielabel, van groen naar rood.
export const LABEL_KLEUREN = {
  A: '#00a651', B: '#4cb848', C: '#bfd730', D: '#fff200', E: '#fdb913', F: '#f37021', G: '#ed1c24',
}

// Drie groepen die passen bij de aanpak: weinig, wat of veel na-isoleren.
export const LABELGROEPEN = {
  goed: { label: 'Vooral A en B', labels: ['A', 'B'] },
  redelijk: { label: 'Vooral C en D', labels: ['C', 'D'] },
  slecht: { label: 'Vooral E, F en G', labels: ['E', 'F', 'G'] },
}

export function labelVan(energieklasse) {
  const letter = /^([A-G])/.exec(energieklasse ?? '')?.[1]
  return letter ?? null
}

// Telling per label (object { A: n, ... }) naar aandelen en de groep met de meeste woningen.
// `totaal` is het aantal woningen in het gebied, zodat ook zichtbaar is hoeveel er een label hebben.
export function labelProfiel(telling, totaal) {
  if (!telling) return null
  const metLabel = LABELS.reduce((som, label) => som + (telling[label] ?? 0), 0)
  if (!metLabel) return null
  const aandelen = Object.fromEntries(LABELS.map((label) => [label, (telling[label] ?? 0) / metLabel]))
  const groepen = Object.fromEntries(Object.entries(LABELGROEPEN)
    .map(([key, groep]) => [key, groep.labels.reduce((som, label) => som + aandelen[label], 0)]))
  const groep = Object.keys(groepen).reduce((beste, key) => (groepen[key] > groepen[beste] ? key : beste))
  return { metLabel, dekking: totaal ? metLabel / totaal : null, aandelen, groepen, groep }
}

// Telt de labels van een groep gebieden op (bijvoorbeeld de buurten van een wijk).
export function telLabels(items) {
  const metData = items.filter((item) => item.labels)
  if (!metData.length) return null
  return Object.fromEntries(LABELS.map((label) => [label, metData.reduce((som, item) => som + (item.labels[label] ?? 0), 0)]))
}

// De databestanden bewaren een telling compact als array in de volgorde van LABELS.
export function labelsUitArray(telling) {
  return telling ? Object.fromEntries(LABELS.map((label, index) => [label, telling[index] ?? 0])) : null
}

export function voegLabelsToe(buurten, perBuurt) {
  return buurten.map((buurt) => ({ ...buurt, labels: labelsUitArray(perBuurt?.[buurt.code]) }))
}
