<script setup>
// Niveau, route, gemeente, bouwjaar, zoeken en de clusterfilters. Past de toestand van de kansenkaart direct aan.
import { BOUWPERIODEN } from '../../../domain/model/bouwperioden.js'
import { ROUTES } from '../../../domain/model/routes.js'
import { NIVEAUS } from '../../../domain/model/gebieden.js'
import { WONINGTYPES } from '../../../domain/model/woningtypes.js'
import { LABELGROEPEN } from '../../../domain/model/energielabels.js'

defineProps({ kaart: { type: Object, required: true } })
defineEmits(['zoek-locatie'])
</script>

<template>
  <div class="map-filters">
    <fieldset class="level-switch" :disabled="kaart.laden || kaart.laadFout">
      <legend>Niveau</legend>
      <label v-for="(item, key) in NIVEAUS" :key="key">
        <input v-model="kaart.niveau" type="radio" name="level" :value="key">
        <span>{{ item.meervoud[0].toUpperCase() + item.meervoud.slice(1) }}</span>
      </label>
    </fieldset>
    <label for="compare-filter">
      Vergelijk op route
      <select id="compare-filter" v-model="kaart.vergelijk" :disabled="kaart.laden || kaart.laadFout">
        <option value="">Goedkoopste route per {{ kaart.niveauInfo.enkelvoud }}</option>
        <option v-for="(item, key) in ROUTES" :key="key" :value="key">Heel Zeeland {{ item.label.toLowerCase() }}</option>
      </select>
    </label>
    <label for="municipality-filter">
      Gemeente
      <select id="municipality-filter" v-model="kaart.gemeentecode" :disabled="kaart.laden || kaart.laadFout">
        <option value="">Heel Zeeland</option>
        <option v-for="gemeente in kaart.gemeenten" :key="gemeente.code" :value="gemeente.code">
          {{ gemeente.naam }}
        </option>
      </select>
    </label>
    <label v-if="!kaart.vergelijk" for="route-filter">
      Goedkoopste route
      <select id="route-filter" v-model="kaart.route" :disabled="kaart.laden || kaart.laadFout">
        <option value="">Alle routes</option>
        <option v-for="(item, key) in ROUTES" :key="key" :value="key">
          {{ item.label }} ({{ kaart.aantalPerRoute.get(key) }})
        </option>
      </select>
    </label>
    <label v-if="kaart.heeftBouwjaren" for="periode-filter">
      Meeste woningen gebouwd
      <select id="periode-filter" v-model="kaart.bouwperiode" :disabled="kaart.laden || kaart.laadFout">
        <option value="">Alle bouwjaren</option>
        <option v-for="periode in BOUWPERIODEN" :key="periode.key" :value="periode.key">
          {{ periode.label }} ({{ kaart.aantalPerPeriode.get(periode.key) }})
        </option>
      </select>
    </label>
    <label for="area-search">
      Zoek op {{ kaart.niveauInfo.enkelvoud }}naam
      <input
        id="area-search"
        v-model="kaart.zoekterm"
        type="search"
        :placeholder="kaart.niveau === 'buurt' ? 'Bijvoorbeeld Griffioen' : 'Bijvoorbeeld Mortiere'"
        :disabled="kaart.laden || kaart.laadFout"
      >
    </label>
    <button type="button" class="reset-filters locate-button" :disabled="kaart.laden || kaart.laadFout || kaart.locatieZoeken" @click="$emit('zoek-locatie')">
      {{ kaart.locatieZoeken ? 'Locatie zoeken…' : 'Mijn locatie' }}
    </button>
    <button v-if="kaart.heeftFilters" type="button" class="reset-filters" @click="kaart.wisAlleFilters()">Filters wissen</button>
  </div>

  <div class="cluster-controls">
    <label class="cluster-toggle">
      <input v-model="kaart.clusters.tonen" type="checkbox" :disabled="kaart.laden || kaart.laadFout">
      Woningclusters tonen
      <small>groepen woningen met hetzelfde bouwjaar en type, ook over buurtgrenzen heen</small>
    </label>
    <template v-if="kaart.clusters.tonen">
      <label for="cluster-type">
        Type woningen
        <select id="cluster-type" v-model="kaart.clusters.type">
          <option value="">Alle types</option>
          <option v-for="(label, key) in WONINGTYPES" :key="key" :value="key">{{ label }}</option>
        </select>
      </label>
      <label v-if="kaart.clusters.hebbenLabels" for="cluster-label">
        Energielabels
        <select id="cluster-label" v-model="kaart.clusters.labelGroep">
          <option value="">Alle labels</option>
          <option v-for="(groep, key) in LABELGROEPEN" :key="key" :value="key">{{ groep.label }}</option>
        </select>
      </label>
      <label class="cluster-toggle">
        <input v-model="kaart.clusters.alleenOverGrens" type="checkbox">
        Alleen clusters over een buurtgrens
      </label>
    </template>
  </div>
</template>
