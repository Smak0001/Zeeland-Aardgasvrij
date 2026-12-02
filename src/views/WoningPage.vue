<script setup>
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  BOUWPERIODEN, KLASSEN, ROUTES, VARIANTEN, beoordeel, bewonersIndicatie, bouwperiodeVanJaar, routeVanGebied,
} from '../lib/opportunities.js'
import { LABEL_KLEUREN, labelVan } from '../lib/energielabels.js'
import { clusterTitel } from '../lib/clusters.js'
import Rekenhulp from '../components/Rekenhulp.vue'
import {
  aanpakVoorWoning, adresUit, clusterVanPunt, isAppartement, lookupUrl, suggestUrl, suggestiesUit, verblijfsobjectUrl,
} from '../lib/woning.js'

const klassen = new Map(KLASSEN.map((klasse) => [klasse.key, klasse]))
const euro = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const number = new Intl.NumberFormat('nl-NL')

const currentRoute = useRoute()
const router = useRouter()
const zoekterm = ref('')
const suggesties = ref([])
const actief = ref(-1)
const zoeken = ref(false)
const laden = ref(false)
const fout = ref('')
const adres = ref(null)
const gebouw = ref(null)
const label = ref(undefined) // undefined = nog niet bekend, null = geen label
const buurt = ref(null)
const cluster = ref(null)
const mapElement = ref(null)

// De databestanden van de site halen we één keer op en bewaren we.
const cache = new Map()
let request = new AbortController()
let map
let kaartLagen

async function fetchJson(url, signal) {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]) })
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  return response.json()
}

function siteData(file) {
  if (!cache.has(file)) {
    cache.set(file, fetchJson(`${import.meta.env.BASE_URL}data/${file}`, new AbortController().signal)
      .catch((error) => { cache.delete(file); throw error }))
  }
  return cache.get(file)
}

// Kansen per buurt, met dezelfde scores als op de kansenkaart.
async function buurtRecords() {
  if (!cache.has('records')) {
    cache.set('records', siteData('zeeland-kansen.json').then(({ buurten }) => {
      const scores = beoordeel(buurten)
      return new Map(buurten.map((item) => [item.code, { ...item, ...scores.get(item.code) }]))
    }))
  }
  return cache.get('records')
}

// Suggesties terwijl je typt, met een korte pauze zodat we niet bij elke letter zoeken.
let suggestTimer
watch(zoekterm, (waarde) => {
  clearTimeout(suggestTimer)
  actief.value = -1
  if (waarde.trim().length < 3 || waarde === adres.value?.weergavenaam) {
    suggesties.value = []
    return
  }
  suggestTimer = setTimeout(async () => {
    zoeken.value = true
    try {
      const antwoord = await fetchJson(suggestUrl(waarde), request.signal)
      if (waarde === zoekterm.value) suggesties.value = suggestiesUit(antwoord)
    } catch {
      suggesties.value = []
    } finally {
      zoeken.value = false
    }
  }, 250)
})

function onKey(event) {
  if (!suggesties.value.length) return
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    actief.value = (actief.value + 1) % suggesties.value.length
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    actief.value = (actief.value - 1 + suggesties.value.length) % suggesties.value.length
  } else if (event.key === 'Enter') {
    event.preventDefault()
    kies(suggesties.value[Math.max(actief.value, 0)])
  } else if (event.key === 'Escape') {
    suggesties.value = []
  }
}

function kies(suggestie) {
  suggesties.value = []
  zoekterm.value = suggestie.weergavenaam
  // Het adres in de URL, zodat je de pagina kunt delen of terug kunt gaan.
  router.replace({ query: { adres: suggestie.id } })
}

async function laadWoning(id) {
  request.abort()
  request = new AbortController()
  const { signal } = request
  laden.value = true
  fout.value = ''
  gebouw.value = null
  label.value = undefined
  buurt.value = null
  cluster.value = null
  try {
    const gevonden = adresUit(await fetchJson(lookupUrl(id), signal))
    if (!gevonden) throw new Error('Adres niet gevonden')
    adres.value = gevonden
    zoekterm.value = gevonden.weergavenaam

    // Gebouwgegevens, label, buurt en cluster tegelijk ophalen; elk deel mag los mislukken.
    const [bag, labels, records, clusters] = await Promise.allSettled([
      haalGebouw(gevonden.verblijfsobject, signal),
      siteData(`energielabels/${gevonden.gemeentecode}.json`),
      buurtRecords(),
      siteData('zeeland-clusters.json'),
    ])
    if (signal.aborted) return
    gebouw.value = bag.status === 'fulfilled' ? bag.value : null
    label.value = labels.status === 'fulfilled' ? (labels.value[gevonden.verblijfsobject] ?? null) : undefined
    buurt.value = records.status === 'fulfilled' ? (records.value.get(gevonden.buurtcode) ?? null) : null
    cluster.value = clusters.status === 'fulfilled' ? clusterVanPunt(gevonden.positie, clusters.value.clusters) : null
    // De kaart staat pas in de pagina als het laden klaar is.
    laden.value = false
    await nextTick()
    tekenKaart()
  } catch (error) {
    if (!signal.aborted) {
      adres.value = null
      fout.value = error.message === 'Adres niet gevonden'
        ? 'Dit adres hebben we niet gevonden. Kies een adres uit de lijst.'
        : 'Het opzoeken lukte niet. Controleer je internetverbinding en probeer het opnieuw.'
    }
  } finally {
    if (!signal.aborted) laden.value = false
  }
}

async function haalGebouw(identificatie, signal) {
  const verblijfsobject = (await fetchJson(verblijfsobjectUrl(identificatie), signal)).features?.[0]
  if (!verblijfsobject) return null
  const pandUrl = verblijfsobject.properties['pand.href']?.[0]
  const pand = pandUrl ? await fetchJson(`${pandUrl}?f=json`, signal) : null
  return {
    oppervlakte: verblijfsobject.properties.oppervlakte,
    gebruiksdoel: verblijfsobject.properties.gebruiksdoel,
    status: verblijfsobject.properties.status,
    bouwjaar: pand?.properties.bouwjaar ?? null,
    adressenInPand: pand?.properties.aantal_verblijfsobjecten ?? null,
    pandGeometrie: pand?.geometry ?? null,
  }
}

function tekenKaart() {
  if (!mapElement.value || !adres.value?.positie) return
  // Na een nieuwe zoekopdracht is het kaartvak opnieuw gemaakt; dan ook een nieuwe kaart.
  if (map && map.getContainer() !== mapElement.value) {
    map.remove()
    map = null
  }
  if (!map) {
    map = L.map(mapElement.value, { scrollWheelZoom: false, zoomControl: false })
    map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>')
    L.control.zoom({ position: 'topright', zoomInTitle: 'Inzoomen', zoomOutTitle: 'Uitzoomen' }).addTo(map)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map)
    kaartLagen = L.featureGroup().addTo(map)
  }
  kaartLagen.clearLayers()
  if (cluster.value) {
    L.polygon(cluster.value.ringen.map((ring) => ring.map(([lon, lat]) => [lat, lon])), {
      color: '#1f3f60', weight: 2, dashArray: '5 4', fillOpacity: 0.12,
    }).bindTooltip('Woningcluster').addTo(kaartLagen)
  }
  if (gebouw.value?.pandGeometrie) {
    L.geoJSON(gebouw.value.pandGeometrie, { style: { color: '#f0643c', weight: 3, fillOpacity: 0.35 } })
      .bindTooltip('Het pand').addTo(kaartLagen)
  }
  const [lon, lat] = adres.value.positie
  L.circleMarker([lat, lon], { radius: 6, color: '#fff', weight: 2, fillColor: '#111', fillOpacity: 1 })
    .bindTooltip(adres.value.weergavenaam).addTo(kaartLagen)
  map.setView([lat, lon], 17)
  map.invalidateSize()
}

const periode = computed(() => bouwperiodeVanJaar(gebouw.value?.bouwjaar))
const appartement = computed(() => isAppartement(gebouw.value?.adressenInPand))
const labelLetter = computed(() => labelVan(label.value?.[0]))
const aanpak = computed(() => aanpakVoorWoning({
  bouwjaar: gebouw.value?.bouwjaar, energieklasse: label.value?.[0], appartement: appartement.value,
}))
const indicatie = computed(() => buurt.value && bewonersIndicatie(buurt.value))
const buurtRoute = computed(() => buurt.value && ROUTES[routeVanGebied(buurt.value)]?.label)
const rekenWoning = computed(() => ({
  bouwjaar: gebouw.value?.bouwjaar ?? null, energieklasse: label.value?.[0] ?? null, appartement: appartement.value,
}))
const geenWoning = computed(() => gebouw.value && !gebouw.value.gebruiksdoel?.includes('woonfunctie'))

watch(() => currentRoute.query.adres, (id) => { if (id) laadWoning(String(id)) })

onMounted(() => {
  if (currentRoute.query.adres) laadWoning(String(currentRoute.query.adres))
})
onBeforeUnmount(() => {
  request.abort()
  clearTimeout(suggestTimer)
  map?.remove()
})
</script>

<template>
  <section class="map-page woning-page" aria-labelledby="woning-title">
    <div class="map-heading">
      <div>
        <p class="eyebrow">Aardgasvrij Zeeland</p>
        <h1 id="woning-title">Mijn woning</h1>
        <p class="map-description">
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

    <p v-if="laden" class="map-data-status" role="status">Gegevens van de woning ophalen…</p>
    <p v-if="fout" class="map-load-error" role="alert">{{ fout }}</p>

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
            :style="{ background: LABEL_KLEUREN[labelLetter], color: ['C', 'D', 'E'].includes(labelLetter) ? '#1f2933' : '#fff' }"
          >
            Label {{ label[0] }}
          </span>
        </div>

        <div class="woning-grid">
          <div ref="mapElement" class="woning-kaart" role="region" aria-label="Kaart met het pand"></div>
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
              <small v-if="gebouw?.adressenInPand">{{ gebouw.adressenInPand === 1 ? '1 adres in het pand' : `${number.format(gebouw.adressenInPand)} adressen in het pand` }}</small>
            </div>
            <div>
              <span>Oppervlakte</span>
              <strong>{{ gebouw?.oppervlakte ? `${number.format(gebouw.oppervlakte)} m²` : 'Onbekend' }}</strong>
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
          <span class="class-badge" :style="{ background: klassen.get(buurt.klasse).color }">{{ klassen.get(buurt.klasse).label }}</span>
        </div>
        <div v-if="buurt.kansScore != null" class="advice-stats">
          <div><span>Kansscore</span><strong>{{ Math.round(buurt.kansScore * 100) }} / 100</strong></div>
          <div><span>Goedkoopste route</span><strong>{{ buurtRoute ?? 'Onbekend' }}</strong></div>
          <div><span>Extra kosten per woning per jaar</span><strong>{{ euro.format(buurt.kosten) }}</strong></div>
          <div><span>Woningen in de buurt</span><strong>{{ number.format(buurt.woningen) }}</strong></div>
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
            <p class="sidebar-hint">De woning ligt in een groep van {{ number.format(cluster.woningen) }} woningen die ongeveer even oud en van hetzelfde type zijn.</p>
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
