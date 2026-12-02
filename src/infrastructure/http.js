// JSON ophalen met een time-out, en eventueel af te breken met een AbortSignal.
export async function fetchJson(url, { signal, timeout = 30_000 } = {}) {
  const signals = [AbortSignal.timeout(timeout)]
  if (signal) signals.push(signal)
  const response = await fetch(url, { signal: AbortSignal.any(signals) })
  if (!response.ok) throw new Error(`${url}: ${response.status}`)
  return response.json()
}
