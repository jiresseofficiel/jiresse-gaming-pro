const BASE = 'https://api.football-data.org/v4'
const ALLOWED = ['PL', 'PD', 'SA', 'BL1', 'FL1', 'CL', 'DED', 'PPL', 'ELC', 'EC', 'WC']

const json = (statusCode, body) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=120' },
  body: JSON.stringify(body),
})
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10)

export const handler = async (event) => {
  const key = process.env.FOOTBALL_DATA_API_KEY
  if (!key) return json(503, { error: 'no_key' })

  const { competition = 'PL', type = 'matches' } = event.queryStringParameters || {}
  if (!ALLOWED.includes(competition) || !['matches', 'standings'].includes(type)) {
    return json(400, { error: 'bad_request' })
  }

  const qs = type === 'matches' ? `?dateFrom=${day(-3)}&dateTo=${day(7)}` : ''
  try {
    const res = await fetch(`${BASE}/competitions/${competition}/${type}${qs}`, {
      headers: { 'X-Auth-Token': key },
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return json(res.status, { error: res.status === 429 ? 'rate_limit' : 'api_error' })
    return json(200, data)
  } catch (e) {
    return json(502, { error: 'network' })
  }
}
