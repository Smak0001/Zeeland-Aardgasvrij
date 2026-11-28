<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { filterNeighborhoods, findAreaAt, getMunicipalities } from '../lib/neighborhoods.js'
import {
  AANNAMES, BOUWPERIODEN, GEWICHT_KOSTEN, GEWICHT_OMVANG, KLASSEN, MIN_GROEN_GAS_AANDEEL, MIN_WONINGEN, ROUTES, STRATEGIEEN, VARIANTEN,
  aggregeerWijken, beoordeel, bewonersIndicatie, bouwjaarProfiel, metRoute, routeVanGebied, strategieVan, voegBouwjarenToe,
} from '../lib/opportunities.js'

// Van warm (oud, vaak slecht geïsoleerd) naar koel (nieuw); los van de kansklassekleuren.
const PERIODE_KLEUREN = ['#7a4e2d', '#c08a4d', '#8fb9a8', '#2f6f73']

const levels = {
  buurt: { file: 'zeeland-buurten-2026.geojson', code: 'buurtcode', name: 'buurtnaam', singular: 'buurt', plural: 'buurten' },
  wijk: { file: 'zeeland-wijken-2026.geojson', code: 'wijkcode', name: 'wijknaam', singular: 'wijk', plural: 'wijken' },
}
const klassen = new Map(KLASSEN.map((klasse) => [klasse.key, klasse]))
const euro = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const number = new Intl.NumberFormat('nl-NL')
const euro2 = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 })

const currentRoute = useRoute()
const router = useRouter()
const mapElement = ref(null)
const level = ref('buurt')
const features = shallowRef({ buurt: [], wijk: [] })
const basisBuurten = shallowRef([])
// '' = elke buurt zijn eigen goedkoopste route; anders doet de kaart alsof heel Zeeland die route kiest.
const vergelijk = ref('')
const municipalityCode = ref('')
const route = ref('')
const bouwperiode = ref('')
const hasBouwjaren = ref(false)
const search = ref('')
const selectedCode = ref(null)
const showAll = ref(false)
const loading = ref(true)
const loadError = ref(false)
const tileError = ref(false)
const locating = ref(false)
const locationMessage = ref('')

const config = computed(() => levels[level.value])
// Scores worden binnen Zeeland bepaald: buurten tegen buurten en wijken tegen wijken,
// en binnen dezelfde route. Per route rekenen we één keer en bewaren we het resultaat.
const recordCache = new Map()
const records = computed(() => {
  const key = vergelijk.value
  if (!recordCache.has(key)) {
    const buurten = metRoute(basisBuurten.value, key)
    const wijken = aggregeerWijken(buurten)
    if (key) {
      const goedkoopst = new Map(aggregeerWijken(basisBuurten.value).map((wijk) => [wijk.code, wijk]))
      for (const wijk of wijken) {
        wijk.goedkoopsteKosten = goedkoopst.get(wijk.code)?.kosten ?? null
        wijk.goedkoopsteRoute = goedkoopst.get(wijk.code)?.route ?? null
      }
    }
    recordCache.set(key, { buurt: withScores(buurten), wijk: withScores(wijken) })
  }
  return recordCache.get(key)
})
const currentFeatures = computed(() => features.value[level.value])
const municipalities = computed(() => getMunicipalities(features.value.buurt))
const searched = computed(() => filterNeighborhoods(currentFeatures.value, municipalityCode.value, search.value, config.value.name))
const matchesRoute = (feature) => !route.value || routeOf(feature) === route.value
const matchesPeriode = (feature) => !bouwperiode.value || periodeOf(feature) === bouwperiode.value
const filtered = computed(() => searched.value.filter((feature) => matchesRoute(feature) && matchesPeriode(feature)))
// Elke keuzelijst telt mee met de andere filters, zodat de aantallen kloppen met wat je krijgt.
function countBy(features, keyOf, keys) {
  const counts = new Map(keys.map((key) => [key, 0]))
  for (const feature of features) {
    const key = keyOf(feature)
    if (counts.has(key)) counts.set(key, counts.get(key) + 1)
  }
  return counts
}
const routeCounts = computed(() => countBy(searched.value.filter(matchesPeriode), routeOf, Object.keys(ROUTES)))
const periodeCounts = computed(() => countBy(searched.value.filter(matchesRoute), periodeOf, BOUWPERIODEN.map(({ key }) => key)))
const ranked = computed(() => filtered.value
  .map((feature) => ({ feature, record: recordOf(feature) }))
  .filter(({ record }) => record?.kansScore != null)
  .sort((a, b) => b.record.kansScore - a.record.kansScore))
const shownRanking = computed(() => (showAll.value || search.value ? ranked.value : ranked.value.slice(0, 10)))
const classCounts = computed(() => {
  const counts = new Map(KLASSEN.map(({ key }) => [key, 0]))
  for (const feature of filtered.value) counts.set(klasseOf(feature), counts.get(klasseOf(feature)) + 1)
  return counts
})
const selectedFeature = computed(() => filtered.value.find((feature) => codeOf(feature) === selectedCode.value))
const selected = computed(() => selectedFeature.value && recordOf(selectedFeature.value))
const indicatie = computed(() => selected.value && bewonersIndicatie(selected.value))
const profiel = computed(() => selected.value && bouwjaarProfiel(selected.value))
const vergelijkLabel = computed(() => routeLabel(vergelijk.value).toLowerCase())
// Wat de gekozen route meer (of minder) kost dan de goedkoopste route van PBL.
const meerkostenRoute = computed(() => {
  const gebied = selected.value
  if (!vergelijk.value || !Number.isFinite(gebied?.kosten) || !Number.isFinite(gebied?.goedkoopsteKosten)) return null
  // Telt maar een deel van de wijk mee, dan zijn de bedragen niet te vergelijken.
  if (gebied.groenGasAandeel < 1) return null
  return gebied.kosten - gebied.goedkoopsteKosten
})
// Hybride telt alleen mee waar PBL groen gas toewijst; vertel het als dat (deels) niet zo is.
const groenGasMelding = computed(() => {
  const gebied = selected.value
  if (vergelijk.value !== 'hybride' || !gebied) return ''
  if (gebied.groenGasAandeel !== undefined) {
    if (gebied.groenGasAandeel >= 1) return ''
    if (gebied.groenGasAandeel === 0) return 'PBL wijst geen enkele buurt in deze wijk groen gas toe. Hybride is hier geen optie.'
    if (gebied.groenGasAandeel < MIN_GROEN_GAS_AANDEEL) {
      return `PBL wijst maar ${percent(gebied.groenGasAandeel)} van de woningen in deze wijk groen gas toe. Hybride is voor de wijk als geheel geen optie.`
    }
    return `PBL wijst groen gas toe aan ${percent(gebied.groenGasAandeel)} van de woningen in deze wijk. De kosten gelden alleen voor die buurten.`
  }
  return gebied.groenGas === false ? 'PBL wijst deze buurt geen groen gas toe. Hybride is hier geen optie.' : ''
})
const hasFilters = computed(() => Boolean(municipalityCode.value || route.value || bouwperiode.value || search.value))
const routeMix = computed(() => {
  const verdeling = selected.value?.routeVerdeling
  if (!verdeling || Object.keys(verdeling).length < 2) return null
  return Object.entries(verdeling).map(([key, share]) => `${Math.round(share * 100)}% ${ROUTES[key].label.toLowerCase()}`).join(', ')
})

const request = new AbortController()
const cachedLayers = { buurt: new Map(), wijk: new Map() }
let map
let visibleLayers
let locationMarker

function codeOf(feature) {
  return feature.properties[levels[feature.properties.niveau].code]
}

function nameOf(feature) {
  return feature.properties[levels[feature.properties.niveau].name]
}

function recordOf(feature) {
  return records.value[feature.properties.niveau].get(codeOf(feature))
}

function klasseOf(feature) {
  return recordOf(feature)?.klasse ?? 'onbekend'
}

// Altijd PBL's goedkoopste route, ook als de kaart één route voor heel Zeeland vergelijkt.
function routeOf(feature) {
  const record = recordOf(feature)
  if (!record) return null
  if (record.goedkoopsteRoute !== undefined) return record.goedkoopsteRoute
  return routeVanGebied(record.goedkoopsteVariant !== undefined ? { variant: record.goedkoopsteVariant } : record)
}

function tooltipOf(feature) {
  const label = document.createElement('span')
  label.textContent = `${nameOf(feature)} · ${feature.properties.gemeentenaam} · ${klassen.get(klasseOf(feature)).label}`
  return label
}

function periodeOf(feature) {
  return bouwjaarProfiel(recordOf(feature))?.meeste ?? null
}

function periodeLabel(key) {
  return BOUWPERIODEN.find((periode) => periode.key === key)?.label ?? ''
}

function percent(value) {
  return `${Math.round(value * 100)}%`
}

function routeLabel(key) {
  return ROUTES[key]?.label ?? 'Geen route'
}

function strategyText(variant) {
  const strategie = strategieVan(variant)
  return strategie ? STRATEGIEEN[strategie] : 'Onbekend'
}

function score(value) {
  return Math.round(value * 100)
}

function boundaryStyle(feature) {
  const active = codeOf(feature) === selectedCode.value
  return {
    color: active ? '#111' : '#fff',
    weight: active ? 3 : 0.8,
    fillColor: klassen.get(klasseOf(feature)).color,
    fillOpacity: active ? 0.9 : 0.7,
  }
}

function selectArea(feature) {
  selectedCode.value = codeOf(feature)
  const layer = cachedLayers[level.value].get(selectedCode.value)
  if (layer) map.fitBounds(layer.getBounds(), { padding: [24, 24], maxZoom: 14 })
}

function updateSelection() {
  visibleLayers?.eachLayer((layer) => layer.setStyle(boundaryStyle(layer.feature)))
  cachedLayers[level.value].get(selectedCode.value)?.bringToFront()
}

function showFilteredAreas() {
  if (!visibleLayers) return
  if (!filtered.value.some((feature) => codeOf(feature) === selectedCode.value)) selectedCode.value = null
  visibleLayers.clearLayers()
  for (const feature of filtered.value) {
    const layer = cachedLayers[level.value].get(codeOf(feature))
    if (layer) visibleLayers.addLayer(layer)
  }
  updateSelection()
  const bounds = visibleLayers.getBounds()
  if (bounds.isValid()) map.fitBounds(bounds, { padding: [16, 16], maxZoom: 12 })
}

function resetFilters() {
  municipalityCode.value = ''
  route.value = ''
  bouwperiode.value = ''
  search.value = ''
  selectedCode.value = null
}

// De locatie wordt alleen in de browser gebruikt om de buurt of wijk te vinden;
// we sturen hem nergens naartoe en vragen er pas om na een klik op de knop.
function locateMe() {
  if (!navigator.geolocation) {
    locationMessage.value = 'Je browser kan je locatie niet doorgeven. Zoek je buurt op naam.'
    return
  }
  locating.value = true
  locationMessage.value = ''
  navigator.geolocation.getCurrentPosition(async ({ coords }) => {
    locating.value = false
    const feature = findAreaAt(currentFeatures.value, coords.longitude, coords.latitude)
    if (!feature) {
      locationMessage.value = 'Je locatie ligt buiten Zeeland of niet in een buurt met woningen.'
      return
    }
    locationMarker?.remove()
    locationMarker = L.circleMarker([coords.latitude, coords.longitude], {
      radius: 7, color: '#fff', weight: 2, fillColor: '#111', fillOpacity: 1,
    }).bindTooltip('Jouw locatie').addTo(map)
    // Filters wissen zodat de gevonden buurt zeker zichtbaar is; daarna pas selecteren,
    // anders zoomt het opnieuw tonen van alle gebieden de kaart weer uit.
    municipalityCode.value = ''
    route.value = ''
    bouwperiode.value = ''
    search.value = ''
    await nextTick()
    selectArea(feature)
    locationMessage.value = `Je bent in ${nameOf(feature)}, ${feature.properties.gemeentenaam}.`
  }, (error) => {
    locating.value = false
    locationMessage.value = error.code === error.PERMISSION_DENIED
      ? 'Je hebt geen toestemming gegeven voor je locatie. Zoek je buurt op naam.'
      : 'Je locatie kon niet worden bepaald. Zoek je buurt op naam.'
  }, { timeout: 10_000, maximumAge: 300_000 })
}

async function fetchJson(file) {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${file}`, {
    signal: AbortSignal.any([request.signal, AbortSignal.timeout(30_000)]),
  })
  if (!response.ok) throw new Error(`${file} niet beschikbaar`)
  return response.json()
}

function withScores(items) {
  const scores = beoordeel(items)
  return new Map(items.map((item) => [item.code, { ...item, ...scores.get(item.code) }]))
}

async function loadData() {
  loading.value = true
  loadError.value = false
  try {
    // De bouwjaren zijn een extraatje: ontbreekt dat bestand, dan werkt de kaart gewoon zonder dat filter.
    const [buurtData, wijkData, kansen, bouwjaren] = await Promise.all([
      fetchJson(levels.buurt.file), fetchJson(levels.wijk.file), fetchJson('zeeland-kansen.json'),
      fetchJson('zeeland-bouwjaren.json').catch(() => null),
    ])
    for (const data of [buurtData, wijkData]) {
      if (data.type !== 'FeatureCollection' || !Array.isArray(data.features) || !data.features.length) {
        throw new Error('Ongeldig kaartbestand')
      }
    }
    if (!Array.isArray(kansen.buurten)) throw new Error('Ongeldig kansenbestand')
    if (request.signal.aborted) return

    const buurten = voegBouwjarenToe(kansen.buurten, bouwjaren?.buurten)
    hasBouwjaren.value = buurten.some((buurt) => buurt.bouwjaren)
    recordCache.clear()
    basisBuurten.value = buurten

    const loaded = {}
    for (const [key, data] of [['buurt', buurtData], ['wijk', wijkData]]) {
      const { name } = levels[key]
      loaded[key] = data.features
        .map((feature) => ({ ...feature, properties: { ...feature.properties, niveau: key } }))
        .sort((a, b) => a.properties[name].localeCompare(b.properties[name], 'nl')
          || a.properties.gemeentenaam.localeCompare(b.properties.gemeentenaam, 'nl'))
      L.geoJSON(loaded[key], {
        style: boundaryStyle,
        onEachFeature(feature, layer) {
          // Een functie, zodat de tooltip de klasse toont van de route die nu vergeleken wordt.
          layer.bindTooltip(() => tooltipOf(feature))
          layer.on('click', () => selectArea(feature))
          cachedLayers[key].set(codeOf(feature), layer)
        },
      })
    }
    features.value = loaded
  } catch {
    if (!request.signal.aborted) loadError.value = true
  } finally {
    if (!request.signal.aborted) loading.value = false
  }
}

onMounted(async () => {
  map = L.map(mapElement.value, {
    scrollWheelZoom: false, zoomControl: false, preferCanvas: true,
  }).setView([51.49, 3.85], 9)
  // Leaflet zet standaard een vlag voor de naam; we houden alleen de naamsvermelding.
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>')
  L.control.zoom({ position: 'topright', zoomInTitle: 'Inzoomen', zoomOutTitle: 'Uitzoomen' }).addTo(map)
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).on('tileerror', () => { tileError.value = true }).addTo(map)
  visibleLayers = L.featureGroup().addTo(map)
  await loadData()
  // 'Zoek mijn buurt' op de homepage stuurt ?locatie=1 mee: de bezoeker heeft dan al
  // zelf op een knop geklikt, dus we vragen meteen om de locatie.
  if (currentRoute.query.locatie === '1') {
    router.replace({ query: {} })
    if (!loadError.value) locateMe()
  }
})

watch(level, () => {
  selectedCode.value = null
  locationMessage.value = ''
  search.value = ''
  showAll.value = false
})
watch(filtered, showFilteredAreas)
watch(vergelijk, () => {
  // Het filter 'Goedkoopste route' past niet bij één route voor heel Zeeland.
  route.value = ''
  showAll.value = false
  updateSelection()
})
watch(selectedCode, updateSelection)
onBeforeUnmount(() => {
  request.abort()
  cachedLayers.buurt.clear()
  cachedLayers.wijk.clear()
  map?.remove()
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

    <div class="map-filters">
      <fieldset class="level-switch" :disabled="loading || loadError">
        <legend>Niveau</legend>
        <label v-for="(item, key) in levels" :key="key">
          <input v-model="level" type="radio" name="level" :value="key">
          <span>{{ item.plural[0].toUpperCase() + item.plural.slice(1) }}</span>
        </label>
      </fieldset>
      <label for="compare-filter">
        Vergelijk op route
        <select id="compare-filter" v-model="vergelijk" :disabled="loading || loadError">
          <option value="">Goedkoopste route per {{ config.singular }}</option>
          <option v-for="(item, key) in ROUTES" :key="key" :value="key">Heel Zeeland {{ item.label.toLowerCase() }}</option>
        </select>
      </label>
      <label for="municipality-filter">
        Gemeente
        <select id="municipality-filter" v-model="municipalityCode" :disabled="loading || loadError">
          <option value="">Heel Zeeland</option>
          <option v-for="municipality in municipalities" :key="municipality.code" :value="municipality.code">
            {{ municipality.name }}
          </option>
        </select>
      </label>
      <label v-if="!vergelijk" for="route-filter">
        Goedkoopste route
        <select id="route-filter" v-model="route" :disabled="loading || loadError">
          <option value="">Alle routes</option>
          <option v-for="(item, key) in ROUTES" :key="key" :value="key">
            {{ item.label }} ({{ routeCounts.get(key) }})
          </option>
        </select>
      </label>
      <label v-if="hasBouwjaren" for="periode-filter">
        Meeste woningen gebouwd
        <select id="periode-filter" v-model="bouwperiode" :disabled="loading || loadError">
          <option value="">Alle bouwjaren</option>
          <option v-for="periode in BOUWPERIODEN" :key="periode.key" :value="periode.key">
            {{ periode.label }} ({{ periodeCounts.get(periode.key) }})
          </option>
        </select>
      </label>
      <label for="area-search">
        Zoek op {{ config.singular }}naam
        <input id="area-search" v-model="search" type="search" :placeholder="level === 'buurt' ? 'Bijvoorbeeld Griffioen' : 'Bijvoorbeeld Mortiere'" :disabled="loading || loadError">
      </label>
      <button type="button" class="reset-filters locate-button" :disabled="loading || loadError || locating" @click="locateMe">
        {{ locating ? 'Locatie zoeken…' : 'Mijn locatie' }}
      </button>
      <button v-if="hasFilters" type="button" class="reset-filters" @click="resetFilters">Filters wissen</button>
    </div>

    <p v-if="loading" class="map-data-status" role="status">Kaart en kansen laden…</p>
    <div v-else-if="loadError" class="map-load-error" role="alert">
      De kaart of de kansgegevens konden niet worden geladen.
      <button type="button" @click="loadData">Opnieuw proberen</button>
    </div>
    <p v-else class="map-data-status" role="status">
      {{ filtered.length }} {{ config.plural }} gevonden<template v-if="vergelijk">, vergeleken alsof ze allemaal voor {{ vergelijkLabel }} kiezen</template><template v-if="route"> waar {{ routeLabel(route).toLowerCase() }} de goedkoopste route is</template><template v-if="bouwperiode">{{ route || vergelijk ? ' en' : ' waar' }} de meeste woningen {{ bouwperiode === 'vanaf-1992' ? 'van 1992 of later' : periodeLabel(bouwperiode).toLowerCase() }} gebouwd zijn</template>
    </p>
    <p v-if="locationMessage" class="map-data-status" role="status">{{ locationMessage }}</p>
    <p v-if="vergelijk && !loading" class="route-note">
      Je ziet nu wat het kost als elke {{ config.singular }} voor {{ vergelijkLabel }} kiest, ook waar PBL een andere route goedkoper vindt.
      Zo vergelijk je {{ config.plural }} met dezelfde oplossing.
      <template v-if="vergelijk === 'hybride'">
        Hybride is onzeker: het werkt alleen met groen gas, en niemand weet hoeveel groen gas er straks is.
        Daarom telt hybride alleen mee in buurten waar PBL groen gas toewijst. De andere buurten zijn grijs (onbekend).
      </template>
    </p>
    <p v-else-if="route === 'hybride' && !loading" class="route-note">
      Let op: een hybride warmtepomp stookt op koude dagen bij met groen gas. PBL kiest deze route alleen als de buurt groen gas toegewezen krijgt, en groen gas is schaars.
    </p>

    <div class="neighborhood-layout">
      <div class="map-panel">
        <div ref="mapElement" class="opportunity-map" role="region" :aria-label="`Kaart van Zeeland met de kansklasse per ${config.singular}`"></div>
        <p v-if="tileError" class="map-error" role="status">
          De achtergrondkaart kan niet volledig worden geladen. De gebieden en zoekfunctie blijven beschikbaar.
        </p>
        <ul class="class-legend" aria-label="Legenda kansklassen">
          <li v-for="klasse in KLASSEN" :key="klasse.key">
            <i :style="{ background: klasse.color }" aria-hidden="true"></i>
            {{ klasse.label }} <small>({{ classCounts.get(klasse.key) }})</small>
          </li>
        </ul>
      </div>

      <aside class="neighborhood-sidebar" aria-labelledby="ranking-title" :aria-busy="loading">
        <h2 id="ranking-title">{{ search ? 'Zoekresultaten' : 'Top startkansen' }}</h2>
        <p class="sidebar-hint">Hoogste kansscore eerst. Klik op een {{ config.singular }} voor details.</p>
        <ol v-if="shownRanking.length" class="ranking-list">
          <li v-for="{ feature, record } in shownRanking" :key="codeOf(feature)">
            <button type="button" :aria-pressed="selectedCode === codeOf(feature)" @click="selectArea(feature)">
              <span class="ranking-name">{{ nameOf(feature) }} <small>{{ feature.properties.gemeentenaam }} · {{ routeLabel(routeOf(feature)) }}</small></span>
              <span class="ranking-bar" aria-hidden="true">
                <span :style="{ width: `${score(record.kansScore)}%`, background: klassen.get(record.klasse).color }"></span>
              </span>
              <span class="ranking-score">{{ score(record.kansScore) }}</span>
            </button>
          </li>
        </ol>
        <p v-else-if="!loading && !loadError" class="sidebar-hint">Geen {{ config.plural }} met kansscore gevonden. Pas je zoekopdracht of gemeente aan.</p>
        <button v-if="!search && ranked.length > 10" type="button" class="reset-filters ranking-toggle" @click="showAll = !showAll">
          {{ showAll ? 'Alleen top 10' : `Volledige lijst (${ranked.length})` }}
        </button>
      </aside>
    </div>

    <section class="area-advice" aria-live="polite" aria-atomic="true" aria-labelledby="advice-title">
      <template v-if="selectedFeature">
        <div class="advice-heading">
          <div>
            <h2 id="advice-title">{{ nameOf(selectedFeature) }} · {{ selectedFeature.properties.gemeentenaam }}</h2>
            <p class="sidebar-hint">
              {{ level === 'buurt' ? 'Buurt' : 'Wijk' }} {{ codeOf(selectedFeature) }}
              <template v-if="level === 'wijk' && selected"> · {{ selected.aantalBuurten }} buurten</template>
              · PBL Startanalyse 2026
            </p>
          </div>
          <span class="class-badge" :style="{ background: klassen.get(selected?.klasse ?? 'onbekend').color }">
            {{ klassen.get(selected?.klasse ?? 'onbekend').label }}
          </span>
        </div>

        <p v-if="groenGasMelding" class="route-note">{{ groenGasMelding }}</p>
        <p v-if="!selected || selected.kansScore == null" class="sidebar-hint">
          <template v-if="vergelijk === 'hybride' && selected?.groenGas === false">Voor dit gebied is geen kansscore bij hybride.</template>
          <template v-else>Voor dit gebied is geen kansscore: er zijn geen PBL-kosten of er staan minder dan {{ MIN_WONINGEN }} woningen.</template>
        </p>
        <template v-else>
          <div class="advice-stats">
            <div><span>Kansscore</span><strong>{{ score(selected.kansScore) }} / 100</strong></div>
            <div><span>Extra kosten per woning per jaar<template v-if="vergelijk"> bij {{ vergelijkLabel }}</template></span><strong>{{ euro.format(selected.kosten) }}</strong></div>
            <div><span>Woningen</span><strong>{{ number.format(selected.woningen) }}</strong></div>
            <div v-if="!vergelijk"><span>Goedkoopste route</span><strong>{{ routeLabel(routeVanGebied(selected)) }}</strong></div>
            <div v-else-if="meerkostenRoute != null">
              <span>Verschil met de goedkoopste route, {{ routeLabel(routeOf(selectedFeature)).toLowerCase() }}</span>
              <strong>{{ meerkostenRoute > 0 ? '+' : '' }}{{ euro.format(meerkostenRoute) }}</strong>
            </div>
          </div>
          <p class="advice-text">
            <template v-if="vergelijk">
              <strong>Als {{ level === 'wijk' ? 'deze wijk' : 'deze buurt' }} voor {{ vergelijkLabel }} kiest:</strong>
              {{ VARIANTEN[selected.variant] ?? strategyText(selected.variant) }}<template v-if="level === 'wijk'"> (meest gekozen variant)</template>.
              <template v-if="meerkostenRoute === 0"> Dit is ook de goedkoopste route.</template>
            </template>
            <template v-else-if="level === 'wijk'">
              <strong>Route:</strong> {{ routeLabel(routeVanGebied(selected)) }} is de goedkoopste route voor de meeste woningen in deze wijk.
              <template v-if="routeMix"> Verdeling over de woningen: {{ routeMix }}.</template>
              Grootste variant: {{ VARIANTEN[selected.variant] ?? selected.variant }}.
            </template>
            <template v-else>
              <strong>Route volgens PBL:</strong> {{ VARIANTEN[selected.variant] ?? strategyText(selected.variant) }}.
            </template>
            Kosten­score {{ score(selected.kostenScore) }} (goedkoper dan {{ score(selected.kostenScore) }}% van de Zeeuwse {{ config.plural }}<template v-if="vergelijk"> met {{ vergelijkLabel }}</template>)
            en omvangscore {{ score(selected.omvangScore) }} (meer woningen dan {{ score(selected.omvangScore) }}%).
          </p>

          <div v-if="profiel" class="build-years">
            <h3>Bouwjaar van de woningen</h3>
            <div class="build-year-bar" role="img" :aria-label="BOUWPERIODEN.map((periode) => `${periode.label}: ${percent(profiel.aandelen[periode.key])}`).join(', ')">
              <span v-for="(periode, index) in BOUWPERIODEN" :key="periode.key" :style="{ width: percent(profiel.aandelen[periode.key]), background: PERIODE_KLEUREN[index] }"></span>
            </div>
            <ul class="build-year-legend">
              <li v-for="(periode, index) in BOUWPERIODEN" :key="periode.key">
                <i :style="{ background: PERIODE_KLEUREN[index] }" aria-hidden="true"></i>
                <strong>{{ periode.label }}</strong> {{ percent(profiel.aandelen[periode.key]) }}
                <small>{{ periode.uitleg }}</small>
              </li>
            </ul>
            <p class="sidebar-hint">{{ number.format(profiel.totaal) }} woningen met een bekend bouwjaar in de BAG.</p>
          </div>

          <div v-if="indicatie" class="household">
            <h3>Eerste inschatting voor een gemiddelde woning</h3>
            <div class="advice-stats">
              <div><span>Energierekening nu</span><strong>{{ euro.format(indicatie.energieVoor) }} /jaar</strong></div>
              <div><span>Energierekening daarna</span><strong>{{ euro.format(indicatie.energieNa) }} /jaar</strong></div>
              <div><span>Jaarlasten isolatie en installatie</span><strong>{{ euro.format(indicatie.jaarlasten) }} /jaar</strong></div>
              <div><span>Netto per jaar</span><strong :class="indicatie.netto >= 0 ? 'positive' : 'negative'">{{ euro.format(indicatie.netto) }}</strong></div>
            </div>
            <table class="horizon-table">
              <caption>Netto resultaat over de jaren (zonder subsidie, prijsstijgingen of rente)</caption>
              <thead><tr><th scope="col">10 jaar</th><th scope="col">20 jaar</th><th scope="col">30 jaar</th></tr></thead>
              <tbody>
                <tr>
                  <td v-for="jaren in [10, 20, 30]" :key="jaren" :class="indicatie.horizon[jaren] >= 0 ? 'positive' : 'negative'">
                    {{ euro.format(indicatie.horizon[jaren]) }}
                  </td>
                </tr>
              </tbody>
            </table>
            <details>
              <summary>Hoe komen we aan deze bedragen?</summary>
              <ul>
                <li><strong>Energierekening nu:</strong> wat een gemiddelde woning hier ongeveer betaalt voor gas en stroom.</li>
                <li><strong>Energierekening daarna:</strong> wat je betaalt na de overstap.<template v-if="indicatie.warmtenet"> Bij een warmtenet gaan we ervan uit dat de warmte even duur is als het gas nu.</template></li>
                <li><strong>Jaarlasten:</strong> de kosten van isolatie en de nieuwe installatie, verdeeld over de jaren dat ze meegaan.</li>
                <li><strong>Netto per jaar:</strong> wat je bespaart op de energierekening, min de jaarlasten.</li>
                <li>We rekenen met {{ euro2.format(AANNAMES.gasprijs) }} per m³ gas en {{ euro2.format(AANNAMES.stroomprijs) }} per kWh stroom. Subsidies, leningen en prijsstijgingen zitten er nog niet in. Jouw eigen woning kan dus flink afwijken.</li>
              </ul>
            </details>
          </div>
        </template>
      </template>
      <p v-else class="sidebar-hint">Selecteer een {{ config.singular }} op de kaart of in de lijst om het advies te zien.</p>
    </section>

    <section class="method" aria-labelledby="method-title">
      <h2 id="method-title">Hoe bepalen we kansrijk?</h2>
      <p>
        Elke {{ config.singular }} krijgt een kansscore van 0 tot 100. Hoe hoger, hoe beter de plek om te beginnen.
        De score kijkt naar twee vragen:
      </p>
      <ul class="method-questions">
        <li>
          <strong>Hoe goedkoop is het? ({{ GEWICHT_KOSTEN * 100 }}% van de score)</strong>
          Het Planbureau voor de Leefomgeving (PBL) heeft voor elke buurt uitgerekend wat de goedkoopste manier is om van het aardgas af te gaan,
          en wat dat per woning per jaar kost. Hoe goedkoper vergeleken met de rest van Zeeland, hoe hoger de score.
        </li>
        <li>
          <strong>Hoeveel woningen staan er? ({{ GEWICHT_OMVANG * 100 }}% van de score)</strong>
          Met veel woningen tegelijk kun je meer bereiken. Meer woningen geeft een hogere score.
        </li>
      </ul>
      <p>
        Met <strong>Vergelijk op route</strong> kies je één route voor heel Zeeland, bijvoorbeeld alleen all-electric.
        Dan krijgt elke {{ config.singular }} de kosten van die route en vergelijken we alleen {{ config.plural }} met dezelfde oplossing.
        Voor een warmtenet nemen we het goedkoopste warmtenet dat PBL voor de {{ config.singular }} doorrekent.
      </p>
      <p v-if="hasBouwjaren">
        Met het filter <strong>Meeste woningen gebouwd</strong> zie je de {{ config.plural }} waar de meeste woningen uit één bouwperiode komen.
        Oudere woningen zijn vaak slechter geïsoleerd. Het bouwjaar telt niet mee in de kansscore, en de kosten blijven die van de hele {{ config.singular }}.
      </p>
      <h3>Wat betekenen de kleuren?</h3>
      <ul class="method-classes">
        <li v-for="klasse in KLASSEN" :key="klasse.key">
          <i :style="{ background: klasse.color }" aria-hidden="true"></i>
          <strong>{{ klasse.label }}:</strong> {{ klasse.uitleg }}
        </li>
      </ul>
      <h3>Goed om te weten</h3>
      <ul class="method-notes">
        <li>Dit is een eerste verkenning, geen besluit. Of een wijk echt van het gas af gaat, beslist de gemeente samen met inwoners.</li>
        <li>Dingen als draagvlak in de buurt en ruimte op het stroomnet zitten nog niet in de score.</li>
        <li>Een wijk is een groep buurten. Bij wijken tellen we de buurten bij elkaar op en vergelijken we wijken met elkaar.</li>
        <li>
          De <strong>goedkoopste route</strong> is de manier van verwarmen die volgens PBL het minst kost:
          een <strong>warmtenet</strong> (warmte via leidingen in de wijk), <strong>all-electric</strong> (een eigen elektrische warmtepomp)
          of <strong>hybride</strong> (een warmtepomp die op koude dagen bijstookt met groen gas). Bij een wijk is dat de route voor de meeste woningen.
        </li>
      </ul>
      <p class="map-source">
        Bron kosten en woningen: <a href="https://dataportaal.pbl.nl/Startanalyse_aardgasvrije_buurten/2026">PBL Startanalyse aardgasvrije buurten 2026</a> (CC BY 4.0).
        Grenzen: <a href="https://api.pdok.nl/cbs/wijken-en-buurten-2026/ogc/v1">CBS Wijk- en Buurtkaart 2026 via PDOK</a>.
        Bouwjaren: <a href="https://api.pdok.nl/kadaster/bag/ogc/v2">Basisregistratie Adressen en Gebouwen (BAG) van het Kadaster via PDOK</a>.
      </p>
    </section>
  </section>
</template>
