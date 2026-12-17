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

De code volgt clean architecture volgens het **onion-model**: het domein zit in het midden,
daaromheen de use-cases, en buitenom de UI en de infrastructuur. Afhankelijkheden wijzen
alleen naar binnen. `tests/architectuur.test.js` controleert dat bij elke `npm test`.

```
┌─────────────────────────────────────────────────────────────────┐
│  ui (Vue, Leaflet)                       infrastructure (data,  │  buitenste ring
│                                          PDOK, BAG, locatie)    │
│   ┌─────────────────────────────────────────────────────────┐   │
│   │  application: use-cases en de poort (poorten.js)        │   │
│   │   ┌─────────────────────────────────────────────────┐   │   │
│   │   │  domain/services: berekeningen                  │   │   │
│   │   │   ┌─────────────────────────────────────────┐   │   │   │
│   │   │   │  domain/model: begrippen en constanten  │   │   │   │
│   │   │   └─────────────────────────────────────────┘   │   │   │
│   │   └─────────────────────────────────────────────────┘   │   │
│   └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                 main.js koppelt de ringen aan elkaar
```

| Ring | Map | Mag importeren uit | Inhoud |
| --- | --- | --- | --- |
| Domain Model | `src/domain/model/` | alleen `domain/model` | Begrippen en vaste waarden: routes en varianten, kansklassen, bouwperioden, energielabels, gebiedsniveaus, woningtypes en de aangenomen energieprijzen. |
| Domain Services | `src/domain/services/` | `domain` | Pure berekeningen: kansscore, wijken optellen, bouwjaren, labels, clusters, aanpak per woning, rekenhulp en geometrie. |
| Application | `src/application/` | `domain`, `application` | Use-cases en de toestand van een pagina (composables). `poorten.js` beschrijft wat de use-cases van buiten nodig hebben; de laag weet niet hoe dat wordt opgehaald. |
| Infrastructure | `src/infrastructure/` | `application`, `domain` | Adapters die de poort invullen: databestanden van de site, PDOK en BAG, locatie van de browser (`bronnen.js` bundelt ze). |
| UI | `src/ui/`, `App.vue`, `router.js` | `application`, `domain` | Vue-pagina's, componenten, opmaak, en Leaflet voor de kaarten. |
| Composition root | `src/main.js` | alles | Maakt de adapters en geeft ze met `provide` aan de app; de composables halen ze op met `gebruikBronnen()`. |

Verdere regels die de test bewaakt:

- UI en infrastructuur kennen elkaar niet: de UI haalt alles via de application-laag op.
- Het domein gebruikt geen enkele bibliotheek, de application-laag alleen Vue (voor `ref` en `computed`),
  de infrastructuur geen UI-bibliotheek.
- Alleen de buitenste ring spreekt de browser of het netwerk aan (`fetch`, `navigator`, `document`, `import.meta.env`).
- De infrastructuur vult de hele poort in, en de use-cases werken met elke adapter die dat doet.
  De test geeft ze zelf een adapter die de bestanden van schijf leest.

Afspraken in de code:

- **Eén taal.** Namen in de code zijn Nederlands, net als de begrippen in het domein (buurt, kansscore,
  route). Technische begrippen blijven zoals ze heten: `feature` en `properties` (GeoJSON), `key` en
  `label`, en de HTML-id's en CSS-klassen.
- **Geen opmaak in het domein.** Kleuren staan in `src/ui/kleuren.js`; het domein beschrijft alleen
  wat iets betekent.
- **Getallen op één plek.** Grenzen en instellingen (zoals `GRENS_KANSRIJK`, `APPARTEMENT_VANAF` en
  `CLUSTER_INSTELLINGEN`) staan als constante in het domein; de uitleg op de site leest ze daar uit.

| Pad | Inhoud |
| --- | --- |
| `src/domain/model/routes.js` | Strategieën en varianten van PBL, de routes (warmtenet, all-electric, hybride) en welke route bij een gebied hoort |
| `src/domain/model/kansklassen.js` | Kansklassen, gewichten en drempels van de kansscore |
| `src/domain/model/bouwperioden.js`, `energielabels.js`, `gebieden.js`, `woningtypes.js`, `aannames.js` | Bouwperioden, labels, buurt/wijk, woningtypes en energieprijzen |
| `src/domain/services/kansberekening.js` | Scores, klassen, vergelijken per route, wijken optellen en kerncijfers |
| `src/domain/services/bewonersindicatie.js` | Eerste inschatting van de energierekening voor een gemiddelde woning |
| `src/domain/services/bouwjaren.js`, `labeltelling.js` | Bouwjaren en energielabels per gebied tellen en samenvatten |
| `src/domain/services/gebieden.js`, `geometrie.js` | Zoeken, filteren, het gebied bij een locatie en punt-in-polygoon |
| `src/domain/services/clusters.js` | Woningclusters maken uit BAG-woningen: raster, groeien, randen en aanpak |
| `src/domain/services/woning.js`, `rekenhulp.js` | Aanpak per woning; besparing per maatregel en zelf betalen of lenen |
| `src/application/poorten.js` | De poort: welke functies de use-cases van buiten nodig hebben |
| `src/application/gebruikBronnen.js` | Haalt in een composable de bronnen op die `main.js` heeft gegeven |
| `src/application/kansenData.js` | Sitedata via de poort ophalen en samenvoegen met de rekenlogica |
| `src/application/useKansenkaart.js`, `useWoningclusters.js` | Toestand van de kansenkaart: filters, ranglijst, selectie, clusters, locatie |
| `src/application/useWoning.js`, `useAdresZoeken.js` | Mijn woning: adres zoeken en alles over één adres ophalen |
| `src/application/useHomepage.js` | Kerncijfers van Zeeland en de mini-kaart voor de homepage |
| `src/infrastructure/bronnen.js` | Bundelt de adapters tot één object dat de poort invult |
| `src/infrastructure/siteData.js` | De bestanden in `public/data` ophalen (gecachet) en controleren |
| `src/infrastructure/pdok.js` | Adres zoeken (PDOK Locatieserver) en BAG-gegevens ophalen en omzetten |
| `src/infrastructure/geolocatie.js`, `http.js` | Locatie van de bezoeker, JSON ophalen |
| `src/ui/views/` | De pagina's: `HomePagina.vue`, `KansenkaartPagina.vue` en `WoningPagina.vue` |
| `src/ui/components/` | Onderdelen van de pagina's, zoals filters, ranglijst, details en de rekenhulp |
| `src/ui/kaart/leaflet.js`, `useKansenkaartLagen.js` | Leaflet-basiskaart en de lagen die de toestand van de kansenkaart volgen |
| `src/ui/format.js`, `src/ui/kleuren.js` | Getallen en bedragen weergeven; alle kleuren (kansklassen, energielabels, routes, bouwperioden) |
| `src/App.vue`, `src/router.js` | Paginaopbouw en routes |
| `src/main.js` | Opstart en composition root |
| `src/assets/main.css` | Styling, ook voor mobiel |
| `public/data/` | Grenzen (GeoJSON), kansgegevens (JSON) en de mini-kaart (SVG) |
| `scripts/` | Scripts die de data ophalen en omzetten; ze rekenen met dezelfde `src/domain` als de site. `scripts/lib/grenzen.mjs` vereenvoudigt de grenzen voor de site |
| `tests/` | Tests voor de berekening, de data, de use-cases (`application.test.js`) en de architectuur. `tests/helpers/bestandsBronnen.js` is een adapter die de databestanden van schijf leest |
| `docs/BEREKENING.md` | Technische uitleg van de berekening |

## Data verversen

| Commando | Wat het doet |
| --- | --- |
| `npm run data:alles` | Draait alle stappen hieronder in de goede volgorde |
| `npm run data:update` | Haalt de CBS-grenzen van buurten en wijken op via PDOK. De volledige grenzen komen in `data/cbs/` (niet in git) voor de scripts; de site krijgt een vereenvoudigde versie in `public/data/` (ruim 80% kleiner, afwijking hooguit 5 meter) |
| `npm run data:vereenvoudig` | Maakt alleen de vereenvoudigde grenzen opnieuw uit `data/cbs/`, bijvoorbeeld na het aanpassen van de tolerantie in `scripts/lib/grenzen.mjs` |
| `npm run data:kansen` | Haalt de PBL-bestanden op (een ZIP per gemeente, in `data/startanalyse/2026/`, niet in git) en schrijft `public/data/zeeland-kansen.json`; met `-- --vernieuw` worden de ZIP's opnieuw gedownload. Heeft `unzip` nodig |
| `npm run data:bouwjaren` | Haalt woningen en panden uit de BAG op (tegels in `data/bag/`, niet in git), telt per buurt de woningen per bouwperiode en schrijft `public/data/zeeland-bouwjaren.json`; met `-- --vernieuw` opnieuw downloaden. Gebruikt de volledige buurtgrenzen uit `data/cbs/`, dus draai eerst `data:update` |
| `npm run data:energielabels` | Downloadt het totaalbestand van EP-Online (RVO, ongeveer 240 MB, in `data/ep-online/`, niet in git) en telt per buurt de energielabels van de woningen in `public/data/zeeland-energielabels.json`; het label per woning komt per gemeente in `public/data/energielabels/` voor de pagina Mijn woning. Heeft een API-sleutel nodig in `.env` (zie `.env.example`) en de BAG-tegels van `data:bouwjaren` |
| `npm run data:clusters` | Maakt de woningclusters uit de BAG-tegels in `data/bag/` en schrijft `public/data/zeeland-clusters.json`. Draai eerst `data:bouwjaren` |
| `npm run data:preview` | Tekent de mini-kaart voor de homepage opnieuw (`public/data/zeeland-kansen-preview.svg`) |

Voer ze in deze volgorde uit, of gebruik `npm run data:alles`. Een gewone build en de
GitHub-controles gebruiken de opgeslagen bestanden en hebben geen internet nodig.

## Tests en controles

```sh
npm test        # rekenlogica, data, use-cases en architectuur
npm run lint    # ESLint, ook voor de Vue-templates
npm run build
npm run preview
```

De workflow `.github/workflows/ci.yml` draait bij iedere push en pull request, en is ook
handmatig te starten via **Actions → Applicatie controleren**. Hij:

- draait de tests (berekening, zoeken en filteren, de use-cases, de architectuur en of elke buurt op de kaart kansgegevens heeft);
- controleert de code met ESLint;
- maakt de productiebuild en controleert of alle databestanden in `dist/data/` staan;
- controleert of de ontwikkelserver start.

Alle tekstbestanden hebben LF-regeleindes, ook op Windows; dat regelt `.gitattributes`.

## Gebruikte techniek

[Vue 3](https://vuejs.org/guide/), [Vite](https://vite.dev/guide/), [Leaflet](https://leafletjs.com/)
en de lettertypen Open Sans en Roboto Slab, die met de site worden meegeleverd zodat er geen
verbinding met Google Fonts nodig is. Voor VS Code staat de extensie **Vue - Official** bij de
aanbevolen extensies.
