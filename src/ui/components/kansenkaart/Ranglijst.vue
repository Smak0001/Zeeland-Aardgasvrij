<script setup>
// De gebieden met de hoogste kansscore, of de zoekresultaten.
import { codeVan, naamVan } from '../../../domain/model/gebieden.js'
import { ROUTES } from '../../../domain/model/routes.js'
import { punten } from '../../format.js'
import { KLASSE_KLEUREN } from '../../kleuren.js'

defineProps({ kaart: { type: Object, required: true } })
defineEmits(['kies'])

const routeLabel = (key) => ROUTES[key]?.label ?? 'Geen route'
</script>

<template>
  <aside class="neighborhood-sidebar" aria-labelledby="ranking-title" :aria-busy="kaart.laden">
    <h2 id="ranking-title">{{ kaart.zoekterm ? 'Zoekresultaten' : 'Top startkansen' }}</h2>
    <p class="sidebar-hint">Hoogste kansscore eerst. Klik op een {{ kaart.niveauInfo.enkelvoud }} voor details.</p>
    <ol v-if="kaart.getoondeRanglijst.length" class="ranking-list">
      <li v-for="{ feature, cijfers } in kaart.getoondeRanglijst" :key="codeVan(feature)">
        <button type="button" :aria-pressed="kaart.geselecteerdeCode === codeVan(feature)" @click="$emit('kies', feature)">
          <span class="ranking-name">{{ naamVan(feature) }} <small>{{ feature.properties.gemeentenaam }} · {{ routeLabel(kaart.routeBij(feature)) }}</small></span>
          <span class="ranking-bar" aria-hidden="true">
            <span :style="{ width: `${punten(cijfers.kansScore)}%`, background: KLASSE_KLEUREN[cijfers.klasse] }"></span>
          </span>
          <span class="ranking-score">{{ punten(cijfers.kansScore) }}</span>
        </button>
      </li>
    </ol>
    <p v-else-if="!kaart.laden && !kaart.laadFout" class="sidebar-hint">
      Geen {{ kaart.niveauInfo.meervoud }} met kansscore gevonden. Pas je zoekopdracht of gemeente aan.
    </p>
    <button v-if="kaart.heeftTop" type="button" class="reset-filters ranking-toggle" @click="kaart.toonAlles = !kaart.toonAlles">
      {{ kaart.toonAlles ? 'Alleen top 10' : `Volledige lijst (${kaart.ranglijst.length})` }}
    </button>
  </aside>
</template>
