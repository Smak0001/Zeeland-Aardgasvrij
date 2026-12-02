<script setup>
// Advies voor de geselecteerde buurt of wijk: kansscore, route, bouwjaren, labels en bewonersindicatie.
import { computed } from 'vue'
import { codeVan, naamVan } from '../../../domain/neighborhoods.js'
import {
  KLASSE_PER_KEY, MIN_GROEN_GAS_AANDEEL, MIN_WONINGEN, ROUTES, STRATEGIEEN, VARIANTEN, routeVanGebied, strategieVan,
} from '../../../domain/opportunities.js'
import { euro, number, percent, score } from '../../format.js'
import { bouwjaarItems, labelItems } from '../../verdelingen.js'
import Verdeling from '../Verdeling.vue'
import BewonersIndicatie from './BewonersIndicatie.vue'

const props = defineProps({ kaart: { type: Object, required: true } })

const feature = computed(() => props.kaart.selectedFeature)
const gebied = computed(() => props.kaart.selected)
const isWijk = computed(() => props.kaart.level === 'wijk')
const klasse = computed(() => KLASSE_PER_KEY.get(gebied.value?.klasse ?? 'onbekend'))
const routeLabel = (key) => ROUTES[key]?.label ?? 'Geen route'
const vergelijkLabel = computed(() => routeLabel(props.kaart.vergelijk).toLowerCase())

function strategyText(variant) {
  const strategie = strategieVan(variant)
  return strategie ? STRATEGIEEN[strategie] : 'Onbekend'
}

// Hybride telt alleen mee waar PBL groen gas toewijst; vertel het als dat (deels) niet zo is.
const groenGasMelding = computed(() => {
  const item = gebied.value
  if (props.kaart.vergelijk !== 'hybride' || !item) return ''
  if (item.groenGasAandeel !== undefined) {
    if (item.groenGasAandeel >= 1) return ''
    if (item.groenGasAandeel === 0) return 'PBL wijst geen enkele buurt in deze wijk groen gas toe. Hybride is hier geen optie.'
    if (item.groenGasAandeel < MIN_GROEN_GAS_AANDEEL) {
      return `PBL wijst maar ${percent(item.groenGasAandeel)} van de woningen in deze wijk groen gas toe. Hybride is voor de wijk als geheel geen optie.`
    }
    return `PBL wijst groen gas toe aan ${percent(item.groenGasAandeel)} van de woningen in deze wijk. De kosten gelden alleen voor die buurten.`
  }
  return item.groenGas === false ? 'PBL wijst deze buurt geen groen gas toe. Hybride is hier geen optie.' : ''
})
</script>

<template>
  <div class="advice-heading">
    <div>
      <h2 id="advice-title">{{ naamVan(feature) }} · {{ feature.properties.gemeentenaam }}</h2>
      <p class="sidebar-hint">
        {{ isWijk ? 'Wijk' : 'Buurt' }} {{ codeVan(feature) }}
        <template v-if="isWijk && gebied"> · {{ gebied.aantalBuurten }} buurten</template>
        · PBL Startanalyse 2026
      </p>
    </div>
    <span class="class-badge" :style="{ background: klasse.color }">{{ klasse.label }}</span>
  </div>

  <p v-if="groenGasMelding" class="route-note">{{ groenGasMelding }}</p>
  <p v-if="!gebied || gebied.kansScore == null" class="sidebar-hint">
    <template v-if="kaart.vergelijk === 'hybride' && gebied?.groenGas === false">Voor dit gebied is geen kansscore bij hybride.</template>
    <template v-else>Voor dit gebied is geen kansscore: er zijn geen PBL-kosten of er staan minder dan {{ MIN_WONINGEN }} woningen.</template>
  </p>
  <template v-else>
    <div class="advice-stats">
      <div><span>Kansscore</span><strong>{{ score(gebied.kansScore) }} / 100</strong></div>
      <div><span>Extra kosten per woning per jaar<template v-if="kaart.vergelijk"> bij {{ vergelijkLabel }}</template></span><strong>{{ euro.format(gebied.kosten) }}</strong></div>
      <div><span>Woningen</span><strong>{{ number.format(gebied.woningen) }}</strong></div>
      <div v-if="!kaart.vergelijk"><span>Goedkoopste route</span><strong>{{ routeLabel(routeVanGebied(gebied)) }}</strong></div>
      <div v-else-if="kaart.meerkostenRoute != null">
        <span>Verschil met de goedkoopste route, {{ routeLabel(kaart.routeOf(feature)).toLowerCase() }}</span>
        <strong>{{ kaart.meerkostenRoute > 0 ? '+' : '' }}{{ euro.format(kaart.meerkostenRoute) }}</strong>
      </div>
    </div>
    <p class="advice-text">
      <template v-if="kaart.vergelijk">
        <strong>Als {{ isWijk ? 'deze wijk' : 'deze buurt' }} voor {{ vergelijkLabel }} kiest:</strong>
        {{ VARIANTEN[gebied.variant] ?? strategyText(gebied.variant) }}<template v-if="isWijk"> (meest gekozen variant)</template>.
        <template v-if="kaart.meerkostenRoute === 0"> Dit is ook de goedkoopste route.</template>
      </template>
      <template v-else-if="isWijk">
        <strong>Route:</strong> {{ routeLabel(routeVanGebied(gebied)) }} is de goedkoopste route voor de meeste woningen in deze wijk.
        <template v-if="kaart.routeMix"> Verdeling over de woningen: {{ kaart.routeMix }}.</template>
        Grootste variant: {{ VARIANTEN[gebied.variant] ?? gebied.variant }}.
      </template>
      <template v-else>
        <strong>Route volgens PBL:</strong> {{ VARIANTEN[gebied.variant] ?? strategyText(gebied.variant) }}.
      </template>
      Kosten­score {{ score(gebied.kostenScore) }} (goedkoper dan {{ score(gebied.kostenScore) }}% van de Zeeuwse {{ kaart.config.plural }}<template v-if="kaart.vergelijk"> met {{ vergelijkLabel }}</template>)
      en omvangscore {{ score(gebied.omvangScore) }} (meer woningen dan {{ score(gebied.omvangScore) }}%).
    </p>

    <Verdeling v-if="kaart.profiel" titel="Bouwjaar van de woningen" :items="bouwjaarItems(kaart.profiel)">
      {{ number.format(kaart.profiel.totaal) }} woningen met een bekend bouwjaar in de BAG.
    </Verdeling>

    <Verdeling v-if="kaart.labels" titel="Energielabels van de woningen" :items="labelItems(kaart.labels)" label-legenda>
      {{ number.format(kaart.labels.metLabel) }} van de {{ number.format(gebied.woningen) }} woningen ({{ percent(kaart.labels.dekking) }})
      hebben een geregistreerd energielabel in EP-Online. Woningen zonder label zijn vaak ouder en niet verkocht of verhuurd sinds 2015.
    </Verdeling>

    <BewonersIndicatie v-if="kaart.indicatie" :indicatie="kaart.indicatie" />
  </template>
</template>
