'use client'

import { createClient } from '@/lib/supabase/client'
import { API_BASE_URL, USE_POSTGRES_API, getStoredToken } from '@/lib/api'

const TABLE = 'favoritos'

export interface FavoritoRow {
  id: string
  id_usuario: string
  id_prenda: string
  created_at: string
}

async function getUserId(): Promise<string | null> {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user?.id ?? null
}

export async function getFavoritos(providedUserId?: string): Promise<string[]> {
  if (USE_POSTGRES_API) {
    const token = getStoredToken()
    if (!token) return []
    try {
      const res = await fetch(`${API_BASE_URL}/api/favoritos`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return []
      const json = await res.json()
      return Array.isArray(json.data) ? json.data.map(String) : []
    } catch {
      return []
    }
  }

  const supabase = createClient()
  const userId = providedUserId || await getUserId()
  if (!userId) return []

  const { data, error } = await supabase
    .from(TABLE)
    .select('id_prenda')
    .eq('id_usuario', userId)

  if (error) {
    console.error('[favoritos] Error al obtener:', error.message)
    return []
  }
  return (data || []).map((row: { id_prenda: any }) => String(row.id_prenda))
}

export async function addFavorito(providedUserId: string, id_prenda: string): Promise<boolean> {
  if (USE_POSTGRES_API) {
    const token = getStoredToken()
    if (!token) return false
    try {
      const res = await fetch(`${API_BASE_URL}/api/favoritos/${encodeURIComponent(id_prenda)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      return res.ok
    } catch {
      return false
    }
  }

  const supabase = createClient()
  const userId = providedUserId || await getUserId()
  if (!userId) {
    console.warn('[favoritos] No hay usuario autenticado')
    return false
  }

  const { error } = await supabase
    .schema('public')
    .from(TABLE)
    .insert({ id_usuario: userId, id_prenda })

  if (error) {
    console.error('[favoritos] Error al agregar:', error.message)
    return false
  }
  return true
}

export async function removeFavorito(providedUserId: string, id_prenda: string): Promise<boolean> {
  if (USE_POSTGRES_API) {
    const token = getStoredToken()
    if (!token) return false
    try {
      const res = await fetch(`${API_BASE_URL}/api/favoritos/${encodeURIComponent(id_prenda)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      return res.ok
    } catch {
      return false
    }
  }

  const supabase = createClient()
  const userId = providedUserId || await getUserId()
  if (!userId) return false

  const { error } = await supabase
    .schema('public')
    .from(TABLE)
    .delete()
    .eq('id_usuario', userId)
    .eq('id_prenda', id_prenda)

  if (error) {
    console.error('[favoritos] Error al eliminar:', error.message)
    return false
  }
  return true
}
