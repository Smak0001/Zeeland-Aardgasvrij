<script setup>
// Uitleg van de kansscore, de clusters, de kleuren en de bronnen.
import { GEWICHT_KOSTEN, GEWICHT_OMVANG, KLASSEN } from '../../../domain/model/kansklassen.js'
import { APPARTEMENT_VANAF } from '../../../domain/model/woningtypes.js'
import { CLUSTER_INSTELLINGEN } from '../../../domain/services/clusters.js'
import { KLASSE_KLEUREN } from '../../kleuren.js'

defineProps({
  niveauInfo: { type: Object, required: true }, // NIVEAUS[niveau]
  heeftBouwjaren: { type: Boolean, default: false },
  heeftLabels: { type: Boolean, default: false },
})
</script>

<template>
  <section class="method" aria-labelledby="method-title">
    <h2 id="method-title">Hoe bepalen we kansrijk?</h2>
    <p>
      Elke {{ niveauInfo.enkelvoud }} krijgt een kansscore van 0 tot 100. Hoe hoger, hoe beter de plek om te beginnen.
      De score kijkt naar twee vragen:
    </p>
    <ul class="method-questions">
      <li>
        <strong>Hoe goedkoop is het? ({{ GEWICHT_KOSTEN * 100 }}% van de score)</strong>
        Het Planbureau voor de Leefomgeving (PBL) heeft voor elke buurt uitgerekend wat de goedkoopste manier is om van het aardgas af te gaan,
        en wat dat per woning per jaar kost. Hoe goedkoper vergeleken met de rest van Zeeland, hoe hoger de score.
      </li>
      <li>
        <strong>Hoeveel woningen staan er? ({{ GEWICHT_OMVANG * 100 }}% van de score)</strong>
        Met veel woningen tegelijk kun je meer bereiken. Meer woningen geeft een hogere score.
      </li>
    </ul>
    <p>
      Met <strong>Vergelijk op route</strong> kies je één route voor heel Zeeland, bijvoorbeeld alleen all-electric.
      Dan krijgt elke {{ niveauInfo.enkelvoud }} de kosten van die route en vergelijken we alleen {{ niveauInfo.meervoud }} met dezelfde oplossing.
      Voor een warmtenet nemen we het goedkoopste warmtenet dat PBL voor de {{ niveauInfo.enkelvoud }} doorrekent.
    </p>
    <p v-if="heeftBouwjaren">
      Met het filter <strong>Meeste woningen gebouwd</strong> zie je de {{ niveauInfo.meervoud }} waar de meeste woningen uit één bouwperiode komen.
      Oudere woningen zijn vaak slechter geïsoleerd. Het bouwjaar telt niet mee in de kansscore, en de kosten blijven die van de hele {{ niveauInfo.enkelvoud }}.
    </p>
    <h3>Woningclusters</h3>
    <p>
      Een CBS-buurt bestaat vaak uit delen die heel verschillend zijn: een straat met jaren-70-woningen naast een
      nieuwbouwwijk van rond 2000. Zo'n deel vraagt een eigen aanpak. Met <strong>Woningclusters tonen</strong> zie je
      groepen woningen die dicht bij elkaar liggen, ongeveer even oud zijn en van hetzelfde type zijn (grondgebonden
      of appartementen), ook als ze over een buurtgrens heen liggen.
    </p>
    <p>
      We leggen een raster van vakjes van {{ CLUSTER_INSTELLINGEN.vakje }} bij {{ CLUSTER_INSTELLINGEN.vakje }} meter over Zeeland. Aangrenzende vakjes met hetzelfde type en
      een bouwjaar dat weinig verschilt vormen samen een cluster. Vakjes met woningen uit heel verschillende jaren tellen
      niet mee, en clusters met minder dan {{ CLUSTER_INSTELLINGEN.minWoningen }} woningen laten we weg. Een woning in een pand met {{ APPARTEMENT_VANAF }} of meer woningen telt
      als appartement. Per cluster zie je ook de energielabels uit EP-Online, en je kunt filteren op clusters met
      vooral slechte of juist goede labels. Eigendom (koop, huur, corporatie) zit er nog niet in: dat is niet per woning
      als open data beschikbaar.
    </p>
    <h3>Wat betekenen de kleuren?</h3>
    <ul class="method-classes">
      <li v-for="klasse in KLASSEN" :key="klasse.key">
        <i :style="{ background: KLASSE_KLEUREN[klasse.key] }" aria-hidden="true"></i>
        <strong>{{ klasse.label }}:</strong> {{ klasse.uitleg }}
      </li>
    </ul>
    <h3>Goed om te weten</h3>
    <ul class="method-notes">
      <li>Dit is een eerste verkenning, geen besluit. Of een wijk echt van het gas af gaat, beslist de gemeente samen met inwoners.</li>
      <li>Dingen als draagvlak in de buurt en ruimte op het stroomnet zitten nog niet in de score.</li>
      <li>Een wijk is een groep buurten. Bij wijken tellen we de buurten bij elkaar op en vergelijken we wijken met elkaar.</li>
      <li>
        De <strong>goedkoopste route</strong> is de manier van verwarmen die volgens PBL het minst kost:
        een <strong>warmtenet</strong> (warmte via leidingen in de wijk), <strong>all-electric</strong> (een eigen elektrische warmtepomp)
        of <strong>hybride</strong> (een warmtepomp die op koude dagen bijstookt met groen gas). Bij een wijk is dat de route voor de meeste woningen.
      </li>
    </ul>
    <p class="map-source">
      Bron kosten en woningen: <a href="https://dataportaal.pbl.nl/Startanalyse_aardgasvrije_buurten/2026">PBL Startanalyse aardgasvrije buurten 2026</a> (CC BY 4.0).
      Grenzen: <a href="https://api.pdok.nl/cbs/wijken-en-buurten-2026/ogc/v1">CBS Wijk- en Buurtkaart 2026 via PDOK</a>.
      Bouwjaren: <a href="https://api.pdok.nl/kadaster/bag/ogc/v2">Basisregistratie Adressen en Gebouwen (BAG) van het Kadaster via PDOK</a>.
      <template v-if="heeftLabels">Energielabels: <a href="https://www.ep-online.nl">EP-Online van RVO</a>.</template>
    </p>
  </section>
</template>
