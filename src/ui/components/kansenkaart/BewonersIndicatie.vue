<script setup>
// Eerste inschatting van de energierekening en jaarlasten voor een gemiddelde woning in het gebied.
import { AANNAMES } from '../../../domain/model/aannames.js'
import { euro, euroCent } from '../../format.js'

defineProps({ indicatie: { type: Object, required: true } })

const plusMin = (waarde) => (waarde >= 0 ? 'positive' : 'negative')
</script>

<template>
  <div class="household">
    <h3>Eerste inschatting voor een gemiddelde woning</h3>
    <div class="advice-stats">
      <div><span>Energierekening nu</span><strong>{{ euro.format(indicatie.energieVoor) }} /jaar</strong></div>
      <div><span>Energierekening daarna</span><strong>{{ euro.format(indicatie.energieNa) }} /jaar</strong></div>
      <div><span>Jaarlasten isolatie en installatie</span><strong>{{ euro.format(indicatie.jaarlasten) }} /jaar</strong></div>
      <div><span>Netto per jaar</span><strong :class="plusMin(indicatie.netto)">{{ euro.format(indicatie.netto) }}</strong></div>
    </div>
    <table class="horizon-table">
      <caption>Netto resultaat over de jaren (zonder subsidie, prijsstijgingen of rente)</caption>
      <thead><tr><th scope="col">10 jaar</th><th scope="col">20 jaar</th><th scope="col">30 jaar</th></tr></thead>
      <tbody>
        <tr>
          <td v-for="jaren in [10, 20, 30]" :key="jaren" :class="plusMin(indicatie.horizon[jaren])">
            {{ euro.format(indicatie.horizon[jaren]) }}
          </td>
        </tr>
      </tbody>
    </table>
    <details>
      <summary>Hoe komen we aan deze bedragen?</summary>
      <ul>
        <li><strong>Energierekening nu:</strong> wat een gemiddelde woning hier ongeveer betaalt voor gas en stroom.</li>
        <li><strong>Energierekening daarna:</strong> wat je betaalt na de overstap.<template v-if="indicatie.warmtenet"> Bij een warmtenet gaan we ervan uit dat de warmte even duur is als het gas nu.</template></li>
        <li><strong>Jaarlasten:</strong> de kosten van isolatie en de nieuwe installatie, verdeeld over de jaren dat ze meegaan.</li>
        <li><strong>Netto per jaar:</strong> wat je bespaart op de energierekening, min de jaarlasten.</li>
        <li>We rekenen met {{ euroCent.format(AANNAMES.gasprijs) }} per m³ gas en {{ euroCent.format(AANNAMES.stroomprijs) }} per kWh stroom. Subsidies, leningen en prijsstijgingen zitten er nog niet in. Jouw eigen woning kan dus flink afwijken.</li>
      </ul>
    </details>
  </div>
</template>
