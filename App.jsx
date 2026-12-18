import { Routes, Route } from 'react-router-dom'
import Layout from './Layout.jsx'
import Home from './Home.jsx'
import Placeholder from './Placeholder.jsx'
import { NAV } from './nav.js'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        {NAV.filter((n) => n.path !== '/').map((n) => (
          <Route key={n.path} path={n.path} element={<Placeholder item={n} />} />
        ))}
        <Route path="*" element={<Placeholder item={{ label: 'Page introuvable' }} />} />
      </Route>
    </Routes>
  )
}
