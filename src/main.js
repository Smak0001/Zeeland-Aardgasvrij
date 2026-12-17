// Composition root: de enige plek die alle ringen kent. Hier krijgt de application-laag
// de adapters uit de infrastructuur (via provide/inject), zodat de lagen zelf los blijven.
import { createApp } from 'vue'
import App from './App.vue'
import router from './router.js'
import { BRONNEN } from './application/poorten.js'
import { maakBronnen } from './infrastructure/bronnen.js'
// Lettertypen worden meegeleverd, zodat bezoekers geen verbinding met Google Fonts maken.
import '@fontsource/open-sans/400.css'
import '@fontsource/open-sans/600.css'
import '@fontsource/open-sans/700.css'
import '@fontsource/roboto-slab/400.css'
import './assets/main.css'

createApp(App).provide(BRONNEN, maakBronnen()).use(router).mount('#app')
