// Fonction serveur Cloudflare Pages : garde la clé API secrète (jamais dans le code public)
const BASE = 'https://api.football-data.org/v4'
const ALLOWED = ['PL', 'PD', 'SA', 'BL1', 'FL1', 'CL', 'DED', 'PPL', 'ELC', 'EC', 'WC']
const HEADERS = { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' }

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: HEADERS })
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10)

export async function onRequestGet({ request, env }) {
  const key = env.FOOTBALL_DATA_API_KEY
  if (!key) return json(503, { error: 'no_key' })

  const params = new URL(request.url).searchParams
  const competition = params.get('competition') || 'PL'
  const type = params.get('type') || 'matches'
  if (!ALLOWED.includes(competition) || !['matches', 'standings', 'results'].includes(type)) {
    return json(400, { error: 'bad_request' })
  }

  let path = `${competition}/${type}`
  if (type === 'matches') path += `?dateFrom=${day(-3)}&dateTo=${day(7)}`
  if (type === 'results') path = `${competition}/matches?status=FINISHED`

  try {
    const res = await fetch(`${BASE}/competitions/${path}`, { headers: { 'X-Auth-Token': key } })
    if (!res.ok) return json(res.status, { error: res.status === 429 ? 'rate_limit' : 'api_error' })
    // On renvoie le flux tel quel (sans le relire) pour rester dans la limite de temps du plan gratuit
    return new Response(res.body, { status: 200, headers: HEADERS })
  } catch (e) {
    return json(502, { error: 'network' })
  }
}
