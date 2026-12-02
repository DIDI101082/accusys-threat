// Consulta la API de NVD/NIST para obtener el CVSS score de un CVE
// Docs: https://nvd.nist.gov/developers/vulnerabilities

const NVD_BASE = 'https://services.nvd.nist.gov/rest/json/cves/2.0'

interface NvdResult {
  score: number | null
  vector: string | null
  severity: string | null
}

export async function getCvssFromNVD(cveId: string): Promise<NvdResult> {
  try {
    const headers: Record<string, string> = {}
    if (process.env.NVD_API_KEY) {
      headers['apiKey'] = process.env.NVD_API_KEY
    }

    const res = await fetch(`${NVD_BASE}?cveId=${cveId}`, {
      headers,
      next: { revalidate: 3600 }, // cache 1 hora
    })

    if (!res.ok) return { score: null, vector: null, severity: null }

    const data = await res.json()
    const vuln = data?.vulnerabilities?.[0]?.cve
    if (!vuln) return { score: null, vector: null, severity: null }

    // Intentar CVSS v3.1 primero, luego v3.0, luego v2
    const metrics = vuln.metrics
    const v31 = metrics?.cvssMetricV31?.[0]?.cvssData
    const v30 = metrics?.cvssMetricV30?.[0]?.cvssData
    const v2  = metrics?.cvssMetricV2?.[0]?.cvssData

    const data_ = v31 || v30 || v2
    if (!data_) return { score: null, vector: null, severity: null }

    return {
      score: data_.baseScore ?? null,
      vector: data_.vectorString ?? null,
      severity: data_.baseSeverity ?? null,
    }
  } catch {
    return { score: null, vector: null, severity: null }
  }
}

// Espera entre llamadas a NVD para respetar rate limit
// Sin API key: 5 req/30s → ~6s entre llamadas
// Con API key: 50 req/30s → ~0.6s entre llamadas
export function nvdDelay(): Promise<void> {
  const ms = process.env.NVD_API_KEY ? 650 : 6500
  return new Promise(resolve => setTimeout(resolve, ms))
}
