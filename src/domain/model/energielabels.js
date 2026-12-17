// Domain Model: energielabels van woningen uit EP-Online (RVO).

// A+ t/m A+++++ tellen als A: voor de aanpak maakt dat verschil niet uit.
export const LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G']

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
