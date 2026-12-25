import { Routes, Route } from 'react-router-dom'
import Layout from './Layout.jsx'
import Home from './Home.jsx'
import Sports from './Sports.jsx'
import Predictions from './Predictions.jsx'
import Pronostics from './Pronostics.jsx'
import Profile from './Profile.jsx'
import Classement from './Classement.jsx'
import Placeholder from './Placeholder.jsx'
import { AuthProvider } from './AuthContext.jsx'
import { NAV } from './nav.js'

const DONE = ['/', '/sports', '/predictions-ia', '/pronostics', '/classement', '/profil']

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="/sports" element={<Sports />} />
          <Route path="/predictions-ia" element={<Predictions />} />
          <Route path="/pronostics" element={<Pronostics />} />
          <Route path="/classement" element={<Classement />} />
          <Route path="/profil" element={<Profile />} />
          {NAV.filter((n) => !DONE.includes(n.path)).map((n) => (
            <Route key={n.path} path={n.path} element={<Placeholder item={n} />} />
          ))}
          <Route path="*" element={<Placeholder item={{ label: 'Page introuvable' }} />} />
        </Route>
      </Routes>
    </AuthProvider>
  )
}
