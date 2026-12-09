'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/context/AuthContext'
import { getMisCompras } from '@/services/pedidos'

export interface CompradorStats {
  compras: number
}

/**
 * Hook que obtiene el total real de compras activas (no canceladas) del comprador:
 *  1. Prioriza `getMisCompras()` (/api/pedidos/mis-compras), igual que MisTransaccionesModal.
 *  2. Fallback directo a Supabase `pedidos` (comprador_id o user_id) si la API no responde.
 */
export function useCompradorStats(): {
  stats: CompradorStats
  loading: boolean
} {
  const { user } = useAuth()
  const [stats, setStats] = useState<CompradorStats>({ compras: 0 })
  const [loading, setLoading] = useState(true)

  const fetchStats = useCallback(async () => {
    if (!user) {
      setStats({ compras: 0 })
      setLoading(false)
      return
    }

    setLoading(true)
    try {
      const comprasApi = await getMisCompras()
      const activas = (comprasApi || []).filter(
        (c) => (c.estado || '').toLowerCase() !== 'cancelado'
      )
      setStats({ compras: activas.length })
      setLoading(false)
      return
    } catch {
      // Fallback directo a Supabase si el endpoint de API falla o no está disponible
    }

    try {
      const supabase = createClient()
      const { count: byCompradorId, error: errComprador } = await supabase
        .from('pedidos')
        .select('*', { count: 'exact', head: true })
        .eq('comprador_id', user.id)
        .neq('estado', 'cancelado')

      if (!errComprador && typeof byCompradorId === 'number') {
        setStats({ compras: byCompradorId })
        setLoading(false)
        return
      }

      const { count: byUserId, error: errUser } = await supabase
        .from('pedidos')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .neq('estado', 'cancelado')

      setStats({ compras: !errUser && typeof byUserId === 'number' ? byUserId : 0 })
    } catch {
      setStats({ compras: 0 })
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    void fetchStats()

    const handleSync = () => {
      fetchStats()
    }
    window.addEventListener('vint:pedido-cancelado', handleSync)
    window.addEventListener('vint:producto-actualizado', handleSync)
    return () => {
      window.removeEventListener('vint:pedido-cancelado', handleSync)
      window.removeEventListener('vint:producto-actualizado', handleSync)
    }
  }, [fetchStats])

  return { stats, loading }
}
