import { Link } from 'react-router-dom'
import { Wallet, Target, TrendingUp, User } from 'lucide-react'

const Stat = ({ icon: Icon, label, value }) => (
  <div className="rounded-xl bg-night/60 p-3 text-center">
    <Icon className="mx-auto mb-1 text-glow" size={18} />
    <div className="text-lg font-bold text-gold">{value}</div>
    <div className="text-[11px] text-mist">{label}</div>
  </div>
)

const Section = ({ title, to, children }) => (
  <section className="card">
    <div className="mb-2 flex items-center justify-between">
      <h2 className="font-bold">{title}</h2>
      {to && <Link to={to} className="text-xs text-glow">Voir tout</Link>}
    </div>
    {children}
  </section>
)

const Empty = ({ children }) => <p className="py-3 text-center text-sm text-mist">{children}</p>

export default function Home() {
  return (
    <div className="grid gap-4">
      <section className="card">
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-gold bg-night">
            <User className="text-gold" />
          </div>
          <div>
            <p className="font-bold">Bienvenue, joueur</p>
            <p className="text-xs text-mist">Connecte-toi pour sauvegarder tes points.</p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <Stat icon={Wallet} label="Points virtuels" value="0" />
          <Stat icon={Target} label="Prédictions" value="0" />
          <Stat icon={TrendingUp} label="Réussite" value="—" />
        </div>
        <p className="mt-3 text-[11px] text-mist">Points fictifs, gratuits et non convertibles en argent.</p>
      </section>

      <Section title="Matchs du jour" to="/sports">
        <Empty>Aucune donnée pour l'instant. L'API sportive sera connectée à l'étape 5.</Empty>
      </Section>

      <Section title="Meilleures prédictions IA" to="/predictions-ia">
        <Empty>Le moteur statistique arrive à l'étape 6. Aucune prédiction inventée.</Empty>
      </Section>

      <Section title="Jeux populaires" to="/arcade">
        <div className="grid grid-cols-2 gap-2">
          {['Quiz football', 'Mémoire', 'Rapidité', 'Puzzle'].map((g) => (
            <Link key={g} to="/arcade" className="rounded-xl border border-glow/30 bg-night/60 p-3 text-center text-sm hover:border-gold">
              {g}
            </Link>
          ))}
        </div>
      </Section>

      <Section title="Classement hebdomadaire" to="/classement">
        <Empty>Le classement s'affichera dès les premiers joueurs inscrits.</Empty>
      </Section>

      <Section title="Actualités sportives">
        <Empty>Aucune actualité pour le moment.</Empty>
      </Section>
    </div>
  )
}
