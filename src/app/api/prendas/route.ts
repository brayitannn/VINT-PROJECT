import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

// Sanitizadores para restricciones de la base de datos (PostgreSQL)
function cleanTitulo(t?: string): string {
  if (!t) return 'Prenda Vint'
  let s = t
    .replace(/[,\/|]/g, ' ')
    .replace(/['"`]/g, '')
    .replace(/[()[\]{}]/g, ' ')
    .replace(/[!¡?¿#$%&*+=~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (s.length < 3) s = `${s} Prenda`.trim()
  return s
}

function sanitizeCondicion(condicion?: string | null, idEstadoPrenda?: number | null): string {
  // catalogo.prendas.condicion tiene restricción estricta VARCHAR(10)
  if (idEstadoPrenda === 1 || idEstadoPrenda === 2) return 'NUEVO'
  if (idEstadoPrenda === 3) return 'EXCELENTE'
  if (idEstadoPrenda === 4) return 'BUENO'
  if (idEstadoPrenda === 5) return 'ACEPTABLE'
  if (idEstadoPrenda === 6) return 'REGULAR'

  if (!condicion) return 'BUENO'
  const trimmed = condicion.trim()
  if (trimmed.length <= 10) return trimmed

  const upper = trimmed.toUpperCase()
  if (upper.includes('NUEVO')) return 'NUEVO'
  if (upper.includes('EXCELENTE')) return 'EXCELENTE'
  if (upper.includes('BUEN') || upper.includes('BUENO')) return 'BUENO'
  if (upper.includes('ACEPTABLE')) return 'ACEPTABLE'
  if (upper.includes('REGULAR')) return 'REGULAR'
  if (upper.includes('USADO')) return 'USADO'
  return trimmed.substring(0, 10)
}

function sanitizeGenero(genero?: string | null): string {
  // Restricción check: ck_prenda_genero ('Hombre', 'Mujer', 'Unisex', 'Niño')
  if (!genero) return 'Unisex'
  const g = genero.trim()
  if (g.toLowerCase().startsWith('niñ') || g.toLowerCase() === 'infantil' || g.toLowerCase() === 'kids') return 'Niño'
  if (g.toLowerCase() === 'hombre') return 'Hombre'
  if (g.toLowerCase() === 'mujer') return 'Mujer'
  return 'Unisex'
}

function sanitizeDescripcion(descripcion?: string | null): string {
  // Restricción check: ck_descripcion (length >= 5)
  const d = descripcion?.trim()
  if (!d) return 'Sin descripción adicional sobre la prenda.'
  if (d.length < 5) return `${d} - Prenda disponible en catálogo.`
  return d
}

function mapDbInsertError(insertError: { code?: string; message?: string; details?: string }): { message: string; status: number } {
  const msg = insertError.message || ''
  if (msg.includes('ck_titulo')) {
    return { message: 'El nombre de la prenda solo puede contener letras, números, espacios, puntos y guiones.', status: 400 }
  }
  if (msg.includes('ck_descripcion')) {
    return { message: 'La descripción debe tener al menos 5 caracteres.', status: 400 }
  }
  if (msg.includes('ck_prenda_genero')) {
    return { message: 'El género seleccionado no es válido. Elige Hombre, Mujer, Unisex o Niño.', status: 400 }
  }
  if (msg.includes('ck_precio') || msg.includes('precio')) {
    return { message: 'El precio ingresado no es válido. Debe ser mayor a $0 COP.', status: 400 }
  }
  if (insertError.code === '23503') {
    return { message: 'La categoría, marca o estado de prenda seleccionado no es válido.', status: 400 }
  }
  if (insertError.code === '42501') {
    return { message: 'No tienes permisos para publicar esta prenda. Vuelve a iniciar sesión.', status: 403 }
  }
  return { message: msg || 'Error guardando la prenda en la base de datos.', status: 500 }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey)
    const body = await req.json()

    // 0. Validar parámetros obligatorios antes de consultar o insertar
    const rawName = typeof body.name === 'string' ? body.name.trim() : (typeof body.titulo === 'string' ? body.titulo.trim() : '')
    if (!rawName) {
      return NextResponse.json({ error: 'Falta el nombre de la prenda.' }, { status: 400 })
    }
    if (rawName.length < 3) {
      return NextResponse.json({ error: 'El nombre de la prenda debe tener al menos 3 caracteres.' }, { status: 400 })
    }

    const parsedPrice = Number(body.price)
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      return NextResponse.json({ error: 'El precio de la prenda es inválido o debe ser mayor a $0 COP.' }, { status: 400 })
    }
    if (parsedPrice < 1000) {
      return NextResponse.json({ error: 'El precio mínimo de publicación es de $1.000 COP.' }, { status: 400 })
    }

    const rawCat = Number(body.category_id || body.category)
    if (!Number.isFinite(rawCat) || rawCat <= 0) {
      return NextResponse.json({ error: 'Debes seleccionar una categoría válida.' }, { status: 400 })
    }

    const rawMarca = Number(body.id_marca || body.brand) || 9
    const isOtraReq = rawMarca === 41 || body.brand === 'Otra' || String(body.id_marca) === '41'
    if (isOtraReq && (!body.otra_marca || !String(body.otra_marca).trim())) {
      return NextResponse.json({ error: 'Debes escribir el nombre de la marca cuando seleccionas "Otra".' }, { status: 400 })
    }

    const rawDesc = typeof body.description === 'string' ? body.description.trim() : ''
    if (rawDesc.length > 0 && rawDesc.length < 5) {
      return NextResponse.json({ error: 'La descripción debe tener al menos 5 caracteres (o puedes dejarla vacía).' }, { status: 400 })
    }

    if (!body.size || !String(body.size).trim()) {
      return NextResponse.json({ error: 'Debes seleccionar una talla para la prenda.' }, { status: 400 })
    }

    if (!body.color || !String(body.color).trim()) {
      return NextResponse.json({ error: 'Debes seleccionar un color para la prenda.' }, { status: 400 })
    }

    // 1. Obtener usuario autenticado vía Token o IDs enviados
    const authHeader = req.headers.get('authorization')
    let authUser: { id: string; email?: string } | null = null

    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim()
      const { data: { user } } = await supabase.auth.getUser(token)
      if (user) authUser = { id: user.id, email: user.email }
    }

    const userAuthId = authUser?.id || body.userId
    const userEmail = authUser?.email || body.userEmail

    // 2. Resolver id_usuario numérico en seguridad.usuarios o v_usuarios_publico
    let internalUserId: number | null = null

    if (userAuthId) {
      const { data } = await supabase
        .schema('seguridad')
        .from('usuarios')
        .select('id_usuario, id_auth_supabase')
        .eq('id_auth_supabase', userAuthId)
        .maybeSingle()
      if (data?.id_usuario) internalUserId = Number(data.id_usuario)
    }

    if (!internalUserId && userEmail) {
      const { data } = await supabase
        .schema('seguridad')
        .from('usuarios')
        .select('id_usuario, id_auth_supabase')
        .eq('correo', userEmail)
        .maybeSingle()

      if (data?.id_usuario) {
        internalUserId = Number(data.id_usuario)
        // Auto-vincular id_auth_supabase si faltaba
        if (userAuthId && !data.id_auth_supabase) {
          await supabase
            .schema('seguridad')
            .from('usuarios')
            .update({ id_auth_supabase: userAuthId })
            .eq('id_usuario', internalUserId)
        }
      }
    }

    if (!internalUserId) {
      // Fallback a v_usuarios_publico
      if (userAuthId) {
        const { data } = await supabase
          .from('v_usuarios_publico')
          .select('id_usuario')
          .eq('id_auth_supabase', userAuthId)
          .maybeSingle()
        if (data?.id_usuario) internalUserId = Number(data.id_usuario)
      }
      if (!internalUserId && userEmail) {
        const { data } = await supabase
          .from('v_usuarios_publico')
          .select('id_usuario')
          .eq('correo', userEmail)
          .maybeSingle()
        if (data?.id_usuario) internalUserId = Number(data.id_usuario)
      }
    }

    if (!internalUserId) {
      return NextResponse.json(
        { error: 'No se pudo identificar tu cuenta de usuario vendedor. Por favor, vuelve a iniciar sesión.' },
        { status: 401 }
      )
    }

    // 3. Sanitizar campos según restricciones PostgreSQL
    const tituloFinal = cleanTitulo(rawName)
    const idCat = rawCat
    const idMarca = rawMarca
    const isOtra = isOtraReq
    const otraMarcaFinal = isOtra ? (String(body.otra_marca).trim() || null) : null

    const idEstadoPrenda = body.id_estado_prenda ? Number(body.id_estado_prenda) : 4
    const condicionFinal = sanitizeCondicion(body.condition, idEstadoPrenda)
    const generoFinal = sanitizeGenero(body.gender)
    const descFinal = sanitizeDescripcion(rawDesc)

    let dbStatus = 'DISPONIBLE'
    if (body.status === 'archived' || body.status === 'draft') dbStatus = 'PAUSADA'
    else if (body.status === 'sold') dbStatus = 'VENDIDA'

    // 4. Inserción atómica en catalogo.prendas
    const { data: nuevaPrenda, error: insertError } = await supabase
      .schema('catalogo')
      .from('prendas')
      .insert({
        id_usuario: internalUserId,
        id_categoria: idCat,
        id_marca: idMarca,
        otra_marca: otraMarcaFinal,
        titulo: tituloFinal,
        descripcion: descFinal,
        precio: parsedPrice,
        talla: String(body.size).trim(),
        color: String(body.color).trim(),
        genero: generoFinal,
        condicion: condicionFinal,
        id_estado_prenda: idEstadoPrenda,
        estado_publicacion: dbStatus,
      })
      .select()
      .single()

    if (insertError) {
      console.error('Error insertando prenda con service_role:', insertError)
      const mappedErr = mapDbInsertError(insertError)
      return NextResponse.json(
        { error: mappedErr.message },
        { status: mappedErr.status }
      )
    }

    // 5. Inserción de imagen si existe
    if (body.image_url) {
      const { error: imgErr } = await supabase
        .schema('catalogo')
        .from('imagenes_prendas')
        .insert({
          id_prenda: nuevaPrenda.id_prenda,
          url_imagen: body.image_url,
          es_principal: true,
          orden: 0,
        })
      if (imgErr) {
        console.warn('Advertencia guardando imagen en catalogo.imagenes_prendas:', imgErr)
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        id: String(nuevaPrenda.id_prenda),
        name: nuevaPrenda.titulo,
        description: nuevaPrenda.descripcion,
        price: Number(nuevaPrenda.precio) || 0,
        stock: 1,
        sku: null,
        category: String(idCat),
        category_id: idCat,
        id_marca: idMarca,
        brand: String(idMarca),
        status: body.status || 'published',
        image_url: body.image_url || null,
        created_at: nuevaPrenda.fecha_publicacion || new Date().toISOString(),
        updated_at: nuevaPrenda.fecha_publicacion || new Date().toISOString(),
        size: nuevaPrenda.talla,
        color: nuevaPrenda.color,
        gender: nuevaPrenda.genero,
        condition: nuevaPrenda.condicion,
        id_estado_prenda: idEstadoPrenda,
        otra_marca: otraMarcaFinal,
      }
    })
  } catch (err: any) {
    console.error('Error fatal en POST /api/prendas:', err)
    return NextResponse.json(
      { error: err.message || 'Error interno al publicar la prenda' },
      { status: 500 }
    )
  }
}
