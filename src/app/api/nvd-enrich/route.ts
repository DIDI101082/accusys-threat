/**
 * /api/nvd-enrich — Enriquece vulnerabilidades con datos de NVD
 *
 * POST { vuln_id: number, cve_id: string }
 *   → busca el CVE en la API de NVD
 *   → actualiza cvss_score y description en la tabla vulnerabilities
 *   → retorna los datos actualizados
 *
 * También acepta POST { enrich_all: true } para enriquecer todas
 * las vulns con CVE sin CVSS score (procesamiento en batch, máx 50).
 */

import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const NVD_API = 'https://services.nvd.nist.gov/rest/json/cves/2.0'

interface NVDMetric {
  cvssData?: {
    baseScore?: number
    baseSeverity?: string
  }
}

interface NVDCve {
  id: string
  descriptions?: Array<{ lang: string; value: string }>
  metrics?: {
    cvssMetricV31?: NVDMetric[]
    cvssMetricV30?: NVDMetric[]
    cvssMetricV2?: NVDMetric[]
  }
  published?: string
}

async function fetchNVDCve(cveId: string): Promise<{
  cvss: number | null
  severity: string | null
  description: string | null
}> {
  try {
    const url = `${NVD_API}?cveId=${encodeURIComponent(cveId)}`
    const headers: Record<string, string> = {
      'User-Agent': 'AccusysThreatIntel/1.0',
    }

    // NVD API key (opcional, aumenta rate limit de 5 req/30s a 50 req/30s)
    if (process.env.NVD_API_KEY) {
      headers['apiKey'] = process.env.NVD_API_KEY
    }

    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(10000),
    })

    if (!res.ok) {
      console.error(`[NVD] Error ${res.status} para ${cveId}`)
      return { cvss: null, severity: null, description: null }
    }

    const data = await res.json()
    const vulnerability: NVDCve = data?.vulnerabilities?.[0]?.cve

    if (!vulnerability) {
      return { cvss: null, severity: null, description: null }
    }

    // Buscar CVSS en orden de prioridad: v3.1 > v3.0 > v2
    const metrics = vulnerability.metrics
    const metric =
      metrics?.cvssMetricV31?.[0] ??
      metrics?.cvssMetricV30?.[0] ??
      metrics?.cvssMetricV2?.[0]

    const cvss = metric?.cvssData?.baseScore ?? null
    const severityRaw = metric?.cvssData?.baseSeverity ?? null
    const severity = severityRaw
      ? severityRaw.charAt(0).toUpperCase() + severityRaw.slice(1).toLowerCase()
      : null

    // Descripción en inglés
    const descEn = vulnerability.descriptions?.find(d => d.lang === 'en')?.value ?? null

    return { cvss, severity, description: descEn }
  } catch (err) {
    console.error(`[NVD] Error fetching ${cveId}:`, err)
    return { cvss: null, severity: null, description: null }
  }
}

export async function POST(request: Request) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  const body = await request.json()

  // Modo: enriquecer una vuln específica
  if (body.vuln_id && body.cve_id) {
    const { vuln_id, cve_id } = body
    const enriched = await fetchNVDCve(cve_id)

    if (!enriched.cvss && !enriched.description) {
      return NextResponse.json({ message: `CVE ${cve_id} no encontrado en NVD`, enriched: false })
    }

    const updateData: Record<string, unknown> = {}
    if (enriched.cvss !== null) {
      updateData.cvss_score = enriched.cvss
      updateData.severity = enriched.severity
    }
    if (enriched.description) {
      updateData.description = enriched.description
    }

    const { data, error } = await supabase
      .from('vulnerabilities')
      .update(updateData)
      .eq('id', vuln_id)
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ enriched: true, data })
  }

  // Modo: enriquecer todas las vulns con CVE sin CVSS
  if (body.enrich_all) {
    const { data: vulns, error } = await supabase
      .from('vulnerabilities')
      .select('id, cve_ids, cvss_score, description')
      .is('cvss_score', null)
      .not('cve_ids', 'is', null)
      .limit(50)

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    const results = []
    let enrichedCount = 0

    for (const vuln of vulns ?? []) {
      const cves = vuln.cve_ids as string[]
      if (!cves?.length) continue

      // Usar el primer CVE de la lista
      const cveId = cves[0]
      const enriched = await fetchNVDCve(cveId)

      // Respetar rate limit de NVD (6 req/30s sin API key)
      await new Promise(r => setTimeout(r, 6000))

      if (!enriched.cvss && !enriched.description) {
        results.push({ vuln_id: vuln.id, cve: cveId, enriched: false })
        continue
      }

      const updateData: Record<string, unknown> = {}
      if (enriched.cvss !== null) {
        updateData.cvss_score = enriched.cvss
        updateData.severity = enriched.severity
      }
      if (enriched.description && !vuln.description) {
        updateData.description = enriched.description
      }

      const { error: updateError } = await supabase
        .from('vulnerabilities')
        .update(updateData)
        .eq('id', vuln.id)

      if (!updateError) {
        enrichedCount++
        results.push({ vuln_id: vuln.id, cve: cveId, enriched: true, cvss: enriched.cvss })
      } else {
        results.push({ vuln_id: vuln.id, cve: cveId, enriched: false, error: updateError.message })
      }
    }

    return NextResponse.json({
      message: `Enriquecimiento completado`,
      processed: vulns?.length ?? 0,
      enriched: enrichedCount,
      results,
    })
  }

  return NextResponse.json(
    { error: 'Parámetros inválidos. Enviar { vuln_id, cve_id } o { enrich_all: true }' },
    { status: 400 }
  )
}
