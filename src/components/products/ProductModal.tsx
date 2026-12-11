'use client'

import { useEffect, useState, useRef } from 'react'
import { apiAuthHeaders } from '@/lib/api'
import { Search, ChevronDown, Check, Tag, AlertCircle, CheckCircle2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import type { Product, ProductInsert, ProductUpdate, ProductStatus } from '@/types/product'
import { getCategories, getMarcas, getEstadosPrenda, type EstadoPrendaOption } from '@/services/products'

interface Props {
  open: boolean
  product?: Product | null
  onClose: () => void
  onSubmit: (data: ProductInsert | ProductUpdate) => Promise<{ error: string | null }>
  categories?: { id: string; nombre: string }[]
  marcas?: { id_marca: string; nombre: string }[]
}

const EMPTY: ProductInsert = {
  name: "",
  description: "",
  price: 0,
  stock: 1,
  category: "1",
  category_id: 1,
  id_marca: 9, // Sin marca por defecto
  brand: "Sin marca",
  otra_marca: null,
  status: "published",
  image_url: "",
  size: "M",
  color: "Combinado",
  gender: "Unisex",
  condition: "Buen estado",
  id_estado_prenda: 4,
}

const STATUS_OPTIONS: { value: ProductStatus; label: string }[] = [
  { value: 'published', label: 'Publicado (En Venta)' },
  { value: 'archived', label: 'Oculto / Pausada' },
  { value: 'sold', label: 'Vendida' },
  { value: 'draft', label: 'Borrador' },
]

const GENEROS_OPTIONS = [
  { value: 'Unisex', label: 'Unisex' },
  { value: 'Hombre', label: 'Hombre' },
  { value: 'Mujer', label: 'Mujer' },
  { value: 'Niño', label: 'Niños / Infantil' },
]

const COLORES_OPTIONS = [
  'Combinado',
  'Negro',
  'Blanco',
  'Azul',
  'Rojo',
  'Verde',
  'Gris',
  'Beis',
  'Café',
  'Rosado',
  'Morado',
  'Camel',
  'Floral / Estampado',
  'A cuadros',
]

const TALLAS_COMUNES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Única', '28', '30', '32', '34', '36', '38', '40']

export function ProductModal({ open, product, onClose, onSubmit, categories: initialCategories = [], marcas: initialMarcas = [] }: Props) {
  const { user } = useAuth()
  const [form, setForm] = useState<any>(EMPTY)
  const [submitting, setSubmitting] = useState(false)
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [publishSuccess, setPublishSuccess] = useState(false)
  const [categoriesList, setCategoriesList] = useState(initialCategories)
  const [marcasList, setMarcasList] = useState(initialMarcas)
  const [estadosPrendaList, setEstadosPrendaList] = useState<EstadoPrendaOption[]>([])

  // Control para desplegable predictivo de marca
  const [brandDropdownOpen, setBrandDropdownOpen] = useState(false)
  const [brandSearch, setBrandSearch] = useState('')
  const brandRef = useRef<HTMLDivElement>(null)
  const brandSearchInputRef = useRef<HTMLInputElement>(null)

  const isEdit = !!product

  // Cargar categorías, marcas y estados de prenda frescos de la DB al abrir el modal
  useEffect(() => {
    if (!open) return

    if (initialCategories.length > 0) {
      setCategoriesList(initialCategories)
    }
    if (initialMarcas.length > 0) {
      setMarcasList(initialMarcas)
    }

    getCategories()
      .then((cats) => {
        if (cats && cats.length > 0) setCategoriesList(cats)
      })
      .catch((err) => console.error('Error al cargar categorías:', err))

    getMarcas()
      .then((brands) => {
        if (brands && brands.length > 0) setMarcasList(brands)
      })
      .catch((err) => console.error('Error al cargar marcas:', err))

    getEstadosPrenda()
      .then(setEstadosPrendaList)
      .catch((err) => console.error('Error al cargar estados:', err))
  }, [initialCategories, initialMarcas, open])

  // Resolver IDs dinámicos de "Otra" y "Sin marca" según la base de datos
  const otraBrandObj = marcasList.find(m => m.nombre.toLowerCase() === 'otra')
  const otraBrandId = otraBrandObj ? Number(otraBrandObj.id_marca) : 41
  const sinMarcaObj = marcasList.find(m => m.nombre.toLowerCase() === 'sin marca')
  const sinMarcaId = sinMarcaObj ? Number(sinMarcaObj.id_marca) : 9

  // Sincronizar categoría y estado por defecto cuando cargan listas reales en creación
  useEffect(() => {
    if (!open || isEdit) return
    if (categoriesList.length > 0) {
      setForm((f: any) => {
        const hasMatch = categoriesList.some(c => String(c.id) === String(f.category || f.category_id))
        if (hasMatch) return f
        return { ...f, category: String(categoriesList[0].id), category_id: Number(categoriesList[0].id) }
      })
    }
  }, [categoriesList, open, isEdit])

  useEffect(() => {
    if (!open || isEdit) return
    if (marcasList.length > 0) {
      setForm((f: any) => {
        const hasMatch = marcasList.some(m => Number(m.id_marca) === Number(f.id_marca))
        if (hasMatch) return f
        return { ...f, id_marca: sinMarcaId, brand: sinMarcaObj?.nombre || 'Sin marca' }
      })
    }
  }, [marcasList, open, isEdit, sinMarcaId, sinMarcaObj])

  useEffect(() => {
    if (!open || isEdit) return
    if (estadosPrendaList.length > 0) {
      setForm((f: any) => {
        const hasMatch = estadosPrendaList.some(e => e.id_estado_prenda === Number(f.id_estado_prenda))
        if (hasMatch) return f
        return { ...f, id_estado_prenda: estadosPrendaList[0].id_estado_prenda, condition: estadosPrendaList[0].nombre }
      })
    }
  }, [estadosPrendaList, open, isEdit])

  // Cerrar dropdown al hacer click afuera
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (brandRef.current && !brandRef.current.contains(e.target as Node)) {
        setBrandDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Autoenfocar campo de búsqueda al abrir el dropdown
  useEffect(() => {
    if (brandDropdownOpen) {
      setTimeout(() => {
        brandSearchInputRef.current?.focus()
      }, 50)
    } else {
      setBrandSearch('')
    }
  }, [brandDropdownOpen])

  useEffect(() => {
    if (product) {
      const isOtra = product.id_marca === 41 || product.brand === 'Otra' || !!product.otra_marca
      setForm({ 
        ...product,
        category: product.category_id?.toString() || product.category || '1',
        category_id: product.category_id || (product.category ? Number(product.category) : 1),
        brand: isOtra ? 'Otra' : (product.brand || 'Sin marca'),
        id_marca: isOtra ? 41 : (product.id_marca || 9),
        otra_marca: product.otra_marca || (isOtra ? product.brand : ''),
        condition: product.condition || 'Buen estado',
        id_estado_prenda: product.id_estado_prenda || 4,
        gender: (product.gender === 'Niños' ? 'Niño' : product.gender) || 'Unisex',
        size: product.size || 'M',
        color: product.color || 'Combinado',
        status: product.status || 'published',
      })
    } else {
      setForm(EMPTY)
    }
    setFieldError(null)
    setPublishSuccess(false)
    setBrandDropdownOpen(false)
    setBrandSearch('')
  }, [product, open])

  const set = (key: string, value: any) => {
    setFieldError(null)
    setForm((f: any) => ({ ...f, [key]: value }))
  }

  const handleSelectMarca = (marca: { id_marca: string | number; nombre: string }) => {
    const idNum = Number(marca.id_marca)
    if (idNum === otraBrandId || marca.nombre.toLowerCase() === 'otra') {
      setForm((f: any) => ({
        ...f,
        id_marca: otraBrandId,
        brand: 'Otra',
      }))
    } else {
      setForm((f: any) => ({
        ...f,
        id_marca: idNum,
        brand: marca.nombre,
        otra_marca: '',
      }))
    }
    setBrandDropdownOpen(false)
    setBrandSearch('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const trimmedName = (form.name || '').trim()
    if (!trimmedName) {
      return setFieldError('Falta el nombre de la prenda. Ingresa un título para tu publicación.')
    }
    if (trimmedName.length < 3) {
      return setFieldError('El nombre de la prenda debe tener al menos 3 caracteres.')
    }

    if (!form.category && !form.category_id) {
      return setFieldError('Falta la categoría. Selecciona una categoría para la prenda.')
    }

    // Si seleccionó Otra, exigir el nombre de la marca
    const isOtraSubmit = Number(form.id_marca) === otraBrandId || String(form.brand).toLowerCase() === 'otra'
    if (isOtraSubmit && (!form.otra_marca || !form.otra_marca.trim())) {
      return setFieldError('Seleccionaste "Otra" marca: por favor escribe el nombre de la marca.')
    }

    if (!form.id_estado_prenda) {
      return setFieldError('Falta el estado de la prenda. Selecciona la condición física.')
    }

    if (!form.size || !String(form.size).trim()) {
      return setFieldError('Falta la talla. Selecciona una talla para la prenda.')
    }

    const numericPrice = Number(form.price)
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      return setFieldError('Falta el precio o es inválido. Ingresa un precio mayor a $0 COP.')
    }
    if (numericPrice < 1000) {
      return setFieldError('El precio mínimo de publicación es de $1.000 COP.')
    }

    if (Number(form.stock) < 0) {
      return setFieldError('El stock no puede ser negativo.')
    }

    if (!form.color || !String(form.color).trim()) {
      return setFieldError('Falta el color. Selecciona un color para la prenda.')
    }

    // Si escribe una descripción, exigir mínimo 5 caracteres
    if (form.description?.trim() && form.description.trim().length < 5) {
      return setFieldError('La descripción debe tener al menos 5 caracteres (o puedes dejarla vacía).')
    }

    const trimmedImg = (form.image_url || '').trim()
    if (trimmedImg && !/^(https?:\/\/|\/|data:image\/|blob:)/i.test(trimmedImg)) {
      return setFieldError('El enlace de la imagen no es válido. Debe empezar con https:// o http://.')
    }

    setSubmitting(true)
    setFieldError(null)

    // Normalizar IDs
    const catIdNum = Number(form.category) || Number(form.category_id) || 1
    // Si no seleccionó marca, por defecto Sin marca
    const marcaIdNum = Number(form.id_marca) || sinMarcaId
    const isOtra = marcaIdNum === otraBrandId || String(form.brand).toLowerCase() === 'otra'
    const finalBrandName = isOtra ? (form.otra_marca?.trim() || 'Otra') : (form.brand || sinMarcaObj?.nombre || 'Sin marca')
    const finalOtraMarca = isOtra ? form.otra_marca?.trim() : null

    // Encontrar nombre del estado si no está sincronizado
    let condName = form.condition || 'Buen estado'
    if (estadosPrendaList.length > 0 && form.id_estado_prenda) {
      const match = estadosPrendaList.find(e => e.id_estado_prenda === Number(form.id_estado_prenda))
      if (match) condName = match.nombre
    }

    const payload = {
      ...form,
      name: trimmedName,
      price: numericPrice,
      image_url: trimmedImg,
      category_id: catIdNum,
      category: String(catIdNum),
      id_marca: marcaIdNum,
      brand: finalBrandName,
      otra_marca: finalOtraMarca,
      id_estado_prenda: form.id_estado_prenda || 4,
      condition: condName,
      gender: form.gender === 'Niños' ? 'Niño' : (form.gender || 'Unisex'),
    }

    const { error } = await onSubmit(payload)
    
    setSubmitting(false)
    if (error) {
      // Mensajes amigables para errores conocidos
      let friendlyError = error
      if (error.includes('ck_titulo')) {
        friendlyError = 'El nombre de la prenda solo puede contener letras, números, espacios, puntos y guiones.'
      } else if (error.includes('ck_descripcion')) {
        friendlyError = 'La descripción debe tener al menos 5 caracteres.'
      } else if (error.includes('ck_prenda_genero')) {
        friendlyError = 'Por favor selecciona un género válido.'
      } else if (error.includes('ck_precio')) {
        friendlyError = 'El precio ingresado no es válido. Debe ser mayor a $0 COP.'
      } else if (error.includes('character varying(10)')) {
        friendlyError = 'Error en el formato del estado de la prenda.'
      }
      setFieldError(friendlyError)
    } else {
      setPublishSuccess(true)
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validar tipo de archivo
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && !file.name.match(/\.(jpg|jpeg|png|webp)$/i)) {
      setFieldError('Formato de imagen no soportado. Usa JPG, PNG o WebP.')
      return
    }

    // Validar tamaño máximo (5MB)
    if (file.size > 5 * 1024 * 1024) {
      setFieldError('La imagen seleccionada supera el límite de 5MB. Por favor selecciona una imagen más liviana.')
      return
    }

    setSubmitting(true)
    setFieldError(null)

    try {
      const formData = new FormData()
      formData.append('file', file)
      if (user?.id) formData.append('userId', user.id)

      const res = await fetch('/api/prendas/upload', {
        method: 'POST',
        headers: apiAuthHeaders(),
        body: formData,
      })

      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Error al subir la imagen')
      }

      set('image_url', data.url)
    } catch (err: any) {
      setFieldError('Error al subir imagen: ' + err.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (!open) return null

  // Filtro predictivo de marcas
  const searchLower = brandSearch.toLowerCase().trim()
  const regularMarcas = marcasList.filter(m => Number(m.id_marca) !== otraBrandId && m.nombre.toLowerCase() !== 'otra')
  const filteredMarcas = searchLower
    ? regularMarcas.filter(m => m.nombre.toLowerCase().includes(searchLower))
    : regularMarcas

  // Marca actualmente seleccionada para mostrar en el botón
  const isOtraSelected = Number(form.id_marca) === otraBrandId || String(form.brand).toLowerCase() === 'otra'
  const selectedBrandObj = marcasList.find(m => Number(m.id_marca) === Number(form.id_marca))
  const displayBrandLabel = isOtraSelected
    ? (form.otra_marca ? `Otra: ${form.otra_marca}` : 'Otra marca (Escribir)')
    : (selectedBrandObj?.nombre || form.brand || 'Sin marca')

  return (
    <div className="modal-overlay">
      <button
        type="button"
        aria-label="Cerrar modal de prenda"
        onClick={onClose}
        style={{
          position: 'absolute', inset: 0, width: '100%', height: '100%',
          background: 'transparent', border: 'none', padding: 0, margin: 0, cursor: 'default',
        }}
      />
      <div className="modal-container" role="dialog" aria-modal="true" style={{ maxWidth: 640, position: 'relative', zIndex: 1 }}>
        {/* Header */}
        <div className="modal-header">
          <div>
            <p className="modal-eyebrow">{isEdit ? 'Editar Prenda' : 'Nueva Prenda'}</p>
            <h2 className="modal-title">{isEdit ? product!.name : 'Añadir al Catálogo'}</h2>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Cerrar">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Body */}
        {publishSuccess ? (
          <div className="modal-form" style={{ justifyContent: 'space-between' }}>
            <div className="form-success" role="status" aria-live="polite">
              <div className="form-success-icon">
                <CheckCircle2 size={32} />
              </div>
              <h3 className="form-success-title">
                {isEdit ? '¡Prenda actualizada con éxito!' : '¡Prenda publicada con éxito!'}
              </h3>
              <p className="form-success-message">
                {isEdit
                  ? `Los cambios en "${form.name}" se guardaron correctamente.`
                  : `La prenda "${form.name}" se publicó con éxito y ya está visible en tu catálogo.`}
              </p>
            </div>
            <div className="modal-footer">
              {!isEdit && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setForm(EMPTY)
                    setFieldError(null)
                    setPublishSuccess(false)
                  }}
                >
                  Publicar otra prenda
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={onClose}
              >
                Aceptar
              </button>
            </div>
          </div>
        ) : (
        <form onSubmit={handleSubmit} noValidate className="modal-form">
          <div className="form-grid">
            {/* Title */}
            <div className="field col-span-2">
              <label htmlFor="product-name" className="field-label">Nombre de la Prenda *</label>
              <input
                id="product-name"
                className="field-input"
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
                placeholder="Ej. Camiseta Nike Vintage"
                required
              />
            </div>

            {/* Categoría */}
            <div className="field">
              <label htmlFor="product-category" className="field-label">Categoría *</label>
              <select
                id="product-category"
                className="field-input"
                value={form.category || form.category_id || ''}
                onChange={(e) => {
                  set('category', e.target.value)
                  set('category_id', Number(e.target.value))
                }}
                required
              >
                <option value="">Selecciona categoría</option>
                {categoriesList.map(c => (
                  <option key={c.id} value={c.id}>{c.nombre}</option>
                ))}
              </select>
            </div>

            {/* Marca con buscador interactivo y opción "Otra" */}
            <div className="field" ref={brandRef} style={{ position: 'relative' }}>
              <span id="product-brand-label" className="field-label">Marca *</span>
              <button
                type="button"
                aria-labelledby="product-brand-label"
                className="field-input"
                onClick={() => setBrandDropdownOpen(!brandDropdownOpen)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  textAlign: 'left',
                  cursor: 'pointer',
                  background: 'var(--bg-secondary)',
                  fontWeight: 500,
                  gap: 8,
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  <Tag size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                  {displayBrandLabel}
                </span>
                <ChevronDown size={16} style={{ color: 'var(--text-muted)', transform: brandDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', flexShrink: 0 }} />
              </button>

              {/* Menú flotante de búsqueda */}
              {brandDropdownOpen && (
                <div style={{
                  position: 'absolute',
                  top: 'calc(100% + 4px)',
                  left: 0,
                  right: 0,
                  zIndex: 999,
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: 12,
                  boxShadow: '0 12px 28px rgba(0,0,0,0.18)',
                  padding: 8,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  maxHeight: 280,
                }}>
                  {/* Buscador de marca */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '6px 10px',
                    borderRadius: 8,
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border)',
                  }}>
                    <Search size={14} style={{ color: 'var(--text-muted)' }} />
                    <input
                      ref={brandSearchInputRef}
                      type="text"
                      value={brandSearch}
                      onChange={(e) => setBrandSearch(e.target.value)}
                      placeholder="Buscar marca..."
                      style={{
                        background: 'transparent',
                        border: 'none',
                        outline: 'none',
                        fontSize: 13,
                        color: 'var(--text-primary)',
                        width: '100%',
                      }}
                      onClick={(e) => e.stopPropagation()}
                    />
                  </div>

                  {/* Lista de marcas filtradas */}
                  <div style={{
                    overflowY: 'auto',
                    flex: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                    maxHeight: 180,
                  }}>
                    {/* Opción Sin marca siempre visible en lista si coincide */}
                    {filteredMarcas.length === 0 && !searchLower.includes('otra') && (
                      <div style={{ padding: '8px 12px', fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
                        No se encontró &quot;{brandSearch}&quot;
                      </div>
                    )}

                    {filteredMarcas.map(m => {
                      const isSelected = Number(form.id_marca) === Number(m.id_marca) && !isOtraSelected
                      return (
                        <button
                          key={m.id_marca}
                          type="button"
                          onClick={() => handleSelectMarca(m)}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '8px 12px',
                            borderRadius: 8,
                            fontSize: 13,
                            fontWeight: isSelected ? 700 : 500,
                            color: isSelected ? 'var(--accent)' : 'var(--text-primary)',
                            background: isSelected ? 'rgba(139, 94, 60, 0.1)' : 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            textAlign: 'left',
                            transition: 'background 0.15s',
                          }}
                          onMouseEnter={(e) => {
                            if (!isSelected) e.currentTarget.style.background = 'var(--bg-secondary)'
                          }}
                          onMouseLeave={(e) => {
                            if (!isSelected) e.currentTarget.style.background = 'transparent'
                          }}
                        >
                          <span>{m.nombre}</span>
                          {isSelected && <Check size={14} style={{ color: 'var(--accent)' }} />}
                        </button>
                      )
                    })}

                    {/* Opción 'Otra' siempre de última en cualquier búsqueda */}
                    <div style={{ borderTop: '1px solid var(--border)', marginTop: 4, paddingTop: 4 }}>
                      <button
                        type="button"
                        onClick={() => handleSelectMarca({ id_marca: String(otraBrandId), nombre: 'Otra' })}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          width: '100%',
                          padding: '8px 12px',
                          borderRadius: 8,
                          fontSize: 13,
                          fontWeight: 700,
                          color: isOtraSelected ? 'var(--accent)' : 'var(--text-primary)',
                          background: isOtraSelected ? 'rgba(139, 94, 60, 0.1)' : 'transparent',
                          border: 'none',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                        onMouseEnter={(e) => {
                          if (!isOtraSelected) e.currentTarget.style.background = 'var(--bg-secondary)'
                        }}
                        onMouseLeave={(e) => {
                          if (!isOtraSelected) e.currentTarget.style.background = 'transparent'
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>🏷️</span>
                          <span>Otra (Ingresar nombre...)</span>
                        </span>
                        {isOtraSelected && <Check size={14} style={{ color: 'var(--accent)' }} />}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Campo para ingresar el nombre de la otra marca */}
              {isOtraSelected && (
                <div style={{ marginTop: 8 }}>
                  <label htmlFor="product-otra-marca" className="field-label" style={{ fontSize: 12, marginBottom: 4 }}>
                    Nombre de la Marca *
                  </label>
                  <input
                    id="product-otra-marca"
                    className="field-input"
                    value={form.otra_marca || ''}
                    onChange={(e) => set('otra_marca', e.target.value)}
                    placeholder="Ej. Canabbis, Gucci, Levi's..."
                    required
                  />
                </div>
              )}
            </div>

            {/* Estado de la prenda (Opciones reales de catalogo.estados_prenda) */}
            <div className="field">
              <label htmlFor="product-estado" className="field-label">Estado de la Prenda *</label>
              <select
                id="product-estado"
                className="field-input"
                value={form.id_estado_prenda || ''}
                onChange={(e) => {
                  const idNum = Number(e.target.value)
                  const matched = estadosPrendaList.find(x => x.id_estado_prenda === idNum)
                  set('id_estado_prenda', idNum)
                  set('condition', matched?.nombre || 'Buen estado')
                }}
                required
              >
                {estadosPrendaList.map(opt => (
                  <option key={opt.id_estado_prenda} value={opt.id_estado_prenda}>
                    {opt.nombre}
                  </option>
                ))}
              </select>
            </div>

            {/* Talla */}
            <div className="field">
              <label htmlFor="product-talla" className="field-label">Talla *</label>
              <select
                id="product-talla"
                className="field-input"
                value={form.size}
                onChange={(e) => set('size', e.target.value)}
                required
              >
                {TALLAS_COMUNES.map(t => (
                  <option key={t} value={t}>Talla {t}</option>
                ))}
              </select>
            </div>

            {/* Precio & Stock */}
            <div className="field">
              <label htmlFor="product-precio" className="field-label">Precio de Venta (COP) *</label>
              <div className="field-prefix-wrapper">
                <span className="field-prefix">$</span>
                <input
                  id="product-precio"
                  className="field-input with-prefix"
                  type="number"
                  min="1000"
                  step="any"
                  placeholder="Ej. 35000"
                  value={form.price === 0 || form.price === '' ? '' : form.price}
                  onChange={(e) => set('price', e.target.value === '' ? 0 : Number.parseFloat(e.target.value))}
                  required
                />
              </div>
            </div>

            {/* Estado de Publicación */}
            <div className="field">
              <label htmlFor="product-status" className="field-label">Estado de Publicación</label>
              <select
                id="product-status"
                className="field-input"
                value={form.status}
                onChange={(e) => set('status', e.target.value as ProductStatus)}
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>

            {/* Color (Selección cerrada sin escribir) */}
            <div className="field">
              <label htmlFor="product-color" className="field-label">Color *</label>
              <select
                id="product-color"
                className="field-input"
                value={form.color || 'Combinado'}
                onChange={(e) => set('color', e.target.value)}
                required
              >
                {COLORES_OPTIONS.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Género */}
            <div className="field">
              <label htmlFor="product-gender" className="field-label">Género</label>
              <select
                id="product-gender"
                className="field-input"
                value={form.gender}
                onChange={(e) => set('gender', e.target.value)}
              >
                {GENEROS_OPTIONS.map(g => (
                  <option key={g.value} value={g.value}>{g.label}</option>
                ))}
              </select>
            </div>

            {/* Fotografía de la Prenda */}
            <div className="field col-span-2">
              <span className="field-label">Fotografía de la Prenda</span>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                <label 
                  htmlFor="imagen-upload"
                  style={{ 
                    width: 110, height: 110, border: '2px dashed var(--border)', 
                    borderRadius: 14, overflow: 'hidden', display: 'flex', 
                    alignItems: 'center', justifyContent: 'center', background: 'var(--bg-secondary)',
                    cursor: 'pointer', flexShrink: 0, transition: 'all 0.2s'
                  }}
                  title="Toca para subir foto de la prenda"
                >
                  {form.image_url ? (
                    <img src={form.image_url} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <div style={{ textAlign: 'center', padding: 8 }}>
                      <span style={{ fontSize: 24, color: 'var(--accent)', display: 'block' }}>+</span>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600 }}>Subir foto</span>
                    </div>
                  )}
                </label>

                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <input
                    id="imagen-upload"
                    type="file"
                    accept="image/png, image/jpeg, image/webp"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                  />
                  <button 
                    type="button"
                    onClick={() => document.getElementById('imagen-upload')?.click()}
                    style={{
                      background: 'var(--bg-secondary)', border: '1px solid var(--border)', color: 'var(--text-primary)',
                      borderRadius: 8, padding: '6px 12px', fontSize: 13, cursor: 'pointer',
                      fontWeight: 600, width: 'fit-content'
                    }}
                  >
                    Seleccionar de mi dispositivo
                  </button>

                  <label htmlFor="product-image-url" style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
                    O introduce el enlace de la imagen:
                  </label>
                  <input
                    id="product-image-url"
                    className="field-input"
                    value={(form.image_url as string) || ''}
                    onChange={(e) => set('image_url', e.target.value)}
                    placeholder="https://misitio.com/foto.jpg"
                  />
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="field col-span-2">
              <label htmlFor="product-description" className="field-label">Descripción</label>
              <textarea
                id="product-description"
                className="field-input field-textarea"
                rows={3}
                value={form.description}
                onChange={(e) => set('description', e.target.value)}
                placeholder="Describe los detalles, tela, uso o estilo de la prenda..."
              />
            </div>
          </div>

          {fieldError && (
            <div className="form-error" role="alert" aria-live="assertive">
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{fieldError}</span>
            </div>
          )}

          {/* Footer */}
          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting
                ? 'Guardando prenda...'
                : isEdit
                ? 'Guardar Cambios'
                : 'Publicar Prenda'}
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  )
}