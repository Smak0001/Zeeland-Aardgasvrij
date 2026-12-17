<script setup>
// De kansenkaart: verbindt de toestand (useKansenkaart) met de Leaflet-lagen en de panelen.
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { BOUWPERIODEN } from '../../domain/model/bouwperioden.js'
import { KLASSEN } from '../../domain/model/kansklassen.js'
import { ROUTES } from '../../domain/model/routes.js'
import { codeVan } from '../../domain/model/gebieden.js'
import { useKansenkaart } from '../../application/useKansenkaart.js'
import { useKansenkaartLagen } from '../kaart/useKansenkaartLagen.js'
import { getal } from '../format.js'
import { KLASSE_KLEUREN, PERIODE_KLEUREN } from '../kleuren.js'
import KansenkaartFilters from '../components/kansenkaart/KansenkaartFilters.vue'
import Ranglijst from '../components/kansenkaart/Ranglijst.vue'
import ClusterDetails from '../components/kansenkaart/ClusterDetails.vue'
import GebiedDetails from '../components/kansenkaart/GebiedDetails.vue'
import KansenkaartUitleg from '../components/kansenkaart/KansenkaartUitleg.vue'

const huidigeRoute = useRoute()
const router = useRouter()
const kaartElement = ref(null)
const tegelFout = ref(false)

const kaart = useKansenkaart()
const lagen = useKansenkaartLagen(kaartElement, kaart, {
  onGebiedKlik: toonGebied,
  onClusterKlik: toonCluster,
  onTegelFout: () => { tegelFout.value = true },
})

const routeLabel = (key) => ROUTES[key]?.label ?? 'Geen route'
const vergelijkLabel = computed(() => routeLabel(kaart.vergelijk).toLowerCase())
const periodeLabel = (key) => BOUWPERIODEN.find((periode) => periode.key === key)?.label ?? ''

function toonGebied(feature) {
  kaart.selecteerGebied(feature)
  lagen.zoomNaarGebied(feature)
}

function toonCluster(cluster) {
  kaart.selecteerCluster(cluster)
  lagen.zoomNaarCluster(cluster)
}

// Vanuit een cluster naar een buurt: eerst naar buurtniveau, want die wissel wist de selectie.
async function openBuurt(feature) {
  if (kaart.niveau !== 'buurt') {
    kaart.niveau = 'buurt'
    await nextTick()
  }
  toonGebied(feature)
}

// Pas selecteren als de filters gewist en verwerkt zijn, anders zoomt het opnieuw tonen
// van alle gebieden de kaart weer uit.
async function gaNaarMijnLocatie() {
  const gevonden = await kaart.zoekMijnLocatie()
  if (!gevonden) return
  lagen.toonLocatie(gevonden.positie)
  await nextTick()
  toonGebied(gevonden.feature)
}

onMounted(async () => {
  await kaart.laad()
  if (kaart.laadFout) return
  // De pagina 'Mijn woning' linkt met ?buurt=CODE naar een buurt.
  const buurtcode = huidigeRoute.query.buurt
  if (buurtcode) {
    router.replace({ query: {} })
    const feature = kaart.gebieden.buurt.find((item) => codeVan(item) === buurtcode)
    if (feature) {
      await nextTick()
      toonGebied(feature)
    }
  }
  // 'Zoek mijn buurt' op de homepage stuurt ?locatie=1 mee: de bezoeker heeft dan al
  // zelf op een knop geklikt, dus we vragen meteen om de locatie.
  if (huidigeRoute.query.locatie === '1') {
    router.replace({ query: {} })
    gaNaarMijnLocatie()
  }
})
</script>

<template>
  <section class="map-page" aria-labelledby="map-title">
    <div class="map-heading">
      <div>
        <p class="eyebrow">Aardgasvrij Zeeland</p>
        <h1 id="map-title">Kansenkaart</h1>
        <p class="map-description">
          Waar kan Zeeland het goedkoopst veel woningen van het aardgas halen? Kies buurten of wijken, een gemeente, of zoek op naam.
        </p>
      </div>
    </div>

    <KansenkaartFilters :kaart="kaart" @zoek-locatie="gaNaarMijnLocatie" />

    <p v-if="kaart.laden" class="map-data-status" role="status">Kaart en kansen laden…</p>
    <div v-else-if="kaart.laadFout" class="map-load-error" role="alert">
      De kaart of de kansgegevens konden niet worden geladen.
      <button type="button" @click="kaart.laad()">Opnieuw proberen</button>
    </div>
    <p v-else class="map-data-status" role="status">
      {{ kaart.gefilterd.length }} {{ kaart.niveauInfo.meervoud }} gevonden<template v-if="kaart.vergelijk">, vergeleken alsof ze allemaal voor {{ vergelijkLabel }} kiezen</template><template v-if="kaart.route"> waar {{ routeLabel(kaart.route).toLowerCase() }} de goedkoopste route is</template><template v-if="kaart.bouwperiode">{{ kaart.route || kaart.vergelijk ? ' en' : ' waar' }} de meeste woningen {{ kaart.bouwperiode === 'vanaf-1992' ? 'van 1992 of later' : periodeLabel(kaart.bouwperiode).toLowerCase() }} gebouwd zijn</template>
    </p>
    <p v-if="kaart.locatieMelding" class="map-data-status" role="status">{{ kaart.locatieMelding }}</p>
    <template v-if="kaart.clusters.tonen">
      <p v-if="kaart.clusters.laden" class="map-data-status" role="status">Woningclusters laden…</p>
      <p v-else-if="kaart.clusters.fout" class="map-load-error" role="alert">
        De woningclusters konden niet worden geladen.
        <button type="button" @click="kaart.clusters.laad()">Opnieuw proberen</button>
      </p>
      <p v-else-if="kaart.clusters.data" class="map-data-status" role="status">
        {{ getal.format(kaart.clusters.zichtbaar.length) }} woningclusters met samen {{ getal.format(kaart.clusters.woningen) }} woningen.
        Klik op een cluster voor details.
      </p>
    </template>
    <p v-if="kaart.vergelijk && !kaart.laden" class="route-note">
      Je ziet nu wat het kost als elke {{ kaart.niveauInfo.enkelvoud }} voor {{ vergelijkLabel }} kiest, ook waar PBL een andere route goedkoper vindt.
      Zo vergelijk je {{ kaart.niveauInfo.meervoud }} met dezelfde oplossing.
      <template v-if="kaart.vergelijk === 'hybride'">
        Hybride is onzeker: het werkt alleen met groen gas, en niemand weet hoeveel groen gas er straks is.
        Daarom telt hybride alleen mee in buurten waar PBL groen gas toewijst. De andere buurten zijn grijs (onbekend).
      </template>
    </p>
    <p v-else-if="kaart.route === 'hybride' && !kaart.laden" class="route-note">
      Let op: een hybride warmtepomp stookt op koude dagen bij met groen gas. PBL kiest deze route alleen als de buurt groen gas toegewezen krijgt, en groen gas is schaars.
    </p>

    <div class="neighborhood-layout">
      <div class="map-panel">
        <div ref="kaartElement" class="opportunity-map" role="region" :aria-label="`Kaart van Zeeland met de kansklasse per ${kaart.niveauInfo.enkelvoud}`"></div>
        <p v-if="tegelFout" class="map-error" role="status">
          De achtergrondkaart kan niet volledig worden geladen. De gebieden en zoekfunctie blijven beschikbaar.
        </p>
        <ul v-if="kaart.clusters.tonen" class="class-legend" aria-label="Legenda woningclusters">
          <li v-for="(periode, index) in BOUWPERIODEN" :key="periode.key">
            <i :style="{ background: PERIODE_KLEUREN[index] }" aria-hidden="true"></i>
            Cluster {{ periode.label.toLowerCase() }}
          </li>
          <li><i class="legend-dashed" aria-hidden="true"></i> Stippellijn: appartementen</li>
        </ul>
        <ul class="class-legend" aria-label="Legenda kansklassen">
          <li v-for="klasse in KLASSEN" :key="klasse.key">
            <i :style="{ background: KLASSE_KLEUREN[klasse.key] }" aria-hidden="true"></i>
            {{ klasse.label }} <small>({{ kaart.aantalPerKlasse.get(klasse.key) }})</small>
          </li>
        </ul>
      </div>

      <Ranglijst :kaart="kaart" @kies="toonGebied" />
    </div>

    <section class="area-advice" aria-live="polite" aria-atomic="true" aria-labelledby="advice-title">
      <ClusterDetails
        v-if="kaart.clusters.geselecteerd"
        :cluster="kaart.clusters.geselecteerd"
        :labels="kaart.clusters.geselecteerdLabels"
        :buurten="kaart.clusterBuurten"
        @open-buurt="openBuurt"
      />
      <GebiedDetails v-else-if="kaart.geselecteerdGebied" :kaart="kaart" />
      <p v-else class="sidebar-hint">
        Selecteer een {{ kaart.niveauInfo.enkelvoud }}<template v-if="kaart.clusters.tonen"> of woningcluster</template> op de kaart of in de lijst om het advies te zien.
      </p>
    </section>

    <KansenkaartUitleg :niveau-info="kaart.niveauInfo" :heeft-bouwjaren="kaart.heeftBouwjaren" :heeft-labels="kaart.heeftLabels" />
  </section>
</template>
