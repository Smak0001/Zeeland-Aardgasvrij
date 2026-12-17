// De toestand van de kansenkaart: niveau, filters, ranglijst en selectie. Weet niets van
// Leaflet of de DOM; de kaartlagen in de UI volgen deze toestand.
import { computed, onScopeDispose, reactive, ref, shallowRef, watch } from 'vue'
import { NIVEAUS, codeVan, naamVan } from '../domain/model/gebieden.js'
import { filterGebieden, gebiedOpLocatie, gemeentenVan } from '../domain/services/gebieden.js'
import { BOUWPERIODEN } from '../domain/model/bouwperioden.js'
import { KLASSEN } from '../domain/model/kansklassen.js'
import { ROUTES, goedkoopsteRouteVan } from '../domain/model/routes.js'
import { bewonersIndicatie } from '../domain/services/bewonersindicatie.js'
import { bouwjaarProfiel } from '../domain/services/bouwjaren.js'
import { kansenPerNiveau, meerkostenTovGoedkoopste } from '../domain/services/kansberekening.js'
import { labelProfiel } from '../domain/services/labeltelling.js'
import { gebruikBronnen } from './gebruikBronnen.js'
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

// bronnen: de poort uit poorten.js; standaard wat main.js aan de app heeft gegeven.
export function useKansenkaart(bronnen = gebruikBronnen()) {
  const niveau = ref('buurt')
  const gebieden = shallowRef({ buurt: [], wijk: [] })
  const basisBuurten = shallowRef([])
  // '' = elke buurt zijn eigen goedkoopste route; anders doet de kaart alsof heel Zeeland die route kiest.
  const vergelijk = ref('')
  const gemeentecode = ref('')
  const route = ref('')
  const bouwperiode = ref('')
  const zoekterm = ref('')
  const geselecteerdeCode = ref(null)
  const toonAlles = ref(false)
  const laden = ref(true)
  const laadFout = ref(false)
  const locatieZoeken = ref(false)
  const locatieMelding = ref('')
  let actief = true
  onScopeDispose(() => { actief = false })

  const clusters = useWoningclusters({ gemeente: gemeentecode, bouwperiode }, bronnen)

  const niveauInfo = computed(() => NIVEAUS[niveau.value])
  const heeftBouwjaren = computed(() => basisBuurten.value.some((buurt) => buurt.bouwjaren))
  const heeftLabels = computed(() => basisBuurten.value.some((buurt) => buurt.labels))

  // Per set buurten en per route één keer rekenen en het resultaat bewaren.
  const cijferCache = new WeakMap()
  const cijfersPerNiveau = computed(() => {
    const buurten = basisBuurten.value
    if (!cijferCache.has(buurten)) cijferCache.set(buurten, new Map())
    const perRoute = cijferCache.get(buurten)
    if (!perRoute.has(vergelijk.value)) perRoute.set(vergelijk.value, kansenPerNiveau(buurten, vergelijk.value))
    return perRoute.get(vergelijk.value)
  })

  const cijfersBij = (feature) => cijfersPerNiveau.value[feature.properties.niveau].get(codeVan(feature))
  const klasseBij = (feature) => cijfersBij(feature)?.klasse ?? 'onbekend'
  const routeBij = (feature) => goedkoopsteRouteVan(cijfersBij(feature))
  const periodeBij = (feature) => bouwjaarProfiel(cijfersBij(feature))?.meeste ?? null

  const huidigeGebieden = computed(() => gebieden.value[niveau.value])
  const gemeenten = computed(() => gemeentenVan(gebieden.value.buurt))
  const gezocht = computed(() => filterGebieden(huidigeGebieden.value, gemeentecode.value, zoekterm.value, niveauInfo.value.naamVeld))
  const pastBijRoute = (feature) => !route.value || routeBij(feature) === route.value
  const pastBijPeriode = (feature) => !bouwperiode.value || periodeBij(feature) === bouwperiode.value
  const gefilterd = computed(() => gezocht.value.filter((feature) => pastBijRoute(feature) && pastBijPeriode(feature)))
  // Elke keuzelijst telt mee met de andere filters, zodat de aantallen kloppen met wat je krijgt.
  const aantalPerRoute = computed(() => telPer(gezocht.value.filter(pastBijPeriode), routeBij, Object.keys(ROUTES)))
  const aantalPerPeriode = computed(() => telPer(gezocht.value.filter(pastBijRoute), periodeBij, BOUWPERIODEN.map(({ key }) => key)))
  const aantalPerKlasse = computed(() => telPer(gefilterd.value, klasseBij, KLASSEN.map(({ key }) => key)))

  const ranglijst = computed(() => gefilterd.value
    .map((feature) => ({ feature, cijfers: cijfersBij(feature) }))
    .filter(({ cijfers }) => cijfers?.kansScore != null)
    .sort((a, b) => b.cijfers.kansScore - a.cijfers.kansScore))
  const getoondeRanglijst = computed(() => (toonAlles.value || zoekterm.value ? ranglijst.value : ranglijst.value.slice(0, TOP)))

  const geselecteerdGebied = computed(() => gefilterd.value.find((feature) => codeVan(feature) === geselecteerdeCode.value))
  const geselecteerdeCijfers = computed(() => geselecteerdGebied.value && cijfersBij(geselecteerdGebied.value))
  const indicatie = computed(() => geselecteerdeCijfers.value && bewonersIndicatie(geselecteerdeCijfers.value))
  const profiel = computed(() => geselecteerdeCijfers.value && bouwjaarProfiel(geselecteerdeCijfers.value))
  const labels = computed(() => geselecteerdeCijfers.value && labelProfiel(geselecteerdeCijfers.value.labels, geselecteerdeCijfers.value.woningen))
  const meerkostenRoute = computed(() => (vergelijk.value ? meerkostenTovGoedkoopste(geselecteerdeCijfers.value) : null))
  // Alleen bij een gemengde wijk: het aandeel woningen per route, grootste eerst.
  const routeVerdeling = computed(() => {
    const verdeling = geselecteerdeCijfers.value?.routeVerdeling
    if (!verdeling || Object.keys(verdeling).length < 2) return null
    return Object.entries(verdeling).map(([route, aandeel]) => ({ route, aandeel }))
  })

  // De buurten waar de geselecteerde cluster in ligt, met hun PBL-cijfers.
  const clusterBuurten = computed(() => {
    const cluster = clusters.geselecteerd.value
    if (!cluster) return []
    const perCode = new Map(gebieden.value.buurt.map((feature) => [codeVan(feature), feature]))
    return Object.entries(cluster.buurten)
      .filter(([, aantal], index) => index < 5 || aantal >= cluster.woningen * 0.05)
      .map(([code, aantal]) => ({ code, aantal, feature: perCode.get(code), cijfers: cijfersPerNiveau.value.buurt.get(code) }))
  })

  const heeftFilters = computed(() => Boolean(gemeentecode.value || route.value || bouwperiode.value || zoekterm.value
    || clusters.heeftFilters.value))

  async function laad() {
    laden.value = true
    laadFout.value = false
    try {
      const data = await laadKansenkaartData(bronnen)
      if (!actief) return
      basisBuurten.value = data.buurten
      gebieden.value = data.gebieden
    } catch {
      if (actief) laadFout.value = true
    } finally {
      if (actief) laden.value = false
    }
  }

  function selecteerGebied(feature) {
    clusters.geselecteerdId.value = null
    geselecteerdeCode.value = codeVan(feature)
  }

  function selecteerCluster(cluster) {
    clusters.geselecteerdId.value = cluster.id
  }

  function wisGebiedsfilters() {
    gemeentecode.value = ''
    route.value = ''
    bouwperiode.value = ''
    zoekterm.value = ''
  }

  function wisAlleFilters() {
    wisGebiedsfilters()
    clusters.wisFilters()
    geselecteerdeCode.value = null
  }

  // Zoekt het gebied bij de locatie van de bezoeker en wist de filters, zodat het zeker
  // zichtbaar is. Geeft { feature, positie } terug, of null met een melding.
  async function zoekMijnLocatie() {
    locatieZoeken.value = true
    locatieMelding.value = ''
    try {
      const positie = await bronnen.bepaalLocatie()
      const feature = gebiedOpLocatie(huidigeGebieden.value, positie.lon, positie.lat)
      if (!feature) {
        locatieMelding.value = 'Je locatie ligt buiten Zeeland of niet in een buurt met woningen.'
        return null
      }
      wisGebiedsfilters()
      locatieMelding.value = `Je bent in ${naamVan(feature)}, ${feature.properties.gemeentenaam}.`
      return { feature, positie }
    } catch (error) {
      locatieMelding.value = LOCATIEMELDINGEN[error.reden] ?? LOCATIEMELDINGEN.mislukt
      return null
    } finally {
      locatieZoeken.value = false
    }
  }

  watch(niveau, () => {
    geselecteerdeCode.value = null
    locatieMelding.value = ''
    zoekterm.value = ''
    toonAlles.value = false
  })
  watch(vergelijk, () => {
    // Het filter 'Goedkoopste route' past niet bij één route voor heel Zeeland.
    route.value = ''
    toonAlles.value = false
  })
  // Een gebied dat wegvalt door een filter is ook niet meer geselecteerd.
  watch(gefilterd, (items) => {
    if (!items.some((feature) => codeVan(feature) === geselecteerdeCode.value)) geselecteerdeCode.value = null
  })

  return reactive({
    // toestand
    niveau, gebieden, vergelijk, gemeentecode, route, bouwperiode, zoekterm, geselecteerdeCode, toonAlles,
    laden, laadFout, locatieZoeken, locatieMelding, clusters,
    // afgeleid
    niveauInfo, heeftBouwjaren, heeftLabels, cijfersPerNiveau, gemeenten, gefilterd, aantalPerRoute, aantalPerPeriode, aantalPerKlasse,
    ranglijst, getoondeRanglijst, geselecteerdGebied, geselecteerdeCijfers, indicatie, profiel, labels, meerkostenRoute, routeVerdeling,
    clusterBuurten, heeftFilters,
    // acties en hulpfuncties
    laad, selecteerGebied, selecteerCluster, wisAlleFilters, zoekMijnLocatie, cijfersBij, klasseBij, routeBij,
    heeftTop: computed(() => !zoekterm.value && ranglijst.value.length > TOP),
  })
}
