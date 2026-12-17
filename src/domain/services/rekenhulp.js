// Rekenhulp voor één woning: wat levert een maatregel op, en wat als je hem met een lening
// betaalt? Belangrijk verschil met een vaste 'jaarlast': een lening stopt na de looptijd.
// Daarna houd je de lagere energierekening en betaal je niets meer af.
// Alles in dit bestand is pure rekenlogica, zodat het los te testen is.
import { AANNAMES } from '../model/aannames.js'
import { labelVan } from '../model/energielabels.js'

// Aannames van het team, geen PBL-cijfers. Ze staan ook op de pagina en zijn daar aan te passen
// waar het om het eigen huis gaat (verbruik, investering, subsidie, lening).
export const REKEN_AANNAMES = {
  ketelrendement: 0.9, // deel van het gas dat in de cv-ketel warmte wordt
  hybrideAandeel: 0.6, // deel van de warmte dat een hybride warmtepomp levert
  scopHybride: 4, // warmte per eenheid stroom, gemiddeld over het jaar
  scopWarmtepomp: 3.5, // lucht-waterwarmtepomp die het hele jaar alles verwarmt
  vastrechtGas: 280, // euro per jaar aan netbeheer- en vaste kosten voor de gasaansluiting
  horizon: 30, // jaren in de grafiek
}

export const MAATREGELEN = {
  isoleren: { label: 'Isoleren', uitleg: 'Spouwmuur, dak, vloer en glas waar nodig. De cv-ketel blijft.' },
  hybride: { label: 'Hybride warmtepomp', uitleg: 'Een warmtepomp naast de cv-ketel; de ketel springt bij op koude dagen.' },
  warmtepomp: { label: 'Volledige warmtepomp', uitleg: 'Alleen een warmtepomp; de gasaansluiting gaat eruit. Werkt het best in een goed geïsoleerd huis.' },
  'isoleren-warmtepomp': { label: 'Isoleren en volledige warmtepomp', uitleg: 'Eerst isoleren, dan helemaal van het gas af.' },
}

// Hoeveel van de warmtevraag isoleren ongeveer scheelt. Het label zegt het meest;
// zonder label kijken we naar het bouwjaar (zelfde grenzen als de bouwperioden).
export function isolatieBesparing({ energieklasse, bouwjaar }) {
  const label = labelVan(energieklasse)
  if (label) return { A: 0.05, B: 0.1, C: 0.2, D: 0.25, E: 0.35, F: 0.4, G: 0.45 }[label]
  if (!Number.isFinite(bouwjaar)) return 0.25
  if (bouwjaar < 1975) return 0.35
  if (bouwjaar < 1992) return 0.2
  return 0.05
}

// Een eerste schatting van de investering in euro's, voor de zekerheid af te ronden op honderden.
// Bedoeld als startpunt; de bewoner vult een offerte in als die er is.
export function standaardInvestering(maatregel, woning = {}) {
  const besparing = isolatieBesparing(woning)
  const isoleren = besparing >= 0.35 ? 12_000 : besparing >= 0.2 ? 6_000 : 2_000
  return { isoleren, hybride: 5_500, warmtepomp: 12_000, 'isoleren-warmtepomp': isoleren + 12_000 }[maatregel]
}

// Gas en stroom per jaar na de maatregel, en de kosten voor en na.
export function energieNaMaatregel({ gasM3, stroomKwh, maatregel, isolatie, aannames = REKEN_AANNAMES, prijzen = AANNAMES }) {
  const kwhPerM3 = prijzen.gjPerM3Gas * prijzen.kwhPerGj
  let warmteKwh = gasM3 * kwhPerM3 * aannames.ketelrendement
  if (maatregel === 'isoleren' || maatregel === 'isoleren-warmtepomp') warmteKwh *= 1 - isolatie

  let gasNa
  let stroomNa = stroomKwh
  if (maatregel === 'isoleren') {
    gasNa = warmteKwh / aannames.ketelrendement / kwhPerM3
  } else if (maatregel === 'hybride') {
    gasNa = (warmteKwh * (1 - aannames.hybrideAandeel)) / aannames.ketelrendement / kwhPerM3
    stroomNa += (warmteKwh * aannames.hybrideAandeel) / aannames.scopHybride
  } else {
    gasNa = 0
    stroomNa += warmteKwh / aannames.scopWarmtepomp
  }
  const vanGasAf = gasNa === 0
  const kosten = (gas, stroom, metGasaansluiting) => gas * prijzen.gasprijs + stroom * prijzen.stroomprijs
    + (metGasaansluiting ? aannames.vastrechtGas : 0)
  const kostenVoor = kosten(gasM3, stroomKwh, true)
  const kostenNa = kosten(gasNa, stroomNa, !vanGasAf)
  return { gasNa, stroomNa, kostenVoor, kostenNa, besparing: kostenVoor - kostenNa, vanGasAf }
}

// Vaste maandlast van een annuïteitenlening, keer twaalf.
export function jaarlastLening(bedrag, rentePercentage, jaren) {
  if (bedrag <= 0 || jaren <= 0) return 0
  const r = rentePercentage / 100 / 12
  const n = jaren * 12
  const maand = r === 0 ? bedrag / n : (bedrag * r) / (1 - (1 + r) ** -n)
  return maand * 12
}

// Het verloop over de jaren: wat je cumulatief over hebt (positief) of kwijt bent (negatief).
// Betaal je zelf, dan gaat de investering er in jaar 0 af. Met een lening betaal je
// tijdens de looptijd de jaarlast, daarna niets meer.
export function tijdlijn({ investering, subsidie = 0, besparing, betaalwijze, rente = 0, looptijd = 0, horizon = REKEN_AANNAMES.horizon }) {
  const bedrag = Math.max(0, investering - subsidie)
  const lening = betaalwijze === 'lening'
  const jaarlast = lening ? jaarlastLening(bedrag, rente, looptijd) : 0
  const punten = [{ jaar: 0, stand: lening ? 0 : -bedrag }]
  for (let jaar = 1; jaar <= horizon; jaar++) {
    const last = lening && jaar <= looptijd ? jaarlast : 0
    punten.push({ jaar, stand: punten[jaar - 1].stand + besparing - last })
  }
  const terugverdiend = punten.find(({ jaar, stand }) => jaar > 0 && stand >= 0 && punten.slice(jaar).every((punt) => punt.stand >= 0))
  return {
    punten,
    bedrag,
    jaarlast,
    totaleRente: lening ? jaarlast * looptijd - bedrag : 0,
    nettoTijdensLening: lening ? besparing - jaarlast : null,
    nettoDaarna: besparing,
    // Het eerste jaar vanaf wanneer je er (blijvend) niet meer op toelegt; null als dat binnen de horizon niet gebeurt.
    terugverdienJaar: terugverdiend?.jaar ?? null,
    eindstand: punten.at(-1).stand,
  }
}

// Een gemiddeld verbruik voor de buurt als startwaarde, uit de PBL-cijfers (GJ per woning).
export function verbruikUitBuurt(buurt, prijzen = AANNAMES) {
  if (!Number.isFinite(buurt?.gasVoor) || !Number.isFinite(buurt?.elekVoor)) return null
  return {
    gasM3: Math.round(buurt.gasVoor / prijzen.gjPerM3Gas / 10) * 10,
    stroomKwh: Math.round((buurt.elekVoor * prijzen.kwhPerGj) / 10) * 10,
  }
}
