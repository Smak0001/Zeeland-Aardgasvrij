// Alles over één adres ophalen: adres, gebouw (BAG), energielabel, buurt en woningcluster.
// Elk deel na het adres mag los mislukken; de pagina toont dan wat er wel is.
import { computed, onScopeDispose, ref, shallowRef } from 'vue'
import { labelVan } from '../domain/energielabels.js'
import { ROUTES, bewonersIndicatie, bouwperiodeVanJaar, routeVanGebied } from '../domain/opportunities.js'
import { aanpakVoorWoning, clusterVanPunt, isAppartement } from '../domain/woning.js'
import * as pdok from '../infrastructure/pdok.js'
import * as siteData from '../infrastructure/siteData.js'
import { laadBuurtKansen } from './kansenData.js'

const STANDAARD_BRONNEN = {
  zoekAdres: pdok.zoekAdres,
  haalGebouw: pdok.haalGebouw,
  laadLabelsVanGemeente: siteData.laadLabelsVanGemeente,
  laadClusters: siteData.laadClusters,
  laadBuurtKansen,
}

const waardeOf = (resultaat, standaard) => (resultaat.status === 'fulfilled' ? resultaat.value : standaard)

export function useWoning(bronnen = {}) {
  const bron = { ...STANDAARD_BRONNEN, ...bronnen }
  const adres = shallowRef(null)
  const gebouw = shallowRef(null)
  const label = shallowRef(undefined) // undefined = nog niet bekend, null = geen label, anders [klasse, datum]
  const buurt = shallowRef(null)
  const cluster = shallowRef(null)
  const laden = ref(false)
  const fout = ref('')
  let request = new AbortController()
  onScopeDispose(() => request.abort())

  // Geeft true als het adres is gevonden en het ophalen niet is ingehaald door een nieuwe zoekopdracht.
  async function laad(id) {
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
      const gevonden = await bron.zoekAdres(id, signal)
      if (!gevonden) throw new Error('Adres niet gevonden')
      adres.value = gevonden

      const [bag, labels, kansen, clusters] = await Promise.allSettled([
        bron.haalGebouw(gevonden.verblijfsobject, signal),
        bron.laadLabelsVanGemeente(gevonden.gemeentecode),
        bron.laadBuurtKansen(),
        bron.laadClusters(),
      ])
      if (signal.aborted) return false
      gebouw.value = waardeOf(bag, null)
      label.value = labels.status === 'fulfilled' ? (labels.value[gevonden.verblijfsobject] ?? null) : undefined
      buurt.value = waardeOf(kansen, null)?.get(gevonden.buurtcode) ?? null
      cluster.value = clusterVanPunt(gevonden.positie, waardeOf(clusters, null))
      return true
    } catch (error) {
      if (!signal.aborted) {
        adres.value = null
        fout.value = error.message === 'Adres niet gevonden'
          ? 'Dit adres hebben we niet gevonden. Kies een adres uit de lijst.'
          : 'Het opzoeken lukte niet. Controleer je internetverbinding en probeer het opnieuw.'
      }
      return false
    } finally {
      if (!signal.aborted) laden.value = false
    }
  }

  const energieklasse = computed(() => label.value?.[0] ?? null)
  const periode = computed(() => bouwperiodeVanJaar(gebouw.value?.bouwjaar))
  const appartement = computed(() => isAppartement(gebouw.value?.adressenInPand))
  const labelLetter = computed(() => labelVan(energieklasse.value))
  const rekenWoning = computed(() => ({
    bouwjaar: gebouw.value?.bouwjaar ?? null, energieklasse: energieklasse.value, appartement: appartement.value,
  }))
  const aanpak = computed(() => aanpakVoorWoning(rekenWoning.value))
  const indicatie = computed(() => buurt.value && bewonersIndicatie(buurt.value))
  const buurtRoute = computed(() => buurt.value && ROUTES[routeVanGebied(buurt.value)]?.label)
  const geenWoning = computed(() => gebouw.value && !gebouw.value.gebruiksdoel?.includes('woonfunctie'))

  return {
    adres, gebouw, label, buurt, cluster, laden, fout,
    periode, appartement, labelLetter, rekenWoning, aanpak, indicatie, buurtRoute, geenWoning,
    laad,
  }
}
