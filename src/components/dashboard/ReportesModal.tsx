'use client'

import React, { useState } from 'react'
import { X, FileText, FileSpreadsheet, Loader2, AlertCircle } from 'lucide-react'
import { VintSelect } from '@/components/ui/VintSelect'
import { descargarReporte, type FormatoReporte } from '@/services/reportes'

interface ReportesModalProps {
  isOpen: boolean
  onClose: () => void
}

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

export function ReportesModal({ isOpen, onClose }: ReportesModalProps) {
  const ahora = new Date()
  const [mes, setMes] = useState(ahora.getMonth() + 1)
  const [anio, setAnio] = useState(ahora.getFullYear())
  const [cargando, setCargando] = useState<FormatoReporte | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (!isOpen) return null

  const opcionesMes = MESES.map((nombre, i) => ({ value: String(i + 1), label: nombre }))
  const opcionesAnio = Array.from({ length: 3 }, (_, i) => ahora.getFullYear() - i).map(a => ({
    value: String(a),
    label: String(a),
  }))

  async function handleDescargar(formato: FormatoReporte) {
    setError(null)
    setCargando(formato)
    try {
      await descargarReporte(formato, { anio, mes })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo generar el reporte.')
    } finally {
      setCargando(null)
    }
  }

  return (
    <>
      <style>{`
        .reportes-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.4);
          backdrop-filter: blur(8px);
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
          animation: overlayFadeIn 0.3s ease;
          padding: 24px;
        }

        .reportes-content {
          background: var(--bg-primary);
          width: 90%;
          max-width: 560px;
          border-radius: 32px;
          border: 1px solid var(--border);
          box-shadow: 0 25px 50px -12px rgba(0,0,0,0.25);
          overflow: hidden;
          animation: modalSlideUp 0.4s cubic-bezier(0.16, 1, 0.3, 1);
          display: flex;
          flex-direction: column;
        }

        .reportes-header {
          padding: 24px 32px;
          border-bottom: 1px solid var(--border);
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: var(--bg-card);
        }

        .reportes-body {
          padding: 28px 32px 32px;
          display: flex;
          flex-direction: column;
          gap: 24px;
        }

        .reportes-periodo-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 14px;
        }

        .reportes-descargas {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .reportes-btn {
          display: flex;
          align-items: center;
          gap: 14px;
          padding: 16px 20px;
          border-radius: 18px;
          border: 1px solid var(--border);
          background: var(--bg-card);
          cursor: pointer;
          transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
          text-align: left;
          font-family: inherit;
        }

        .reportes-btn:hover:not(:disabled) {
          transform: translateY(-2px);
          border-color: var(--accent);
          box-shadow: 0 10px 24px rgba(0,0,0,0.06);
        }

        .reportes-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .reportes-btn-icon {
          width: 44px;
          height: 44px;
          border-radius: 14px;
          background: rgba(139, 94, 60, 0.1);
          color: var(--accent);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .reportes-btn-titulo {
          font-size: 15px;
          font-weight: 700;
          color: var(--text-primary);
        }

        .reportes-btn-sub {
          font-size: 12.5px;
          color: var(--text-muted);
          margin-top: 2px;
        }

        .reportes-error {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 12px 16px;
          border-radius: 14px;
          background: rgba(239, 68, 68, 0.08);
          color: #EF4444;
          font-size: 13px;
        }

        @keyframes overlayFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes modalSlideUp {
          from { opacity: 0; transform: translateY(40px) scale(0.95); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        @media (max-width: 640px) {
          .reportes-overlay { padding: 12px; align-items: flex-end; }
          .reportes-content { width: 100%; border-radius: 24px 24px 0 0; max-width: 100%; }
          .reportes-header { padding: 20px 20px; }
          .reportes-body { padding: 20px 20px 28px; }
          .reportes-periodo-row { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="reportes-overlay" onClick={onClose}>
        <div className="reportes-content" onClick={e => e.stopPropagation()}>
          <div className="reportes-header">
            <div>
              <h2 style={{ fontSize: 22, fontWeight: 800, fontFamily: "'Playfair Display', serif", margin: '0 0 4px', color: 'var(--text-primary)' }}>
                Reportes de ventas
              </h2>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
                Exporta tus ventas del periodo en PDF o Excel
              </p>
            </div>
            <button
              onClick={onClose}
              style={{
                background: 'var(--bg-secondary)',
                border: 'none',
                width: 40, height: 40,
                borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer',
                color: 'var(--text-secondary)'
              }}
            >
              <X size={20} />
            </button>
          </div>

          <div className="reportes-body">
            <div>
              <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                Periodo
              </p>
              <div className="reportes-periodo-row">
                <VintSelect value={String(mes)} onChange={v => setMes(Number(v))} options={opcionesMes} />
                <VintSelect value={String(anio)} onChange={v => setAnio(Number(v))} options={opcionesAnio} />
              </div>
            </div>

            {error && (
              <div className="reportes-error">
                <AlertCircle size={16} />
                {error}
              </div>
            )}

            <div className="reportes-descargas">
              <button
                type="button"
                className="reportes-btn"
                disabled={cargando !== null}
                onClick={() => handleDescargar('pdf')}
              >
                <div className="reportes-btn-icon">
                  {cargando === 'pdf' ? <Loader2 size={20} className="animate-spin" /> : <FileText size={20} />}
                </div>
                <div>
                  <div className="reportes-btn-titulo">{cargando === 'pdf' ? 'Generando PDF…' : 'Descargar PDF'}</div>
                  <div className="reportes-btn-sub">Resumen, gráficas, transacciones y liquidación</div>
                </div>
              </button>

              <button
                type="button"
                className="reportes-btn"
                disabled={cargando !== null}
                onClick={() => handleDescargar('excel')}
              >
                <div className="reportes-btn-icon">
                  {cargando === 'excel' ? <Loader2 size={20} className="animate-spin" /> : <FileSpreadsheet size={20} />}
                </div>
                <div>
                  <div className="reportes-btn-titulo">{cargando === 'excel' ? 'Generando Excel…' : 'Descargar Excel'}</div>
                  <div className="reportes-btn-sub">4 hojas con fórmulas: resumen, transacciones, prendas y liquidación</div>
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
