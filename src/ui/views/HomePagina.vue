<script setup>
import { computed, onMounted } from 'vue'
import { GRENS_KANSRIJK, KLASSEN, alsPunten } from '../../domain/model/kansklassen.js'
import { ROUTES } from '../../domain/model/routes.js'
import { useHomepage } from '../../application/useHomepage.js'
import { getal, procent } from '../format.js'
import { KLASSE_KLEUREN, ROUTE_KLEUREN } from '../kleuren.js'

const { cijfers, kaartvoorbeeld, laad } = useHomepage()
const legenda = KLASSEN.filter(({ key }) => key !== 'zeer-kansrijk')

const stappen = [
  { titel: 'Kies je buurt of wijk', tekst: 'Zoek op naam of gebruik je locatie om direct bij je eigen buurt uit te komen.' },
  { titel: 'Bekijk de kansen', tekst: 'Zie de kansscore en welke manier van verwarmen hier het goedkoopst is.' },
  { titel: 'Zie wat het betekent', tekst: 'Een eerste inschatting van de energierekening en kosten voor een gemiddelde woning.' },
]

const routeAandelen = computed(() => {
  if (!cijfers.value) return []
  const totaal = Object.values(cijfers.value.woningenPerRoute).reduce((som, aantal) => som + aantal, 0)
  return Object.entries(cijfers.value.woningenPerRoute)
    .map(([key, woningen]) => ({ key, label: ROUTES[key].label, woningen, aandeel: woningen / totaal, kleur: ROUTE_KLEUREN[key] }))
    .sort((a, b) => b.aandeel - a.aandeel)
})

onMounted(laad)
</script>

<template>
  <section class="home-hero" aria-labelledby="page-title">
    <div class="hero-text">
      <p class="hero-kicker">Kansenkaart voor Zeeland</p>
      <h1 id="page-title">Samen op weg naar een aardgasvrij Zeeland</h1>
      <p class="hero-lead">
        Zie per buurt en wijk waar Zeeland het goedkoopst veel woningen van het aardgas kan halen,
        en wat dat betekent voor jouw woning.
      </p>
      <div class="hero-actions">
        <RouterLink class="pill-link" :to="{ path: '/kansenkaart', query: { locatie: '1' } }">Zoek mijn buurt</RouterLink>
        <RouterLink class="arrow-link" to="/kansenkaart">Bekijk de kansenkaart</RouterLink>
      </div>
    </div>
    <RouterLink class="hero-map" to="/kansenkaart" aria-label="Naar de kansenkaart">
      <img :src="kaartvoorbeeld" width="600" height="596" alt="Kaart van Zeeland met de kansklasse per wijk" loading="eager">
      <ul class="hero-legend" aria-hidden="true">
        <li v-for="klasse in legenda" :key="klasse.key"><i :style="{ background: KLASSE_KLEUREN[klasse.key] }"></i>{{ klasse.label }}</li>
      </ul>
    </RouterLink>
  </section>

  <section class="home-steps" aria-labelledby="steps-title">
    <h2 id="steps-title" class="home-title">Zo werkt het</h2>
    <ol class="step-list">
      <li v-for="stap in stappen" :key="stap.titel">
        <h3>{{ stap.titel }}</h3>
        <p>{{ stap.tekst }}</p>
      </li>
    </ol>
  </section>

  <section class="key-figures" aria-labelledby="figures-title">
    <h2 id="figures-title" class="home-title">Zeeland in cijfers</h2>
    <template v-if="cijfers">
      <div class="figure-grid">
        <div class="figure">
          <strong>{{ getal.format(cijfers.woningen) }}</strong>
          <span>woningen in {{ cijfers.buurten }} Zeeuwse buurten</span>
        </div>
        <div class="figure">
          <strong>{{ cijfers.kansrijkeBuurten }}</strong>
          <span>kansrijke buurten, samen {{ getal.format(cijfers.kansrijkeWoningen) }} woningen ({{ procent(cijfers.kansrijkeWoningen / cijfers.woningen) }})</span>
        </div>
      </div>
      <div class="route-split">
        <h3>Goedkoopste manier van verwarmen, per woning</h3>
        <div class="route-bar" role="img" :aria-label="routeAandelen.map((item) => `${item.label} ${procent(item.aandeel)}`).join(', ')">
          <span v-for="item in routeAandelen" :key="item.key" :style="{ flexGrow: item.aandeel, background: item.kleur }"></span>
        </div>
        <ul class="route-legend">
          <li v-for="item in routeAandelen" :key="item.key">
            <i :style="{ background: item.kleur }" aria-hidden="true"></i>
            <strong>{{ procent(item.aandeel) }}</strong> {{ item.label.toLowerCase() }}
            <small>({{ getal.format(item.woningen) }} woningen)</small>
          </li>
        </ul>
      </div>
    </template>
    <p v-else class="figures-fallback">De cijfers worden geladen…</p>
    <p class="figures-context">
      De Zeeuwse gemeenten, de provincie en het waterschap willen in 2030 onder andere 59.000 woningen isoleren
      en het aardgasverbruik met 50% verminderen ten opzichte van 1990 (RES 2.0 Zeeland).
    </p>
    <p class="figures-source">
      Bron: <a href="https://dataportaal.pbl.nl/Startanalyse_aardgasvrije_buurten/2026">PBL Startanalyse aardgasvrije buurten 2026</a>.
      "Kansrijk" betekent een kansscore van {{ alsPunten(GRENS_KANSRIJK) }} of hoger; <RouterLink to="/kansenkaart">op de kansenkaart</RouterLink> lees je hoe die werkt.
    </p>
  </section>

  <section class="home-callout" aria-labelledby="callout-title">
    <h2 id="callout-title" class="home-title">Wat betekent het voor jou?</h2>
    <div class="callout-actions">
      <RouterLink class="pill-link" :to="{ path: '/kansenkaart', query: { locatie: '1' } }">Voor inwoners: zoek mijn buurt</RouterLink>
      <RouterLink class="pill-link" to="/kansenkaart">Voor gemeenten: bekijk alle wijken</RouterLink>
    </div>
  </section>
</template>
