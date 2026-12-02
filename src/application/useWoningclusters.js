// Woningclusters op de kansenkaart: groepen woningen met hetzelfde bouwjaar en type, los van
// de buurtgrenzen. De clusters worden pas opgehaald als iemand ze aanzet; de kaart werkt ook zonder.
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { labelProfielVanCluster, periodeVanCluster } from '../domain/clusters.js'
import { laadClusters as standaardLaadClusters } from '../infrastructure/siteData.js'

// gemeente en bouwperiode zijn refs uit de kansenkaart: dezelfde filters gelden voor de clusters.
export function useWoningclusters({ gemeente, bouwperiode }, { laadClusters = standaardLaadClusters } = {}) {
  const tonen = ref(false)
  const data = shallowRef(null)
  const laden = ref(false)
  const fout = ref(false)
  const type = ref('')
  const alleenOverGrens = ref(false)
  const labelGroep = ref('')
  const geselecteerdId = ref(null)
  let actief = true
  onScopeDispose(() => { actief = false })

  const labelCache = new WeakMap()
  function labelsVan(cluster) {
    if (!labelCache.has(cluster)) labelCache.set(cluster, labelProfielVanCluster(cluster))
    return labelCache.get(cluster)
  }

  const hebbenLabels = computed(() => Boolean(data.value?.some((cluster) => cluster.labels)))
  const zichtbaar = computed(() => (tonen.value && data.value ? data.value.filter((cluster) => (
    (!gemeente.value || cluster.gemeentecode === gemeente.value)
    && (!type.value || cluster.type === type.value)
    && (!alleenOverGrens.value || cluster.overBuurtgrenzen)
    && (!bouwperiode.value || periodeVanCluster(cluster) === bouwperiode.value)
    && (!labelGroep.value || labelsVan(cluster)?.groep === labelGroep.value)
  )) : []))
  const geselecteerd = computed(() => zichtbaar.value.find((cluster) => cluster.id === geselecteerdId.value) ?? null)
  const geselecteerdLabels = computed(() => geselecteerd.value && labelsVan(geselecteerd.value))
  const woningen = computed(() => zichtbaar.value.reduce((som, cluster) => som + cluster.woningen, 0))
  const heeftFilters = computed(() => Boolean(type.value || alleenOverGrens.value || labelGroep.value))

  async function laad() {
    if (data.value || laden.value) return
    laden.value = true
    fout.value = false
    try {
      const clusters = await laadClusters()
      if (actief) data.value = clusters
    } catch {
      if (actief) fout.value = true
    } finally {
      laden.value = false
    }
  }

  function wisFilters() {
    type.value = ''
    alleenOverGrens.value = false
    labelGroep.value = ''
  }

  watch(tonen, (aan) => {
    if (aan) laad()
    else geselecteerdId.value = null
  })
  // Een cluster die wegvalt door een filter is ook niet meer geselecteerd.
  watch(zichtbaar, (clusters) => {
    if (!clusters.some((cluster) => cluster.id === geselecteerdId.value)) geselecteerdId.value = null
  })

  return {
    tonen, data, laden, fout, type, alleenOverGrens, labelGroep, geselecteerdId,
    hebbenLabels, zichtbaar, geselecteerd, geselecteerdLabels, woningen, heeftFilters,
    laad, wisFilters,
  }
}
