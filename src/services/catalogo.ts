/**
 * services/catalogo.ts — Catálogo público a través de VINT-API (fase 2 de la migración).
 *
 * Sustituye las lecturas directas a la vista v_catalogo_publico de Supabase
 * cuando NEXT_PUBLIC_DB_BACKEND=postgres. Las filas devueltas tienen la misma
 * forma que la vista, por lo que los componentes reutilizan su mismo mapeo.
 */
import { API_BASE_URL } from '@/lib/api'

export type CatalogoRow = Record<string, any>

export interface CatalogoQuery {
  search?: string
  categorias?: string[]
  tallas?: string[]
  condiciones?: string[]
  genero?: string
  priceMin?: number
  priceMax?: number
  vendedorCorreo?: string
  vendedorUsername?: string
  sort?: 'reciente' | 'precio_asc' | 'precio_desc'
  limit?: number
  offset?: number
}

async function getJson(path: string): Promise<any> {
  const res = await fetch(`${API_BASE_URL}${path}`, { cache: 'no-store' })
  if (!res.ok) {
    let detail = `Error ${res.status}`
    try {
      const body = await res.json()
      if (body?.detail) detail = String(body.detail)
    } catch {}
    throw new Error(detail)
  }
  return res.json()
}

/** Lista prendas disponibles con filtros y paginación. */
export async function fetchCatalogoPublico(
  q: CatalogoQuery
): Promise<{ data: CatalogoRow[]; count: number }> {
  const p = new URLSearchParams()
  if (q.search) p.set('search', q.search)
  if (q.categorias?.length) p.set('categoria', q.categorias.join(','))
  if (q.tallas?.length) p.set('talla', q.tallas.join(','))
  if (q.condiciones?.length) p.set('condicion', q.condiciones.join(','))
  if (q.genero && q.genero !== 'Todos') p.set('genero', q.genero)
  if (q.priceMin !== undefined) p.set('price_min', String(q.priceMin))
  if (q.priceMax !== undefined) p.set('price_max', String(q.priceMax))
  if (q.vendedorCorreo) p.set('vendedor_correo', q.vendedorCorreo)
  if (q.vendedorUsername) p.set('vendedor_username', q.vendedorUsername)
  if (q.sort) p.set('sort', q.sort)
  if (q.limit !== undefined) p.set('limit', String(q.limit))
  if (q.offset !== undefined) p.set('offset', String(q.offset))

  const body = await getJson(`/api/catalogo?${p.toString()}`)
  return { data: body?.data ?? [], count: Number(body?.count ?? 0) }
}

/** Detalle de una prenda disponible (incluye sus imágenes). */
export async function fetchCatalogoItem(idPrenda: string | number): Promise<CatalogoRow | null> {
  try {
    const body = await getJson(`/api/catalogo/${encodeURIComponent(String(idPrenda))}`)
    return body?.data ?? null
  } catch (err) {
    if (err instanceof Error && /404|no encontrada/i.test(err.message)) return null
    throw err
  }
}
