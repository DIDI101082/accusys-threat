// Configuración de feeds RSS por fuente
export const FEEDS = [
  {
    source: 'Ubuntu',
    url: 'https://ubuntu.com/security/notices/rss.xml',
  },
  {
    source: 'RedHat',
    url: 'https://access.redhat.com/rss/errata/RHSA.xml',
  },
  {
    source: 'NVD/NIST',
    url: 'https://nvd.nist.gov/feeds/xml/cve/misc/nvd-rss.xml',
  },
  {
    source: 'Microsoft',
    url: 'https://api.msrc.microsoft.com/update-guide/rss',
  },
  {
    source: 'Fortinet',
    url: 'https://www.fortiguard.com/rss/ir.xml',
  },
  {
    source: 'AWS',
    url: 'https://aws.amazon.com/security/security-bulletins/rss/feed/',
  },
  {
    source: 'ESET',
    url: 'https://www.welivesecurity.com/feed/',
  },
  {
    source: 'CERT-EU',
    url: 'https://www.cert.europa.eu/publications/security-advisories/rss.xml',
  },
  {
    source: 'ZDI',
    url: 'https://www.zerodayinitiative.com/rss/published/',
  },
  {
    source: 'CVEFeed',
    url: 'https://cvefeed.io/rssfeed/severity/high.xml',
  },
]

// Extrae CVE IDs de un texto (ej: "CVE-2026-12345")
export function extractCVEs(text: string): string[] {
  const matches = text.match(/CVE-\d{4}-\d{4,}/gi)
  return matches ? Array.from(new Set(matches.map(c => c.toUpperCase()))) : []
}

// Calcula severidad desde score CVSS
export function cvssToSeverity(score: number | null): string {
  if (!score) return 'Info'
  if (score >= 9.0) return 'Critical'
  if (score >= 7.0) return 'High'
  if (score >= 4.0) return 'Medium'
  return 'Low'
}
