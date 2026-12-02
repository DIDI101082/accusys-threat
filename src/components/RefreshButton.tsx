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
        setResult(`✓ ${data.totalSaved} nuevas`)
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
    <div className="flex items-center gap-3">
      {result && (
        <span className="text-xs text-[#1ac56e] font-medium">{result}</span>
      )}
      <button
        onClick={handleRefresh}
        disabled={loading}
        className={`btn flex items-center gap-1.5 ${
          loading ? 'btn-ghost opacity-60 cursor-not-allowed' : 'btn-primary'
        }`}
      >
        {loading ? (
          <>
            <span className="inline-block w-3 h-3 border-2 border-white/30 border-t-white
                             rounded-full animate-spin" />
            Actualizando…
          </>
        ) : (
          <>↻ Actualizar ahora</>
        )}
      </button>
    </div>
  )
}
