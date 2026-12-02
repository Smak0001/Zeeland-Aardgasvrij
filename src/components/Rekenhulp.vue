<script setup>
import { computed, ref, watch } from 'vue'
import { AANNAMES } from '../lib/opportunities.js'
import {
  MAATREGELEN, REKEN_AANNAMES, energieNaMaatregel, isolatieBesparing, standaardInvestering, tijdlijn, verbruikUitBuurt,
} from '../lib/rekenhulp.js'

// woning: { bouwjaar, energieklasse, appartement }, buurt: PBL-record voor het startverbruik.
const props = defineProps({
  woning: { type: Object, required: true },
  buurt: { type: Object, default: null },
})

const euro = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const euro2 = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 })
const number = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 })

const gasM3 = ref(1200)
const stroomKwh = ref(2500)
const maatregel = ref('hybride')
const investering = ref(0)
const subsidie = ref(0)
const looptijd = ref(15)
const rente = ref(3)

// Bij een ander adres: verbruik van de buurt als startwaarde en een passende maatregel.
watch(() => [props.woning, props.buurt], () => {
  const verbruik = verbruikUitBuurt(props.buurt)
  if (verbruik) {
    gasM3.value = verbruik.gasM3
    stroomKwh.value = verbruik.stroomKwh
  }
  maatregel.value = isolatieBesparing(props.woning) >= 0.35 ? 'isoleren' : 'hybride'
  investering.value = standaardInvestering(maatregel.value, props.woning)
  subsidie.value = 0
}, { immediate: true })
watch(maatregel, (waarde) => { investering.value = standaardInvestering(waarde, props.woning) })

const getal = (waarde) => (Number.isFinite(Number(waarde)) ? Math.max(0, Number(waarde)) : 0)
const isolatie = computed(() => isolatieBesparing(props.woning))
const energie = computed(() => energieNaMaatregel({
  gasM3: getal(gasM3.value), stroomKwh: getal(stroomKwh.value), maatregel: maatregel.value, isolatie: isolatie.value,
}))
const basis = computed(() => ({ investering: getal(investering.value), subsidie: getal(subsidie.value), besparing: energie.value.besparing }))
const zelf = computed(() => tijdlijn({ ...basis.value, betaalwijze: 'zelf' }))
const lening = computed(() => tijdlijn({ ...basis.value, betaalwijze: 'lening', rente: getal(rente.value), looptijd: Number(looptijd.value) }))

// Een eenvoudige lijngrafiek in SVG: cumulatief resultaat per jaar voor beide manieren van betalen.
const W = 640
const H = 240
const M = { links: 64, rechts: 12, boven: 12, onder: 32 }
const grafiek = computed(() => {
  const alle = [...zelf.value.punten, ...lening.value.punten].map((punt) => punt.stand)
  const stap = 5000
  const min = Math.min(0, Math.floor(Math.min(...alle) / stap) * stap)
  const max = Math.max(stap, Math.ceil(Math.max(...alle) / stap) * stap)
  const x = (jaar) => M.links + (jaar / REKEN_AANNAMES.horizon) * (W - M.links - M.rechts)
  const y = (stand) => M.boven + ((max - stand) / (max - min)) * (H - M.boven - M.onder)
  const lijn = (punten) => punten.map(({ jaar, stand }, index) => `${index ? 'L' : 'M'}${x(jaar).toFixed(1)},${y(stand).toFixed(1)}`).join('')
  const ticks = []
  const tickStap = (max - min) / stap > 6 ? stap * 2 : stap
  // Vanaf 0 naar boven en naar beneden, zodat de nullijn altijd een getal heeft.
  for (let waarde = 0; waarde <= max; waarde += tickStap) ticks.push({ waarde, y: y(waarde) })
  for (let waarde = -tickStap; waarde >= min; waarde -= tickStap) ticks.push({ waarde, y: y(waarde) })
  return {
    zelf: lijn(zelf.value.punten),
    lening: lijn(lening.value.punten),
    nul: y(0),
    ticks,
    jaren: [0, 5, 10, 15, 20, 25, 30].map((jaar) => ({ jaar, x: x(jaar) })),
    leningEinde: x(Number(looptijd.value)),
  }
})

const terugTekst = (jaar) => (jaar === null ? `niet binnen ${REKEN_AANNAMES.horizon} jaar` : jaar <= 1 ? 'vanaf het eerste jaar' : `na ${jaar} jaar`)
const samenvatting = computed(() => `Zelf betalen: ${terugTekst(zelf.value.terugverdienJaar)} terugverdiend, na ${REKEN_AANNAMES.horizon} jaar ${euro.format(zelf.value.eindstand)}. `
  + `Met lening: ${terugTekst(lening.value.terugverdienJaar)} terugverdiend, na ${REKEN_AANNAMES.horizon} jaar ${euro.format(lening.value.eindstand)}.`)
</script>

<template>
  <section class="area-advice rekenhulp" aria-labelledby="rekenhulp-titel">
    <h2 id="rekenhulp-titel">Rekenhulp: wat levert het op?</h2>
    <p class="sidebar-hint">
      Vul je eigen verbruik in (staat op je jaarafrekening) en kies een maatregel. We vergelijken zelf betalen met een lening:
      een lening stopt na de looptijd, daarna houd je alleen de lagere energierekening over.
    </p>

    <div class="rekenhulp-invoer">
      <fieldset>
        <legend>Je verbruik per jaar</legend>
        <label>Gas (m³) <input v-model.number="gasM3" type="number" min="0" step="50" inputmode="numeric"></label>
        <label>Stroom (kWh) <input v-model.number="stroomKwh" type="number" min="0" step="100" inputmode="numeric"></label>
        <small v-if="buurt">Startwaarde: gemiddelde woning in {{ buurt.naam }}.</small>
      </fieldset>
      <fieldset>
        <legend>Maatregel</legend>
        <label v-for="(item, key) in MAATREGELEN" :key="key" class="rekenhulp-keuze">
          <input v-model="maatregel" type="radio" name="maatregel" :value="key">
          <span><strong>{{ item.label }}</strong><small>{{ item.uitleg }}</small></span>
        </label>
      </fieldset>
      <fieldset>
        <legend>Kosten en lening</legend>
        <label>Investering (€) <input v-model.number="investering" type="number" min="0" step="500" inputmode="numeric"></label>
        <label>Subsidie (€) <input v-model.number="subsidie" type="number" min="0" step="250" inputmode="numeric"></label>
        <label>
          Looptijd lening
          <select v-model.number="looptijd">
            <option v-for="jaren in [10, 15, 20]" :key="jaren" :value="jaren">{{ jaren }} jaar</option>
          </select>
        </label>
        <label>Rente (% per jaar) <input v-model.number="rente" type="number" min="0" max="15" step="0.1" inputmode="decimal"></label>
        <small>
          De investering is een eerste schatting; vul een offerte in als je die hebt.
          Subsidie: kijk bij de <a href="https://www.rvo.nl/subsidies-financiering/isde">ISDE van RVO</a>;
          een lening kan bijvoorbeeld via het <a href="https://www.warmtefonds.nl">Warmtefonds</a>.
        </small>
      </fieldset>
    </div>

    <div class="advice-stats">
      <div><span>Energierekening nu</span><strong>{{ euro.format(energie.kostenVoor) }} /jaar</strong></div>
      <div><span>Energierekening daarna</span><strong>{{ euro.format(energie.kostenNa) }} /jaar</strong></div>
      <div><span>Besparing</span><strong :class="energie.besparing >= 0 ? 'positive' : 'negative'">{{ euro.format(energie.besparing) }} /jaar</strong></div>
      <div><span>Verbruik daarna</span><strong>{{ number.format(energie.gasNa) }} m³ · {{ number.format(energie.stroomNa) }} kWh</strong></div>
    </div>

    <table class="horizon-table rekenhulp-vergelijking">
      <caption>Zelf betalen of lenen ({{ euro.format(zelf.bedrag) }} na subsidie)</caption>
      <thead><tr><th scope="col"></th><th scope="col">Zelf betalen</th><th scope="col">Lening {{ looptijd }} jaar, {{ rente }}%</th></tr></thead>
      <tbody>
        <tr><th scope="row">Nu betalen</th><td>{{ euro.format(zelf.bedrag) }}</td><td>{{ euro.format(0) }}</td></tr>
        <tr><th scope="row">Aflossing en rente</th><td>—</td><td>{{ euro.format(lening.jaarlast / 12) }} /maand</td></tr>
        <tr>
          <th scope="row">Netto per jaar tijdens de lening</th>
          <td :class="zelf.nettoDaarna >= 0 ? 'positive' : 'negative'">{{ euro.format(zelf.nettoDaarna) }}</td>
          <td :class="lening.nettoTijdensLening >= 0 ? 'positive' : 'negative'">{{ euro.format(lening.nettoTijdensLening) }}</td>
        </tr>
        <tr>
          <th scope="row">Netto per jaar daarna</th>
          <td :class="zelf.nettoDaarna >= 0 ? 'positive' : 'negative'">{{ euro.format(zelf.nettoDaarna) }}</td>
          <td :class="lening.nettoDaarna >= 0 ? 'positive' : 'negative'">{{ euro.format(lening.nettoDaarna) }}</td>
        </tr>
        <tr><th scope="row">Rente in totaal</th><td>—</td><td>{{ euro.format(lening.totaleRente) }}</td></tr>
        <tr><th scope="row">Terugverdiend</th><td>{{ terugTekst(zelf.terugverdienJaar) }}</td><td>{{ terugTekst(lening.terugverdienJaar) }}</td></tr>
        <tr>
          <th scope="row">Resultaat na {{ REKEN_AANNAMES.horizon }} jaar</th>
          <td :class="zelf.eindstand >= 0 ? 'positive' : 'negative'">{{ euro.format(zelf.eindstand) }}</td>
          <td :class="lening.eindstand >= 0 ? 'positive' : 'negative'">{{ euro.format(lening.eindstand) }}</td>
        </tr>
      </tbody>
    </table>

    <figure class="rekenhulp-grafiek">
      <figcaption>Wat je in totaal over hebt (boven de nullijn) of kwijt bent (eronder), per jaar</figcaption>
      <svg :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="samenvatting">
        <g class="as">
          <g v-for="tick in grafiek.ticks" :key="tick.waarde">
            <line :x1="M.links" :x2="W - M.rechts" :y1="tick.y" :y2="tick.y" class="raster" />
            <text :x="M.links - 8" :y="tick.y + 4" text-anchor="end">{{ euro.format(tick.waarde) }}</text>
          </g>
          <text v-for="item in grafiek.jaren" :key="item.jaar" :x="item.x" :y="H - 10" text-anchor="middle">{{ item.jaar }}</text>
        </g>
        <line :x1="M.links" :x2="W - M.rechts" :y1="grafiek.nul" :y2="grafiek.nul" class="nullijn" />
        <line :x1="grafiek.leningEinde" :x2="grafiek.leningEinde" :y1="M.boven" :y2="H - M.onder" class="lening-einde" />
        <text :x="grafiek.leningEinde + 4" :y="M.boven + 10" class="lening-label">lening afbetaald</text>
        <path :d="grafiek.zelf" class="lijn zelf" />
        <path :d="grafiek.lening" class="lijn lening" />
      </svg>
      <ul class="rekenhulp-legenda">
        <li><i class="zelf" aria-hidden="true"></i> Zelf betalen</li>
        <li><i class="lening" aria-hidden="true"></i> Met lening</li>
        <li>Horizontaal: jaren na de maatregel</li>
      </ul>
    </figure>

    <details>
      <summary>Hoe rekenen we dit uit?</summary>
      <ul>
        <li>Van je gas wordt {{ REKEN_AANNAMES.ketelrendement * 100 }}% warmte in de cv-ketel. Dat is de warmte die je huis nodig heeft.</li>
        <li><strong>Isoleren</strong> verlaagt die warmtevraag met {{ Math.round(isolatie * 100) }}%, op basis van het energielabel of anders het bouwjaar.</li>
        <li>Een <strong>hybride warmtepomp</strong> levert {{ REKEN_AANNAMES.hybrideAandeel * 100 }}% van de warmte met {{ REKEN_AANNAMES.scopHybride }} keer zoveel warmte als stroom; de rest blijft gas.</li>
        <li>Een <strong>volledige warmtepomp</strong> levert alle warmte met {{ REKEN_AANNAMES.scopWarmtepomp }} keer zoveel warmte als stroom. Zonder gasaansluiting vervallen ook de vaste kosten daarvan (ongeveer {{ euro.format(REKEN_AANNAMES.vastrechtGas) }} per jaar).</li>
        <li>Prijzen: {{ euro2.format(AANNAMES.gasprijs) }} per m³ gas en {{ euro2.format(AANNAMES.stroomprijs) }} per kWh stroom, gelijk over de jaren.</li>
        <li>De lening is een annuïteitenlening: elke maand hetzelfde bedrag, na de looptijd is hij afgelost.</li>
        <li>Niet meegerekend: prijsstijgingen, vervanging van de warmtepomp of cv-ketel na ongeveer 15 tot 20 jaar, en onderhoud. Een energieadviseur kan het voor jouw huis precies uitrekenen.</li>
      </ul>
    </details>
  </section>
</template>
