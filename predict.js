// Moteur statistique explicable : modèle de Poisson (forces offensives/défensives
// domicile/extérieur, pondérées par la fraîcheur des matchs). Estimations, jamais des certitudes.
const MAX_GOALS = 10
const HALF_LIFE_DAYS = 90 // un match vieux de 90 jours pèse moitié moins
const PRIOR = 3 // ramène les petites séries vers la moyenne du championnat
const HT_SHARE = 0.45 // hypothèse : ~45 % des buts en 1re mi-temps
const MIN_LEAGUE_GAMES = 30

const pois = (k, lam) => {
  let p = Math.exp(-lam)
  for (let i = 1; i <= k; i++) p *= lam / i
  return p
}
const dist = (lam) => {
  const d = Array.from({ length: MAX_GOALS + 1 }, (_, k) => pois(k, lam))
  const s = d.reduce((a, b) => a + b, 0)
  return d.map((x) => x / s)
}
const matrix = (lh, la) => {
  const dh = dist(lh)
  const da = dist(la)
  return dh.map((ph) => da.map((pa) => ph * pa))
}
const outcome = (M) => {
  let h = 0, x = 0, a = 0
  M.forEach((row, i) => row.forEach((p, j) => (i > j ? (h += p) : i === j ? (x += p) : (a += p))))
  return [h, x, a]
}
// Arrondit en entiers dont la somme fait exactement 100 (méthode du plus grand reste)
export const roundTo100 = (values) => {
  const total = values.reduce((a, b) => a + b, 0)
  const v = values.map((x) => (x / total) * 100)
  const out = v.map(Math.floor)
  let rem = 100 - out.reduce((a, b) => a + b, 0)
  v.map((x, i) => [x - out[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => {
    if (rem > 0) { out[i]++; rem-- }
  })
  return out
}

export function buildModel(finished, now = new Date()) {
  const games = (finished || []).filter(
    (m) => m.status === 'FINISHED' && m.score?.fullTime?.home != null && m.score?.fullTime?.away != null
  )
  if (games.length < MIN_LEAGUE_GAMES) return null
  const teams = {}
  const T = (t) => (teams[t.id] ||= { id: t.id, name: t.shortName || t.name, hw: 0, hs: 0, hc: 0, aw: 0, as: 0, ac: 0, n: 0, recent: [] })
  let sw = 0, sh = 0, sa = 0, last = 0
  for (const m of games) {
    const d = new Date(m.utcDate)
    const wt = Math.pow(0.5, Math.max(0, (now - d) / 86400000) / HALF_LIFE_DAYS)
    const hg = m.score.fullTime.home
    const ag = m.score.fullTime.away
    sw += wt; sh += wt * hg; sa += wt * ag
    last = Math.max(last, d.getTime())
    const H = T(m.homeTeam), A = T(m.awayTeam)
    H.hw += wt; H.hs += wt * hg; H.hc += wt * ag; H.n++
    A.aw += wt; A.as += wt * ag; A.ac += wt * hg; A.n++
    H.recent.push({ d: d.getTime(), r: hg > ag ? 'V' : hg === ag ? 'N' : 'D' })
    A.recent.push({ d: d.getTime(), r: ag > hg ? 'V' : ag === hg ? 'N' : 'D' })
  }
  const muH = sh / sw, muA = sa / sw
  if (!(muH > 0) || !(muA > 0)) return null
  Object.values(teams).forEach((t) => (t.recent = t.recent.sort((a, b) => b.d - a.d).slice(0, 5).map((x) => x.r)))
  return { muH, muA, teams, nGames: games.length, lastMatch: new Date(last) }
}

const ratio = (sum, wsum, mu) => (sum / mu + PRIOR) / (wsum + PRIOR)
const avg = (sum, wsum) => (wsum > 0 ? sum / wsum : 0)
const clamp = (x) => Math.min(4.5, Math.max(0.15, x))

export function predict(model, homeId, awayId) {
  if (!model) return null
  const H = model.teams[homeId], A = model.teams[awayId]
  if (!H || !A) return null
  const { muH, muA } = model

  const lh = clamp(muH * ratio(H.hs, H.hw, muH) * ratio(A.ac, A.aw, muH))
  const la = clamp(muA * ratio(A.as, A.aw, muA) * ratio(H.hc, H.hw, muA))

  const M = matrix(lh, la)
  const [h, x, a] = roundTo100(outcome(M))
  const mkt = (f) => { let s = 0; M.forEach((row, i) => row.forEach((p, j) => f(i, j) && (s += p))); return s }
  const over15 = Math.round(mkt((i, j) => i + j >= 2) * 100)
  const over25 = Math.round(mkt((i, j) => i + j >= 3) * 100)
  const btts = Math.round(mkt((i, j) => i > 0 && j > 0) * 100)

  const scores = []
  M.forEach((row, i) => row.forEach((p, j) => scores.push({ score: `${i}-${j}`, p: p * 100 })))
  const top5 = scores.sort((u, v) => v.p - u.p).slice(0, 5)

  const [hh, hx, ha] = roundTo100(outcome(matrix(lh * HT_SHARE, la * HT_SHARE)))
  const p00 = M[0][0]
  const firstHome = Math.round((lh / (lh + la)) * (1 - p00) * 100)
  const firstAway = Math.round((la / (lh + la)) * (1 - p00) * 100)

  const nMin = Math.min(H.n, A.n)
  const quality = nMin >= 12 ? 'Bonne' : nMin >= 6 ? 'Moyenne' : 'Faible'
  const top = Math.max(h, x, a)
  const confidence = quality === 'Bonne' && top >= 55 ? 'Élevé' : quality !== 'Faible' && top >= 45 ? 'Moyen' : 'Faible'
  const f1 = (n) => n.toFixed(1)

  return {
    home: H.name, away: A.name,
    p1x2: { h, x, a },
    dc: { hx: h + x, ax: a + x, ha: h + a },
    over15, over25, under25: 100 - over25, btts,
    ht: { h: hh, x: hx, a: ha },
    first: { h: firstHome, a: firstAway, none: 100 - firstHome - firstAway },
    top5, bestScore: top5[0],
    xg: { h: lh, a: la },
    quality, confidence, nMin,
    factors: [
      `${H.name} à domicile : ${f1(avg(H.hs, H.hw))} buts marqués / ${f1(avg(H.hc, H.hw))} encaissés par match (moyenne du championnat : ${f1(muH)} / ${f1(muA)}).`,
      `${A.name} à l'extérieur : ${f1(avg(A.as, A.aw))} buts marqués / ${f1(avg(A.ac, A.aw))} encaissés par match.`,
      `Forme récente (du plus récent) — ${H.name} : ${H.recent.join(' ') || '—'} ; ${A.name} : ${A.recent.join(' ') || '—'}.`,
      `Buts attendus par le modèle : ${f1(lh)} - ${f1(la)}.`,
    ],
    lastMatch: model.lastMatch, nGames: model.nGames,
  }
    }
