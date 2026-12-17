import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { createWriteStream, existsSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { leesBagWoningen } from './lib/bag.mjs'
import { LABELS, labelVan } from '../src/domain/model/energielabels.js'

// Energielabels van de Zeeuwse woningen uit EP-Online (RVO).
// EP-Online publiceert elke maand een totaalbestand met alle geregistreerde labels van
// Nederland (een zip van ongeveer 240 MB, met één CSV van 1,6 GB). Daarvoor is een gratis
// API-sleutel nodig: zet die als EP_ONLINE_API_KEY in .env (zie .env.example).
// We koppelen elk label via het BAG-nummer aan de woningen uit de BAG-tegels.
const api = 'https://public.ep-online.nl/api/v5'
const directory = new URL('../data/ep-online/', import.meta.url)
const refresh = process.argv.includes('--vernieuw')
await mkdir(directory, { recursive: true })

if (existsSync(new URL('../.env', import.meta.url))) process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url)))

// Het nieuwste totaalbestand dat al lokaal staat, of anders downloaden.
let zipName = (await readdir(directory)).filter((name) => /_csv\.zip$/.test(name)).sort().at(-1)
if (!zipName || refresh) {
  const key = process.env.EP_ONLINE_API_KEY
  if (!key) throw new Error('Geen EP_ONLINE_API_KEY gevonden. Zet je sleutel in .env (zie .env.example).')
  const info = await fetch(`${api}/Mutatiebestand/DownloadInfo?fileType=csv`, { headers: { Authorization: key } })
  if (!info.ok) throw new Error(`EP-Online gaf ${info.status} bij het opvragen van het totaalbestand`)
  const { bestandsnaam, downloadUrl } = await info.json()
  console.log(`${bestandsnaam} downloaden…`)
  const response = await fetch(downloadUrl)
  if (!response.ok) throw new Error(`Downloaden mislukt: ${response.status}`)
  await pipeline(Readable.fromWeb(response.body), createWriteStream(new URL(bestandsnaam, directory)))
  zipName = bestandsnaam
}
console.log(`Totaalbestand: ${zipName}`)

const { woningen } = await leesBagWoningen()
if (woningen.some((woning) => !woning.id)) {
  throw new Error('De BAG-tegels hebben nog geen BAG-nummers. Draai eerst npm run data:bouwjaren.')
}
const zeeuwseWoningen = new Map(woningen.map((woning) => [woning.id, woning]))
console.log(`${zeeuwseWoningen.size} Zeeuwse woningen uit de BAG`)

// De CSV is te groot om in één keer te lezen: we lezen hem regel voor regel uit de zip.
// Bovenaan staan twee regels met publicatiegegevens, daarna de kolomnamen.
// Heeft een woning meer labels, dan geldt het laatst geregistreerde.
const unzip = spawn('unzip', ['-p', fileURLToPath(new URL(zipName, directory))])
const lines = createInterface({ input: unzip.stdout, crlfDelay: Infinity })
let header = null
let publicatiedatum = null
const nieuwste = new Map()
for await (const line of lines) {
  const cells = line.split(';')
  if (cells[0] === 'PublicatieDatum') { publicatiedatum = cells[1]; continue }
  if (!header) {
    if (cells[0] === 'Registratiedatum') header = Object.fromEntries(cells.map((name, index) => [name, index]))
    continue
  }
  const id = cells[header.BAGVerblijfsobjectID]
  if (!zeeuwseWoningen.has(id)) continue
  // Geen labels bij een vergunningsaanvraag: die woning is er nog niet. Labels van voor 2021
  // (oude methode) hebben een leeg statusveld; die tellen wel mee.
  if (cells[header.Status].startsWith('Vergunningsaanvraag') || cells[header.Gebouwklasse] !== 'W') continue
  const label = labelVan(cells[header.Energieklasse])
  if (!label) continue
  const datum = cells[header.Registratiedatum]
  if (!nieuwste.has(id) || nieuwste.get(id).datum < datum) nieuwste.set(id, { datum, label, klasse: cells[header.Energieklasse] })
}
const exitCode = await new Promise((resolve) => unzip.on('close', resolve))
if (exitCode !== 0) throw new Error(`unzip stopte met code ${exitCode}`)
if (!header) throw new Error('Geen kolomnamen gevonden in het totaalbestand')

// Per woning (alleen lokaal, voor de clusters) en per buurt (voor de kaart).
const labelsPerWoning = Object.fromEntries([...nieuwste].map(([id, { label }]) => [id, label]))
await writeFile(new URL('zeeland-labels.json', directory), JSON.stringify(labelsPerWoning))

// Per gemeente het label van elke woning, voor de pagina 'Mijn woning'. De eerste vier
// cijfers van het BAG-nummer zijn de gemeentecode, zo hoeft de pagina maar één klein bestand
// op te halen. Per woning: [energieklasse zoals geregistreerd, jaar van registratie].
const perGemeente = {}
for (const [id, { datum, klasse }] of nieuwste) {
  perGemeente[id.slice(0, 4)] ??= {}
  perGemeente[id.slice(0, 4)][id] = [klasse, Number(datum.slice(0, 4))]
}
const labelDirectory = new URL('../public/data/energielabels/', import.meta.url)
await rm(labelDirectory, { recursive: true, force: true })
await mkdir(labelDirectory, { recursive: true })
for (const [gemeente, labels] of Object.entries(perGemeente)) {
  await writeFile(new URL(`${gemeente}.json`, labelDirectory), JSON.stringify(labels))
}
console.log(`Labels per woning voor ${Object.keys(perGemeente).length} gemeenten in public/data/energielabels/`)

const perBuurt = {}
for (const [id, { label }] of nieuwste) {
  const buurt = zeeuwseWoningen.get(id).buurt
  if (!buurt) continue
  perBuurt[buurt] ??= LABELS.map(() => 0)
  perBuurt[buurt][LABELS.indexOf(label)]++
}

const totaal = LABELS.map((_, index) => Object.values(perBuurt).reduce((som, telling) => som + telling[index], 0))
LABELS.forEach((label, index) => console.log(`Label ${label}: ${totaal[index]} woningen`))
console.log(`${nieuwste.size} van ${zeeuwseWoningen.size} woningen hebben een label (${Math.round((nieuwste.size / zeeuwseWoningen.size) * 100)}%)`)

const output = {
  metadata: {
    title: 'Energielabels van woningen — Zeeuwse buurten',
    source: 'https://www.ep-online.nl (RVO), totaalbestand',
    bestand: zipName,
    publicatiedatum,
    retrievedAt: new Date().toISOString(),
    labels: LABELS,
    fields: {
      buurten: 'per buurtcode het aantal woningen met label A (inclusief A+ t/m A+++++), B, C, D, E, F en G, in die volgorde. Alleen het laatst geregistreerde label per woning; woningen zonder label tellen niet mee',
    },
  },
  buurten: Object.fromEntries(Object.entries(perBuurt).sort(([a], [b]) => a.localeCompare(b))),
}
await writeFile(new URL('../public/data/zeeland-energielabels.json', import.meta.url), JSON.stringify(output))
console.log(`${Object.keys(perBuurt).length} buurten opgeslagen in public/data/zeeland-energielabels.json`)
