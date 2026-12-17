# Berekening van de kansenkaart

Dit document legt precies uit hoe de kansenkaart tot zijn uitkomsten komt: welke
data we gebruiken, welke velden, welke formules en welke keuzes we daarbij maken.
Op de website zelf staat een korte, eenvoudige versie voor inwoners.

De code staat in:

| Onderdeel | Bestand |
| --- | --- |
| Data ophalen en omzetten | [`scripts/update-kansen.mjs`](../scripts/update-kansen.mjs) (`npm run data:kansen`) |
| Grenzen ophalen | [`scripts/update-grenzen.mjs`](../scripts/update-grenzen.mjs) (`npm run data:update`), vereenvoudigd voor de site met [`scripts/lib/grenzen.mjs`](../scripts/lib/grenzen.mjs) |
| Bouwjaren ophalen | [`scripts/update-bouwjaren.mjs`](../scripts/update-bouwjaren.mjs) (`npm run data:bouwjaren`) |
| Berekening | [`src/domain/services/kansberekening.js`](../src/domain/services/kansberekening.js), met de begrippen in [`src/domain/model/`](../src/domain/model/) |
| Woningclusters | [`scripts/update-clusters.mjs`](../scripts/update-clusters.mjs) (`npm run data:clusters`) en [`src/domain/services/clusters.js`](../src/domain/services/clusters.js) |
| Tests | [`tests/kansberekening.test.js`](../tests/kansberekening.test.js), [`tests/clusters.test.js`](../tests/clusters.test.js) en [`tests/application.test.js`](../tests/application.test.js) (`npm test`) |

## 1. Bronnen

| Bron | Versie | Gebruikt voor | Licentie |
| --- | --- | --- | --- |
| [PBL Startanalyse aardgasvrije buurten](https://dataportaal.pbl.nl/Startanalyse_aardgasvrije_buurten/2026) | 2026 (bijgewerkt 7 oktober 2026) | kosten, strategie, woningen, energiegebruik, jaarlasten | CC BY 4.0 NL |
| [CBS Wijk- en Buurtkaart via PDOK](https://api.pdok.nl/cbs/wijken-en-buurten-2026/ogc/v1) | 2026 | grenzen en namen van buurten en wijken | CC BY 4.0 |
| [BAG (Kadaster) via PDOK](https://api.pdok.nl/kadaster/bag/ogc/v2) | actueel bij ophalen | bouwjaar van de woningen | CC0 |
| [EP-Online (RVO)](https://www.ep-online.nl) | maandelijks totaalbestand | energielabels van de woningen | API-sleutel nodig |

De PBL-data komt per gemeente als ZIP van
`https://dataportaal.pbl.nl/data/Startanalyse_aardgasvrije_buurten/2026/Gemeentedata_op_buurtniveau/<Gemeente>.zip`,
voor alle dertien Zeeuwse gemeenten. Elke ZIP bevat:

- `<Gemeente>_strategie.csv`: de resultaten per buurt (deze gebruiken we);
- `<Gemeente>_bebouwing.csv` en `<Gemeente>_totaalbebouwing.csv`: woningtypes, bouwjaren en labels (nu niet gebruikt);
- `README_gemeentebestanden.txt`: de uitleg van PBL.

### Dekking

Alle 453 buurten op de kaart staan in de Startanalyse 2026; de buurtindeling is gelijk
aan de CBS-indeling van 2026. Ook alle 169 wijken zijn gedekt.

- 3 buurten hebben geen kostencijfer (Brigdamsepad, Veerse Meer en Bedrijventerrein
  Oost-Souburg West; alle drie zonder woningen).
- 38 buurten hebben minder dan 10 woningen.

Die 38 buurten krijgen geen score en heten op de kaart "onbekend". De 3 buurten zonder
kostencijfer horen daar ook bij, want ze hebben 0 woningen.

## 2. Het CSV-formaat

Waar we op letten bij het inlezen van `_strategie.csv`:

- Het scheidingsteken is `;` en het decimaalteken een komma (`1242,0`).
- Uitzondering: de kolom `LN_0BCM_combined.csv` gebruikt een punt. Die kolom gebruiken we niet.
- Een lege waarde staat als `-`.
- Per buurt staat er **één rij per indicator** (83 indicatoren). De indicatorcode staat in
  `Code_Indicator`, de eenheid in `Eenheid`. Daarna volgen de kolommen per scenario:
  - `Laagste_Nationale_Kosten`;
  - `Referentie_2023` en `Referentie_2030`;
  - `Strategie_1` t/m `Strategie_4`;
  - de 18 varianten (`Variant_s1a_…` t/m `Variant_s4b_…`);
  - `Supplementair_…`.
- De eerste kolommen (`I01` t/m `I25`) beschrijven de buurt en herhalen zich op elke rij.
- Namen bevatten fouten: een apostrof staat dubbel (`''s-Gravenpolder`) en sommige
  tekens zijn verminkt (`E√©n`). Het script herstelt de dubbele apostrof, maar op de kaart
  tonen we altijd de CBS-namen.

## 3. Welke velden we gebruiken

Per buurt slaat het script deze velden op in `public/data/zeeland-kansen.json`:

| Veld | PBL-code | Kolom | Betekenis |
| --- | --- | --- | --- |
| `woningen` | `I09_aantal_woningen` | — | aantal woningen |
| `weq` | `I11_woningequivalenten` | — | woningequivalenten: woningen plus utiliteit, omgerekend naar woningen |
| `kosten` | `H18_Nat_meerkost_WEQ` | `Laagste_Nationale_Kosten` | nationale meerkosten in euro per woningequivalent per jaar |
| `kostenTotaal` | `H16_Nat_meerkost` | `Laagste_Nationale_Kosten` | nationale meerkosten van de hele buurt in euro per jaar |
| `variant` | `V01_Strategievariant` | `Laagste_Nationale_Kosten` | code van de goedkoopste variant (`s1a` t/m `s4b`) |
| `jaarlastenWoning` | `K19_Gebouw_schil_w` + `K20_Gebouw_installatie_w` | `Laagste_Nationale_Kosten` | jaarlasten van isolatie en installaties in woningen, gedeeld door `woningen` |
| `gasVoor` | `H35_Input_aardgas_w` | `Referentie_2030` | aardgas per woning in GJ per jaar, zonder aanpassing |
| `elekVoor` | `H37_Input_elektriciteit_w` | `Referentie_2030` | stroom per woning in GJ per jaar, zonder aanpassing |
| `gasNa` | `H35` + `H36_Input_KlimaatneutraalGas_w` | `Laagste_Nationale_Kosten` | aardgas plus groen gas per woning in GJ per jaar, na de aanpassing |
| `elekNa` | `H37_Input_elektriciteit_w` | `Laagste_Nationale_Kosten` | stroom per woning in GJ per jaar, na de aanpassing |

### Wat zijn "nationale meerkosten"?

PBL berekent wat het Nederland als geheel per jaar extra kost om een buurt aardgasvrij te
maken, vergeleken met doorgaan op aardgas (de referentie). Daarin zitten:

- isolatie en installaties, omgerekend naar jaarlijkse kosten;
- de aanleg en het onderhoud van warmte-, gas- en elektriciteitsnetten;
- energie-inkoop en projectkosten.

Belastingen, subsidies en heffingen zitten er niet in: het zijn kosten voor de maatschappij,
niet de rekening van één huishouden. Een negatief bedrag betekent dat aardgasvrij goedkoper
is dan de referentie.

### Waarom niet het minimum van S1–S4?

PBL rekent vier strategieën door. Elke strategie heeft varianten, waarbij de woningen
worden geïsoleerd tot label B of label D:

| Code | Strategie |
| --- | --- |
| S1 | Elektrische warmtepomp per woning (all-electric) |
| S2 | Warmtenet met middelhoge of hoge temperatuur (restwarmte, aardwarmte) |
| S3 | Warmtenet met lage temperatuur (warmte-koudeopslag, oppervlaktewater) |
| S4 | Hybride warmtepomp met groen gas |

Groen gas is schaars. PBL telt S4 daarom alleen mee als een buurt groen gas toegewezen
krijgt (indicator `H20_Toekenning_klimaatneutraal_gas`). Het simpele minimum van de
kolommen `Strategie_1` t/m `Strategie_4` kiest daardoor soms een route die PBL niet
haalbaar vindt. Alleen al in Middelburg gebeurt dat in 28 van de 72 buurten.

Wij gebruiken daarom PBL's eigen kolom `Laagste_Nationale_Kosten`. Het script controleert
dat het bedrag in die kolom gelijk is aan het bedrag in de kolom van de gekozen variant;
dat klopt voor alle buurten.

In Zeeland is de goedkoopste route:

| Strategie | Aantal buurten |
| --- | --- |
| S4 | 311 |
| S3 | 56 |
| S2 | 47 |
| S1 | 36 |
| zonder route | 3 |

## 4. De kansscore

Een gebied (buurt of wijk) krijgt alleen een score als er een kostencijfer is en er
minstens 10 woningen staan (`MIN_WONINGEN`). De andere gebieden heten "onbekend" en
tellen niet mee in de volgorde.

```
kostenScore = 1 − percentielrang(kosten)
omvangScore = percentielrang(woningen)
kansScore   = 0,7 × kostenScore + 0,3 × omvangScore
```

### Percentielrang

De gebieden met een score worden op volgorde gezet. Het laagste gebied krijgt rang 0,
het hoogste rang 1 en de rest wordt gelijkmatig daartussen verdeeld:
`rang = positie / (n − 1)`. Gelijke waarden krijgen dezelfde, gemiddelde rang. Bij één
gebied is de rang 0,5.

De rang wordt bepaald binnen heel Zeeland en apart per niveau: buurten worden met buurten
vergeleken, wijken met wijken. Een gemeentefilter op de kaart verandert de scores niet.

Een kostenScore van 0,95 betekent dat het gebied goedkoper is dan ongeveer 95% van de
Zeeuwse gebieden. Een omvangScore van 0,95 betekent dat het meer woningen heeft dan
ongeveer 95% van de gebieden.

### Waarom 70/30?

Waar de maatschappelijke kosten het laagst zijn, staat voorop: dat is de hoofdvraag van
de opdracht. Het aantal woningen telt mee omdat een start met veel woningen tegelijk meer
oplevert. De gewichten staan als `GEWICHT_KOSTEN` en `GEWICHT_OMVANG` in de code en zijn
een keuze, geen PBL-gegeven.

### Klassen

| Klasse | Voorwaarde (in deze volgorde) | Kleur |
| --- | --- | --- |
| Onbekend | geen kosten of minder dan 10 woningen | grijs `#bdbdbd` |
| Zeer kansrijk | kosten ≤ 0 | donkerblauw `#08519c` |
| Kansrijk | kansScore ≥ 0,66 | lichtblauw `#6baed6` |
| Mogelijk | kansScore ≥ 0,33 | lichtoranje `#fdae6b` |
| Minder kansrijk | anders | donkeroranje `#d94801` |

De kleuren lopen van blauw naar oranje, zodat ze ook bij kleurenblindheid goed van
elkaar te onderscheiden zijn. Op de site tonen we de kansScore als getal van 0 tot 100.

**Uitkomst voor Zeeland:**

| Klasse | Buurten | Wijken |
| --- | --- | --- |
| Kansrijk | 129 | 46 |
| Mogelijk | 178 | 76 |
| Minder kansrijk | 108 | 43 |
| Onbekend | 38 | 4 |
| Zeer kansrijk | 0 | 0 |

Geen enkele Zeeuwse buurt heeft meerkosten van 0 of lager. De laagste meerkosten zijn
€198 per woningequivalent per jaar.

## 5. Van buurt naar wijk

PBL rekent alleen op buurtniveau. Een wijk berekenen we uit zijn buurten:

```
kosten wijk   = Σ kostenTotaal (buurten met kosten) / Σ weq (dezelfde buurten)
woningen wijk = Σ woningen (alle buurten)
route wijk    = de variant met de meeste woningen
```

De kosten van een wijk zijn dus wat het kost als elke buurt zijn eigen goedkoopste route
volgt, gedeeld door alle woningequivalenten.

De velden voor de bewonersindicatie (`jaarlastenWoning`, `gasVoor`, `elekVoor`, `gasNa`,
`elekNa`) zijn voor een wijk het gemiddelde van de buurten, gewogen naar het aantal woningen.

Daarna krijgen de wijken een eigen kansScore en klasse, met dezelfde formule als hierboven,
maar alleen vergeleken met andere wijken.

### Routes per wijk

Gemeenten kiezen in hun warmteplan per wijk een route. Op de kaart kun je filteren op de
goedkoopste route. De vier PBL-strategieën zijn daarvoor gegroepeerd in drie routes
(`ROUTES` en `routeVan` in de code):

| Route | PBL-strategieën | Buurten | Wijken |
| --- | --- | --- | --- |
| Warmtenet | S2 + S3 | 103 | 27 |
| All-electric | S1 | 36 | 6 |
| Hybride (groen gas) | S4 | 311 | 135 |
| geen route | — | 3 | 1 |

S2 en S3 zijn samengevoegd: voor een gemeente zijn het allebei collectieve warmtenetten,
het verschil zit in temperatuur en warmtebron. In het advies per buurt staat de precieze variant.

- **Buurt:** de route van PBL's goedkoopste variant (`V01`).
- **Wijk:** de route met de meeste woningen (`route`), berekend over de buurten met kosten.
  Het aandeel woningen per route staat in `routeVerdeling`. Dat kan afwijken van de
  grootste losse variant (`variant`). Voorbeeld: 30% `s2d` + 30% `s3g` + 40% `s4b` geeft
  route **warmtenet** (60%), terwijl `s4b` de grootste variant is.
  56 van de 169 wijken hebben buurten met verschillende routes.

Het routefilter verandert de scores niet. Een gebied houdt zijn kansScore ten opzichte
van heel Zeeland; je ziet alleen minder gebieden.

### Vergelijken op één route

Met **Vergelijk op route** doet de kaart alsof heel Zeeland dezelfde route kiest
("appels met appels"). Dat is iets anders dan het routefilter: het filter laat alleen de
gebieden zien waar een route de goedkoopste is, de vergelijking geeft *elk* gebied de
kosten van de gekozen route en rekent de kansscore daarmee opnieuw uit.

Het script slaat per buurt `routes` op, met dezelfde velden als de buurt zelf (`variant`,
`kosten`, `kostenTotaal`, `jaarlastenWoning`, `gasNa`, `elekNa`):

| Route | PBL-kolom |
| --- | --- |
| `all-electric` | `Strategie_1` |
| `warmtenet` | de goedkoopste van `Strategie_2` en `Strategie_3` (S3 ontbreekt in 66 buurten) |
| `hybride` | `Strategie_4`, plus `groenGas` uit `H20_Toekenning_klimaatneutraal_gas` |

Elke strategiekolom bevat al PBL's goedkoopste variant binnen die strategie. In de app
zet `metRoute(buurten, route)` die cijfers in de plaats van de goedkoopste route en bewaart
de oude kosten als `goedkoopsteKosten`; zo laat het advies zien hoeveel duurder de gekozen
route is. Wijken worden daarna gewoon met `aggregeerWijken` opgeteld.

Hybride blijft onzeker: PBL wijst maar 311 van de 453 buurten groen gas toe. Zonder groen
gas lijkt hybride vaak goedkoper dan PBL's goedkoopste route, maar dat gas is er dan niet;
PBL kiest het daar zelf ook niet. In de hybride vergelijking krijgen die buurten daarom
geen kosten en staan ze als "onbekend" op de kaart (`metRoute` zet de kosten op `null`
als `groenGas` `false` is). Bij een wijk tellen alleen de buurten met groen gas mee in de
kosten; het advies meldt welk deel van de woningen groen gas krijgt (`groenGasAandeel`).
Krijgt minder dan de helft van de woningen groen gas (`MIN_GROEN_GAS_AANDEEL`), dan krijgt
de wijk geen kosten: anders zou een grote wijk met al zijn woningen meetellen voor de kosten
van een klein deel. Het verschil met de goedkoopste route tonen we bij een wijk alleen als
alle woningen groen gas krijgen.

## 6. Bewonersindicatie

De bewonersindicatie is een eerste inschatting voor een *gemiddelde* woning in het gebied,
alle bedragen per jaar. De verbruiken en jaarlasten komen van PBL, de energieprijzen zijn
een aanname van ons (`AANNAMES`):

| Aanname | Waarde |
| --- | --- |
| Gasprijs (inclusief belastingen) | €1,30 per m³ |
| Stroomprijs (inclusief belastingen) | €0,28 per kWh |
| Verbrandingswaarde aardgas | 0,03165 GJ per m³ |
| Omrekening stroom | 277,78 kWh per GJ |

```
gaskosten(GJ)   = GJ / 0,03165 × gasprijs
stroomkosten(GJ) = GJ × 277,78 × stroomprijs

energie nu      = gaskosten(gasVoor) + stroomkosten(elekVoor)
warmte          = gaskosten(gasVoor)   bij een warmtenet (S2 of S3), anders 0
energie daarna  = gaskosten(gasNa) + stroomkosten(elekNa) + warmte
besparing       = energie nu − energie daarna
netto per jaar  = besparing − jaarlastenWoning
na N jaar       = netto per jaar × N   (N = 10, 20, 30)
```

Toelichting op de keuzes:

- **Warmtenet.** De warmte die een huishouden koopt staat niet als gas of stroom in de
  PBL-cijfers. Voor de warmteprijs geldt het "niet meer dan anders"-principe, dus we
  rekenen de warmte tegen de oude gasrekening.
- **Groen gas** rekenen we tegen dezelfde prijs als aardgas. In werkelijkheid is het
  waarschijnlijk duurder.
- **Jaarlasten** zijn PBL's kapitaallasten van isolatie en installaties: de investering
  gespreid over de levensduur. Het zijn maatschappelijke kosten, zonder btw of rente
  voor een huishouden.

Wat de inschatting **niet** meeneemt: subsidies (bijvoorbeeld ISDE), leningen,
onderhoud, vastrecht, comfort, woningwaarde en veranderende prijzen. In 7 buurten
ontbreken velden; daar tonen we geen indicatie.

**Uitkomst voor Zeeland:** het netto resultaat per jaar loopt per buurt van ongeveer
−€4.500 tot +€765, met een midden rond −€180. Bij 11 buurten is het positief.

## 7. Bouwjaren (BAG)

Het filter *Meeste woningen gebouwd* en de bouwjaarbalk in het advies komen uit de
Basisregistratie Adressen en Gebouwen (BAG). Het bouwjaar telt **niet** mee in de
kansscore of de kosten; die blijven van PBL en gelden voor de hele buurt.

Hoe het script `update-bouwjaren.mjs` telt:

1. Het haalt alle verblijfsobjecten in de provincie Zeeland op (`provincie_naam=Zeeland`),
   in tegels van 0,1 graad. Een **woning** is een verblijfsobject met `woonfunctie` in het
   gebruiksdoel (ook gemengd, zoals winkel met woning) en de status *in gebruik*,
   *in gebruik (niet ingemeten)*, *verbouwing* of *buiten gebruik*. Ingetrokken en
   niet-gerealiseerde objecten tellen niet mee.
2. Het bouwjaar staat bij het **pand**. Ligt een woning in meer panden, dan nemen we het
   oudste bouwjaar.
3. Elke woning hoort bij de buurt waarin het adrespunt ligt (punt-in-polygoon op de
   CBS-buurtgrenzen).
4. Per buurt tellen we de woningen per bouwperiode. Een bouwjaar onder 1200 of verder dan
   vijf jaar in de toekomst (de BAG gebruikt bijvoorbeeld 1005 of 9999 voor *onbekend*)
   telt als onbekend en valt buiten de verdeling.

| Periode | Waarom deze grens |
| --- | --- |
| Vóór 1946 | vooroorlogse bouw, vaak zonder spouwmuur |
| 1946–1974 | naoorlogse bouw, nog zonder isolatie-eisen |
| 1975–1991 | eerste isolatie-eisen |
| 1992 en later | Bouwbesluit, meestal goed geïsoleerd |

Een wijk telt de woningen van zijn buurten op. Het filter toont de gebieden waar de
gekozen periode de **meeste** woningen heeft. Zo valt elk gebied in precies één periode.
Bij een gelijke stand wint de oudste periode.

Het aantal BAG-woningen wijkt iets af van PBL (`woningen`), omdat PBL met aansluitingen
en een ander peilmoment werkt. Voor de verdeling gebruiken we alleen de BAG-telling.

## 8. Woningclusters

Een CBS-buurt bestaat vaak uit delen die heel verschillend zijn. Voorbeeld uit het gesprek
met de provincie: in een Hulster wijk staan jaren-70-woningen naast woningen van rond 2000,
en die vragen elk een eigen aanpak en hebben andere kosten. Woningclusters laten groepen
woningen zien die bij elkaar horen, los van de buurtgrenzen.

De code staat in [`src/domain/services/clusters.js`](../src/domain/services/clusters.js), het script in
[`scripts/update-clusters.mjs`](../scripts/update-clusters.mjs) (`npm run data:clusters`).
Het gebruikt dezelfde BAG-tegels als de bouwjaren (`data/bag/`).

### Werkwijze

1. **Woningen.** Elk verblijfsobject met woonfunctie, met het oudste geldige bouwjaar van
   zijn pand(en). Een woning in een pand met 4 of meer woningen telt als **appartement**.
2. **Raster.** Zeeland wordt verdeeld in vakjes van 100 × 100 meter. Per vakje berekenen we
   het mediane bouwjaar, de spreiding (90e min 10e percentiel) en het type: appartementen als
   meer dan de helft van de woningen een appartement is, anders grondgebonden.
3. **Gemengde vakjes tellen niet mee.** Is de spreiding in een vakje meer dan 20 jaar (een oude
   kern met nieuwbouw ertussen), dan hoort het vakje in geen enkele cluster.
4. **Groeien.** We beginnen bij het vakje met de meeste woningen en voegen aangrenzende vakjes
   (boven, onder, links, rechts) toe als ze:
   - hetzelfde type hebben;
   - in mediaan bouwjaar niet meer dan 8 jaar van het startvakje afwijken;
   - de cluster niet meer dan 15 jaar laten beslaan (verschil tussen oudste en jongste vakje).
   Daarna het volgende nog vrije vakje, enzovoort.
5. **Filter.** Een cluster telt mee als hij minstens 30 woningen heeft en de middelste 80% van
   de bouwjaren binnen 20 jaar ligt.
6. **Rand.** De buitenrand van de vakjes wordt als ringen opgeslagen (gaten ook) en op de kaart
   getekend met de even-oneven-regel.

De instellingen staan in `CLUSTER_INSTELLINGEN` en in de metadata van het bestand.

### Uitkomst

| | Aantal |
| --- | --- |
| Clusters | 701 |
| Woningen in een cluster | 87.234 van 196.449 (44%) |
| Clusters van appartementen | 196 |
| Clusters over een buurtgrens (minstens twee buurten met elk ≥ 10% van de woningen) | 64 |

### Energielabels

De energielabels komen uit het maandelijkse totaalbestand van
[EP-Online](https://www.ep-online.nl) (RVO), via `npm run data:energielabels`
([`scripts/update-energielabels.mjs`](../scripts/update-energielabels.mjs)):

- Het script vraagt met de API-sleutel (`EP_ONLINE_API_KEY` in `.env`, zie `.env.example`)
  de downloadlink op via `GET /api/v5/Mutatiebestand/DownloadInfo?fileType=csv` en downloadt
  de zip (ongeveer 240 MB) naar `data/ep-online/` (niet in git). Een zip die er al staat wordt
  hergebruikt; `-- --vernieuw` haalt een nieuwe op.
- De CSV (1,6 GB) wordt regel voor regel gelezen. We houden alleen rijen over met een
  `BAGVerblijfsobjectID` van een Zeeuwse woning uit de BAG-tegels en `Gebouwklasse` `W`.
  Labels met `Status` `Vergunningsaanvraag…` vallen af (die woning bestaat nog niet). Labels
  van voor 2021 (oude methode) hebben een leeg statusveld en tellen wel mee. Heeft een woning
  meer labels, dan telt het laatst geregistreerde.
- `A+` t/m `A+++++` tellen als `A` (`labelVan` in [`src/domain/model/energielabels.js`](../src/domain/model/energielabels.js)).
- Uitvoer: `public/data/zeeland-energielabels.json` (per buurt het aantal woningen per label),
  `public/data/energielabels/<gemeentecode>.json` (per woning de energieklasse zoals
  geregistreerd en het registratiejaar, voor de pagina Mijn woning; de eerste vier cijfers
  van het BAG-nummer zijn de gemeentecode) en `data/ep-online/zeeland-labels.json` (per
  woning, alleen lokaal, voor de clusters).

Uitkomst (totaalbestand van 1 november 2026): 113.509 van de 196.449 Zeeuwse woningen
(58%) hebben een label. Daarvan 38% A of beter, 17% B, 22% C, 9% D, 6% E, 4% F en 4% G.

Op de kaart staat de labelverdeling in het advies van een buurt, wijk en cluster. Clusters
kun je filteren op de grootste groep: vooral A–B, vooral C–D of vooral E–G
(`LABELGROEPEN`). Woningen zonder geregistreerd label tellen niet mee in de aandelen; de
dekking staat erbij. Labels tellen niet mee in de kansscore of in het vormen van de
clusters: daarvoor hebben te veel woningen geen label.

Volgorde bij verversen: `data:bouwjaren` (BAG-tegels met BAG-nummers), dan
`data:energielabels`, dan `data:clusters`.

### Wat er (nog) niet in zit

- **Eigendom** (koop, particuliere huur, sociale huur). Dat is niet per woning als open data
  beschikbaar; CBS publiceert alleen percentages per buurt.
- **Kosten per cluster.** PBL rekent per buurt. Bij een cluster tonen we daarom de buurten
  waar hij in ligt, met hun kansklasse en route, en een eerste richting voor de aanpak op
  basis van bouwjaar en type (`aanpakVoorCluster`). Dat is geen kostenberekening.

## 9. Mijn woning

De pagina **Mijn woning** (`src/ui/views/WoningPagina.vue`, ophalen in `src/application/useWoning.js` en `src/infrastructure/pdok.js`, logica in
[`src/domain/services/woning.js`](../src/domain/services/woning.js)) zoekt alles op over één adres. De site heeft geen
server, dus de browser vraagt de gegevens zelf op:

| Gegeven | Bron | Hoe |
| --- | --- | --- |
| Adressuggesties | PDOK Locatieserver | `/suggest?q=…&fq=type:adres&fq=provincienaam:Zeeland` terwijl je typt (na 250 ms pauze) |
| Adres, BAG-nummer, buurtcode, locatie | PDOK Locatieserver | `/lookup?id=…` |
| Oppervlakte, gebruiksdoel | BAG via PDOK | `verblijfsobject/items?identificatie=<BAG-nummer>` |
| Bouwjaar, aantal adressen in het pand, pandvorm | BAG via PDOK | het pand uit `pand.href` |
| Energielabel | EP-Online | `public/data/energielabels/<gemeentecode>.json` (vooraf gemaakt) |
| Buurtcijfers en kansklasse | PBL | `zeeland-kansen.json`, met dezelfde scores als de kaart |
| Woningcluster | eigen berekening | het punt van het adres binnen de ringen van een cluster (`clusterVanPunt`) |

- Het energielabel wordt niet live bij EP-Online opgevraagd: daarvoor is de API-sleutel nodig,
  en die mag niet in de browser staan. Daarom gebruikt de pagina het maandelijkse totaalbestand.
- Een pand met 4 of meer adressen telt als appartement, net als bij de clusters.
- De aanpak (`aanpakVoorWoning`) gaat eerst uit van het label (A–B: al goed geïsoleerd;
  C–D: beperkt na-isoleren; E–G: eerst isoleren) en anders van het bouwjaar. Bij een
  appartement komt er een zin over een collectieve oplossing bij.
- Het adres staat in de URL (`#/woning?adres=<id>`), zodat je een woning kunt delen.
  Het getypte adres gaat alleen naar PDOK; de site bewaart niets.
- De knop naar de kansenkaart gebruikt `#/kansenkaart?buurt=<buurtcode>`; de kaart
  selecteert dan die buurt.

### Rekenhulp

Onder de woninggegevens staat een rekenhulp (`src/ui/components/Rekenhulp.vue`, logica in
[`src/domain/services/rekenhulp.js`](../src/domain/services/rekenhulp.js)). Die beantwoordt de vraag van de
provincie: isolatie of een warmtepomp betaal je één keer, of met een lening van 10 tot 20
jaar. Na de looptijd stopt de lening en houd je alleen de lagere energierekening over. De
bewonersindicatie op de kansenkaart rekent nog met een vaste jaarlast.

**Invoer** (alles aan te passen op de pagina):

| Invoer | Startwaarde |
| --- | --- |
| Gas- en stroomverbruik per jaar | gemiddelde woning in de buurt: `gasVoor` / 0,03165 m³ en `elekVoor` × 277,78 kWh (PBL, Referentie 2030) |
| Maatregel | isoleren als isoleren ≥ 35% scheelt, anders hybride warmtepomp |
| Investering | isoleren €2.000, €6.000 of €12.000 (naar label of bouwjaar), hybride €5.500, volledige warmtepomp €12.000 |
| Subsidie | €0 (verwijzing naar de ISDE) |
| Lening | 15 jaar, 3% rente; keuze 10, 15 of 20 jaar |

**Energie na de maatregel** (`energieNaMaatregel`):

- Warmtevraag = gas × 0,03165 GJ/m³ × 277,78 kWh/GJ × 0,9 (ketelrendement).
- Isoleren verlaagt de warmtevraag met een percentage naar label (A 5%, B 10%, C 20%,
  D 25%, E 35%, F 40%, G 45%) of, zonder label, naar bouwjaar (vóór 1975 35%,
  1975–1991 20%, later 5%) (`isolatieBesparing`).
- Hybride warmtepomp: 60% van de warmte met SCOP 4, de rest met de cv-ketel.
- Volledige warmtepomp: alle warmte met SCOP 3,5; geen gas meer, dus ook geen vaste
  kosten voor de gasaansluiting (€280 per jaar).
- Prijzen zoals bij de bewonersindicatie: €1,30 per m³ en €0,28 per kWh.

**Betalen** (`tijdlijn`, `jaarlastLening`): zelf betalen trekt de investering min subsidie
in jaar 0 af; een annuïteitenlening kost elke maand hetzelfde bedrag tot de looptijd om is.
Per jaar telt de besparing op. Terugverdiend is het eerste jaar vanaf wanneer de stand
blijvend niet meer onder nul komt. De grafiek loopt over 30 jaar.

Niet meegerekend: prijsstijgingen, vervanging van warmtepomp of cv-ketel (na ongeveer 15 tot
20 jaar), onderhoud en de waarde van een woning met een beter label. Alle aannames staan in
`REKEN_AANNAMES` en zijn een keuze van het team.

## 10. Bekende beperkingen

- De score kijkt alleen naar maatschappelijke kosten en het aantal woningen. Draagvlak,
  netcapaciteit, uitvoerbaarheid en gemeentelijke plannen zitten er nog niet in.
- De route via groen gas (S4) is bij 311 buurten de goedkoopste, maar hangt af van de
  beschikbaarheid van groen gas.
- Een percentielrang zegt iets over de volgorde, niet over de grootte van het verschil:
  twee buurten die maar €5 verschillen, kunnen een paar punten uit elkaar liggen.
- De bewonersindicatie gebruikt gemiddelden van de buurt. Een individuele woning kan
  sterk afwijken.

## 11. Opnieuw berekenen

```sh
npm run data:alles                # alle stappen hieronder achter elkaar
npm run data:update               # CBS-grenzen van buurten en wijken (volledig in data/cbs/, vereenvoudigd voor de site)
npm run data:kansen               # PBL-data omzetten (gebruikt lokale ZIP's als die er zijn)
npm run data:kansen -- --vernieuw # PBL-ZIP's opnieuw downloaden
npm run data:bouwjaren            # BAG-bouwjaren per buurt (gebruikt lokale tegels als die er zijn)
npm run data:bouwjaren -- --vernieuw # BAG-tegels opnieuw downloaden
npm run data:energielabels        # energielabels uit EP-Online (API-sleutel in .env)
npm run data:clusters             # woningclusters uit de BAG-tegels (en labels als die er zijn)
npm test
```

Het script stopt met een foutmelding als er een kolom ontbreekt, een rij een afwijkend
aantal kolommen heeft of er niet precies dertien gemeenten zijn. Het meldt ook hoeveel
buurten geen kosten hebben en of de laagste-kostenkolom afwijkt van de gekozen variant.
