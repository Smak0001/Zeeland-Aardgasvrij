// Leaflet is net als Vue een UI-bibliotheek, dus dit staat in de buitenste ring bij de UI:
// een basiskaart met OpenStreetMap en kleine hulpjes voor lagen.
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export { L }

export function maakKaart(element, { opties = {}, onTegelFout } = {}) {
  const map = L.map(element, { scrollWheelZoom: false, zoomControl: false, ...opties })
  // Leaflet zet standaard een vlag voor de naam; we houden alleen de naamsvermelding.
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>')
  L.control.zoom({ position: 'topright', zoomInTitle: 'Inzoomen', zoomOutTitle: 'Uitzoomen' }).addTo(map)
  const tegels = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  })
  if (onTegelFout) tegels.on('tileerror', onTegelFout)
  tegels.addTo(map)
  return map
}

// Ringen met [lon, lat] naar de volgorde van Leaflet: [lat, lon].
export function naarLatLng(ringen) {
  return ringen.map((ring) => ring.map(([lon, lat]) => [lat, lon]))
}

// Tooltiptekst als tekstknoop, zodat namen uit de data nooit als HTML worden gelezen.
export function tekst(waarde) {
  const span = document.createElement('span')
  span.textContent = waarde
  return span
}

// Een zwarte stip met witte rand, voor 'jouw locatie' of het gezochte adres.
export function puntMarker([lat, lon], { radius = 7 } = {}) {
  return L.circleMarker([lat, lon], { radius, color: '#fff', weight: 2, fillColor: '#111', fillOpacity: 1 })
}
