/**
 * /api/refresh — Actualiza vulnerabilidades desde RSS
 * + detecta nuevas críticas y envía alerta a Teams
 * + enriquece automáticamente con NVD las que tienen CVE sin CVSS (Fase 5)
 *
 * Se ejecuta automáticamente cada 6hs via cron de Vercel (vercel.json)
 * También acepta POST manual desde el botón "Actualizar ahora" del dashboard.
 */

import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { XMLParser } from 'fast-xml-parser'
import { sendTeamsAlert, type VulnAlertPayload } from '@/lib/teams-alert'

const FEEDS = [
  { name: 'CISA KEV',         url: 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json', type: 'json' },
  { name: 'NVD Recent',       url: 'https://nvd.nist.gov/feeds/xml/cve/misc/nvd-rss-analyzed.xml' },
  { name: 'Bleeping Computer',url: 'https://www.bleepingcomputer.com/feed/' },
  { name: 'The Hacker News',  url: 'https://feeds.feedburner.com/TheHackersNews' },
  { name: 'Krebs on Security',url: 'https://krebsonsecurity.com/feed/' },
  { name: 'Threatpost',       url: 'https://threatpost.com/feed/' },
  { name: 'Dark Reading',     url: 'https://www.darkreading.com/rss.xml' },
  { name: 'SecurityWeek',     url: 'https://feeds.feedburner.com/securityweek' },
  { name: 'CVE Details',      url: 'https://www.cvedetails.com/vulnerability-feed.php?vendor_id=0&product_id=0&version_id=0&hasexp=0&opdos=0&opec=0&opov=0&opcsrf=0&opgpriv=0&opsqli=0&opxss=0&opdirt=0&opmemc=0&ophttprs=0&opbyp=0&opfileinc=0&opginf=0&cvssscoremin=0&cvssscoremax=0&year=0&month=0&cweid=0&order=1&trc=0&sha=4f4e3e3a9fba&rss=1' },
  { name: 'Rapid7',           url: 'https://blog.rapid7.com/rss/' },
]

const NVD_API = 'https://services.nvd.nist.gov/rest/json/cves/2.0'
// Rate limit NVD: 5 req/30s sin API key, 50 req/30s con API key
const NVD_DELAY_MS = process.env.NVD_API_KEY ? 700 : 6500

function detectSeverity(title: string, description: string, cvss?: number): string {
  if (cvss !== undefined) {
    if (cvss >= 9.0) return 'Critical'
    if (cvss >= 7.0) return 'High'
    if (cvss >= 4.0) return 'Medium'
    return 'Low'
  }
  const text = `${title} ${description}`.toLowerCase()
  if (text.includes('critical') || text.includes('remote code execution') || text.includes('rce') || text.includes('zero-day') || text.includes('0-day')) return 'Critical'
  if (text.includes('high') || text.includes('privilege escalation') || text.includes('authentication bypass')) return 'High'
  if (text.includes('medium') || text.includes('cross-site') || text.includes('xss')) return 'Medium'
  return 'Low'
}

function extractCVEs(text: string): string[] {
  const matches = text.match(/CVE-\d{4}-\d{4,7}/gi)
  return matches ? Array.from(new Set(matches.map(c => c.toUpperCase()))) : []
}

function parseCVSS(text: string): number | null {
  const m = text.match(/CVSS[:\s]+(\d+\.?\d*)/i)
  return m ? parseFloat(m[1]) : null
}

async function parseRSSFeed(feedName: string, url: string): Promise<VulnAlertPayload[]> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'AccusysThreatIntel/1.0' },
      signal: AbortSignal.timeout(10000),
    })
    if (!res.ok) return []

    const xml = await res.text()
    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' })
    const parsed = parser.parse(xml)

    const items = parsed?.rss?.channel?.item ?? parsed?.feed?.entry ?? []
    const list = Array.isArray(items) ? items : [items]

    return list.slice(0, 20).map((item: Record<string, unknown>) => {
      const title    = String(item.title ?? '').trim()
      const link     = String(item.link ?? item['@_href'] ?? item.url ?? '').trim()
      const desc     = String(item.description ?? item.summary ?? item.content ?? '').replace(/<[^>]+>/g, '').trim()
      const pubDate  = item.pubDate ?? item.published ?? item.updated ?? null
      const fullText = `${title} ${desc}`
      const cves     = extractCVEs(fullText)
      const cvss     = parseCVSS(fullText) ?? undefined
      const severity = detectSeverity(title, desc, cvss)

      return {
        id: 0,
        title,
        source: feedName,
        severity,
        cvss_score: cvss ?? null,
        cve_ids: cves.length ? cves : null,
        published_at: pubDate ? new Date(String(pubDate)).toISOString() : new Date().toISOString(),
        link,
        description: desc.slice(0, 1000),
      } as VulnAlertPayload
    }).filter((v: VulnAlertPayload) => v.title.length > 10)
  } catch (err) {
    console.error(`[Refresh] Error en feed ${feedName}:`, err)
    return []
  }
}

// Enriquece una vuln con NVD — retorna los campos a actualizar o null si no hay datos
async function enrichWithNVD(cveId: string): Promise<{
  cvss_score: number
  severity: string
  description?: string
} | null> {
  try {
    const headers: Record<string, string> = { 'User-Agent': 'AccusysThreatIntel/1.0' }
    if (process.env.NVD_API_KEY) headers['apiKey'] = process.env.NVD_API_KEY

    const res = await fetch(`${NVD_API}?cveId=${encodeURIComponent(cveId)}`, {
      headers,
      signal: AbortSignal.timeout(10000),
    })
    if (!res.ok) return null

    const data = await res.json()
    const vuln = data?.vulnerabilities?.[0]?.cve
    if (!vuln) return null

    const metrics = vuln.metrics
    const metric =
      metrics?.cvssMetricV31?.[0] ??
      metrics?.cvssMetricV30?.[0] ??
      metrics?.cvssMetricV2?.[0]

    const baseScore: number | undefined = metric?.cvssData?.baseScore
    const baseSeverity: string | undefined = metric?.cvssData?.baseSeverity
    if (!baseScore) return null

    const severity = baseSeverity
      ? baseSeverity.charAt(0).toUpperCase() + baseSeverity.slice(1).toLowerCase()
      : detectSeverity('', '', baseScore)

    const descEn = vuln.descriptions?.find((d: { lang: string }) => d.lang === 'en')?.value

    return { cvss_score: baseScore, severity, description: descEn }
  } catch {
    return null
  }
}

export async function POST() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  try {
    // 1. Obtener vulns existentes para detectar duplicados
    const { data: existing } = await supabase
      .from('vulnerabilities')
      .select('id, title, link')
      .order('id', { ascending: false })
      .limit(1000)

    const existingLinks  = new Set((existing ?? []).map(v => v.link).filter(Boolean))
    const existingTitles = new Set((existing ?? []).map(v => v.title))

    // 2. Parsear feeds RSS en paralelo
    const rssFeeds = FEEDS.filter(f => f.type !== 'json')
    const results = await Promise.allSettled(
      rssFeeds.map(feed => parseRSSFeed(feed.name, feed.url))
    )

    const allVulns: Omit<VulnAlertPayload, 'id'>[] = []
    for (const result of results) {
      if (result.status === 'fulfilled') allVulns.push(...result.value)
    }

    // 3. Filtrar duplicados
    const newVulns = allVulns.filter(v =>
      (!v.link || !existingLinks.has(v.link)) &&
      !existingTitles.has(v.title)
    )

    if (newVulns.length === 0) {
      return NextResponse.json({ message: 'Sin novedades', inserted: 0, teams_alert: false, nvd_enriched: 0 })
    }

    // 4. Insertar en Supabase
    const toInsert = newVulns.map(v => ({
      guid: v.link || `${v.source}-${v.title}-${v.published_at}`.slice(0, 255),
      title: v.title,
      source: v.source,
      severity: v.severity,
      cvss_score: v.cvss_score,
      cve_ids: v.cve_ids,
      published_at: v.published_at,
      link: v.link,
      description: v.description,
    }))

    const { data: inserted, error: insertError } = await supabase
      .from('vulnerabilities')
      .insert(toInsert)
      .select()

    if (insertError) {
      console.error('[Refresh] Error insertando:', insertError)
      return NextResponse.json({ error: insertError.message }, { status: 500 })
    }

    const insertedList = inserted ?? []

    // 5. Alertas Teams para críticas/altas nuevas
    const newCritical = insertedList.filter(
      v => v.severity === 'Critical' || v.severity === 'High'
    ) as VulnAlertPayload[]

    let teamsAlert = false
    if (newCritical.length > 0) {
      teamsAlert = await sendTeamsAlert(newCritical)
    }

    // 6. NVD auto-enrich: enriquecer las nuevas que tengan CVE pero sin CVSS
    // Procesamos máx 10 en cada refresh para no superar el timeout de Vercel (10s)
    const toEnrich = insertedList
      .filter(v => !v.cvss_score && v.cve_ids?.length)
      .slice(0, 10)

    let nvdEnriched = 0
    for (const vuln of toEnrich) {
      const cveId = (vuln.cve_ids as string[])[0]
      const enriched = await enrichWithNVD(cveId)
      if (enriched) {
        const updateData: Record<string, unknown> = {
          cvss_score: enriched.cvss_score,
          severity: enriched.severity,
        }
        if (enriched.description && !vuln.description) {
          updateData.description = enriched.description
        }
        const { error } = await supabase
          .from('vulnerabilities')
          .update(updateData)
          .eq('id', vuln.id)
        if (!error) nvdEnriched++
      }
      // Respetar rate limit de NVD
      await new Promise(r => setTimeout(r, NVD_DELAY_MS))
    }

    console.log(`[Refresh] ✅ inserted=${insertedList.length} critical=${newCritical.length} teams=${teamsAlert} nvd=${nvdEnriched}`)

    return NextResponse.json({
      message: 'Actualización completada',
      inserted: insertedList.length,
      new_critical: newCritical.length,
      teams_alert: teamsAlert,
      nvd_enriched: nvdEnriched,
    })
  } catch (err) {
    console.error('[Refresh] Error general:', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

// GET para el cron de Vercel
export async function GET() {
  return POST()
}
