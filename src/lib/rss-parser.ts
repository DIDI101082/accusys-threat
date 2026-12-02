import { XMLParser } from 'fast-xml-parser'
import { extractCVEs, cvssToSeverity } from './feeds'
import { getCvssFromNVD, nvdDelay } from './nvd'
import { createAdminClient } from './supabase'

interface RssItem {
  guid?: string | { '#text': string }
  title?: string
  description?: string | { '#text': string }
  link?: string
  pubDate?: string
  summary?: string
}

interface ParsedVuln {
  guid: string
  title: string
  description: string
  link: string
  source: string
  cve_ids: string[]
  cvss_score: number | null
  cvss_vector: string | null
  severity: string
  published_at: string | null
  raw_summary: string
}

function extractText(val: unknown): string {
  if (!val) return ''
  if (typeof val === 'string') return val
  if (typeof val === 'object' && val !== null && '#text' in val) {
    return String((val as Record<string, unknown>)['#text'])
  }
  return String(val)
}

function extractGuid(item: RssItem, link: string, title: string): string {
  if (item.guid) return extractText(item.guid)
  return `${link || title}`
}

export async function parseFeed(source: string, url: string): Promise<number> {
  const supabase = createAdminClient()

  // Fetch del feed
  const res = await fetch(url, {
    headers: { 'User-Agent': 'AccusysThreatIntel/1.0' },
    next: { revalidate: 0 },
  })
  if (!res.ok) {
    console.error(`[${source}] HTTP ${res.status}`)
    return 0
  }

  const xml = await res.text()
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
    textNodeName: '#text',
  })

  const parsed = parser.parse(xml)
  const channel = parsed?.rss?.channel || parsed?.feed
  if (!channel) return 0

  const rawItems: RssItem[] = Array.isArray(channel.item)
    ? channel.item
    : channel.item
    ? [channel.item]
    : Array.isArray(channel.entry)
    ? channel.entry
    : channel.entry
    ? [channel.entry]
    : []

  let saved = 0

  for (const item of rawItems.slice(0, 20)) { // máx 20 items por feed
    const title = extractText(item.title)
    const link  = extractText(item.link)
    const desc  = extractText(item.description || item.summary || '')
    const guid  = extractGuid(item, link, title)
    const pubDate = item.pubDate ? new Date(item.pubDate).toISOString() : null

    // Verificar si ya existe
    const { data: existing } = await supabase
      .from('vulnerabilities')
      .select('id')
      .eq('guid', guid)
      .single()

    if (existing) continue // ya lo tenemos

    // Extraer CVEs del título + descripción
    const cveIds = extractCVEs(`${title} ${desc}`)

    // Buscar CVSS en NVD si hay CVE
    let cvssScore: number | null = null
    let cvssVector: string | null = null

    if (cveIds.length > 0) {
      const nvd = await getCvssFromNVD(cveIds[0])
      cvssScore  = nvd.score
      cvssVector = nvd.vector
      await nvdDelay()
    }

    const severity = cvssToSeverity(cvssScore)

    const vuln: ParsedVuln = {
      guid,
      title,
      description: desc.replace(/<[^>]*>/g, '').slice(0, 2000), // quitar HTML
      link,
      source,
      cve_ids: cveIds,
      cvss_score: cvssScore,
      cvss_vector: cvssVector,
      severity,
      published_at: pubDate,
      raw_summary: desc.slice(0, 500),
    }

    const { error } = await supabase.from('vulnerabilities').insert(vuln)
    if (!error) saved++
    else console.error(`[${source}] Insert error:`, error.message)
  }

  console.log(`[${source}] Guardadas ${saved} vulnerabilidades nuevas`)
  return saved
}
