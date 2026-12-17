import assert from 'node:assert/strict'
import test from 'node:test'
import { REKEN_AANNAMES, energieNaMaatregel, isolatieBesparing, jaarlastLening, standaardInvestering, tijdlijn, verbruikUitBuurt } from '../src/domain/services/rekenhulp.js'

const bijna = (a, b, marge = 0.01) => assert.ok(Math.abs(a - b) <= marge, `${a} ≈ ${b}`)

test('een lening zonder rente is het bedrag gedeeld door de looptijd', () => {
  bijna(jaarlastLening(12_000, 0, 10), 1200)
  assert.equal(jaarlastLening(0, 3, 10), 0)
})

test('een annuïteitenlening met rente kost meer dan het geleende bedrag', () => {
  // 10.000 euro, 3% per jaar, 10 jaar: ongeveer 96,56 euro per maand.
  bijna(jaarlastLening(10_000, 3, 10) / 12, 96.56)
})

test('met een lening stoppen de lasten na de looptijd en blijft de besparing over', () => {
  const resultaat = tijdlijn({ investering: 10_000, besparing: 600, betaalwijze: 'lening', rente: 0, looptijd: 10, horizon: 30 })
  assert.equal(resultaat.jaarlast, 1000)
  assert.equal(resultaat.nettoTijdensLening, -400)
  assert.equal(resultaat.nettoDaarna, 600)
  assert.equal(resultaat.punten[10].stand, -4000)
  assert.equal(resultaat.punten[30].stand, -4000 + 20 * 600)
  // Na jaar 10 komt er 600 per jaar bij: in jaar 17 staat het voor het eerst boven nul.
  assert.equal(resultaat.terugverdienJaar, 17)
})

test('zelf betalen begint met de investering min subsidie en verdient zich terug', () => {
  const resultaat = tijdlijn({ investering: 6000, subsidie: 1000, besparing: 500, betaalwijze: 'zelf', horizon: 30 })
  assert.equal(resultaat.punten[0].stand, -5000)
  assert.equal(resultaat.terugverdienJaar, 10)
  assert.equal(resultaat.eindstand, -5000 + 30 * 500)
  assert.equal(tijdlijn({ investering: 50_000, besparing: 100, betaalwijze: 'zelf' }).terugverdienJaar, null)
})

test('isoleren scheelt meer bij een slecht label of een oud huis', () => {
  assert.ok(isolatieBesparing({ energieklasse: 'G' }) > isolatieBesparing({ energieklasse: 'C' }))
  assert.ok(isolatieBesparing({ energieklasse: 'A++' }) < 0.1)
  assert.equal(isolatieBesparing({ bouwjaar: 1960 }), 0.35)
  assert.equal(isolatieBesparing({ bouwjaar: 2005 }), 0.05)
  assert.ok(standaardInvestering('isoleren', { energieklasse: 'F' }) > standaardInvestering('isoleren', { energieklasse: 'B' }))
  assert.equal(standaardInvestering('isoleren-warmtepomp', { energieklasse: 'B' }), standaardInvestering('isoleren', { energieklasse: 'B' }) + standaardInvestering('warmtepomp'))
})

test('een volledige warmtepomp haalt de woning van het gas en scheelt de vaste gaskosten', () => {
  const resultaat = energieNaMaatregel({ gasM3: 1000, stroomKwh: 2000, maatregel: 'warmtepomp', isolatie: 0 })
  assert.equal(resultaat.gasNa, 0)
  assert.ok(resultaat.vanGasAf)
  // 1000 m³ × 0,03165 GJ × 277,78 kWh/GJ × 0,9 rendement / SCOP 3,5 ≈ 2261 kWh extra.
  bijna(resultaat.stroomNa, 2000 + (1000 * 0.03165 * 277.78 * 0.9) / REKEN_AANNAMES.scopWarmtepomp, 1)
  bijna(resultaat.kostenVoor, 1000 * 1.3 + 2000 * 0.28 + REKEN_AANNAMES.vastrechtGas)
})

test('isoleren verlaagt alleen het gas, een hybride warmtepomp verschuift gas naar stroom', () => {
  const isoleren = energieNaMaatregel({ gasM3: 1000, stroomKwh: 2000, maatregel: 'isoleren', isolatie: 0.3 })
  bijna(isoleren.gasNa, 700)
  assert.equal(isoleren.stroomNa, 2000)
  const hybride = energieNaMaatregel({ gasM3: 1000, stroomKwh: 2000, maatregel: 'hybride', isolatie: 0.3 })
  bijna(hybride.gasNa, 1000 * (1 - REKEN_AANNAMES.hybrideAandeel))
  assert.ok(hybride.stroomNa > 2000 && !hybride.vanGasAf)
  assert.ok(hybride.besparing > 0)
})

test('het startverbruik komt uit de PBL-cijfers van de buurt', () => {
  assert.deepEqual(verbruikUitBuurt({ gasVoor: 39, elekVoor: 10 }), { gasM3: 1230, stroomKwh: 2780 })
  assert.equal(verbruikUitBuurt({ gasVoor: null, elekVoor: 10 }), null)
})
