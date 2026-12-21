// Worker Cloudflare : sert le site (dossier dist), la fonction /api/football (clé API secrète)
// et résout automatiquement les pronostics après les matchs (tâche planifiée).
const BASE = 'https://api.football-data.org/v4'
const ALLOWED = ['PL', 'PD', 'SA', 'BL1', 'FL1', 'CL', 'DED', 'PPL', 'ELC', 'EC', 'WC']
const HEADERS = { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=300' }
const POINTS = { result: 10, exact: 30 } // points virtuels : bon résultat / score exact

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: HEADERS })
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10)

async function football(request, env) {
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
    // Flux renvoyé tel quel (sans le relire) pour rester dans la limite de temps du plan gratuit
    return new Response(res.body, { status: 200, headers: HEADERS })
  } catch (e) {
    return json(502, { error: 'network' })
  }
}

// ---------- Résolution des pronostics ----------
const outcome = (h, a) => (h > a ? 'H' : h === a ? 'D' : 'A')

// Retourne { status, points } ou null si le match n'est pas encore terminé
function grade(pred, match) {
  if (match.status === 'CANCELLED') return { status: 'void', points: 0 }
  if (match.status !== 'FINISHED') return null
  const h = match.score?.fullTime?.home
  const a = match.score?.fullTime?.away
  if (h == null || a == null) return null
  // Anti-triche : un pronostic publié après le vrai coup d'envoi est annulé
  if (new Date(pred.created_at).getTime() >= new Date(match.utcDate).getTime()) return { status: 'void', points: 0 }
  if (pred.score_home != null && pred.score_home === h && pred.score_away === a) {
    return { status: 'won', points: POINTS.exact }
  }
  if (pred.pick === outcome(h, a)) return { status: 'won', points: POINTS.result }
  return { status: 'lost', points: 0 }
}

async function resolveAll(env) {
  const sb = (path, init = {}) =>
    fetch(`${env.SUPABASE_URL}/rest/v1/${path}`, {
      ...init,
      headers: { apikey: env.SUPABASE_SERVICE_KEY, 'Content-Type': 'application/json' },
    })

  const cutoff = encodeURIComponent(new Date(Date.now() - 2 * 3600 * 1000).toISOString())
  const r = await sb(
    `member_predictions?select=id,match_id,pick,score_home,score_away,created_at,match_date&status=eq.pending&match_date=lt.${cutoff}&order=match_date.asc&limit=100`
  )
  if (!r.ok) throw new Error(`lecture des pronostics : HTTP ${r.status}`)
  const preds = await r.json()
  if (!preds.length) return { checked: 0, resolved: 0 }

  const ids = [...new Set(preds.map((p) => p.match_id))].slice(0, 20)
  const m = await fetch(`${BASE}/matches?ids=${ids.join(',')}`, { headers: { 'X-Auth-Token': env.FOOTBALL_DATA_API_KEY } })
  if (!m.ok) throw new Error(`football-data : HTTP ${m.status}`)
  const byId = new Map(((await m.json()).matches || []).map((x) => [x.id, x]))

  let resolved = 0
  for (const p of preds) {
    if (!ids.includes(p.match_id)) continue // sera traité à la prochaine exécution
    let g = byId.has(p.match_id) ? grade(p, byId.get(p.match_id)) : null
    // Match jamais terminé ou introuvable 14 jours après la date prévue : pronostic annulé
    if (!g && Date.now() - new Date(p.match_date).getTime() > 14 * 86400 * 1000) g = { status: 'void', points: 0 }
    if (!g) continue
    const res = await sb('rpc/resolve_prediction', {
      method: 'POST',
      body: JSON.stringify({ p_id: p.id, p_status: g.status, p_points: g.points }),
    })
    if (res.ok) resolved++
  }
  return { checked: preds.length, resolved }
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/football') {
      return request.method === 'GET' ? football(request, env) : json(405, { error: 'method_not_allowed' })
    }
    return env.ASSETS.fetch(request)
  },

  async scheduled(event, env, ctx) {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY || !env.FOOTBALL_DATA_API_KEY) {
      console.log('Résolution ignorée : configuration incomplète')
      return
    }
    ctx.waitUntil(
      resolveAll(env)
        .then((r) => console.log('Résolution des pronostics', JSON.stringify(r)))
        .catch((e) => console.error('Résolution échouée', String(e && e.message ? e.message : e)))
    )
  },
}
