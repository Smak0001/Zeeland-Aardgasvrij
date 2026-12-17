<script setup>
// Mijn woning: een adres zoeken en alles tonen wat we over de woning en de buurt weten.
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { BOUWPERIODEN } from '../../domain/model/bouwperioden.js'
import { KLASSE_PER_KEY } from '../../domain/model/kansklassen.js'
import { VARIANTEN } from '../../domain/model/routes.js'
import { clusterTitel } from '../../domain/services/clusters.js'
import { useWoning } from '../../application/useWoning.js'
import { useAdresZoeken } from '../../application/useAdresZoeken.js'
import { L, maakKaart, naarLatLng, puntMarker } from '../kaart/leaflet.js'
import { euro, getal } from '../format.js'
import { KLASSE_KLEUREN, LABEL_KLEUREN, tekstOpLabel } from '../kleuren.js'
import Rekenhulp from '../components/Rekenhulp.vue'

const huidigeRoute = useRoute()
const router = useRouter()
const kaartElement = ref(null)

const woning = useWoning()
const { adres, gebouw, label, buurt, cluster, laden, fout } = woning
const { periode, appartement, labelLetter, rekenWoning, aanpak, indicatie, buurtRoute, geenWoning } = woning
const { zoekterm, suggesties, actief, zoeken, kies, onKey } = useAdresZoeken({
  huidigAdres: () => adres.value?.weergavenaam,
  // Het adres in de URL, zodat je de pagina kunt delen of terug kunt gaan.
  onKies: (suggestie) => router.replace({ query: { adres: suggestie.id } }),
})

let leafletKaart
let kaartLagen

async function laadWoning(id) {
  if (!(await woning.laad(id))) return
  zoekterm.value = adres.value.weergavenaam
  // De kaart staat pas in de pagina als het laden klaar is.
  await nextTick()
  tekenKaart()
}

function tekenKaart() {
  if (!kaartElement.value || !adres.value?.positie) return
  // Na een nieuwe zoekopdracht is het kaartvak opnieuw gemaakt; dan ook een nieuwe kaart.
  if (leafletKaart && leafletKaart.getContainer() !== kaartElement.value) {
    leafletKaart.remove()
    leafletKaart = null
  }
  if (!leafletKaart) {
    leafletKaart = maakKaart(kaartElement.value)
    kaartLagen = L.featureGroup().addTo(leafletKaart)
  }
  kaartLagen.clearLayers()
  if (cluster.value) {
    L.polygon(naarLatLng(cluster.value.ringen), { color: '#1f3f60', weight: 2, dashArray: '5 4', fillOpacity: 0.12 })
      .bindTooltip('Woningcluster').addTo(kaartLagen)
  }
  if (gebouw.value?.pandGeometrie) {
    L.geoJSON(gebouw.value.pandGeometrie, { style: { color: '#f0643c', weight: 3, fillOpacity: 0.35 } })
      .bindTooltip('Het pand').addTo(kaartLagen)
  }
  const [lon, lat] = adres.value.positie
  puntMarker([lat, lon], { radius: 6 }).bindTooltip(adres.value.weergavenaam).addTo(kaartLagen)
  leafletKaart.setView([lat, lon], 17)
  leafletKaart.invalidateSize()
}

watch(() => huidigeRoute.query.adres, (id) => { if (id) laadWoning(String(id)) }, { immediate: true })
onBeforeUnmount(() => leafletKaart?.remove())
</script>

<template>
  <section class="leafletKaart-page woning-page" aria-labelledby="woning-title">
    <div class="leafletKaart-heading">
      <div>
        <p class="eyebrow">Aardgasvrij Zeeland</p>
        <h1 id="woning-title">Mijn woning</h1>
        <p class="leafletKaart-description">
          Vul een Zeeuws adres in en zie het bouwjaar en energielabel van de woning, en wat de buurt betekent om van het aardgas af te gaan.
        </p>
      </div>
    </div>

    <div class="woning-zoek" role="search">
      <label for="adres-zoek">Adres</label>
      <input
        id="adres-zoek"
        v-model="zoekterm"
        type="search"
        autocomplete="off"
        placeholder="Bijvoorbeeld Nieuweweg 1 Baarland"
        role="combobox"
        aria-autocomplete="list"
        aria-controls="adres-suggesties"
        :aria-expanded="suggesties.length > 0"
        :aria-activedescendant="actief >= 0 ? `adres-${actief}` : undefined"
        @keydown="onKey"
      >
      <ul v-if="suggesties.length" id="adres-suggesties" class="woning-suggesties" role="listbox">
        <li
          v-for="(suggestie, index) in suggesties"
          :id="`adres-${index}`"
          :key="suggestie.id"
          role="option"
          :aria-selected="index === actief"
          @mousedown.prevent="kies(suggestie)"
        >
          {{ suggestie.weergavenaam }}
        </li>
      </ul>
      <p class="sidebar-hint">
        {{ zoeken ? 'Zoeken…' : 'Typ minstens drie tekens en kies je adres uit de lijst.' }}
        Het adres gaat alleen naar de zoekdienst van de overheid (PDOK); wij slaan niets op.
      </p>
    </div>

    <p v-if="laden" class="leafletKaart-data-status" role="status">Gegevens van de woning ophalen…</p>
    <p v-if="fout" class="leafletKaart-load-error" role="alert">{{ fout }}</p>

    <template v-if="adres && !laden">
      <section class="area-advice woning-resultaat" aria-labelledby="adres-titel">
        <div class="advice-heading">
          <div>
            <h2 id="adres-titel">{{ adres.weergavenaam }}</h2>
            <p class="sidebar-hint">{{ adres.buurtnaam }} · {{ adres.gemeentenaam }}</p>
          </div>
          <span
            v-if="labelLetter"
            class="class-badge woning-label"
            :style="{ background: LABEL_KLEUREN[labelLetter], color: tekstOpLabel(labelLetter) }"
          >
            Label {{ label[0] }}
          </span>
        </div>

        <div class="woning-grid">
          <div ref="kaartElement" class="woning-kaart" role="region" aria-label="Kaart met het pand"></div>
          <div class="advice-stats woning-stats">
            <div>
              <span>Bouwjaar</span>
              <strong>{{ gebouw?.bouwjaar ?? 'Onbekend' }}</strong>
              <small v-if="periode">{{ periode.uitleg }}</small>
            </div>
            <div>
              <span>Energielabel</span>
              <strong>{{ label ? label[0] : label === null ? 'Geen label' : 'Onbekend' }}</strong>
              <small v-if="label">geregistreerd in {{ label[1] }}</small>
              <small v-else-if="label === null">er is geen label geregistreerd in EP-Online</small>
            </div>
            <div>
              <span>Type</span>
              <strong>{{ gebouw ? (appartement ? 'Appartement' : 'Grondgebonden') : 'Onbekend' }}</strong>
              <small v-if="gebouw?.adressenInPand">{{ gebouw.adressenInPand === 1 ? '1 adres in het pand' : `${getal.format(gebouw.adressenInPand)} adressen in het pand` }}</small>
            </div>
            <div>
              <span>Oppervlakte</span>
              <strong>{{ gebouw?.oppervlakte ? `${getal.format(gebouw.oppervlakte)} m²` : 'Onbekend' }}</strong>
              <small>gebruiksoppervlakte volgens de BAG</small>
            </div>
          </div>
        </div>
        <p v-if="!gebouw" class="sidebar-hint">De gebouwgegevens uit de BAG konden niet worden opgehaald.</p>
        <p v-else-if="geenWoning" class="route-note">Volgens de BAG is dit adres geen woning ({{ gebouw.gebruiksdoel }}). De tips hieronder gaan uit van een woning.</p>

        <div v-if="aanpak.length" class="household">
          <h3>Wat betekent dit voor deze woning?</h3>
          <ul class="cluster-aanpak">
            <li v-for="punt in aanpak" :key="punt">{{ punt }}</li>
          </ul>
          <p class="sidebar-hint">Een eerste richting op basis van open data. Een energieadviseur kijkt naar de woning zelf.</p>
        </div>
      </section>

      <Rekenhulp v-if="gebouw && !geenWoning" :woning="rekenWoning" :buurt="buurt" />

      <section v-if="buurt" class="area-advice" aria-labelledby="buurt-titel">
        <div class="advice-heading">
          <div>
            <h2 id="buurt-titel">De buurt: {{ buurt.naam }}</h2>
            <p class="sidebar-hint">PBL Startanalyse 2026 · gemiddelden voor de hele buurt</p>
          </div>
          <span class="class-badge" :style="{ background: KLASSE_KLEUREN[buurt.klasse] }">{{ KLASSE_PER_KEY.get(buurt.klasse).label }}</span>
        </div>
        <div v-if="buurt.kansScore != null" class="advice-stats">
          <div><span>Kansscore</span><strong>{{ Math.round(buurt.kansScore * 100) }} / 100</strong></div>
          <div><span>Goedkoopste route</span><strong>{{ buurtRoute ?? 'Onbekend' }}</strong></div>
          <div><span>Extra kosten per woning per jaar</span><strong>{{ euro.format(buurt.kosten) }}</strong></div>
          <div><span>Woningen in de buurt</span><strong>{{ getal.format(buurt.woningen) }}</strong></div>
        </div>
        <p v-else class="sidebar-hint">Voor deze buurt is geen kansscore: er zijn geen PBL-kosten of minder dan 10 woningen.</p>
        <p v-if="buurt.variant" class="advice-text">
          <strong>Route volgens PBL:</strong> {{ VARIANTEN[buurt.variant] ?? buurt.variant }}.
          <template v-if="indicatie">
            Voor een gemiddelde woning in de buurt komt dat neer op {{ euro.format(Math.abs(indicatie.netto)) }} per jaar
            {{ indicatie.netto >= 0 ? 'voordeel' : 'extra' }} (energierekening min de jaarlasten van isolatie en installatie).
          </template>
        </p>
        <RouterLink class="reset-filters woning-link" :to="{ path: '/kansenkaart', query: { buurt: buurt.code } }">Bekijk de buurt op de kansenkaart</RouterLink>
      </section>

      <section v-if="cluster" class="area-advice" aria-labelledby="cluster-titel">
        <div class="advice-heading">
          <div>
            <h2 id="cluster-titel">Woningcluster: {{ clusterTitel(cluster) }}</h2>
            <p class="sidebar-hint">De woning ligt in een groep van {{ getal.format(cluster.woningen) }} woningen die ongeveer even oud en van hetzelfde type zijn.</p>
          </div>
        </div>
        <p class="advice-text">
          Voor zo'n groep past vaak één aanpak. Buren in deze cluster staan dus voor ongeveer dezelfde keuzes; samen optrekken kan
          de kosten verlagen. De gestippelde lijn op de kaart hierboven laat de cluster zien.
        </p>
      </section>
      <p v-else-if="gebouw" class="sidebar-hint woning-geen-cluster">
        Deze woning ligt niet in een woningcluster: in de omgeving staan woningen uit verschillende jaren of van verschillende types.
      </p>
    </template>

    <section class="method" aria-labelledby="woning-bronnen">
      <h2 id="woning-bronnen">Waar komen deze gegevens vandaan?</h2>
      <ul class="method-notes">
        <li><strong>Adres, bouwjaar, oppervlakte en pand:</strong> de Basisregistratie Adressen en Gebouwen (BAG) van het Kadaster, via <a href="https://www.pdok.nl">PDOK</a>. Die gegevens halen we op het moment dat je zoekt.</li>
        <li><strong>Energielabel:</strong> <a href="https://www.ep-online.nl">EP-Online</a> van RVO, het laatst geregistreerde label (bijgewerkt per maand). Heeft de woning geen label, dan is er nooit een geregistreerd.</li>
        <li><strong>Buurt en woningcluster:</strong> de <RouterLink to="/kansenkaart">kansenkaart</RouterLink>, met de PBL Startanalyse aardgasvrije buurten 2026. Bouwperioden: {{ BOUWPERIODEN.map((item) => item.label).join(', ') }}.</li>
        <li>Een woning met 4 of meer adressen in hetzelfde pand noemen we een appartement.</li>
      </ul>
    </section>
  </section>
</template>
