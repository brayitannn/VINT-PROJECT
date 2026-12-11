'use client'

import { useState } from 'react'
import {
  Plus,
  Edit3,
  Save,
  X,
  Loader2,
  Trash2,
  FolderOpen,
  Tag,
  Search,
  AlertTriangle,
} from 'lucide-react'

export interface CatalogCategory {
  id: string
  nombre: string
  descripcion?: string
  prendas_count?: number
}

export interface CatalogBrand {
  id_marca: string
  nombre: string
  prendas_count?: number
}

interface CatalogManagerProps {
  categories: CatalogCategory[]
  brands: CatalogBrand[]
  onCreateCategory: (nombre: string, descripcion?: string) => Promise<boolean>
  onUpdateCategory: (id: string, nombre: string, descripcion?: string) => Promise<boolean>
  onDeleteCategory: (id: string) => Promise<boolean>
  onCreateBrand: (nombre: string) => Promise<boolean>
  onUpdateBrand: (id: string, nombre: string) => Promise<boolean>
  onDeleteBrand: (id: string) => Promise<boolean>
  loading: boolean
}

type CatalogSubTab = 'categorias' | 'marcas'

interface PendingDelete {
  type: 'categoria' | 'marca'
  id: string
  nombre: string
  prendasCount?: number
}

const SYSTEM_BRANDS = new Set(['sin marca', 'otra'])

export function CatalogManager({
  categories,
  brands,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  onCreateBrand,
  onUpdateBrand,
  onDeleteBrand,
  loading,
}: CatalogManagerProps) {
  const [subTab, setSubTab] = useState<CatalogSubTab>('categorias')
  const [catSearch, setCatSearch] = useState('')
  const [brandSearch, setBrandSearch] = useState('')

  // Categories form states
  const [newCatName, setNewCatName] = useState('')
  const [newCatDesc, setNewCatDesc] = useState('')
  const [catError, setCatError] = useState<string | null>(null)
  const [catCreating, setCatCreating] = useState(false)
  const [editingCatId, setEditingCatId] = useState<string | null>(null)
  const [editCatName, setEditCatName] = useState('')
  const [editCatDesc, setEditCatDesc] = useState('')
  const [catSaving, setCatSaving] = useState(false)
  const [deletingCatId, setDeletingCatId] = useState<string | null>(null)

  // Brands form states
  const [newBrandName, setNewBrandName] = useState('')
  const [brandError, setBrandError] = useState<string | null>(null)
  const [brandCreating, setBrandCreating] = useState(false)
  const [editingBrandId, setEditingBrandId] = useState<string | null>(null)
  const [editBrandName, setEditBrandName] = useState('')
  const [brandSaving, setBrandSaving] = useState(false)
  const [deletingBrandId, setDeletingBrandId] = useState<string | null>(null)

  // Confirmation dialog state
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null)

  // Handlers for Categories
  const handleCreateCategory = async () => {
    const trimmed = newCatName.trim()
    if (!trimmed) {
      setCatError('Ingresa el nombre de la categoría.')
      return
    }
    if (trimmed.length < 2) {
      setCatError('El nombre de la categoría debe tener al menos 2 caracteres.')
      return
    }
    if (trimmed.length > 50) {
      setCatError('El nombre de la categoría no puede superar los 50 caracteres.')
      return
    }
    if (newCatDesc.trim().length > 200) {
      setCatError('La descripción no puede superar los 200 caracteres.')
      return
    }

    setCatError(null)
    setCatCreating(true)
    const ok = await onCreateCategory(trimmed, newCatDesc.trim() || undefined)
    setCatCreating(false)
    if (ok) {
      setNewCatName('')
      setNewCatDesc('')
    }
  }

  const handleSaveCatEdit = async (id: string) => {
    const trimmed = editCatName.trim()
    if (!trimmed || trimmed.length < 2 || trimmed.length > 50) return
    setCatSaving(true)
    const ok = await onUpdateCategory(id, trimmed, editCatDesc.trim() || undefined)
    setCatSaving(false)
    if (ok) {
      setEditingCatId(null)
    }
  }

  // Handlers for Brands
  const handleCreateBrand = async () => {
    const trimmed = newBrandName.trim()
    if (!trimmed) {
      setBrandError('Ingresa el nombre de la marca.')
      return
    }
    if (trimmed.length < 2) {
      setBrandError('El nombre de la marca debe tener al menos 2 caracteres.')
      return
    }
    if (trimmed.length > 50) {
      setBrandError('El nombre de la marca no puede superar los 50 caracteres.')
      return
    }

    setBrandError(null)
    setBrandCreating(true)
    const ok = await onCreateBrand(trimmed)
    setBrandCreating(false)
    if (ok) {
      setNewBrandName('')
    }
  }

  const handleSaveBrandEdit = async (id: string) => {
    const trimmed = editBrandName.trim()
    if (!trimmed || trimmed.length < 2 || trimmed.length > 50) return
    setBrandSaving(true)
    const ok = await onUpdateBrand(id, trimmed)
    setBrandSaving(false)
    if (ok) {
      setEditingBrandId(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return
    const { type, id } = pendingDelete

    if (type === 'categoria') {
      setDeletingCatId(id)
      const ok = await onDeleteCategory(id)
      setDeletingCatId(null)
      if (ok) setPendingDelete(null)
    } else {
      setDeletingBrandId(id)
      const ok = await onDeleteBrand(id)
      setDeletingBrandId(null)
      if (ok) setPendingDelete(null)
    }
  }

  const filteredCategories = categories.filter((c) => {
    const q = catSearch.trim().toLowerCase()
    if (!q) return true
    return (
      c.nombre.toLowerCase().includes(q) ||
      (c.descripcion || '').toLowerCase().includes(q) ||
      c.id.includes(q)
    )
  })

  const filteredBrands = brands.filter((b) => {
    const q = brandSearch.trim().toLowerCase()
    if (!q) return true
    return b.nombre.toLowerCase().includes(q) || b.id_marca.includes(q)
  })

  if (loading && categories.length === 0 && brands.length === 0) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 60 }}>
        <Loader2 size={32} className="animate-spin" style={{ color: 'var(--accent)' }} />
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Sub tabs selector */}
      <div style={{
        display: 'flex',
        gap: 12,
        borderBottom: '1px solid var(--border)',
        paddingBottom: 12,
        flexWrap: 'wrap',
      }}>
        <button
          type="button"
          onClick={() => setSubTab('categorias')}
          style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '8px 16px', borderRadius: 8, border: 'none',
            backgroundColor: subTab === 'categorias' ? 'var(--accent-light)' : 'transparent',
            color: subTab === 'categorias' ? 'var(--accent)' : 'var(--text-secondary)',
            fontSize: 14, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s',
          }}
        >
          <FolderOpen size={16} />
          Categorías ({categories.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('marcas')}
          style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '8px 16px', borderRadius: 8, border: 'none',
            backgroundColor: subTab === 'marcas' ? 'var(--accent-light)' : 'transparent',
            color: subTab === 'marcas' ? 'var(--accent)' : 'var(--text-secondary)',
            fontSize: 14, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s',
          }}
        >
          <Tag size={16} />
          Marcas ({brands.length})
        </button>
      </div>

      {subTab === 'categorias' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Create category card */}
          <div style={{
            backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)',
            borderRadius: 20, padding: 24,
          }}>
            <h3 style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 4 }}>
              Crear nueva categoría
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
              Añade una categoría a la base de datos para que esté disponible en los filtros y al publicar prendas.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  value={newCatName}
                  maxLength={50}
                  onChange={(e) => {
                    setNewCatName(e.target.value)
                    if (catError) setCatError(null)
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && handleCreateCategory()}
                  placeholder="Nombre de la categoría (ej: Vestidos Vintage)"
                  style={{
                    flex: '1 1 250px', padding: '10px 16px', borderRadius: 12, fontSize: 14,
                    border: '1px solid var(--border)', backgroundColor: 'var(--bg-primary)',
                    color: 'var(--text-primary)', outline: 'none',
                    fontFamily: "'DM Sans', sans-serif", boxSizing: 'border-box',
                  }}
                />
                <input
                  type="text"
                  value={newCatDesc}
                  maxLength={200}
                  onChange={(e) => {
                    setNewCatDesc(e.target.value)
                    if (catError) setCatError(null)
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && handleCreateCategory()}
                  placeholder="Descripción (opcional)"
                  style={{
                    flex: '2 1 400px', padding: '10px 16px', borderRadius: 12, fontSize: 14,
                    border: '1px solid var(--border)', backgroundColor: 'var(--bg-primary)',
                    color: 'var(--text-primary)', outline: 'none',
                    fontFamily: "'DM Sans', sans-serif", boxSizing: 'border-box',
                  }}
                />
              </div>
              {catError && (
                <p style={{ margin: 0, fontSize: 13, color: '#EF4444', fontWeight: 500 }}>
                  {catError}
                </p>
              )}
              <button
                type="button"
                onClick={handleCreateCategory}
                disabled={catCreating || !newCatName.trim()}
                style={{
                  alignSelf: 'flex-start',
                  padding: '10px 20px', borderRadius: 12, border: 'none',
                  backgroundColor: 'var(--accent)', color: 'white',
                  fontSize: 14, fontWeight: 600,
                  cursor: catCreating || !newCatName.trim() ? 'not-allowed' : 'pointer',
                  display: 'flex', alignItems: 'center', gap: 8,
                  opacity: catCreating || !newCatName.trim() ? 0.6 : 1,
                  transition: 'opacity 0.2s',
                }}
              >
                {catCreating ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                Crear Categoría
              </button>
            </div>
          </div>

          {/* Search & list categories */}
          <div style={{
            backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)',
            borderRadius: 20, overflow: 'hidden',
          }}>
            <div style={{
              padding: '16px 24px',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                Categorías registradas ({filteredCategories.length} de {categories.length})
              </span>
              <div style={{ position: 'relative', minWidth: 240 }}>
                <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  value={catSearch}
                  onChange={(e) => setCatSearch(e.target.value)}
                  placeholder="Buscar categoría..."
                  style={{
                    width: '100%', padding: '8px 12px 8px 34px', borderRadius: 10, fontSize: 13,
                    border: '1px solid var(--border)', backgroundColor: 'var(--bg-primary)',
                    color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: 640 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', backgroundColor: 'var(--bg-secondary)' }}>
                    <th style={{ padding: '14px 24px', fontSize: 13, fontWeight: 700, color: 'var(--text-muted)' }}>ID</th>
                    <th style={{ padding: '14px 24px', fontSize: 13, fontWeight: 700, color: 'var(--text-muted)' }}>Nombre</th>
                    <th style={{ padding: '14px 24px', fontSize: 13, fontWeight: 700, color: 'var(--text-muted)' }}>Descripción</th>
                    <th style={{ padding: '14px 24px', fontSize: 13, fontWeight: 700, color: 'var(--text-muted)' }}>Uso</th>
                    <th style={{ padding: '14px 24px', fontSize: 13, fontWeight: 700, color: 'var(--text-muted)', textAlign: 'right' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCategories.map((cat) => {
                    const isEditing = editingCatId === cat.id
                    return (
                      <tr key={cat.id} style={{ borderBottom: '1px solid var(--border)', transition: 'background-color 0.2s' }}>
                        <td style={{ padding: '14px 24px', fontSize: 14, color: 'var(--text-muted)' }}>{cat.id}</td>
                        <td style={{ padding: '14px 24px', fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                          {isEditing ? (
                            <input
                              type="text"
                              value={editCatName}
                              maxLength={50}
                              onChange={(e) => setEditCatName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveCatEdit(cat.id)
                                if (e.key === 'Escape') setEditingCatId(null)
                              }}
                              autoFocus
                              style={{
                                padding: '6px 12px', borderRadius: 8, fontSize: 14,
                                border: '1px solid var(--accent)', backgroundColor: 'var(--bg-primary)',
                                color: 'var(--text-primary)', outline: 'none',
                                width: '100%', boxSizing: 'border-box',
                              }}
                            />
                          ) : (
                            cat.nombre
                          )}
                        </td>
                        <td style={{ padding: '14px 24px', fontSize: 14, color: 'var(--text-secondary)' }}>
                          {isEditing ? (
                            <input
                              type="text"
                              value={editCatDesc}
                              maxLength={200}
                              onChange={(e) => setEditCatDesc(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveCatEdit(cat.id)
                                if (e.key === 'Escape') setEditingCatId(null)
                              }}
                              placeholder="Descripción (opcional)"
                              style={{
                                padding: '6px 12px', borderRadius: 8, fontSize: 14,
                                border: '1px solid var(--accent)', backgroundColor: 'var(--bg-primary)',
                                color: 'var(--text-primary)', outline: 'none',
                                width: '100%', boxSizing: 'border-box',
                              }}
                            />
                          ) : (
                            cat.descripcion || '—'
                          )}
                        </td>
                        <td style={{ padding: '14px 24px', fontSize: 12 }}>
                          {typeof cat.prendas_count === 'number' ? (
                            <span style={{
                              padding: '3px 10px', borderRadius: 999, fontWeight: 600,
                              backgroundColor: cat.prendas_count > 0 ? 'rgba(139, 94, 60, 0.12)' : 'var(--bg-secondary)',
                              color: cat.prendas_count > 0 ? 'var(--accent)' : 'var(--text-muted)',
                            }}>
                              {cat.prendas_count} {cat.prendas_count === 1 ? 'prenda' : 'prendas'}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>—</span>
                          )}
                        </td>
                        <td style={{ padding: '14px 24px', textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleSaveCatEdit(cat.id)}
                                  disabled={catSaving || editCatName.trim().length < 2}
                                  style={{
                                    border: 'none', padding: '6px 12px', borderRadius: 8,
                                    backgroundColor: 'var(--accent)', color: 'white',
                                    fontSize: 12, fontWeight: 600, cursor: 'pointer',
                                    display: 'flex', alignItems: 'center', gap: 4,
                                  }}
                                >
                                  {catSaving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                                  Guardar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingCatId(null)}
                                  style={{
                                    border: '1px solid var(--border)', padding: '6px 12px', borderRadius: 8,
                                    backgroundColor: 'var(--bg-primary)', color: 'var(--text-secondary)',
                                    fontSize: 12, fontWeight: 600, cursor: 'pointer',
                                    display: 'flex', alignItems: 'center', gap: 4,
                                  }}
                                >
                                  <X size={12} />
                                  Cancelar
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCatId(cat.id)
                                    setEditCatName(cat.nombre)
                                    setEditCatDesc(cat.descripcion || '')
                                  }}
                                  style={{
                                    border: '1px solid var(--border)', padding: '6px 12px', borderRadius: 8,
                                    backgroundColor: 'var(--bg-primary)', color: 'var(--text-secondary)',
                                    fontSize: 12, fontWeight: 600, cursor: 'pointer',
                                    display: 'flex', alignItems: 'center', gap: 4, transition: 'all 0.2s',
                                  }}
                                >
                                  <Edit3 size={12} />
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDelete({
                                    type: 'categoria',
                                    id: cat.id,
                                    nombre: cat.nombre,
                                    prendasCount: cat.prendas_count,
                                  })}
                                  disabled={deletingCatId === cat.id}
                                  style={{
                                    border: 'none', padding: '6px 12px', borderRadius: 8,
                                    backgroundColor: 'rgba(239, 68, 68, 0.1)', color: 'rgb(239, 68, 68)',
                                    fontSize: 12, fontWeight: 600, cursor: 'pointer',
                                    display: 'flex', alignItems: 'center', gap: 4, transition: 'all 0.2s',
                                  }}
                                >
                                  {deletingCatId === cat.id ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                                  Eliminar
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                  {filteredCategories.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 14 }}>
                        {catSearch ? `No se encontraron categorías para "${catSearch}".` : 'No hay categorías registradas en el sistema.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'marcas' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* Create brand card */}
          <div style={{
            backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)',
            borderRadius: 20, padding: 24,
          }}>
            <h3 style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 4 }}>
              Crear nueva marca
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
              Añade una marca a la base de datos para que aparezca al publicar prendas.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  value={newBrandName}
                  maxLength={50}
                  onChange={(e) => {
                    setNewBrandName(e.target.value)
                    if (brandError) setBrandError(null)
                  }}
                  placeholder="Nombre de la marca (ej: Patagonia)"
                  onKeyDown={(e) => e.key === 'Enter' && handleCreateBrand()}
                  style={{
                    flex: '1 1 260px', padding: '10px 16px', borderRadius: 12, fontSize: 14,
                    border: '1px solid var(--border)', backgroundColor: 'var(--bg-primary)',
                    color: 'var(--text-primary)', outline: 'none',
                    fontFamily: "'DM Sans', sans-serif", boxSizing: 'border-box',
                  }}
                />
                <button
                  type="button"
                  onClick={handleCreateBrand}
                  disabled={brandCreating || !newBrandName.trim()}
                  style={{
                    padding: '10px 20px', borderRadius: 12, border: 'none',
                    backgroundColor: 'var(--accent)', color: 'white',
                    fontSize: 14, fontWeight: 600,
                    cursor: brandCreating || !newBrandName.trim() ? 'not-allowed' : 'pointer',
                    display: 'flex', alignItems: 'center', gap: 8,
                    opacity: brandCreating || !newBrandName.trim() ? 0.6 : 1,
                    transition: 'opacity 0.2s',
                  }}
                >
                  {brandCreating ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                  Crear Marca
                </button>
              </div>
              {brandError && (
                <p style={{ margin: 0, fontSize: 13, color: '#EF4444', fontWeight: 500 }}>
                  {brandError}
                </p>
              )}
            </div>
          </div>

          {/* Search & list brands */}
          <div style={{
            backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)',
            borderRadius: 20, overflow: 'hidden',
          }}>
            <div style={{
              padding: '16px 24px',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                Marcas registradas ({filteredBrands.length} de {brands.length})
              </span>
              <div style={{ position: 'relative', minWidth: 240 }}>
                <Search size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  value={brandSearch}
                  onChange={(e) => setBrandSearch(e.target.value)}
                  placeholder="Buscar marca..."
                  style={{
                    width: '100%', padding: '8px 12px 8px 34px', borderRadius: 10, fontSize: 13,
                    border: '1px solid var(--border)', backgroundColor: 'var(--bg-primary)',
                    color: 'var(--text-primary)', outline: 'none', boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: 560 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)', backgroundColor: 'var(--bg-secondary)' }}>
                    <th style={{ padding: '14px 24px', fontSize: 13, fontWeight: 700, color: 'var(--text-muted)' }}>ID</th>
                    <th style={{ padding: '14px 24px', fontSize: 13, fontWeight: 700, color: 'var(--text-muted)' }}>Nombre</th>
                    <th style={{ padding: '14px 24px', fontSize: 13, fontWeight: 700, color: 'var(--text-muted)' }}>Uso</th>
                    <th style={{ padding: '14px 24px', fontSize: 13, fontWeight: 700, color: 'var(--text-muted)', textAlign: 'right' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBrands.map((brand) => {
                    const isEditing = editingBrandId === brand.id_marca
                    const isSystemBrand = SYSTEM_BRANDS.has(brand.nombre.toLowerCase())
                    return (
                      <tr key={brand.id_marca} style={{ borderBottom: '1px solid var(--border)', transition: 'background-color 0.2s' }}>
                        <td style={{ padding: '14px 24px', fontSize: 14, color: 'var(--text-muted)' }}>{brand.id_marca}</td>
                        <td style={{ padding: '14px 24px', fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                          {isEditing ? (
                            <input
                              type="text"
                              value={editBrandName}
                              maxLength={50}
                              onChange={(e) => setEditBrandName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveBrandEdit(brand.id_marca)
                                if (e.key === 'Escape') setEditingBrandId(null)
                              }}
                              autoFocus
                              style={{
                                padding: '6px 12px', borderRadius: 8, fontSize: 14,
                                border: '1px solid var(--accent)', backgroundColor: 'var(--bg-primary)',
                                color: 'var(--text-primary)', outline: 'none',
                                width: '100%', boxSizing: 'border-box',
                              }}
                            />
                          ) : (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                              {brand.nombre}
                              {isSystemBrand && (
                                <span style={{
                                  fontSize: 10, fontWeight: 700, textTransform: 'uppercase',
                                  padding: '2px 7px', borderRadius: 999,
                                  backgroundColor: 'var(--bg-secondary)', color: 'var(--text-muted)',
                                  border: '1px solid var(--border)',
                                }}>
                                  Base
                                </span>
                              )}
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '14px 24px', fontSize: 12 }}>
                          {typeof brand.prendas_count === 'number' ? (
                            <span style={{
                              padding: '3px 10px', borderRadius: 999, fontWeight: 600,
                              backgroundColor: brand.prendas_count > 0 ? 'rgba(139, 94, 60, 0.12)' : 'var(--bg-secondary)',
                              color: brand.prendas_count > 0 ? 'var(--accent)' : 'var(--text-muted)',
                            }}>
                              {brand.prendas_count} {brand.prendas_count === 1 ? 'prenda' : 'prendas'}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>—</span>
                          )}
                        </td>
                        <td style={{ padding: '14px 24px', textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleSaveBrandEdit(brand.id_marca)}
                                  disabled={brandSaving || editBrandName.trim().length < 2}
                                  style={{
                                    border: 'none', padding: '6px 12px', borderRadius: 8,
                                    backgroundColor: 'var(--accent)', color: 'white',
                                    fontSize: 12, fontWeight: 600, cursor: 'pointer',
                                    display: 'flex', alignItems: 'center', gap: 4,
                                  }}
                                >
                                  {brandSaving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                                  Guardar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingBrandId(null)}
                                  style={{
                                    border: '1px solid var(--border)', padding: '6px 12px', borderRadius: 8,
                                    backgroundColor: 'var(--bg-primary)', color: 'var(--text-secondary)',
                                    fontSize: 12, fontWeight: 600, cursor: 'pointer',
                                    display: 'flex', alignItems: 'center', gap: 4,
                                  }}
                                >
                                  <X size={12} />
                                  Cancelar
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={isSystemBrand}
                                  title={isSystemBrand ? 'Opción base del sistema' : 'Editar marca'}
                                  onClick={() => {
                                    setEditingBrandId(brand.id_marca)
                                    setEditBrandName(brand.nombre)
                                  }}
                                  style={{
                                    border: '1px solid var(--border)', padding: '6px 12px', borderRadius: 8,
                                    backgroundColor: 'var(--bg-primary)', color: 'var(--text-secondary)',
                                    fontSize: 12, fontWeight: 600,
                                    cursor: isSystemBrand ? 'not-allowed' : 'pointer',
                                    opacity: isSystemBrand ? 0.45 : 1,
                                    display: 'flex', alignItems: 'center', gap: 4, transition: 'all 0.2s',
                                  }}
                                >
                                  <Edit3 size={12} />
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  disabled={isSystemBrand || deletingBrandId === brand.id_marca}
                                  title={isSystemBrand ? 'Opción base del sistema' : 'Eliminar marca'}
                                  onClick={() => setPendingDelete({
                                    type: 'marca',
                                    id: brand.id_marca,
                                    nombre: brand.nombre,
                                    prendasCount: brand.prendas_count,
                                  })}
                                  style={{
                                    border: 'none', padding: '6px 12px', borderRadius: 8,
                                    backgroundColor: 'rgba(239, 68, 68, 0.1)', color: 'rgb(239, 68, 68)',
                                    fontSize: 12, fontWeight: 600,
                                    cursor: isSystemBrand ? 'not-allowed' : 'pointer',
                                    opacity: isSystemBrand ? 0.45 : 1,
                                    display: 'flex', alignItems: 'center', gap: 4, transition: 'all 0.2s',
                                  }}
                                >
                                  {deletingBrandId === brand.id_marca ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                                  Eliminar
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                  {filteredBrands.length === 0 && (
                    <tr>
                      <td colSpan={4} style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 14 }}>
                        {brandSearch ? `No se encontraron marcas para "${brandSearch}".` : 'No hay marcas registradas en el sistema.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation dialog for deleting category/brand */}
      {pendingDelete && (
        <div
          style={{
            position: 'fixed', inset: 0, zIndex: 10000,
            backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
          }}
          onClick={() => setPendingDelete(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%', maxWidth: 420,
              backgroundColor: 'var(--bg-card)', border: '1px solid var(--border)',
              borderRadius: 20, padding: 28,
              boxShadow: '0 24px 48px rgba(0,0,0,0.2)',
            }}
          >
            <div style={{
              width: 48, height: 48, borderRadius: 14,
              backgroundColor: 'rgba(239, 68, 68, 0.1)',
              color: '#EF4444', display: 'flex', alignItems: 'center', justifyContent: 'center',
              marginBottom: 16,
            }}>
              <AlertTriangle size={24} />
            </div>
            <h3 style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 800, color: 'var(--text-primary)' }}>
              Eliminar {pendingDelete.type}
            </h3>
            <p style={{ margin: '0 0 16px', fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              ¿Estás seguro de que deseas eliminar <strong>{pendingDelete.nombre}</strong>? Esta acción no se puede deshacer.
            </p>
            {typeof pendingDelete.prendasCount === 'number' && pendingDelete.prendasCount > 0 && (
              <div style={{
                padding: '10px 14px', borderRadius: 10, marginBottom: 16,
                backgroundColor: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.3)',
                fontSize: 13, color: '#D97706', lineHeight: 1.4,
              }}>
                Actualmente hay {pendingDelete.prendasCount} {pendingDelete.prendasCount === 1 ? 'prenda asociada' : 'prendas asociadas'} a esta {pendingDelete.type}; no podrá eliminarse mientras siga en uso.
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                style={{
                  padding: '10px 18px', borderRadius: 10,
                  border: '1px solid var(--border)', backgroundColor: 'var(--bg-primary)',
                  color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, cursor: 'pointer',
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deletingCatId !== null || deletingBrandId !== null}
                style={{
                  padding: '10px 18px', borderRadius: 10, border: 'none',
                  backgroundColor: '#EF4444', color: 'white',
                  fontSize: 13, fontWeight: 700, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 6,
                }}
              >
                {(deletingCatId !== null || deletingBrandId !== null)
                  ? <Loader2 size={14} className="animate-spin" />
                  : <Trash2 size={14} />}
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
