// Maakt de kaartbestanden voor de site (public/data/) opnieuw uit de volledige grenzen in data/cbs/.
// `npm run data:update` doet dit zelf ook; los draaien is handig als je de tolerantie aanpast.
import { readFile, stat, writeFile } from 'node:fs/promises'
import { SITE, VOLLEDIG, bestandsnaam, vereenvoudig } from './lib/grenzen.mjs'

for (const laag of ['buurten', 'wijken']) {
  const bron = new URL(bestandsnaam(laag), VOLLEDIG)
  const doel = new URL(bestandsnaam(laag), SITE)
  const collectie = await vereenvoudig(JSON.parse(await readFile(bron, 'utf8')))
  await writeFile(doel, JSON.stringify(collectie))
  const [voor, na] = [(await stat(bron)).size, (await stat(doel)).size]
  console.log(`${laag}: ${(voor / 1e6).toFixed(1)} MB → ${(na / 1e6).toFixed(1)} MB (${Math.round((1 - na / voor) * 100)}% kleiner)`)
}
