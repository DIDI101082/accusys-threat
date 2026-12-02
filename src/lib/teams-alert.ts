/**
 * teams-alert.ts
 * Envía alertas a Microsoft Teams via Power Automate webhook
 * cuando se detectan vulnerabilidades críticas nuevas.
 */

export interface VulnAlertPayload {
  id: number
  title: string
  source: string
  severity: string
  cvss_score: number | null
  cve_ids: string[] | null
  published_at: string | null
  link: string | null
  description: string | null
}

function getSeverityColor(severity: string): string {
  switch (severity) {
    case 'Critical': return 'FF0000'
    case 'High':     return 'FF6600'
    case 'Medium':   return 'FFAA00'
    default:         return '666666'
  }
}

function getSeverityEmoji(severity: string): string {
  switch (severity) {
    case 'Critical': return '🚨'
    case 'High':     return '⚠️'
    case 'Medium':   return '🔶'
    default:         return 'ℹ️'
  }
}

function truncate(text: string | null | undefined, max: number): string {
  if (!text) return 'Sin descripción disponible.'
  return text.length > max ? text.slice(0, max) + '…' : text
}

function formatDate(iso: string | null): string {
  if (!iso) return 'Fecha desconocida'
  return new Date(iso).toLocaleString('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
    timeZone: 'America/Argentina/Buenos_Aires',
  })
}

/**
 * Construye el payload para Power Automate.
 * Power Automate Flow recibe JSON genérico en el trigger manual HTTP.
 * Aquí enviamos la data estructurada que el Flow puede usar
 * para enviar una tarjeta adaptable a Teams.
 */
function buildPayload(vulns: VulnAlertPayload[]) {
  const isSingle = vulns.length === 1
  const v = vulns[0]

  if (isSingle) {
    // Payload detallado para una sola vuln crítica
    return {
      type: 'threat_intel_alert',
      severity: v.severity,
      count: 1,
      title: `${getSeverityEmoji(v.severity)} [${v.severity}] ${v.title}`,
      source: v.source,
      cvss: v.cvss_score?.toString() ?? 'N/A',
      cve: v.cve_ids?.join(', ') || 'Sin CVE',
      published: formatDate(v.published_at),
      description: truncate(v.description, 200),
      link: v.link ?? 'https://accusys-threat.vercel.app',
      dashboard_url: 'https://accusys-threat.vercel.app',
      color: getSeverityColor(v.severity),
      // Adaptive Card para Teams (enviada como attachments en el Flow)
      adaptive_card: buildAdaptiveCard([v]),
    }
  }

  // Múltiples vulns — resumen
  const bySeverity: Record<string, number> = {}
  for (const vuln of vulns) {
    bySeverity[vuln.severity] = (bySeverity[vuln.severity] ?? 0) + 1
  }

  return {
    type: 'threat_intel_alert',
    severity: 'Critical',
    count: vulns.length,
    title: `🚨 ${vulns.length} nuevas vulnerabilidades críticas detectadas`,
    summary: Object.entries(bySeverity)
      .map(([s, n]) => `${n} ${s}`)
      .join(', '),
    top_vulns: vulns.slice(0, 3).map(v => ({
      title: truncate(v.title, 80),
      source: v.source,
      cvss: v.cvss_score?.toString() ?? 'N/A',
      cve: v.cve_ids?.join(', ') || 'Sin CVE',
    })),
    dashboard_url: 'https://accusys-threat.vercel.app',
    color: 'FF0000',
    adaptive_card: buildAdaptiveCard(vulns),
  }
}

/**
 * Construye una Adaptive Card de Teams compatible con Power Automate.
 * El Flow puede enviarla usando "Post adaptive card in a chat or channel".
 */
function buildAdaptiveCard(vulns: VulnAlertPayload[]) {
  const isSingle = vulns.length === 1
  const v = vulns[0]

  const header = isSingle
    ? `${getSeverityEmoji(v.severity)} **[${v.severity}]** Nueva vulnerabilidad detectada`
    : `🚨 **${vulns.length} nuevas vulnerabilidades** detectadas`

  const bodyItems: object[] = [
    {
      type: 'TextBlock',
      text: header,
      weight: 'Bolder',
      size: 'Medium',
      color: 'Attention',
      wrap: true,
    },
  ]

  if (isSingle) {
    bodyItems.push(
      {
        type: 'TextBlock',
        text: truncate(v.title, 120),
        wrap: true,
        weight: 'Bolder',
        size: 'Default',
        spacing: 'Small',
      },
      {
        type: 'FactSet',
        spacing: 'Small',
        facts: [
          { title: 'Fuente', value: v.source },
          { title: 'CVSS', value: v.cvss_score?.toString() ?? 'N/A' },
          { title: 'CVE', value: v.cve_ids?.join(', ') || 'Sin CVE' },
          { title: 'Publicado', value: formatDate(v.published_at) },
        ],
      },
      {
        type: 'TextBlock',
        text: truncate(v.description, 180),
        wrap: true,
        isSubtle: true,
        spacing: 'Small',
      }
    )
  } else {
    // Resumen de las primeras 5 vulns
    const rows = vulns.slice(0, 5).map(vuln => ({
      type: 'TextBlock',
      text: `• **[${vuln.severity}]** ${truncate(vuln.title, 70)} _(${vuln.source})_`,
      wrap: true,
      spacing: 'Small',
      size: 'Small',
    }))
    bodyItems.push(...rows)
    if (vulns.length > 5) {
      bodyItems.push({
        type: 'TextBlock',
        text: `_...y ${vulns.length - 5} más. Ver dashboard para el detalle completo._`,
        wrap: true,
        isSubtle: true,
        size: 'Small',
      })
    }
  }

  return {
    type: 'AdaptiveCard',
    version: '1.4',
    body: bodyItems,
    actions: [
      {
        type: 'Action.OpenUrl',
        title: '🔗 Ver en Dashboard',
        url: isSingle && v.link ? v.link : 'https://accusys-threat.vercel.app',
        style: 'positive',
      },
      {
        type: 'Action.OpenUrl',
        title: '📊 Abrir Threat Intel',
        url: 'https://accusys-threat.vercel.app',
      },
    ],
  }
}

/**
 * Envía la alerta al webhook de Power Automate.
 * Retorna true si el envío fue exitoso.
 */
export async function sendTeamsAlert(vulns: VulnAlertPayload[]): Promise<boolean> {
  const webhookUrl = process.env.TEAMS_WEBHOOK_URL
  if (!webhookUrl) {
    console.error('[Teams Alert] TEAMS_WEBHOOK_URL no configurada')
    return false
  }

  if (!vulns || vulns.length === 0) return false

  const payload = buildPayload(vulns)

  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    if (!res.ok) {
      const text = await res.text()
      console.error(`[Teams Alert] Error HTTP ${res.status}: ${text}`)
      return false
    }

    console.log(`[Teams Alert] ✅ Alerta enviada para ${vulns.length} vuln(s) crítica(s)`)
    return true
  } catch (err) {
    console.error('[Teams Alert] Error de red:', err)
    return false
  }
}
