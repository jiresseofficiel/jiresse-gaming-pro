import { useState } from 'react'
import { useAuth } from './AuthContext.jsx'
import { BADGES, badgeFor, useLeaderboard } from './gamify.js'

const TABS = [
  ['all', 'Général'],
  ['week', 'Hebdomadaire'],
  ['month', 'Mensuel'],
]
const pill = (on) =>
  `whitespace-nowrap rounded-full border px-3 py-1.5 text-sm transition ${
    on ? 'border-electric bg-electric text-white' : 'border-electric/30 text-mist'
  }`

export default function Classement() {
  const { profile } = useAuth()
  const [period, setPeriod] = useState('all')
  const st = useLeaderboard(period, 50)

  return (
    <div className="grid gap-3">
      <h1 className="text-xl font-bold">Classement</h1>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map(([k, label]) => (
          <button key={k} onClick={() => setPeriod(k)} className={pill(period === k)}>{label}</button>
        ))}
      </div>

      <section className="card">
        {st.loading && <p className="py-3 text-center text-sm text-mist">Chargement…</p>}
        {st.error && <p className="py-3 text-center text-sm text-gold">Impossible de charger le classement.</p>}
        {st.rows && st.rows.length === 0 && <p className="py-3 text-center text-sm text-mist">Aucun joueur pour l'instant.</p>}
        {st.rows && st.rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-[11px] text-mist">
                <tr>
                  <th className="py-1 text-left">#</th>
                  <th className="text-left">Joueur</th>
                  <th className="text-gold">Pts</th>
                  <th>Pronos ✓</th>
                </tr>
              </thead>
              <tbody>
                {st.rows.map((r) => {
                  const me = profile && r.username === profile.username
                  return (
                    <tr key={r.username} className={`border-t border-electric/10 text-center ${me ? 'bg-electric/10' : ''}`}>
                      <td className="py-2 text-left font-bold text-gold">{r.place}</td>
                      <td className="text-left">
                        <div className="flex items-center gap-2">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-gold bg-night text-xs font-bold text-gold">
                            {r.username[0].toUpperCase()}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{r.username}{me ? ' (toi)' : ''}</span>
                            {period === 'all' && <span className="block text-[10px] text-mist">{badgeFor(r.points).name}</span>}
                          </span>
                        </div>
                      </td>
                      <td className="font-bold text-gold">{r.points}</td>
                      <td>{r.predictions_won}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-[11px] text-mist">
          Points virtuels, fictifs et non convertibles en argent. Semaine et mois : points gagnés sur la période (en heure UTC).
          Les parties gagnées s'ajouteront avec l'arcade.
        </p>
      </section>

      <section className="card">
        <h2 className="mb-2 font-bold">Badges</h2>
        <div className="grid grid-cols-5 gap-1 text-center text-[11px]">
          {[...BADGES].reverse().map((b) => (
            <div key={b.name} className="rounded-lg bg-night/60 p-2">
              <div className="font-bold text-gold">{b.name}</div>
              <div className="text-mist">{b.min}+</div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-mist">Le badge dépend du total de points virtuels.</p>
      </section>
    </div>
  )
}
