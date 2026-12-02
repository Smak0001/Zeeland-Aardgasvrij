// De toestand van de kansenkaart: niveau, filters, ranglijst en selectie. Weet niets van
// Leaflet of de DOM; de kaartlagen in de UI volgen deze toestand.
import { computed, onScopeDispose, reactive, ref, shallowRef, watch } from 'vue'
import {
  NIVEAUS, codeVan, filterNeighborhoods, findAreaAt, getMunicipalities, naamVan,
} from '../domain/neighborhoods.js'
import {
  BOUWPERIODEN, KLASSEN, ROUTES, bewonersIndicatie, bouwjaarProfiel, goedkoopsteRouteVan, kansenPerNiveau,
  meerkostenTovGoedkoopste,
} from '../domain/opportunities.js'
import { labelProfiel } from '../domain/energielabels.js'
import { bepaalLocatie as standaardBepaalLocatie } from '../infrastructure/geolocatie.js'
import { laadKansenkaartData } from './kansenData.js'
import { useWoningclusters } from './useWoningclusters.js'

const TOP = 10

const LOCATIEMELDINGEN = {
  'niet-ondersteund': 'Je browser kan je locatie niet doorgeven. Zoek je buurt op naam.',
  geweigerd: 'Je hebt geen toestemming gegeven voor je locatie. Zoek je buurt op naam.',
  mislukt: 'Je locatie kon niet worden bepaald. Zoek je buurt op naam.',
}

// Telt per sleutel; alleen de opgegeven sleutels tellen mee.
function telPer(items, sleutelVan, sleutels) {
  const tellingen = new Map(sleutels.map((sleutel) => [sleutel, 0]))
  for (const item of items) {
    const sleutel = sleutelVan(item)
    if (tellingen.has(sleutel)) tellingen.set(sleutel, tellingen.get(sleutel) + 1)
  }
  return tellingen
}

export function useKansenkaart({
  laadData = laadKansenkaartData,
  bepaalLocatie = standaardBepaalLocatie,
  clusterOpties,
} = {}) {
  const level = ref('buurt')
  const features = shallowRef({ buurt: [], wijk: [] })
  const basisBuurten = shallowRef([])
  // '' = elke buurt zijn eigen goedkoopste route; anders doet de kaart alsof heel Zeeland die route kiest.
  const vergelijk = ref('')
  const municipalityCode = ref('')
  const route = ref('')
  const bouwperiode = ref('')
  const search = ref('')
  const selectedCode = ref(null)
  const showAll = ref(false)
  const loading = ref(true)
  const loadError = ref(false)
  const locating = ref(false)
  const locationMessage = ref('')
  let actief = true
  onScopeDispose(() => { actief = false })

  const clusters = useWoningclusters({ gemeente: municipalityCode, bouwperiode }, clusterOpties)

  const config = computed(() => NIVEAUS[level.value])
  const hasBouwjaren = computed(() => basisBuurten.value.some((buurt) => buurt.bouwjaren))
  const hasLabels = computed(() => basisBuurten.value.some((buurt) => buurt.labels))

  // Per set buurten en per route één keer rekenen en het resultaat bewaren.
  const recordCache = new WeakMap()
  const records = computed(() => {
    const buurten = basisBuurten.value
    if (!recordCache.has(buurten)) recordCache.set(buurten, new Map())
    const perRoute = recordCache.get(buurten)
    if (!perRoute.has(vergelijk.value)) perRoute.set(vergelijk.value, kansenPerNiveau(buurten, vergelijk.value))
    return perRoute.get(vergelijk.value)
  })

  const recordOf = (feature) => records.value[feature.properties.niveau].get(codeVan(feature))
  const klasseOf = (feature) => recordOf(feature)?.klasse ?? 'onbekend'
  const routeOf = (feature) => goedkoopsteRouteVan(recordOf(feature))
  const periodeOf = (feature) => bouwjaarProfiel(recordOf(feature))?.meeste ?? null

  const currentFeatures = computed(() => features.value[level.value])
  const municipalities = computed(() => getMunicipalities(features.value.buurt))
  const searched = computed(() => filterNeighborhoods(currentFeatures.value, municipalityCode.value, search.value, config.value.name))
  const matchesRoute = (feature) => !route.value || routeOf(feature) === route.value
  const matchesPeriode = (feature) => !bouwperiode.value || periodeOf(feature) === bouwperiode.value
  const filtered = computed(() => searched.value.filter((feature) => matchesRoute(feature) && matchesPeriode(feature)))
  // Elke keuzelijst telt mee met de andere filters, zodat de aantallen kloppen met wat je krijgt.
  const routeCounts = computed(() => telPer(searched.value.filter(matchesPeriode), routeOf, Object.keys(ROUTES)))
  const periodeCounts = computed(() => telPer(searched.value.filter(matchesRoute), periodeOf, BOUWPERIODEN.map(({ key }) => key)))
  const classCounts = computed(() => telPer(filtered.value, klasseOf, KLASSEN.map(({ key }) => key)))

  const ranked = computed(() => filtered.value
    .map((feature) => ({ feature, record: recordOf(feature) }))
    .filter(({ record }) => record?.kansScore != null)
    .sort((a, b) => b.record.kansScore - a.record.kansScore))
  const shownRanking = computed(() => (showAll.value || search.value ? ranked.value : ranked.value.slice(0, TOP)))

  const selectedFeature = computed(() => filtered.value.find((feature) => codeVan(feature) === selectedCode.value))
  const selected = computed(() => selectedFeature.value && recordOf(selectedFeature.value))
  const indicatie = computed(() => selected.value && bewonersIndicatie(selected.value))
  const profiel = computed(() => selected.value && bouwjaarProfiel(selected.value))
  const labels = computed(() => selected.value && labelProfiel(selected.value.labels, selected.value.woningen))
  const meerkostenRoute = computed(() => (vergelijk.value ? meerkostenTovGoedkoopste(selected.value) : null))
  const routeMix = computed(() => {
    const verdeling = selected.value?.routeVerdeling
    if (!verdeling || Object.keys(verdeling).length < 2) return null
    return Object.entries(verdeling).map(([key, share]) => `${Math.round(share * 100)}% ${ROUTES[key].label.toLowerCase()}`).join(', ')
  })

  // De buurten waar de geselecteerde cluster in ligt, met hun PBL-cijfers.
  const clusterBuurten = computed(() => {
    const cluster = clusters.geselecteerd.value
    if (!cluster) return []
    const perCode = new Map(features.value.buurt.map((feature) => [codeVan(feature), feature]))
    return Object.entries(cluster.buurten)
      .filter(([, aantal], index) => index < 5 || aantal >= cluster.woningen * 0.05)
      .map(([code, aantal]) => ({ code, aantal, feature: perCode.get(code), record: records.value.buurt.get(code) }))
  })

  const hasFilters = computed(() => Boolean(municipalityCode.value || route.value || bouwperiode.value || search.value
    || clusters.heeftFilters.value))

  async function laad() {
    loading.value = true
    loadError.value = false
    try {
      const data = await laadData()
      if (!actief) return
      basisBuurten.value = data.buurten
      features.value = data.features
    } catch {
      if (actief) loadError.value = true
    } finally {
      if (actief) loading.value = false
    }
  }

  function selecteerGebied(feature) {
    clusters.geselecteerdId.value = null
    selectedCode.value = codeVan(feature)
  }

  function selecteerCluster(cluster) {
    clusters.geselecteerdId.value = cluster.id
  }

  function wisGebiedsfilters() {
    municipalityCode.value = ''
    route.value = ''
    bouwperiode.value = ''
    search.value = ''
  }

  function resetFilters() {
    wisGebiedsfilters()
    clusters.wisFilters()
    selectedCode.value = null
  }

  // Zoekt het gebied bij de locatie van de bezoeker en wist de filters, zodat het zeker
  // zichtbaar is. Geeft { feature, positie } terug, of null met een melding.
  async function zoekMijnLocatie() {
    locating.value = true
    locationMessage.value = ''
    try {
      const positie = await bepaalLocatie()
      const feature = findAreaAt(currentFeatures.value, positie.lon, positie.lat)
      if (!feature) {
        locationMessage.value = 'Je locatie ligt buiten Zeeland of niet in een buurt met woningen.'
        return null
      }
      wisGebiedsfilters()
      locationMessage.value = `Je bent in ${naamVan(feature)}, ${feature.properties.gemeentenaam}.`
      return { feature, positie }
    } catch (error) {
      locationMessage.value = LOCATIEMELDINGEN[error.reden] ?? LOCATIEMELDINGEN.mislukt
      return null
    } finally {
      locating.value = false
    }
  }

  watch(level, () => {
    selectedCode.value = null
    locationMessage.value = ''
    search.value = ''
    showAll.value = false
  })
  watch(vergelijk, () => {
    // Het filter 'Goedkoopste route' past niet bij één route voor heel Zeeland.
    route.value = ''
    showAll.value = false
  })
  // Een gebied dat wegvalt door een filter is ook niet meer geselecteerd.
  watch(filtered, (items) => {
    if (!items.some((feature) => codeVan(feature) === selectedCode.value)) selectedCode.value = null
  })

  return reactive({
    // toestand
    level, features, vergelijk, municipalityCode, route, bouwperiode, search, selectedCode, showAll,
    loading, loadError, locating, locationMessage, clusters,
    // afgeleid
    config, hasBouwjaren, hasLabels, records, municipalities, filtered, routeCounts, periodeCounts, classCounts,
    ranked, shownRanking, selectedFeature, selected, indicatie, profiel, labels, meerkostenRoute, routeMix,
    clusterBuurten, hasFilters,
    // acties en hulpfuncties
    laad, selecteerGebied, selecteerCluster, resetFilters, zoekMijnLocatie, recordOf, klasseOf, routeOf,
    heeftTop: computed(() => !search.value && ranked.value.length > TOP),
  })
}
