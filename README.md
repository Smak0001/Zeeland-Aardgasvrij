# Zeeland Aardgasvrij – Kansenkaart

Een interactieve kaart die per buurt en wijk laat zien waar Zeeuwse woningen tegen de
laagste maatschappelijke kosten aardgasvrij kunnen worden, welke manier van verwarmen
daar het goedkoopst is en wat dat ongeveer betekent voor een gemiddelde woning.

## Over het project

| | |
| --- | --- |
| Opdrachtgever | Provincie Zeeland |
| Team | Solid Sprinters (SE9), HZ University of Applied Sciences |
| Periode | 1 september 2026 – 29 januari 2027 |
| Planning | [Projectbord en roadmap op GitHub](https://github.com/users/Smak0001/projects/9) |

**Hoofdvraag (uit het Plan van Aanpak):** op welke manier kunnen de diverse databronnen
worden gecombineerd zodat voor beleidsmedewerkers van provincie en gemeente de kansrijke
aardgasvrije gebieden kunnen worden gevisualiseerd?

## Wat de site doet

- **Kansenkaart** voor alle 453 Zeeuwse buurten en 169 wijken, gekleurd per kansklasse.
- **Wisselen tussen buurten en wijken**, filteren op gemeente, goedkoopste route
  (warmtenet, all-electric of hybride) en bouwperiode van de meeste woningen, en zoeken op naam.
- **Vergelijk op route:** doe alsof heel Zeeland voor dezelfde route kiest (all-electric,
  warmtenet of hybride) en vergelijk gebieden met dezelfde oplossing.
- **Woningclusters:** groepen woningen met hetzelfde bouwjaar en type (grondgebonden of
  appartementen), ook over buurtgrenzen heen, met per cluster een eerste richting voor de aanpak.
- **Mijn woning:** vul een Zeeuws adres in en zie bouwjaar, energielabel, type, oppervlakte,
  het pand op de kaart, een eerste richting voor de aanpak, de cijfers van de buurt en of de
  woning in een woningcluster ligt. Met een **rekenhulp** die je eigen verbruik, een maatregel
  (isoleren, hybride of volledige warmtepomp) en zelf betalen tegenover een lening vergelijkt.
- **Energielabels** uit EP-Online per buurt, wijk en cluster, en een filter op clusters met
  vooral goede of juist slechte labels.
- **Mijn locatie:** springt naar de eigen buurt; de locatie blijft in de browser.
- **Top startkansen:** ranglijst van buurten of wijken op kansscore.
- **Advies per gebied:** kansscore, extra kosten, aantal woningen, goedkoopste route en
  de verdeling van de woningen over bouwperioden en een eerste inschatting voor een
  gemiddelde woning over 10, 20 en 30 jaar.
- **Uitleg** van de berekening in eenvoudige taal op de site, en technisch in
  [`docs/BEREKENING.md`](docs/BEREKENING.md).
- **Homepage** met een mini-kaart van Zeeland en kerncijfers, berekend uit dezelfde data.

## Hoe bepalen we kansrijk?

```
kansscore = 0,7 × kostenscore + 0,3 × omvangscore
```

- **Kostenscore:** hoe laag de nationale meerkosten per woning(equivalent) zijn ten opzichte
  van de andere Zeeuwse gebieden. We nemen de goedkoopste route die PBL haalbaar vindt.
- **Omvangscore:** hoeveel woningen er staan ten opzichte van de andere gebieden.
- **Klassen:** kansrijk (66 of hoger), mogelijk (33–66), minder kansrijk (onder 33), en
  onbekend bij minder dan 10 woningen of zonder gegevens.

De gewichten 70/30 zijn een keuze van het team en worden afgestemd met de opdrachtgever.
Alle formules, gebruikte PBL-velden, aannames en uitkomsten staan in
[`docs/BEREKENING.md`](docs/BEREKENING.md).

## Databronnen

| Bron | Gebruikt voor | Licentie |
| --- | --- | --- |
| [PBL Startanalyse aardgasvrije buurten 2026](https://dataportaal.pbl.nl/Startanalyse_aardgasvrije_buurten/2026) | Kosten, goedkoopste route, woningen, energieverbruik, jaarlasten | CC BY 4.0 NL |
| [CBS Wijk- en Buurtkaart 2026 via PDOK](https://api.pdok.nl/cbs/wijken-en-buurten-2026/ogc/v1) | Grenzen en namen van buurten en wijken | CC BY 4.0 |
| [BAG (Kadaster) via PDOK](https://api.pdok.nl/kadaster/bag/ogc/v2) | Bouwjaar van de woningen per buurt | CC0 |
| [EP-Online (RVO)](https://www.ep-online.nl) | Energielabels van de woningen | API-sleutel nodig |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | Achtergrondkaart | ODbL |

De energieprijzen voor de bewonersindicatie (gas €1,30 per m³, stroom €0,28 per kWh) zijn
een aanname van het team, geen PBL-cijfer. De RES-doelen op de homepage komen uit de
projectopdracht van de provincie (RES 2.0 Zeeland).

## Scope en afwijkingen van het Plan van Aanpak

- **Werkend prototype in plaats van alleen Figma.** Omdat de PBL-data per buurt direct
  bruikbaar bleek, hebben we het prototype als website gebouwd. Zo kan de opdrachtgever
  met echte cijfers werken in plaats van met een ontwerp.
- **Ook een eerste bewonersindicatie.** De primaire doelgroep blijft beleidsmedewerkers,
  maar de projectopdracht noemt ook wat aardgasvrij voor een woningeigenaar betekent.
  De indicatie is een gemiddelde per buurt en geen advies voor een individuele woning.
- **Buiten scope:** nieuwbouw, utiliteitsbouw, het moment waarop een buurt van het gas gaat
  en een advies welk warmtealternatief een gemeente moet kiezen.

## Bekende beperkingen

- De score kijkt alleen naar kosten en aantal woningen. Netcapaciteit, draagvlak en
  eigendomsverhoudingen zitten er nog niet in.
- De route via groen gas (hybride) is bij de meeste buurten het goedkoopst, maar hangt af van
  de beschikbaarheid van groen gas.
- De bewonersindicatie rekent nog zonder subsidie, zonder vervanging van de cv-ketel en met
  vaste energieprijzen. Bij een warmtenet valt de uitkomst nu te negatief uit.

De verbeteringen hiervoor staan op het [projectbord](https://github.com/users/Smak0001/projects/9).

## Lokaal starten

Gebruik Node.js 22.18+ (22.x) of 24.11+ en npm.

```sh
npm install
npm run dev
```

Open het adres dat Vite in de terminal toont. Voor de achtergrondkaart is internet nodig;
grenzen en kansgegevens staan in het project zelf.

## Projectstructuur

De code volgt clean architecture: vier lagen, en afhankelijkheden wijzen alleen naar binnen.
`tests/architectuur.test.js` controleert dat.

```
ui  ──►  application  ──►  domain
              │               ▲
              └──►  infrastructure
```

| Laag | Mag importeren uit | Inhoud |
| --- | --- | --- |
| `src/domain/` | alleen `domain` | Pure rekenlogica zonder Vue, Leaflet of netwerk. Werkt ook in Node (scripts en tests). |
| `src/infrastructure/` | alleen `infrastructure` | De buitenwereld: sitedata ophalen, PDOK en BAG, geolocatie en Leaflet. |
| `src/application/` | `domain`, `infrastructure` | Composables met de toestand en use-cases van een pagina. Geen DOM of Leaflet; bronnen zijn te vervangen via parameters. |
| `src/ui/` | alles | Vue-pagina's, componenten, opmaak en de kaartlagen. |

| Pad | Inhoud |
| --- | --- |
| `src/domain/opportunities.js` | De kansberekening: scores, klassen, routes, wijkcijfers en bewonersindicatie |
| `src/domain/neighborhoods.js` | Niveaus (buurt/wijk), zoeken, filteren en het gebied bij een locatie |
| `src/domain/clusters.js` | Woningclusters maken uit BAG-woningen: raster, groeien, randen en aanpak |
| `src/domain/energielabels.js` | Energielabels tellen en groeperen |
| `src/domain/woning.js`, `src/domain/rekenhulp.js` | Aanpak per woning; besparing per maatregel en zelf betalen of lenen |
| `src/domain/geometrie.js` | Punt-in-polygoon, gedeeld door buurten en clusters |
| `src/infrastructure/siteData.js` | De bestanden in `public/data` ophalen (gecachet) en controleren |
| `src/infrastructure/pdok.js` | Adres zoeken (PDOK Locatieserver) en BAG-gegevens ophalen en omzetten |
| `src/infrastructure/kaart.js`, `geolocatie.js`, `http.js` | Leaflet-basiskaart, locatie van de bezoeker, JSON ophalen |
| `src/application/useKansenkaart.js`, `useWoningclusters.js` | Toestand van de kansenkaart: filters, ranglijst, selectie, clusters, locatie |
| `src/application/useWoning.js`, `useAdresZoeken.js` | Mijn woning: adres zoeken en alles over één adres ophalen |
| `src/application/kansenData.js` | Sitedata ophalen en samenvoegen met de rekenlogica |
| `src/ui/views/` | De pagina's: homepage, kansenkaart en Mijn woning |
| `src/ui/components/` | Onderdelen van de pagina's, zoals filters, ranglijst, details en de rekenhulp |
| `src/ui/kaart/useKansenkaartLagen.js` | De Leaflet-lagen die de toestand van de kansenkaart volgen |
| `src/ui/format.js`, `src/ui/kleuren.js` | Getallen en bedragen weergeven; kleuren die alleen voor de weergave zijn |
| `src/App.vue`, `src/router.js`, `src/main.js` | Paginaopbouw, routes en opstart |
| `src/assets/main.css` | Styling, ook voor mobiel |
| `public/data/` | Grenzen (GeoJSON), kansgegevens (JSON) en de mini-kaart (SVG) |
| `scripts/` | Scripts die de data ophalen en omzetten |
| `tests/` | Tests voor de berekening en de data |
| `docs/BEREKENING.md` | Technische uitleg van de berekening |

## Data verversen

| Commando | Wat het doet |
| --- | --- |
| `npm run data:update` | Haalt de CBS-grenzen van buurten en wijken op via PDOK |
| `npm run data:kansen` | Haalt de PBL-bestanden op (een ZIP per gemeente, in `data/startanalyse/2026/`, niet in git) en schrijft `public/data/zeeland-kansen.json`; met `-- --vernieuw` worden de ZIP's opnieuw gedownload. Heeft `unzip` nodig |
| `npm run data:bouwjaren` | Haalt woningen en panden uit de BAG op (tegels in `data/bag/`, niet in git), telt per buurt de woningen per bouwperiode en schrijft `public/data/zeeland-bouwjaren.json`; met `-- --vernieuw` opnieuw downloaden. Gebruikt de buurtgrenzen, dus draai eerst `data:update` |
| `npm run data:energielabels` | Downloadt het totaalbestand van EP-Online (RVO, ongeveer 240 MB, in `data/ep-online/`, niet in git) en telt per buurt de energielabels van de woningen in `public/data/zeeland-energielabels.json`; het label per woning komt per gemeente in `public/data/energielabels/` voor de pagina Mijn woning. Heeft een API-sleutel nodig in `.env` (zie `.env.example`) en de BAG-tegels van `data:bouwjaren` |
| `npm run data:clusters` | Maakt de woningclusters uit de BAG-tegels in `data/bag/` en schrijft `public/data/zeeland-clusters.json`. Draai eerst `data:bouwjaren` |
| `npm run data:preview` | Tekent de mini-kaart voor de homepage opnieuw (`public/data/zeeland-kansen-preview.svg`) |

Voer ze in deze volgorde uit. Een gewone build en de GitHub-controles gebruiken de
opgeslagen bestanden en hebben geen internet nodig.

## Tests en controles

```sh
npm test
npm run build
npm run preview
```

De workflow `.github/workflows/ci.yml` draait bij iedere push en pull request, en is ook
handmatig te starten via **Actions → Applicatie controleren**. Hij:

- draait de tests (berekening, zoeken en filteren, en of elke buurt op de kaart kansgegevens heeft);
- maakt de productiebuild en controleert of alle databestanden in `dist/data/` staan;
- controleert of de ontwikkelserver start.

## Gebruikte techniek

[Vue 3](https://vuejs.org/guide/), [Vite](https://vite.dev/guide/), [Leaflet](https://leafletjs.com/)
en de lettertypen Open Sans en Roboto Slab, die met de site worden meegeleverd zodat er geen
verbinding met Google Fonts nodig is. Voor VS Code staat de extensie **Vue - Official** bij de
aanbevolen extensies.
