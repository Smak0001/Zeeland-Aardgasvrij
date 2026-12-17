// De locatie van de bezoeker. Wordt alleen in de browser gebruikt en nergens naartoe gestuurd.
// Mislukt het, dan heeft de fout een `reden`: 'niet-ondersteund', 'geweigerd' of 'mislukt'.
function locatieFout(reden) {
  return Object.assign(new Error(`Locatie: ${reden}`), { reden })
}

export function bepaalLocatie({ timeout = 10_000, maximumAge = 300_000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(locatieFout('niet-ondersteund'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lon: coords.longitude }),
      (error) => reject(locatieFout(error.code === error.PERMISSION_DENIED ? 'geweigerd' : 'mislukt')),
      { timeout, maximumAge },
    )
  })
}
