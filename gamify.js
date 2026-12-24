import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'

// Badges selon le total de points virtuels (seuils modifiables)
export const BADGES = [
  { name: 'Légende', min: 1500 },
  { name: 'Champion', min: 700 },
  { name: 'Expert', min: 300 },
  { name: 'Amateur', min: 100 },
  { name: 'Débutant', min: 0 },
]
export const badgeFor = (points = 0) => BADGES.find((b) => points >= b.min) || BADGES[BADGES.length - 1]
export const nextBadge = (points = 0) => [...BADGES].reverse().find((b) => b.min > points) || null

// Statistiques de pronostics d'un joueur : total, réussis, ratés, taux de réussite (résolus uniquement)
export function useMyStats(userId) {
  const [stats, setStats] = useState(null)
  useEffect(() => {
    if (!supabase || !userId) {
      setStats(null)
      return
    }
    let off = false
    supabase
      .from('member_predictions')
      .select('status')
      .eq('user_id', userId)
      .limit(2000)
      .then(({ data, error }) => {
        if (off || error) return
        const c = { pending: 0, won: 0, lost: 0, void: 0 }
        ;(data || []).forEach((p) => {
          c[p.status] = (c[p.status] || 0) + 1
        })
        const resolved = c.won + c.lost
        setStats({
          total: (data || []).length,
          won: c.won,
          lost: c.lost,
          rate: resolved ? Math.round((100 * c.won) / resolved) : null,
        })
      })
    return () => {
      off = true
    }
  }, [userId])
  return stats
}

// Classement : period = 'all' | 'week' | 'month'
export function useLeaderboard(period, limit = 50) {
  const [st, setSt] = useState({ loading: true })
  useEffect(() => {
    if (!supabase) {
      setSt({ rows: [] })
      return
    }
    let off = false
    setSt({ loading: true })
    supabase.rpc('get_leaderboard', { p_period: period, p_limit: limit }).then(({ data, error }) => {
      if (!off) setSt(error ? { error: true } : { rows: data || [] })
    })
    return () => {
      off = true
    }
  }, [period, limit])
  return st
}
