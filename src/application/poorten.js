// De poort naar de buitenwereld. Hier staat wat de use-cases nodig hebben, niet hoe het
// wordt opgehaald: dat bepaalt de infrastructuur (infrastructure/bronnen.js), en main.js
// koppelt die twee aan elkaar. Zo wijst geen enkele afhankelijkheid van binnen naar buiten,
// en kan een test of een andere databron een eigen object met dezelfde functies geven.

/**
 * @typedef {object} Bronnen
 * @property {(niveau: 'buurt' | 'wijk') => Promise<object[]>} laadGebieden
 *   GeoJSON-features van alle buurten of wijken (CBS).
 * @property {() => Promise<object[]>} laadKansen PBL-cijfers per buurt.
 * @property {() => Promise<object | null>} laadBouwjaren BAG-telling per buurt, of null zonder bestand.
 * @property {() => Promise<object | null>} laadEnergielabels Labeltelling per buurt, of null zonder bestand.
 * @property {() => Promise<object[]>} laadClusters De woningclusters.
 * @property {(gemeentecode: string) => Promise<object>} laadLabelsVanGemeente
 *   Energielabel per verblijfsobject (BAG-nummer) in één gemeente.
 * @property {() => string} kaartvoorbeeldUrl Adres van de mini-kaart op de homepage.
 * @property {(zoekterm: string, signal?: AbortSignal) => Promise<{ id: string, weergavenaam: string }[]>} zoekSuggesties
 *   Adressuggesties terwijl je typt.
 * @property {(id: string, signal?: AbortSignal) => Promise<object | null>} zoekAdres Eén adres, of null.
 * @property {(verblijfsobject: string, signal?: AbortSignal) => Promise<object | null>} haalGebouw
 *   Bouwjaar, oppervlakte en pand bij een verblijfsobject, of null.
 * @property {() => Promise<{ lat: number, lon: number }>} bepaalLocatie
 *   Locatie van de bezoeker; een fout heeft een `reden`: 'niet-ondersteund', 'geweigerd' of 'mislukt'.
 */

export const BRON_FUNCTIES = [
  'laadGebieden', 'laadKansen', 'laadBouwjaren', 'laadEnergielabels', 'laadClusters', 'laadLabelsVanGemeente',
  'kaartvoorbeeldUrl', 'zoekSuggesties', 'zoekAdres', 'haalGebouw', 'bepaalLocatie',
]

// Sleutel waaronder main.js de bronnen aan de app geeft (Vue provide/inject).
export const BRONNEN = Symbol('bronnen')

// Controleert of een adapter de hele poort invult, zodat een vergeten functie meteen opvalt.
/** @returns {Bronnen} */
export function controleerBronnen(bronnen) {
  const ontbreekt = BRON_FUNCTIES.filter((naam) => typeof bronnen?.[naam] !== 'function')
  if (ontbreekt.length) throw new Error(`Bronnen missen: ${ontbreekt.join(', ')}`)
  return bronnen
}
