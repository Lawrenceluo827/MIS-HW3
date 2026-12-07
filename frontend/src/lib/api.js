/**
 * In development Vite proxies /api to the backend, and in containers nginx does
 * the same, so the browser always talks to the same origin. VITE_API_BASE_URL
 * stays available for pointing the bundle at an external API instead.
 */
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? ''

async function getJson(path, signal) {
  const response = await fetch(`${BASE_URL}${path}`, { signal })

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`)
  }

  return response.json()
}

/** Full dashboard payload: KPIs, monthly series, products, demographics. */
export function fetchDashboard(signal) {
  return getJson('/api/dashboard', signal)
}

/** Latest orders, read straight from PostgreSQL through the API. */
export function fetchRecentOrders(signal, limit = 6) {
  return getJson(`/api/orders?limit=${limit}`, signal)
}
