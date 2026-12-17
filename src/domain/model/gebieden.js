// Domain Model: de gebiedsniveaus (buurt, wijk) en hoe je code en naam van een gebied leest.

export const NIVEAUS = {
  buurt: { codeVeld: 'buurtcode', naamVeld: 'buurtnaam', enkelvoud: 'buurt', meervoud: 'buurten' },
  wijk: { codeVeld: 'wijkcode', naamVeld: 'wijknaam', enkelvoud: 'wijk', meervoud: 'wijken' },
}

// Werkt voor features die met `bereidGebiedenVoor` een niveau hebben gekregen.
export function codeVan(feature) {
  return feature.properties[NIVEAUS[feature.properties.niveau].codeVeld]
}

export function naamVan(feature) {
  return feature.properties[NIVEAUS[feature.properties.niveau].naamVeld]
}
