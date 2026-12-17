// Domain Model: energieprijzen en omrekenfactoren die het team aanneemt.

// Aannames voor de bewonersindicatie. Dit zijn geen PBL-cijfers: pas ze aan als er
// actuelere consumentenprijzen (inclusief belastingen) beschikbaar zijn.
export const AANNAMES = {
  gasprijs: 1.3, // euro per m³
  stroomprijs: 0.28, // euro per kWh
  gjPerM3Gas: 0.03165, // verbrandingswaarde aardgas (Groningen-equivalent)
  kwhPerGj: 277.78,
}
