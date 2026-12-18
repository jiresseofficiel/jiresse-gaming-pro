import { useEffect, useState } from 'react'

const SPORTS = ['Football', 'Basketball', 'Tennis', 'Hockey', 'Volleyball']
const COMPS = {
  PL: 'Premier League',
  PD: 'La Liga',
  SA: 'Serie A',
  BL1: 'Bundesliga',
  FL1: 'Ligue 1',
  CL: 'Ligue des champions',
}
const STATUS = {
  SCHEDULED: 'À venir',
  TIMED: 'À venir',
  IN_PLAY: 'EN DIRECT',
  PAUSED: 'Mi-temps',
  FINISHED: 'Terminé',
  POSTPONED: 'Reporté',
  CANCELLED: 'Annulé',
}
const ERRORS = {
  no_key: "Clé API non configurée : les données réelles sont indisponibles. Aucun match n'est inventé.",
  rate_limit: 'Trop de requêtes. Réessaie dans une minute.',
  network: 'Connexion impossible. Réessaie plus tard.',
}

const pill = (on) =>
  `whitespace-nowrap rounded-full border px-3 py-1.5 text-sm transition ${
    on ? 'border-electric bg-electric text-white' : 'border-electric/30 text-mist'
  }`

function useFootball(comp, type) {
  const [state, setState] = useState({ loading: true })
  useEffect(() => {
    let off = false
    setState({ loading: true })
    fetch(`/.netlify/functions/football?competition=${comp}&type=${type}`)
      .then(async (r) => ({ ok: r.ok, data: await r.json().catch(() => ({})) }))
      .then((res) => {
        if (!off) setState(res.ok ? { data: res.data, at: new Date() } : { error: res.data.error })
      })
      .catch(() => !off && setState({ error: 'network' }))
    return () => {
      off = true
    }
  }, [comp, type])
  return state
}

function Matches({ matches }) {
  if (!matches.length) return <p className="py-3 text-center text-sm text-mist">Aucun match sur cette période.</p>
  return (
    <div className="grid gap-2">
      {matches.map((m) => {
        const live = m.status === 'IN_PLAY' || m.status === 'PAUSED'
        const done = m.status === 'FINISHED'
        const s = m.score?.fullTime
        return (
          <div key={m.id} className="rounded-xl bg-night/60 p-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-mist">
                {new Date(m.utcDate).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
              </span>
              <span className={live ? 'font-bold text-gold' : 'text-glow'}>{STATUS[m.status] || m.status}</span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 text-sm font-medium">
              <span className="flex-1 truncate">{m.homeTeam.shortName || m.homeTeam.name}</span>
              <span className="min-w-[3.5rem] text-center font-bold text-gold">
                {done || live ? `${s?.home ?? '-'} - ${s?.away ?? '-'}` : 'vs'}
              </span>
              <span className="flex-1 truncate text-right">{m.awayTeam.shortName || m.awayTeam.name}</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Table({ rows }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-[11px] text-mist">
          <tr>
            <th className="py-1 text-left">#</th>
            <th className="text-left">Équipe</th>
            <th>J</th>
            <th>Diff</th>
            <th className="text-gold">Pts</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.team.id} className="border-t border-electric/10 text-center">
              <td className="py-2 text-left">{r.position}</td>
              <td className="text-left">{r.team.shortName || r.team.name}</td>
              <td>{r.playedGames}</td>
              <td>{r.goalDifference}</td>
              <td className="font-bold text-gold">{r.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Football() {
  const [comp, setComp] = useState('PL')
  const [view, setView] = useState('matches')
  const { loading, error, data, at } = useFootball(comp, view)

  return (
    <div className="grid gap-3">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {Object.entries(COMPS).map(([code, name]) => (
          <button key={code} onClick={() => setComp(code)} className={pill(comp === code)}>
            {name}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <button onClick={() => setView('matches')} className={pill(view === 'matches')}>Matchs</button>
        <button onClick={() => setView('standings')} className={pill(view === 'standings')}>Classement</button>
      </div>

      <section className="card">
        {loading && <p className="py-3 text-center text-sm text-mist">Chargement…</p>}
        {error && <p className="py-3 text-center text-sm text-gold">{ERRORS[error] || 'Données indisponibles pour le moment.'}</p>}
        {data && view === 'matches' && <Matches matches={data.matches || []} />}
        {data && view === 'standings' && <Table rows={data.standings?.[0]?.table || []} />}
        {at && (
          <p className="mt-3 text-[11px] text-mist">
            Source : football-data.org (offre gratuite, scores différés). Mis à jour : {at.toLocaleTimeString('fr-FR')}
          </p>
        )}
      </section>
    </div>
  )
}

export default function Sports() {
  const [sport, setSport] = useState('Football')
  return (
    <div className="grid gap-3">
      <h1 className="text-xl font-bold">Sports</h1>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {SPORTS.map((s) => (
          <button key={s} onClick={() => setSport(s)} className={pill(sport === s)}>{s}</button>
        ))}
      </div>
      {sport === 'Football' ? (
        <Football />
      ) : (
        <section className="card text-center text-sm text-mist">
          Aucune source de données gratuite n'est encore connectée pour le {sport.toLowerCase()}.
          Aucun match ni résultat n'est inventé.
        </section>
      )}
    </div>
  )
          }
