import { Home, Activity, Brain, Users, Gamepad2, Swords, BarChart3, Award, User } from 'lucide-react'

export const NAV = [
  { path: '/', label: 'Accueil', icon: Home },
  { path: '/sports', label: 'Sports', icon: Activity, step: 5 },
  { path: '/predictions-ia', label: 'Prédictions IA', icon: Brain, step: 6 },
  { path: '/pronostics', label: 'Pronostics des membres', icon: Users, step: 7 },
  { path: '/arcade', label: 'Arcade', icon: Gamepad2, step: 8 },
  { path: '/simulations', label: 'Simulations virtuelles', icon: Swords, step: 9 },
  { path: '/classement', label: 'Classement', icon: BarChart3, step: 10 },
  { path: '/recompenses', label: 'Récompenses', icon: Award, step: 11 },
  { path: '/profil', label: 'Mon profil', icon: User, step: 12 },
]
