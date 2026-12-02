// Punt-in-polygoon voor coördinaten [lengtegraad, breedtegraad]. Pure rekenlogica.

// Ray casting: een punt ligt in een ring als een lijn ernaartoe de rand een oneven
// aantal keren kruist.
export function puntInRing([x, y], ring) {
  let binnen = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) binnen = !binnen
  }
  return binnen
}

// GeoJSON-polygoon: de eerste ring is de buitenrand, de rest zijn gaten.
export function puntInPolygoon(punt, [buiten, ...gaten]) {
  return puntInRing(punt, buiten) && !gaten.some((gat) => puntInRing(punt, gat))
}

// Even-oneven-regel over alle ringen samen, zoals Leaflet de clusters tekent:
// een punt in een gat ligt er niet in.
export function puntInRingen(punt, ringen) {
  return ringen.reduce((binnen, ring) => binnen !== puntInRing(punt, ring), false)
}
