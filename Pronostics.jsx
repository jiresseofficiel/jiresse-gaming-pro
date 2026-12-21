import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from './AuthContext.jsx'
import { supabase, supabaseReady } from './supabase.js'

const COMPS = { PL: 'Premier League', PD: 'La Liga', SA: 'Serie A', BL1: 'Bundesliga', FL1: 'Ligue 1' }
const STATUS = { pending: 'En attente', won: 'Réussi', lost: 'Raté', void: 'Annulé' }
const ERRORS = {
  no_key: 'Données sportives indisponibles pour le moment.',
  rate_limit: 'Trop de requêtes. Réessaie dans une minute.',
  network: 'Connexion impossible. Réessaie plus tard.',
}
const input =
  'w-full rounded-xl border border-electric/30 bg-night px-3 py-2.5 text-white placeholder-mist/60 outline-none focus:border-glow'
const pill = (on) =>
  `whitespace-nowrap rounded-full border px-3 py-1.5 text-sm transition ${
    on ? 'border-electric bg-electric text-white' : 'border-electric/30 text-mist'
  }`
const fmt = (d) => new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
const cut = (s) => String(s || '').slice(0, 60)
const pickLabel = (p) => (p.pick === 'H' ? `Victoire ${p.home_team}` : p.pick === 'A' ? `Victoire ${p.away_team}` : 'Match nul')

function PredRow({ p, showUser }) {
  const color = p.status === 'won' ? 'text-glow' : p.status === 'lost' ? 'text-gold' : 'text-mist'
  return (
    <div className="mb-2 rounded-xl bg-night/60 p-3 text-sm">
      <div className="flex items-center justify-between text-[11px] text-mist">
        <span>{showUser ? p.profiles?.username || 'Joueur' : fmt(p.match_date)}</span>
        <span className={color}>{STATUS[p.status] || p.status}{p.points_awarded ? ` · +${p.points_awarded} pts` : ''}</span>
      </div>
      <p className="mt-1 font-medium">{p.home_team} vs {p.away_team}</p>
      <p className="text-glow">
        {pickLabel(p)}
        {p.score_home != null ? ` · score ${p.score_home}-${p.score_away}` : ''}
      </p>
      {p.comment && <p className="mt-1 text-mist">« {p.comment} »</p>}
    </div>
  )
}

function Form({ match, comp, existing, onSaved }) {
  const { user } = useAuth()
  const [pick, setPick] = useState(existing?.pick || '')
  const [sh, setSh] = useState(existing?.score_home ?? '')
  const [sa, setSa] = useState(existing?.score_away ?? '')
  const [comment, setComment] = useState(existing?.comment || '')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)

  if (!user) {
    return (
      <p className="mt-2 text-center text-sm text-gold">
        Connecte-toi pour publier ton pronostic. <Link to="/profil" className="text-glow underline">Connexion</Link>
      </p>
    )
  }

  const submit = async (e) => {
    e.preventDefault()
    setMsg(null)
    if (!pick) return setMsg({ text: 'Choisis un résultat.' })
    let score_home = null
    let score_away = null
    if (sh !== '' || sa !== '') {
      score_home = Number(sh)
      score_away = Number(sa)
      const ok = sh !== '' && sa !== '' && Number.isInteger(score_home) && Number.isInteger(score_away) &&
        score_home >= 0 && score_away >= 0 && score_home <= 20 && score_away <= 20
      if (!ok) return setMsg({ text: 'Score : deux nombres entiers entre 0 et 20.' })
      const implied = score_home > score_away ? 'H' : score_home === score_away ? 'D' : 'A'
      if (implied !== pick) return setMsg({ text: 'Le score proposé ne correspond pas au résultat choisi.' })
    }
    setBusy(true)
    const base = { pick, score_home, score_away, comment: comment.trim() || null }
    const { error } = existing
      ? await supabase.from('member_predictions').update(base).eq('id', existing.id)
      : await supabase.from('member_predictions').insert({
          match_id: match.id,
          competition: comp,
          home_team: cut(match.homeTeam.shortName || match.homeTeam.name),
          away_team: cut(match.awayTeam.shortName || match.awayTeam.name),
          match_date: match.utcDate,
          ...base,
        })
    setBusy(false)
    if (error) {
      const text = error.code === '23505' ? 'Tu as déjà un pronostic sur ce match.'
        : error.code === '42501' ? 'Ce match a commencé : le pronostic est fermé.'
        : 'Impossible de publier ton pronostic. Réessaie.'
      return setMsg({ text })
    }
    setMsg({ ok: true, text: existing ? 'Pronostic mis à jour.' : 'Pronostic publié !' })
    onSaved()
  }

  const remove = async () => {
    setBusy(true)
    const { error } = await supabase.from('member_predictions').delete().eq('id', existing.id)
    setBusy(false)
    if (error) return setMsg({ text: 'Suppression impossible (le match a peut-être commencé).' })
    onSaved()
  }

  const h = match.homeTeam.shortName || match.homeTeam.name
  const a = match.awayTeam.shortName || match.awayTeam.name
  return (
    <form onSubmit={submit} className="mt-2 grid gap-3 rounded-xl border border-electric/20 bg-night/60 p-3 fade-in">
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        {[['H', h], ['D', 'Nul'], ['A', a]].map(([k, label]) => (
          <button type="button" key={k} onClick={() => setPick(k)} className={`${pill(pick === k)} !whitespace-normal !px-1`}>
            {label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input className={input} type="number" min="0" max="20" inputMode="numeric" placeholder="Score dom." value={sh} onChange={(e) => setSh(e.target.value)} />
        <span className="text-mist">-</span>
        <input className={input} type="number" min="0" max="20" inputMode="numeric" placeholder="Score ext." value={sa} onChange={(e) => setSa(e.target.value)} />
      </div>
      <textarea className={input} rows="2" maxLength="280" placeholder="Ton explication (facultatif, 280 caractères)" value={comment} onChange={(e) => setComment(e.target.value)} />
      {msg && <p className={`text-sm ${msg.ok ? 'text-glow' : 'text-gold'}`}>{msg.text}</p>}
      <button className="btn" disabled={busy}>{busy ? 'Patiente…' : existing ? 'Modifier mon pronostic' : 'Publier mon pronostic'}</button>
      {existing && (
        <button type="button" onClick={remove} disabled={busy} className="text-sm text-mist underline">Supprimer mon pronostic</button>
      )}
    </form>
  )
}

function Matchs() {
  const { user } = useAuth()
  const [comp, setComp] = useState('PL')
  const [st, setSt] = useState({ loading: true })
  const [mine, setMine] = useState({})
  const [open, setOpen] = useState(null)

  const loadMine = useCallback(async () => {
    if (!supabase || !user) return setMine({})
    const { data } = await supabase.from('member_predictions').select('*').eq('user_id', user.id).limit(300)
    setMine(Object.fromEntries((data || []).map((p) => [p.match_id, p])))
  }, [user?.id])

  useEffect(() => {
    loadMine()
  }, [loadMine])

  useEffect(() => {
    let off = false
    setSt({ loading: true })
    setOpen(null)
    fetch(`/api/football?competition=${comp}&type=matches`)
      .then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => ({})) }))
      .then(({ ok, d }) => {
        if (off) return
        if (!ok) return setSt({ error: d.error || 'api_error' })
        const now = Date.now()
        const list = (d.matches || []).filter((m) => (m.status === 'SCHEDULED' || m.status === 'TIMED') && new Date(m.utcDate).getTime() > now)
        setSt({ matches: list })
      })
      .catch(() => !off && setSt({ error: 'network' }))
    return () => {
      off = true
    }
  }, [comp])

  return (
    <div className="grid gap-3">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {Object.entries(COMPS).map(([c, n]) => (
          <button key={c} onClick={() => setComp(c)} className={pill(comp === c)}>{n}</button>
        ))}
      </div>
      <section className="card">
        {st.loading && <p className="py-3 text-center text-sm text-mist">Chargement…</p>}
        {st.error && <p className="py-3 text-center text-sm text-gold">{ERRORS[st.error] || 'Données indisponibles pour le moment.'}</p>}
        {st.matches && st.matches.length === 0 && <p className="py-3 text-center text-sm text-mist">Aucun match à venir dans les 7 prochains jours.</p>}
        {st.matches && st.matches.map((m) => {
          const mp = mine[m.id]
          return (
            <div key={m.id} className="mb-2">
              <button onClick={() => setOpen(open === m.id ? null : m.id)} className="w-full rounded-xl bg-night/60 p-3 text-left">
                <div className="text-[11px] text-mist">{fmt(m.utcDate)}</div>
                <div className="mt-1 flex items-center justify-between gap-2 text-sm font-medium">
                  <span className="flex-1 truncate">{m.homeTeam.shortName || m.homeTeam.name}</span>
                  <span className="text-gold">vs</span>
                  <span className="flex-1 truncate text-right">{m.awayTeam.shortName || m.awayTeam.name}</span>
                </div>
                <div className="mt-1 text-[11px] text-glow">
                  {mp ? `Mon pronostic : ${pickLabel(mp)}${mp.score_home != null ? ` (${mp.score_home}-${mp.score_away})` : ''}` : open === m.id ? 'Masquer' : 'Pronostiquer'}
                </div>
              </button>
              {open === m.id && <Form key={`${m.id}-${mp?.id || 'new'}`} match={m} comp={comp} existing={mp} onSaved={loadMine} />}
            </div>
          )
        })}
      </section>
    </div>
  )
}

function Community() {
  const [st, setSt] = useState({ loading: true })
  useEffect(() => {
    supabase
      .from('member_predictions')
      .select('id, home_team, away_team, match_date, pick, score_home, score_away, comment, status, points_awarded, profiles(username)')
      .order('created_at', { ascending: false })
      .limit(30)
      .then(({ data, error }) => setSt(error ? { error: true } : { rows: data || [] }))
  }, [])
  return (
    <section className="card">
      {st.loading && <p className="py-3 text-center text-sm text-mist">Chargement…</p>}
      {st.error && <p className="py-3 text-center text-sm text-gold">Impossible de charger les pronostics.</p>}
      {st.rows && st.rows.length === 0 && <p className="py-3 text-center text-sm text-mist">Aucun pronostic publié pour l'instant. Sois le premier !</p>}
      {st.rows && st.rows.map((p) => <PredRow key={p.id} p={p} showUser />)}
    </section>
  )
}

function History() {
  const { user } = useAuth()
  const [st, setSt] = useState({ loading: true })
  useEffect(() => {
    if (!user) return setSt({ rows: [] })
    supabase
      .from('member_predictions')
      .select('*')
      .eq('user_id', user.id)
      .order('match_date', { ascending: false })
      .limit(100)
      .then(({ data, error }) => setSt(error ? { error: true } : { rows: data || [] }))
  }, [user?.id])
  if (!user) {
    return (
      <p className="card text-center text-sm text-gold">
        Connecte-toi pour voir ton historique. <Link to="/profil" className="text-glow underline">Connexion</Link>
      </p>
    )
  }
  return (
    <section className="card">
      {st.loading && <p className="py-3 text-center text-sm text-mist">Chargement…</p>}
      {st.error && <p className="py-3 text-center text-sm text-gold">Impossible de charger ton historique.</p>}
      {st.rows && st.rows.length === 0 && <p className="py-3 text-center text-sm text-mist">Tu n'as pas encore publié de pronostic.</p>}
      {st.rows && st.rows.map((p) => <PredRow key={p.id} p={p} />)}
    </section>
  )
}

export default function Pronostics() {
  const [tab, setTab] = useState('matchs')
  if (!supabaseReady) {
    return <p className="card text-center text-sm text-gold">Connexion au serveur de comptes non configurée.</p>
  }
  return (
    <div className="grid gap-3">
      <h1 className="text-xl font-bold">Pronostics des membres</h1>
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button onClick={() => setTab('matchs')} className={pill(tab === 'matchs')}>Matchs</button>
        <button onClick={() => setTab('communaute')} className={pill(tab === 'communaute')}>Communauté</button>
        <button onClick={() => setTab('historique')} className={pill(tab === 'historique')}>Mon historique</button>
      </div>
      {tab === 'matchs' && <Matchs />}
      {tab === 'communaute' && <Community />}
      {tab === 'historique' && <History />}
      <p className="text-[11px] text-mist">
        Pronostics gratuits et sans mise d'argent. Les résultats et les points virtuels seront calculés après les matchs.
      </p>
    </div>
  )
}
