import { useEffect, useState } from 'react'
import { buildModel, predict } from './predict.js'

const COMPS = { PL: 'Premier League', PD: 'La Liga', SA: 'Serie A', BL1: 'Bundesliga', FL1: 'Ligue 1' }
const ERRORS = {
  no_key: 'Clé API non configurée : aucune prédiction possible.',
  rate_limit: 'Trop de requêtes. Réessaie dans une minute.',
  network: 'Connexion impossible. Réessaie plus tard.',
}
const pill = (on) =>
  `whitespace-nowrap rounded-full border px-3 py-1.5 text-sm transition ${
    on ? 'border-electric bg-electric text-white' : 'border-electric/30 text-mist'
  }`

async function load(comp, type) {
  const r = await fetch(`/.netlify/functions/football?competition=${comp}&type=${type}`)
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.error || 'api_error')
  return d
}

const Bar = ({ label, pct, gold }) => (
  <div className="mb-2">
    <div className="flex justify-between text-sm">
      <span>{label}</span>
      <span className={gold ? 'font-bold text-gold' : 'font-bold'}>{pct} %</span>
    </div>
    <div className="mt-1 h-2 rounded-full bg-night">
      <div className={`h-2 rounded-full ${gold ? 'bg-gold' : 'bg-electric'}`} style={{ width: `${pct}%` }} />
    </div>
  </div>
)
const H3 = ({ children }) => <h3 className="mb-2 text-sm font-bold text-glow">{children}</h3>

function PredCard({ p }) {
  const { h, x, a } = p.p1x2
  const max = Math.max(h, x, a)
  const best = (o) => (o.h >= o.x && o.h >= o.a ? `Victoire ${p.home}` : o.a >= o.x ? `Victoire ${p.away}` : 'Match nul')
  return (
    <div className="mt-2 grid gap-4 rounded-xl border border-electric/20 bg-night/60 p-3 fade-in">
      <section>
        <H3>Résultat (1X2)</H3>
        <Bar label={`Victoire ${p.home}`} pct={h} gold={h === max} />
        <Bar label="Match nul" pct={x} gold={x === max} />
        <Bar label={`Victoire ${p.away}`} pct={a} gold={a === max} />
      </section>
      <section>
        <H3>Double chance</H3>
        <Bar label={`${p.home} ou nul`} pct={p.dc.hx} />
        <Bar label={`${p.away} ou nul`} pct={p.dc.ax} />
        <Bar label={`${p.home} ou ${p.away}`} pct={p.dc.ha} />
      </section>
      <section>
        <H3>Buts</H3>
        <Bar label="Plus de 1,5 buts" pct={p.over15} />
        <Bar label="Plus de 2,5 buts" pct={p.over25} />
        <Bar label="Moins de 2,5 buts" pct={p.under25} />
        <Bar label="Les deux équipes marquent" pct={p.btts} />
      </section>
      <section className="text-sm">
        <H3>Mi-temps, final, premier but</H3>
        <p>Mi-temps (estimation) : <b>{best(p.ht)}</b> ({p.ht.h} / {p.ht.x} / {p.ht.a} %)</p>
        <p>Résultat final le plus probable : <b>{best(p.p1x2)}</b></p>
        <p>Premier but : {p.home} {p.first.h} % · {p.away} {p.first.a} % · aucun but {p.first.none} %</p>
        <p>Score exact prévisionnel : <b className="text-gold">{p.bestScore.score}</b></p>
      </section>
      <section>
        <H3>Top 5 des scores exacts (estimations)</H3>
        {p.top5.map((s, i) => (
          <div key={s.score} className="flex justify-between border-t border-electric/10 py-1 text-sm">
            <span>{i + 1}. {s.score}</span>
            <span className="font-bold text-gold">{s.p.toFixed(1)} %</span>
          </div>
        ))}
      </section>
      <section className="text-xs text-mist">
        <H3>Fiabilité de l'analyse</H3>
        <p>Niveau de confiance : <b className="text-white">{p.confidence}</b> · Qualité des données : <b className="text-white">{p.quality}</b> ({p.nMin} matchs minimum par équipe, {p.nGames} matchs dans le championnat)</p>
        <p className="mt-1">Dernier match pris en compte : {p.lastMatch.toLocaleDateString('fr-FR')}</p>
        <ul className="mt-2 list-disc pl-4">
          {p.factors.map((f) => <li key={f}>{f}</li>)}
        </ul>
        <p className="mt-2">Méthode : modèle de Poisson, forme récente pondérée, forces à domicile/extérieur. Historique des confrontations, blessures et compositions ne sont pas utilisés (données non disponibles gratuitement).</p>
        <p className="mt-2 text-gold">Ce sont des estimations statistiques, jamais des certitudes.</p>
      </section>
    </div>
  )
}

export default function Predictions() {
  const [comp, setComp] = useState('PL')
  const [st, setSt] = useState({ loading: true })
  const [open, setOpen] = useState(null)

  useEffect(() => {
    let off = false
    setSt({ loading: true })
    setOpen(null)
    Promise.all([load(comp, 'results'), load(comp, 'matches')])
      .then(([res, nxt]) => {
        if (off) return
        const upcoming = (nxt.matches || []).filter((m) => m.status === 'SCHEDULED' || m.status === 'TIMED')
        setSt({ model: buildModel(res.matches), upcoming, at: new Date() })
      })
      .catch((e) => !off && setSt({ error: e.message }))
    return () => { off = true }
  }, [comp])

  return (
    <div className="grid gap-3">
      <h1 className="text-xl font-bold">Prédictions IA</h1>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {Object.entries(COMPS).map(([c, n]) => (
          <button key={c} onClick={() => setComp(c)} className={pill(comp === c)}>{n}</button>
        ))}
      </div>
      <section className="card">
        {st.loading && <p className="py-3 text-center text-sm text-mist">Analyse en cours…</p>}
        {st.error && <p className="py-3 text-center text-sm text-gold">{ERRORS[st.error] || 'Données indisponibles pour le moment.'}</p>}
        {st.upcoming && !st.model && <p className="py-3 text-center text-sm text-gold">Pas assez de matchs joués pour une estimation fiable.</p>}
        {st.upcoming && st.model && st.upcoming.length === 0 && <p className="py-3 text-center text-sm text-mist">Aucun match à venir dans les 7 prochains jours.</p>}
        {st.upcoming && st.model && st.upcoming.map((m) => {
          const p = open === m.id ? predict(st.model, m.homeTeam.id, m.awayTeam.id) : null
          return (
            <div key={m.id} className="mb-2">
              <button onClick={() => setOpen(open === m.id ? null : m.id)} className="w-full rounded-xl bg-night/60 p-3 text-left">
                <div className="text-[11px] text-mist">{new Date(m.utcDate).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</div>
                <div className="mt-1 flex items-center justify-between gap-2 text-sm font-medium">
                  <span className="flex-1 truncate">{m.homeTeam.shortName || m.homeTeam.name}</span>
                  <span className="text-gold">vs</span>
                  <span className="flex-1 truncate text-right">{m.awayTeam.shortName || m.awayTeam.name}</span>
                </div>
                <div className="mt-1 text-[11px] text-glow">{open === m.id ? 'Masquer' : 'Voir la prédiction'}</div>
              </button>
              {open === m.id && (p ? <PredCard p={p} /> : <p className="mt-2 text-center text-sm text-gold">Données insuffisantes pour ces équipes.</p>)}
            </div>
          )
        })}
        {st.at && <p className="mt-2 text-[11px] text-mist">Source : football-data.org. Mis à jour : {st.at.toLocaleTimeString('fr-FR')}</p>}
      </section>
    </div>
  )
                                                                                    }
