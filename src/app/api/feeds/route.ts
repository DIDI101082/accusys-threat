import { NextResponse } from 'next/server'
import { FEEDS } from '@/lib/feeds'
import { parseFeed } from '@/lib/rss-parser'

export const runtime = 'nodejs'
export const maxDuration = 300 // 5 minutos

export async function POST(req: Request) {
  // Verificar CRON_SECRET para proteger el endpoint
  const authHeader = req.headers.get('authorization')
  const cronSecret = process.env.CRON_SECRET

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const results: Record<string, number> = {}
  let totalSaved = 0

  for (const feed of FEEDS) {
    try {
      const saved = await parseFeed(feed.source, feed.url)
      results[feed.source] = saved
      totalSaved += saved
    } catch (err) {
      console.error(`Error en feed ${feed.source}:`, err)
      results[feed.source] = -1 // error
    }
  }

  return NextResponse.json({
    success: true,
    totalSaved,
    results,
    timestamp: new Date().toISOString(),
  })
}

// GET para verificar que el endpoint existe
export async function GET() {
  return NextResponse.json({
    status: 'ok',
    feeds: FEEDS.length,
    message: 'Usar POST para actualizar feeds',
  })
}
