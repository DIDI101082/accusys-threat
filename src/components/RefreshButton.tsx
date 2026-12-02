'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function RefreshButton() {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const router = useRouter()

  async function handleRefresh() {
    setLoading(true)
    setResult(null)
    try {
      const res = await fetch('/api/refresh', { method: 'POST' })
      const data = await res.json()
      if (data.success) {
        setResult(`✓ ${data.totalSaved} nuevas vulnerabilidades cargadas`)
        router.refresh()
      } else {
        setResult('Error al actualizar')
      }
    } catch {
      setResult('Error de conexión')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      {result && (
        <span style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 500 }}>
          {result}
        </span>
      )}
      <button
        onClick={handleRefresh}
        disabled={loading}
        style={{
          background: loading ? 'var(--gray-200)' : 'var(--navy)',
          color: loading ? 'var(--gray-400)' : 'white',
          padding: '8px 16px',
          borderRadius: 8,
          fontSize: 13,
          fontWeight: 600,
          border: 'none',
          cursor: loading ? 'not-allowed' : 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          transition: 'all 0.2s',
        }}
      >
        {loading ? (
          <>
            <span style={{
              display: 'inline-block',
              width: 12,
              height: 12,
              border: '2px solid var(--gray-400)',
              borderTopColor: 'var(--navy)',
              borderRadius: '50%',
              animation: 'spin 0.8s linear infinite',
            }} />
            Actualizando...
          </>
        ) : (
          <>↻ Actualizar ahora</>
        )}
      </button>
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  )
}
