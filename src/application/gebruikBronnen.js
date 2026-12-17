// Haalt in een composable de bronnen op die main.js aan de app heeft gegeven.
import { inject } from 'vue'
import { BRONNEN } from './poorten.js'

/** @returns {import('./poorten.js').Bronnen} */
export function gebruikBronnen() {
  const bronnen = inject(BRONNEN, null)
  if (!bronnen) throw new Error('Geen bronnen gekoppeld: geef ze in main.js mee met app.provide(BRONNEN, ...)')
  return bronnen
}
