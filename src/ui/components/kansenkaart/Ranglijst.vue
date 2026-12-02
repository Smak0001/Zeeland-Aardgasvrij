<script setup>
// De gebieden met de hoogste kansscore, of de zoekresultaten.
import { codeVan, naamVan } from '../../../domain/neighborhoods.js'
import { KLASSE_PER_KEY, ROUTES } from '../../../domain/opportunities.js'
import { score } from '../../format.js'

defineProps({ kaart: { type: Object, required: true } })
defineEmits(['select'])

const routeLabel = (key) => ROUTES[key]?.label ?? 'Geen route'
</script>

<template>
  <aside class="neighborhood-sidebar" aria-labelledby="ranking-title" :aria-busy="kaart.loading">
    <h2 id="ranking-title">{{ kaart.search ? 'Zoekresultaten' : 'Top startkansen' }}</h2>
    <p class="sidebar-hint">Hoogste kansscore eerst. Klik op een {{ kaart.config.singular }} voor details.</p>
    <ol v-if="kaart.shownRanking.length" class="ranking-list">
      <li v-for="{ feature, record } in kaart.shownRanking" :key="codeVan(feature)">
        <button type="button" :aria-pressed="kaart.selectedCode === codeVan(feature)" @click="$emit('select', feature)">
          <span class="ranking-name">{{ naamVan(feature) }} <small>{{ feature.properties.gemeentenaam }} · {{ routeLabel(kaart.routeOf(feature)) }}</small></span>
          <span class="ranking-bar" aria-hidden="true">
            <span :style="{ width: `${score(record.kansScore)}%`, background: KLASSE_PER_KEY.get(record.klasse).color }"></span>
          </span>
          <span class="ranking-score">{{ score(record.kansScore) }}</span>
        </button>
      </li>
    </ol>
    <p v-else-if="!kaart.loading && !kaart.loadError" class="sidebar-hint">
      Geen {{ kaart.config.plural }} met kansscore gevonden. Pas je zoekopdracht of gemeente aan.
    </p>
    <button v-if="kaart.heeftTop" type="button" class="reset-filters ranking-toggle" @click="kaart.showAll = !kaart.showAll">
      {{ kaart.showAll ? 'Alleen top 10' : `Volledige lijst (${kaart.ranked.length})` }}
    </button>
  </aside>
</template>
