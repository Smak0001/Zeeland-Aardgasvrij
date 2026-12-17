<script setup>
// Details van een geselecteerde woningcluster, met de buurten waar hij in ligt.
import { aanpakVoorCluster, clusterTitel } from '../../../domain/services/clusters.js'
import { LABELGROEPEN } from '../../../domain/model/energielabels.js'
import { naamVan } from '../../../domain/model/gebieden.js'
import { KLASSE_PER_KEY } from '../../../domain/model/kansklassen.js'
import { ROUTES, routeVanGebied } from '../../../domain/model/routes.js'
import { getal, procent } from '../../format.js'
import { clusterKleur } from '../../kleuren.js'
import { labelItems } from '../../verdelingen.js'
import Verdeling from '../Verdeling.vue'

defineProps({
  cluster: { type: Object, required: true },
  labels: { type: Object, default: null },
  // [{ code, aantal, feature, cijfers }]
  buurten: { type: Array, required: true },
})
defineEmits(['open-buurt'])

const routeLabel = (key) => ROUTES[key]?.label ?? 'Geen route'
</script>

<template>
  <div class="advice-heading">
    <div>
      <h2 id="advice-title">{{ clusterTitel(cluster) }}</h2>
      <p class="sidebar-hint">Woningcluster {{ cluster.id }} · {{ cluster.gemeente }} · BAG</p>
    </div>
    <span class="class-badge" :style="{ background: clusterKleur(cluster) }">
      {{ cluster.overBuurtgrenzen ? 'Over buurtgrenzen' : 'Binnen één buurt' }}
    </span>
  </div>
  <div class="advice-stats">
    <div><span>Woningen</span><strong>{{ getal.format(cluster.woningen) }}</strong></div>
    <div><span>Bouwjaren (middelste 80%)</span><strong>{{ cluster.jaarVan }}–{{ cluster.jaarTot }}</strong></div>
    <div><span>Mediaan bouwjaar</span><strong>{{ cluster.mediaan }}</strong></div>
    <div><span>In appartementencomplexen</span><strong>{{ procent(cluster.appartementen / cluster.woningen) }}</strong></div>
  </div>
  <Verdeling v-if="labels" titel="Energielabels" :items="labelItems(labels)" label-legenda>
    {{ getal.format(labels.metLabel) }} van de {{ getal.format(cluster.woningen) }} woningen
    ({{ procent(labels.dekking) }}) hebben een geregistreerd energielabel. {{ LABELGROEPEN[labels.groep].label }}.
  </Verdeling>
  <div class="household">
    <h3>Wat betekent dit vaak?</h3>
    <ul class="cluster-aanpak">
      <li v-for="punt in aanpakVoorCluster(cluster)" :key="punt">{{ punt }}</li>
    </ul>
  </div>
  <div class="household">
    <h3>Ligt in deze buurten</h3>
    <table class="horizon-table cluster-buurten">
      <thead>
        <tr><th scope="col">Buurt</th><th scope="col">Woningen in cluster</th><th scope="col">Kansklasse buurt</th><th scope="col">Goedkoopste route buurt</th></tr>
      </thead>
      <tbody>
        <tr v-for="item in buurten" :key="item.code">
          <td>
            <button v-if="item.feature" type="button" class="link-button" @click="$emit('open-buurt', item.feature)">{{ naamVan(item.feature) }}</button>
            <template v-else>{{ item.code }}</template>
          </td>
          <td>{{ getal.format(item.aantal) }} ({{ procent(item.aantal / cluster.woningen) }})</td>
          <td>{{ KLASSE_PER_KEY.get(item.cijfers?.klasse ?? 'onbekend').label }}</td>
          <td>{{ item.cijfers ? routeLabel(routeVanGebied(item.cijfers)) : '—' }}</td>
        </tr>
      </tbody>
    </table>
    <p class="sidebar-hint">
      De kosten en routes van PBL gelden voor de hele buurt. Voor de woningen in deze cluster kan de aanpak goedkoper of duurder uitvallen.
    </p>
  </div>
</template>
