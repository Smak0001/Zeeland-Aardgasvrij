<script setup>
// Een gestapelde balk met legenda, bijvoorbeeld voor bouwperioden of energielabels.
// items: [{ key, label, aandeel (0–1), kleur, uitleg? }]
import { computed } from 'vue'
import { percent } from '../format.js'

const props = defineProps({
  titel: { type: String, required: true },
  items: { type: Array, required: true },
  labelLegenda: { type: Boolean, default: false },
})

const ariaLabel = computed(() => props.items.map((item) => `${item.ariaLabel ?? item.label}: ${percent(item.aandeel)}`).join(', '))
</script>

<template>
  <div class="build-years">
    <h3>{{ titel }}</h3>
    <div class="build-year-bar" role="img" :aria-label="ariaLabel">
      <span v-for="item in items" :key="item.key" :style="{ width: percent(item.aandeel), background: item.kleur }"></span>
    </div>
    <ul class="build-year-legend" :class="{ 'label-legend': labelLegenda }">
      <li v-for="item in items" :key="item.key">
        <i :style="{ background: item.kleur }" aria-hidden="true"></i>
        <strong>{{ item.label }}</strong> {{ percent(item.aandeel) }}
        <small v-if="item.uitleg">{{ item.uitleg }}</small>
      </li>
    </ul>
    <p class="sidebar-hint"><slot /></p>
  </div>
</template>
