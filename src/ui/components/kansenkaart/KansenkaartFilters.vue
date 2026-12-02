<script setup>
// Niveau, route, gemeente, bouwjaar, zoeken en de clusterfilters. Past de toestand van de kansenkaart direct aan.
import { BOUWPERIODEN, ROUTES } from '../../../domain/opportunities.js'
import { NIVEAUS } from '../../../domain/neighborhoods.js'
import { WONINGTYPES } from '../../../domain/clusters.js'
import { LABELGROEPEN } from '../../../domain/energielabels.js'

defineProps({ kaart: { type: Object, required: true } })
defineEmits(['locate'])
</script>

<template>
  <div class="map-filters">
    <fieldset class="level-switch" :disabled="kaart.loading || kaart.loadError">
      <legend>Niveau</legend>
      <label v-for="(item, key) in NIVEAUS" :key="key">
        <input v-model="kaart.level" type="radio" name="level" :value="key">
        <span>{{ item.plural[0].toUpperCase() + item.plural.slice(1) }}</span>
      </label>
    </fieldset>
    <label for="compare-filter">
      Vergelijk op route
      <select id="compare-filter" v-model="kaart.vergelijk" :disabled="kaart.loading || kaart.loadError">
        <option value="">Goedkoopste route per {{ kaart.config.singular }}</option>
        <option v-for="(item, key) in ROUTES" :key="key" :value="key">Heel Zeeland {{ item.label.toLowerCase() }}</option>
      </select>
    </label>
    <label for="municipality-filter">
      Gemeente
      <select id="municipality-filter" v-model="kaart.municipalityCode" :disabled="kaart.loading || kaart.loadError">
        <option value="">Heel Zeeland</option>
        <option v-for="municipality in kaart.municipalities" :key="municipality.code" :value="municipality.code">
          {{ municipality.name }}
        </option>
      </select>
    </label>
    <label v-if="!kaart.vergelijk" for="route-filter">
      Goedkoopste route
      <select id="route-filter" v-model="kaart.route" :disabled="kaart.loading || kaart.loadError">
        <option value="">Alle routes</option>
        <option v-for="(item, key) in ROUTES" :key="key" :value="key">
          {{ item.label }} ({{ kaart.routeCounts.get(key) }})
        </option>
      </select>
    </label>
    <label v-if="kaart.hasBouwjaren" for="periode-filter">
      Meeste woningen gebouwd
      <select id="periode-filter" v-model="kaart.bouwperiode" :disabled="kaart.loading || kaart.loadError">
        <option value="">Alle bouwjaren</option>
        <option v-for="periode in BOUWPERIODEN" :key="periode.key" :value="periode.key">
          {{ periode.label }} ({{ kaart.periodeCounts.get(periode.key) }})
        </option>
      </select>
    </label>
    <label for="area-search">
      Zoek op {{ kaart.config.singular }}naam
      <input
        id="area-search"
        v-model="kaart.search"
        type="search"
        :placeholder="kaart.level === 'buurt' ? 'Bijvoorbeeld Griffioen' : 'Bijvoorbeeld Mortiere'"
        :disabled="kaart.loading || kaart.loadError"
      >
    </label>
    <button type="button" class="reset-filters locate-button" :disabled="kaart.loading || kaart.loadError || kaart.locating" @click="$emit('locate')">
      {{ kaart.locating ? 'Locatie zoeken…' : 'Mijn locatie' }}
    </button>
    <button v-if="kaart.hasFilters" type="button" class="reset-filters" @click="kaart.resetFilters()">Filters wissen</button>
  </div>

  <div class="cluster-controls">
    <label class="cluster-toggle">
      <input v-model="kaart.clusters.tonen" type="checkbox" :disabled="kaart.loading || kaart.loadError">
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
