import { useEffect, useState } from 'react'
import { useAuth } from './AuthContext.jsx'
import { supabase, supabaseReady } from './supabase.js'
import { badgeFor, nextBadge, useMyStats } from './gamify.js'

const input =
  'w-full rounded-xl border border-electric/30 bg-night px-3 py-2.5 text-white placeholder-mist/60 outline-none focus:border-glow'
const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/

const errorText = (m = '') => {
  if (m.includes('Invalid login credentials')) return 'E-mail ou mot de passe incorrect.'
  if (m.includes('Email not confirmed')) return "Confirme d'abord ton adresse e-mail (vérifie ta boîte de réception)."
  if (m.includes('already registered')) return 'Cette adresse e-mail a déjà un compte. Connecte-toi.'
  if (m.toLowerCase().includes('rate limit')) return 'Trop de tentatives. Réessaie dans quelques minutes.'
  if (m.includes('Password should')) return 'Mot de passe trop faible : 8 caractères minimum.'
  return 'Une erreur est survenue. Réessaie.'
}

const Msg = ({ m }) =>
  m ? <p className={`text-sm ${m.ok ? 'text-glow' : 'text-gold'}`}>{m.text}</p> : null

function AuthForms() {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)

  const switchMode = (m) => {
    setMode(m)
    setMsg(null)
  }

  const submit = async (e) => {
    e.preventDefault()
    setMsg(null)
    setBusy(true)
    try {
      if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/profil`,
        })
        setMsg(error ? { text: errorText(error.message) } : { ok: true, text: "Si cette adresse a un compte, un e-mail t'a été envoyé." })
      } else if (mode === 'signup') {
        const name = username.trim()
        if (!USERNAME_RE.test(name)) return setMsg({ text: 'Pseudo : 3 à 20 caractères (lettres, chiffres, _).' })
        if (password.length < 8) return setMsg({ text: 'Mot de passe : 8 caractères minimum.' })
        const { data: taken } = await supabase.from('profiles').select('id').eq('username', name).maybeSingle()
        if (taken) return setMsg({ text: 'Ce pseudo est déjà pris.' })
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { username: name } },
        })
        if (error) setMsg({ text: errorText(error.message) })
        else if (!data.session) setMsg({ ok: true, text: 'Compte créé ! Vérifie ta boîte mail pour confirmer ton adresse, puis connecte-toi.' })
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) setMsg({ text: errorText(error.message) })
      }
    } finally {
      setBusy(false)
    }
  }

  const title = mode === 'signup' ? 'Créer un compte' : mode === 'forgot' ? 'Mot de passe oublié' : 'Connexion'
  const cta = mode === 'signup' ? "S'inscrire" : mode === 'forgot' ? 'Envoyer le lien' : 'Se connecter'

  return (
    <form onSubmit={submit} className="card grid gap-3">
      <h1 className="text-xl font-bold">{title}</h1>
      {mode === 'signup' && (
        <input className={input} placeholder="Pseudo" value={username} autoComplete="username" onChange={(e) => setUsername(e.target.value)} />
      )}
      <input className={input} type="email" required placeholder="Adresse e-mail" value={email} autoComplete="email" onChange={(e) => setEmail(e.target.value)} />
      {mode !== 'forgot' && (
        <input
          className={input}
          type="password"
          required
          placeholder="Mot de passe"
          value={password}
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          onChange={(e) => setPassword(e.target.value)}
        />
      )}
      <Msg m={msg} />
      <button className="btn" disabled={busy}>{busy ? 'Patiente…' : cta}</button>
      <div className="flex flex-wrap justify-between gap-2 text-sm text-glow">
        {mode !== 'login' && <button type="button" onClick={() => switchMode('login')}>J'ai déjà un compte</button>}
        {mode === 'login' && <button type="button" onClick={() => switchMode('signup')}>Créer un compte</button>}
        {mode === 'login' && <button type="button" onClick={() => switchMode('forgot')}>Mot de passe oublié ?</button>}
      </div>
    </form>
  )
}

function Recovery() {
  const { setRecovery } = useAuth()
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    if (password.length < 8) return setMsg({ text: 'Mot de passe : 8 caractères minimum.' })
    const { error } = await supabase.auth.updateUser({ password })
    if (error) setMsg({ text: errorText(error.message) })
    else setRecovery(false)
  }

  return (
    <form onSubmit={submit} className="card grid gap-3">
      <h1 className="text-xl font-bold">Nouveau mot de passe</h1>
      <input className={input} type="password" required placeholder="Nouveau mot de passe" value={password} autoComplete="new-password" onChange={(e) => setPassword(e.target.value)} />
      <Msg m={msg} />
      <button className="btn">Enregistrer</button>
    </form>
  )
}

function Account() {
  const { user, profile, refreshProfile } = useAuth()
  const [name, setName] = useState('')
  const [msg, setMsg] = useState(null)
  const stats = useMyStats(user.id)
  const pts = profile?.points ?? 0
  const badge = badgeFor(pts)
  const next = nextBadge(pts)

  useEffect(() => {
    if (profile) setName(profile.username)
  }, [profile?.username])

  const saveName = async (e) => {
    e.preventDefault()
    const n = name.trim()
    if (!USERNAME_RE.test(n)) return setMsg({ text: 'Pseudo : 3 à 20 caractères (lettres, chiffres, _).' })
    const { error } = await supabase.from('profiles').update({ username: n }).eq('id', user.id)
    if (error) setMsg({ text: error.code === '23505' ? 'Ce pseudo est déjà pris.' : 'Impossible de modifier le pseudo.' })
    else {
      setMsg({ ok: true, text: 'Pseudo mis à jour.' })
      refreshProfile()
    }
  }

  return (
    <div className="grid gap-4">
      <section className="card">
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-gold bg-night text-xl font-bold text-gold">
            {(profile?.username || user.email || '?')[0].toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="truncate font-bold">{profile?.username || 'Chargement du profil…'}</p>
            <p className="truncate text-xs text-mist">{user.email}</p>
          </div>
        </div>
        <div className="mt-4 rounded-xl bg-night/60 p-3 text-center">
          <div className="text-2xl font-bold text-gold">{profile?.points ?? 0}</div>
          <div className="text-[11px] text-mist">Points virtuels (fictifs, gratuits, non convertibles en argent)</div>
        </div>
        <p className="mt-3 text-center text-sm">
          Badge : <b className="text-gold">{badge.name}</b>
          {next ? <span className="text-mist"> · encore {next.min - pts} pts pour « {next.name} »</span> : null}
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-night/60 p-2"><div className="text-lg font-bold text-gold">{stats ? stats.total : 0}</div><div className="text-[11px] text-mist">Pronostics</div></div>
          <div className="rounded-xl bg-night/60 p-2"><div className="text-lg font-bold text-gold">{stats ? stats.won : 0}</div><div className="text-[11px] text-mist">Réussis</div></div>
          <div className="rounded-xl bg-night/60 p-2"><div className="text-lg font-bold text-gold">{stats && stats.rate != null ? `${stats.rate} %` : '—'}</div><div className="text-[11px] text-mist">Réussite</div></div>
        </div>
      </section>

      <form onSubmit={saveName} className="card grid gap-3">
        <h2 className="font-bold">Modifier mon pseudo</h2>
        <input className={input} value={name} onChange={(e) => setName(e.target.value)} />
        <Msg m={msg} />
        <button className="btn">Enregistrer</button>
      </form>

      <button className="rounded-xl border border-electric/30 py-2.5 text-sm text-mist" onClick={() => supabase.auth.signOut()}>
        Se déconnecter
      </button>
    </div>
  )
}

export default function Profile() {
  const { user, loading, recovery } = useAuth()
  if (!supabaseReady) {
    return <p className="card text-center text-sm text-gold">Connexion au serveur de comptes non configurée.</p>
  }
  if (loading) return <p className="py-6 text-center text-sm text-mist">Chargement…</p>
  if (recovery) return <Recovery />
  return user ? <Account /> : <AuthForms />
}
