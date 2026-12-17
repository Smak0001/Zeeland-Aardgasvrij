// De Leaflet-kaart van de kansenkaart. Volgt de toestand uit useKansenkaart: welke gebieden
// en clusters zichtbaar zijn, welke geselecteerd is, en in welke kleur.
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { L, maakKaart, naarLatLng, puntMarker, tekst } from './leaflet.js'
import { codeVan, naamVan } from '../../domain/model/gebieden.js'
import { KLASSE_PER_KEY } from '../../domain/model/kansklassen.js'
import { clusterTitel } from '../../domain/services/clusters.js'
import { KLASSE_KLEUREN, clusterKleur } from '../kleuren.js'
import { getal } from '../format.js'

const ZEELAND = [51.49, 3.85]

// element: template-ref van het kaartvak; kaart: de reactive toestand uit useKansenkaart.
export function useKansenkaartLagen(element, kaart, { onGebiedKlik, onClusterKlik, onTegelFout } = {}) {
  const gebiedLagen = { buurt: new Map(), wijk: new Map() }
  const clusterLagen = new Map()
  let leafletKaart
  let zichtbaar
  let clusterGroep
  let locatieMarker

  function gebiedStijl(feature) {
    const actief = codeVan(feature) === kaart.geselecteerdeCode
    return {
      color: actief ? '#111' : '#fff',
      weight: actief ? 3 : 0.8,
      fillColor: KLASSE_KLEUREN[kaart.klasseBij(feature)],
      // Met de clusters erbij worden de buurten lichter, zodat de clusters opvallen.
      fillOpacity: kaart.clusters.tonen ? (actief ? 0.45 : 0.25) : (actief ? 0.9 : 0.7),
    }
  }

  function clusterStijl(cluster) {
    const actief = cluster.id === kaart.clusters.geselecteerdId
    return {
      color: actief ? '#111' : clusterKleur(cluster),
      weight: actief ? 4 : 2,
      dashArray: cluster.type === 'appartementen' ? '5 4' : null,
      fillColor: clusterKleur(cluster),
      fillOpacity: actief ? 0.75 : 0.55,
    }
  }

  function maakGebiedLagen(features) {
    for (const [niveau, items] of Object.entries(features)) {
      gebiedLagen[niveau].clear()
      L.geoJSON(items, {
        style: gebiedStijl,
        onEachFeature(feature, layer) {
          // Een functie, zodat de tooltip de klasse toont van de route die nu vergeleken wordt.
          layer.bindTooltip(() => tekst(`${naamVan(feature)} · ${feature.properties.gemeentenaam} · ${KLASSE_PER_KEY.get(kaart.klasseBij(feature)).label}`))
          layer.on('click', () => onGebiedKlik?.(feature))
          gebiedLagen[niveau].set(codeVan(feature), layer)
        },
      })
    }
    // Meteen tonen wat door de filters komt: de watcher op `gefilterd` kan al gedraaid hebben
    // voordat deze lagen bestonden (Vue garandeert geen volgorde tussen de twee watchers).
    toonGefilterd()
  }

  function updateSelectie() {
    zichtbaar?.eachLayer((layer) => layer.setStyle(gebiedStijl(layer.feature)))
    gebiedLagen[kaart.niveau].get(kaart.geselecteerdeCode)?.bringToFront()
    clusterGroep?.bringToFront()
  }

  function toonGefilterd() {
    if (!zichtbaar) return
    zichtbaar.clearLayers()
    for (const feature of kaart.gefilterd) {
      const layer = gebiedLagen[kaart.niveau].get(codeVan(feature))
      if (layer) zichtbaar.addLayer(layer)
    }
    updateSelectie()
    const bounds = zichtbaar.getBounds()
    if (bounds.isValid()) leafletKaart.fitBounds(bounds, { padding: [16, 16], maxZoom: 12 })
  }

  function clusterLaag(cluster) {
    if (!clusterLagen.has(cluster.id)) {
      // Alle ringen in één polygoon: Leaflet vult met de even-oneven-regel, dus gaten blijven open.
      const layer = L.polygon(naarLatLng(cluster.ringen), clusterStijl(cluster))
      layer.bindTooltip(tekst(`${clusterTitel(cluster)} · ${getal.format(cluster.woningen)} woningen`), { sticky: true })
      layer.on('click', () => onClusterKlik?.(cluster))
      clusterLagen.set(cluster.id, layer)
    }
    return clusterLagen.get(cluster.id)
  }

  function toonClusters() {
    if (!clusterGroep) return
    clusterGroep.clearLayers()
    for (const cluster of kaart.clusters.zichtbaar) clusterGroep.addLayer(clusterLaag(cluster))
    updateSelectie()
  }

  function updateClusterSelectie() {
    for (const cluster of kaart.clusters.zichtbaar) clusterLagen.get(cluster.id)?.setStyle(clusterStijl(cluster))
    clusterLagen.get(kaart.clusters.geselecteerdId)?.bringToFront()
  }

  function zoomNaarGebied(feature) {
    const layer = gebiedLagen[kaart.niveau].get(codeVan(feature))
    if (layer) leafletKaart.fitBounds(layer.getBounds(), { padding: [24, 24], maxZoom: 14 })
  }

  function zoomNaarCluster(cluster) {
    const layer = clusterLagen.get(cluster.id)
    if (layer) leafletKaart.fitBounds(layer.getBounds(), { padding: [24, 24], maxZoom: 15 })
  }

  function toonLocatie({ lat, lon }) {
    locatieMarker?.remove()
    locatieMarker = puntMarker([lat, lon]).bindTooltip('Jouw locatie').addTo(leafletKaart)
  }

  onMounted(() => {
    leafletKaart = maakKaart(element.value, { opties: { preferCanvas: true }, onTegelFout }).setView(ZEELAND, 9)
    zichtbaar = L.featureGroup().addTo(leafletKaart)
    clusterGroep = L.featureGroup().addTo(leafletKaart)
  })
  onBeforeUnmount(() => {
    gebiedLagen.buurt.clear()
    gebiedLagen.wijk.clear()
    clusterLagen.clear()
    leafletKaart?.remove()
  })

  // Nieuwe gebieden: lagen maken en tonen. Andere filters: alleen opnieuw tonen.
  watch(() => kaart.gebieden, maakGebiedLagen)
  watch(() => kaart.gefilterd, toonGefilterd)
  watch(() => [kaart.geselecteerdeCode, kaart.vergelijk, kaart.clusters.tonen], updateSelectie)
  watch(() => kaart.clusters.zichtbaar, toonClusters)
  watch(() => kaart.clusters.geselecteerdId, updateClusterSelectie)

  return { zoomNaarGebied, zoomNaarCluster, toonLocatie }
}
