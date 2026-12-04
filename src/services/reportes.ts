import { createClient } from '@/lib/supabase/client'
import { API_BASE_URL, USE_POSTGRES_API, getStoredToken } from '@/lib/api'

export type FormatoReporte = 'pdf' | 'excel'

export interface PeriodoReporte {
  anio: number
  mes: number // 1-12
}

async function getAccessToken(): Promise<string | null> {
  if (USE_POSTGRES_API) {
    return getStoredToken()
  }
  try {
    const supabase = createClient()
    const { data, error } = await supabase.auth.getSession()
    if (error || !data?.session?.access_token) {
      return null
    }
    return data.session.access_token
  } catch {
    return null
  }
}

function nombreArchivoDesdeHeader(header: string | null, fallback: string): string {
  if (!header) return fallback
  const match = header.match(/filename="?([^"]+)"?/)
  return match?.[1] || fallback
}

/**
 * Descarga el reporte de ventas del vendedor autenticado (PDF o Excel) desde la
 * VINT-API (FastAPI) y dispara la descarga en el navegador.
 */
export async function descargarReporte(formato: FormatoReporte, periodo: PeriodoReporte): Promise<void> {
  const token = await getAccessToken()
  if (!token) {
    throw new Error('Debes iniciar sesión para descargar reportes.')
  }

  const ruta = formato === 'pdf' ? 'pdf' : 'excel'
  const url = `${API_BASE_URL}/api/vendedor/reportes/${ruta}?anio=${periodo.anio}&mes=${periodo.mes}`

  const res = await fetch(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  })

  if (!res.ok) {
    throw new Error('No se pudo generar el reporte. Intenta de nuevo en unos segundos.')
  }

  const blob = await res.blob()
  const extension = formato === 'pdf' ? 'pdf' : 'xlsx'
  const nombreArchivo = nombreArchivoDesdeHeader(
    res.headers.get('Content-Disposition'),
    `reporte_ventas_${periodo.anio}-${String(periodo.mes).padStart(2, '0')}.${extension}`
  )

  const objectUrl = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = objectUrl
  a.download = nombreArchivo
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(objectUrl)
}
