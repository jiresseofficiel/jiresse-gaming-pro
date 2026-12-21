import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Trophy, Target, Layers, Zap, Puzzle, Brain, Shield, Eye, Users } from 'lucide-react'
import { useAuth } from './AuthContext.jsx'
import { supabase, supabaseReady } from './supabase.js'
import { QUIZ_FOOTBALL, QUIZ_SPORT, QUIZ_TEAMS, QUIZ_PLAYERS, QUIZ_LOGIC } from './arcadeData.js'

const GAMES = [
  { id: 'quiz_football', title: 'Quiz football', desc: '8 questions sur le football', icon: Trophy },
  { id: 'quiz_sport', title: 'Quiz sportif', desc: 'Basket, tennis, hockey, volley…', icon: Target },
  { id: 'memory', title: 'Jeu de mémoire', desc: 'Retrouve toutes les paires', icon: Layers },
  { id: 'speed', title: 'Jeu de rapidité', desc: 'Touche la cible en 20 secondes', icon: Zap },
  { id: 'puzzle', title: 'Puzzle', desc: 'Remets les tuiles dans l’ordre', icon: Puzzle },
  { id: 'logic', title: 'Jeu de logique', desc: 'Trouve le nombre suivant', icon: Brain },
  { id: 'teams', title: 'Questions sur les équipes', desc: 'Surnoms et stades', icon: Shield },
  { id: 'logos', title: 'Reconnaissance des logos', desc: 'Retrouve le club à partir de son écusson', icon: Eye },
  { id: 'players', title: 'Deviner les joueurs', desc: 'Des indices, un joueur à trouver', icon: Users },
]

const POOLS = {
  quiz_football: QUIZ_FOOTBALL,
  quiz_sport: QUIZ_SPORT,
  logic: QUIZ_LOGIC,
  teams: QUIZ_TEAMS,
  players: QUIZ_PLAYERS,
}

const COMPS = { PL: 'Premier League', PD: 'La Liga', SA: 'Serie A', BL1: 'Bundesliga', FL1: 'Ligue 1' }
const API_ERRORS = {
  no_key: 'Données sportives indisponibles pour le moment.',
  rate_limit: 'Trop de requêtes. Réessaie dans une minute.',
  network: 'Connexion impossible. Réessaie plus tard.',
}

const pill = (on) =>
  `whitespace-nowrap rounded-full border px-3 py-1.5 text-sm transition ${
    on ? 'border-electric bg-electric text-white' : 'border-electric/30 text-mist'
  }`

const shuffle = (arr) => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/* ---------- Quiz générique (football, sport, logique, équipes, joueurs, logos) ---------- */
function Quiz({ pool, count = 8, onFinish }) {
  const qs = useMemo(
    () =>
      shuffle(pool)
        .slice(0, count)
        .map((q) => ({ ...q, opts: shuffle(q.o.map((t, i) => ({ t, ok: i === q.a }))) })),
    [pool, count],
  )
  const [i, setI] = useState(0)
  const [score, setScore] = useState(0)
  const [picked, setPicked] = useState(null)
  const q = qs[i]

  const pick = (k) => {
    if (picked !== null) return
    setPicked(k)
    if (q.opts[k].ok) setScore((s) => s + 1)
  }
  const next = () => {
    if (i + 1 >= qs.length) onFinish(score, qs.length)
    else {
      setI(i + 1)
      setPicked(null)
    }
  }

  const style = (k) => {
    const base = 'w-full rounded-xl border px-3 py-3 text-left text-sm transition '
    if (picked === null) return base + 'border-electric/30 bg-night/60 text-white active:bg-electric/20'
    if (q.opts[k].ok) return base + 'border-glow bg-glow/10 text-glow'
    if (k === picked) return base + 'border-gold bg-gold/10 text-gold'
    return base + 'border-electric/10 bg-night/40 text-mist/60'
  }

  return (
    <div className="card grid gap-3 fade-in">
      <div className="flex justify-between text-xs text-mist">
        <span>Question {i + 1}/{qs.length}</span>
        <span className="text-gold">Score : {score}</span>
      </div>
      {q.img && (
        <img
          src={q.img}
          alt="Écusson à reconnaître"
          className="mx-auto h-28 w-28 object-contain"
          referrerPolicy="no-referrer"
        />
      )}
      {q.q && <p className="font-medium">{q.q}</p>}
      {q.clues && (
        <ul className="grid gap-1 text-sm">
          {q.clues.map((c) => (
            <li key={c} className="rounded-lg bg-night/60 px-3 py-2">{c}</li>
          ))}
          <li className="text-xs text-mist">Qui suis-je ?</li>
        </ul>
      )}
      {q.img && <p className="text-center text-sm">De quel club s’agit-il ?</p>}
      <div className="grid gap-2">
        {q.opts.map((o, k) => (
          <button key={o.t} onClick={() => pick(k)} className={style(k)}>
            {o.t}
          </button>
        ))}
      </div>
      {picked !== null && (
        <button className="btn" onClick={next}>
          {i + 1 >= qs.length ? 'Voir mon résultat' : 'Question suivante'}
        </button>
      )}
    </div>
  )
}

/* ---------- Mémoire ---------- */
const ICONS = ['⚽', '🏀', '🎾', '🏒', '🏐', '🏆', '🥇', '🎯']

function Memory({ onFinish }) {
  const [cards] = useState(() => shuffle([...ICONS, ...ICONS].map((s, id) => ({ id, s }))))
  const [open, setOpen] = useState([])
  const [done, setDone] = useState([])
  const [moves, setMoves] = useState(0)
  const lock = useRef(false)
  const timers = useRef([])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const flip = (id) => {
    if (lock.current || open.includes(id) || done.includes(id)) return
    const o = [...open, id]
    setOpen(o)
    if (o.length < 2) return
    lock.current = true
    const m = moves + 1
    setMoves(m)
    const [a, b] = o.map((x) => cards.find((c) => c.id === x))
    if (a.s === b.s) {
      const nd = [...done, ...o]
      setDone(nd)
      setOpen([])
      lock.current = false
      if (nd.length === cards.length) {
        timers.current.push(setTimeout(() => onFinish(Math.max(0, 100 - Math.max(0, m - 8) * 6), 100), 600))
      }
    } else {
      timers.current.push(
        setTimeout(() => {
          setOpen([])
          lock.current = false
        }, 700),
      )
    }
  }

  return (
    <div className="card grid gap-3 fade-in">
      <div className="flex justify-between text-xs text-mist">
        <span>Coups : {moves}</span>
        <span className="text-gold">Paires : {done.length / 2}/{ICONS.length}</span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {cards.map((c) => {
          const shown = open.includes(c.id) || done.includes(c.id)
          return (
            <button
              key={c.id}
              onClick={() => flip(c.id)}
              aria-label={shown ? c.s : 'Carte cachée'}
              className={`flex aspect-square items-center justify-center rounded-xl border text-2xl transition ${
                done.includes(c.id)
                  ? 'border-glow bg-glow/10'
                  : shown
                    ? 'border-electric bg-night'
                    : 'border-electric/30 bg-electric/20'
              }`}
            >
              {shown ? c.s : ''}
            </button>
          )
        })}
      </div>
      <p className="text-center text-xs text-mist">Moins tu fais de coups, plus tu marques de points.</p>
    </div>
  )
}

/* ---------- Rapidité ---------- */
const SPEED_MAX = 25

function Speed({ onFinish }) {
  const [started, setStarted] = useState(false)
  const [left, setLeft] = useState(20)
  const [hits, setHits] = useState(0)
  const [cell, setCell] = useState(4)
  const hitsRef = useRef(0)
  const finished = useRef(false)

  const move = useCallback(
    () =>
      setCell((c) => {
        let n
        do n = Math.floor(Math.random() * 9)
        while (n === c)
        return n
      }),
    [],
  )

  useEffect(() => {
    if (!started) return
    const tick = setInterval(() => setLeft((x) => x - 1), 1000)
    const mv = setInterval(move, 1100)
    return () => {
      clearInterval(tick)
      clearInterval(mv)
    }
  }, [started, move])

  useEffect(() => {
    if (started && left <= 0 && !finished.current) {
      finished.current = true
      onFinish(Math.min(hitsRef.current, SPEED_MAX), SPEED_MAX)
    }
  }, [left, started, onFinish])

  const tap = (i) => {
    if (i !== cell || left <= 0) return
    hitsRef.current += 1
    setHits((h) => h + 1)
    move()
  }

  if (!started) {
    return (
      <div className="card grid gap-3 text-center fade-in">
        <p className="text-sm">Touche la cible bleue le plus vite possible pendant 20 secondes.</p>
        <button className="btn" onClick={() => setStarted(true)}>Commencer</button>
      </div>
    )
  }
  return (
    <div className="card grid gap-3 fade-in">
      <div className="flex justify-between text-xs text-mist">
        <span>Temps : {Math.max(0, left)} s</span>
        <span className="text-gold">Touches : {hits}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: 9 }, (_, i) => (
          <button
            key={i}
            onClick={() => tap(i)}
            aria-label={i === cell ? 'Cible' : 'Case vide'}
            className={`aspect-square rounded-xl border transition ${
              i === cell ? 'border-glow bg-electric shadow-[0_0_16px_#21B8FF]' : 'border-electric/20 bg-night/60'
            }`}
          />
        ))}
      </div>
    </div>
  )
}

/* ---------- Puzzle (taquin 3x3) ---------- */
const SOLVED = [1, 2, 3, 4, 5, 6, 7, 8, 0]
const neighbors = (b) => {
  const r = Math.floor(b / 3)
  const c = b % 3
  const n = []
  if (r > 0) n.push(b - 3)
  if (r < 2) n.push(b + 3)
  if (c > 0) n.push(b - 1)
  if (c < 2) n.push(b + 1)
  return n
}
// Mélange en jouant de vrais coups depuis la position résolue : la grille est toujours solvable.
const makePuzzle = () => {
  let t
  do {
    t = [...SOLVED]
    let blank = 8
    let prev = -1
    for (let i = 0; i < 80; i++) {
      const opts = neighbors(blank).filter((x) => x !== prev)
      const m = opts[Math.floor(Math.random() * opts.length)]
      ;[t[blank], t[m]] = [t[m], t[blank]]
      prev = blank
      blank = m
    }
  } while (t.every((v, i) => v === SOLVED[i]))
  return t
}

function PuzzleGame({ onFinish }) {
  const [tiles, setTiles] = useState(makePuzzle)
  const [moves, setMoves] = useState(0)

  const tap = (i) => {
    const b = tiles.indexOf(0)
    if (!neighbors(b).includes(i)) return
    const t = [...tiles]
    ;[t[b], t[i]] = [t[i], t[b]]
    const m = moves + 1
    setTiles(t)
    setMoves(m)
    if (t.every((v, k) => v === SOLVED[k])) {
      setTimeout(() => onFinish(Math.max(10, 100 - Math.max(0, m - 30) * 2), 100), 500)
    }
  }

  return (
    <div className="card grid gap-3 fade-in">
      <div className="flex justify-between text-xs text-mist">
        <span>Coups : {moves}</span>
        <span className="text-gold">Objectif : 1 à 8, case vide en bas à droite</span>
      </div>
      <div className="mx-auto grid w-full max-w-xs grid-cols-3 gap-2">
        {tiles.map((v, i) => (
          <button
            key={v}
            onClick={() => tap(i)}
            disabled={v === 0}
            className={`aspect-square rounded-xl border text-2xl font-bold ${
              v === 0 ? 'border-transparent bg-transparent' : 'border-electric bg-night text-white active:bg-electric/30'
            }`}
          >
            {v || ''}
          </button>
        ))}
      </div>
    </div>
  )
}

/* ---------- Logos (écussons réels via l'API football-data) ---------- */
function Logos({ onFinish }) {
  const [comp, setComp] = useState(null)
  const [st, setSt] = useState(null)

  useEffect(() => {
    if (!comp) return
    let off = false
    setSt({ loading: true })
    fetch(`/api/football?competition=${comp}&type=standings`)
      .then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => ({})) }))
      .then(({ ok, d }) => {
        if (off) return
        if (!ok) return setSt({ error: d.error || 'api_error' })
        const teams = (d.standings?.[0]?.table || []).map((r) => r.team).filter((t) => t?.crest && (t.shortName || t.name))
        if (teams.length < 8) return setSt({ error: 'api_error' })
        const names = teams.map((t) => t.shortName || t.name)
        const qs = shuffle(teams)
          .slice(0, 8)
          .map((t) => {
            const name = t.shortName || t.name
            const others = shuffle(names.filter((n) => n !== name)).slice(0, 3)
            return { img: t.crest, o: [name, ...others], a: 0 }
          })
        setSt({ qs })
      })
      .catch(() => !off && setSt({ error: 'network' }))
    return () => {
      off = true
    }
  }, [comp])

  if (st?.qs) return <Quiz pool={st.qs} count={8} onFinish={onFinish} />
  return (
    <div className="card grid gap-3 fade-in">
      <p className="text-sm">Choisis un championnat : tu devras reconnaître 8 clubs à partir de leur écusson.</p>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {Object.entries(COMPS).map(([c, n]) => (
          <button key={c} onClick={() => setComp(c)} className={pill(comp === c)}>{n}</button>
        ))}
      </div>
      {st?.loading && <p className="text-center text-sm text-mist">Chargement…</p>}
      {st?.error && <p className="text-center text-sm text-gold">{API_ERRORS[st.error] || 'Données indisponibles pour le moment.'}</p>}
    </div>
  )
}

/* ---------- Résultat ---------- */
function Result({ game, result, onReplay, onBack }) {
  const ratio = result.score / result.max
  const msg = ratio >= 0.8 ? 'Excellent !' : ratio >= 0.5 ? 'Bien joué !' : 'Continue, tu vas progresser.'
  return (
    <div className="card grid gap-3 text-center fade-in">
      <h2 className="text-lg font-bold">{game.title}</h2>
      <div className="text-4xl font-bold text-gold">{result.score}/{result.max}</div>
      <p className="text-sm text-mist">{msg}</p>
      {result.status === 'saving' && <p className="text-sm text-mist">Enregistrement des points…</p>}
      {result.status === 'saved' && (
        <p className="text-sm text-glow">
          +{result.awarded} point{result.awarded > 1 ? 's' : ''} virtuel{result.awarded > 1 ? 's' : ''}
          {result.capped ? ' (plafond de 200 points par jour atteint)' : ''}
        </p>
      )}
      {result.status === 'guest' && (
        <p className="text-sm text-gold">
          Connecte-toi pour gagner des points. <Link to="/profil" className="text-glow underline">Connexion</Link>
        </p>
      )}
      {result.status === 'error' && <p className="text-sm text-gold">{result.error}</p>}
      <button className="btn" onClick={onReplay}>Rejouer</button>
      <button className="text-sm text-mist underline" onClick={onBack}>Retour aux jeux</button>
    </div>
  )
}

/* ---------- Page Arcade ---------- */
export default function Arcade() {
  const { user, refreshProfile } = useAuth()
  const [game, setGame] = useState(null)
  const [result, setResult] = useState(null)
  const [runId, setRunId] = useState(0)

  const finish = useCallback(
    async (score, max) => {
      if (!user || !supabaseReady) return setResult({ score, max, status: 'guest' })
      setResult({ score, max, status: 'saving' })
      const { data, error } = await supabase.rpc('award_game_points', { p_game: game.id, p_score: score, p_max: max })
      if (error) {
        const text = String(error.message || '').includes('too_fast')
          ? 'Attends quelques secondes entre deux parties du même jeu pour gagner des points.'
          : 'Points non enregistrés. Réessaie plus tard.'
        return setResult({ score, max, status: 'error', error: text })
      }
      setResult({ score, max, status: 'saved', awarded: data?.awarded ?? 0, capped: Boolean(data?.capped) })
      refreshProfile?.()
    },
    [user, game],
  )

  const back = () => {
    setGame(null)
    setResult(null)
  }
  const replay = () => {
    setResult(null)
    setRunId((r) => r + 1)
  }

  const Player = () => {
    if (POOLS[game.id]) return <Quiz key={runId} pool={POOLS[game.id]} count={8} onFinish={finish} />
    if (game.id === 'memory') return <Memory key={runId} onFinish={finish} />
    if (game.id === 'speed') return <Speed key={runId} onFinish={finish} />
    if (game.id === 'puzzle') return <PuzzleGame key={runId} onFinish={finish} />
    return <Logos key={runId} onFinish={finish} />
  }

  if (game) {
    return (
      <div className="grid gap-3">
        <button onClick={back} className="justify-self-start text-sm text-glow">← Retour aux jeux</button>
        <h1 className="text-xl font-bold">{game.title}</h1>
        {result ? <Result game={game} result={result} onReplay={replay} onBack={back} /> : Player()}
      </div>
    )
  }

  return (
    <div className="grid gap-3">
      <h1 className="text-xl font-bold">Arcade</h1>
      <p className="text-sm text-mist">
        Mini-jeux gratuits. Chaque partie rapporte jusqu’à 20 points virtuels (200 par jour au maximum).
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {GAMES.map((g) => {
          const Icon = g.icon
          return (
            <button
              key={g.id}
              onClick={() => {
                setResult(null)
                setRunId((r) => r + 1)
                setGame(g)
              }}
              className="card flex items-center gap-3 text-left transition active:scale-[0.98]"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-electric/40 bg-night text-glow">
                <Icon size={22} />
              </span>
              <span className="min-w-0">
                <span className="block font-bold">{g.title}</span>
                <span className="block text-xs text-mist">{g.desc}</span>
              </span>
            </button>
          )
        })}
      </div>
      {!user && (
        <p className="text-center text-sm text-gold">
          Tu peux jouer sans compte, mais il faut te connecter pour gagner des points.{' '}
          <Link to="/profil" className="text-glow underline">Connexion</Link>
        </p>
      )}
      <p className="text-[11px] text-mist">
        Points virtuels fictifs, gratuits, non convertibles en argent. Aucune mise, aucun dépôt, aucun retrait.
      </p>
    </div>
  )
}
