import { NextResponse } from 'next/server'
import { FEEDS } from '@/lib/feeds'
import { parseFeed } from '@/lib/rss-parser'
import { revalidatePath } from 'next/cache'

export const runtime = 'nodejs'
export const maxDuration = 300

// Endpoint público para el botón "Actualizar ahora" del dashboard
export async function POST() {
  const results: Record<string, number> = {}
  let totalSaved = 0

  for (const feed of FEEDS) {
    try {
      const saved = await parseFeed(feed.source, feed.url)
      results[feed.source] = saved
      totalSaved += saved
    } catch (err) {
      console.error(`Error en feed ${feed.source}:`, err)
      results[feed.source] = -1
    }
  }

  // Limpiar caché de Next.js para que el dashboard muestre datos frescos
  revalidatePath('/')

  return NextResponse.json({
    success: true,
    totalSaved,
    results,
    timestamp: new Date().toISOString(),
  })
}
