import { useState } from 'react'
import { NavLink, Outlet, Link } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { NAV } from './nav.js'
import Logo from './Logo.jsx'
import { useAuth } from './AuthContext.jsx'

const linkCls = ({ isActive }) =>
  `flex flex-1 flex-col items-center gap-1 py-2 text-[11px] transition ${
    isActive ? 'text-glow' : 'text-mist'
  }`

export default function Layout() {
  const [open, setOpen] = useState(false)
  const { user, profile } = useAuth()
  return (
    <div className="min-h-screen bg-night">
      <header className="sticky top-0 z-30 border-b border-electric/20 bg-night/90 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <Link to="/"><Logo /></Link>
          <Link to="/profil" className="btn !py-1.5 max-w-[10rem] truncate">{user ? profile?.username || 'Mon profil' : 'Connexion'}</Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-28 pt-4 fade-in">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-electric/30 bg-navy/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto flex max-w-3xl">
          {NAV.slice(0, 4).map(({ path, label, icon: Icon }) => (
            <NavLink key={path} to={path} end={path === '/'} className={linkCls}>
              <Icon size={20} />
              <span>{label.split(' ')[0]}</span>
            </NavLink>
          ))}
          <button onClick={() => setOpen(true)} className="flex flex-1 flex-col items-center gap-1 py-2 text-[11px] text-gold">
            <Menu size={20} />
            <span>Menu</span>
          </button>
        </div>
      </nav>

      {open && (
        <div className="fixed inset-0 z-40 bg-night/95 p-4 fade-in" onClick={() => setOpen(false)}>
          <div className="mx-auto max-w-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <Logo />
              <button onClick={() => setOpen(false)} aria-label="Fermer" className="text-mist"><X size={26} /></button>
            </div>
            <div className="grid gap-2">
              {NAV.map(({ path, label, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  end={path === '/'}
                  onClick={() => setOpen(false)}
                  className="card flex items-center gap-3 !py-3"
                >
                  <Icon size={20} className="text-glow" />
                  <span className="font-medium">{label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
