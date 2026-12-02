import { NextResponse } from 'next/server'
import { FEEDS } from '@/lib/feeds'
import { parseFeed } from '@/lib/rss-parser'

export const runtime = 'nodejs'
export const maxDuration = 300

export async function GET(req: Request) {
  // Vercel llama al cron con este header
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
      console.error(`[CRON] Error en feed ${feed.source}:`, err)
      results[feed.source] = -1
    }
  }

  console.log(`[CRON] Completado. Total nuevas: ${totalSaved}`)

  return NextResponse.json({
    success: true,
    totalSaved,
    results,
    timestamp: new Date().toISOString(),
  })
}
