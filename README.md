# Accusys Threat Intelligence

Dashboard de vulnerabilidades que monitorea 10 fuentes RSS de ciberseguridad, enriquece con puntuaciones CVSS de NVD/NIST y se actualiza automáticamente cada 6 horas.

## Stack

- **Next.js 14** (App Router + TypeScript)
- **Supabase** (base de datos PostgreSQL)
- **Vercel** (hosting + cron jobs)
- **NVD/NIST API** (puntuaciones CVSS)

## Fuentes RSS monitoreadas

| Fuente | URL |
|--------|-----|
| Ubuntu | https://ubuntu.com/security/notices/rss.xml |
| Red Hat | https://access.redhat.com/feeds/latest-errata.atom |
| ZDI | https://www.zerodayinitiative.com/rss/published/ |
| CERT-EU | https://cert.europa.eu/static/CERT-EU-Security-Advisories.xml |
| AWS | https://aws.amazon.com/security/security-bulletins/rss/ |
| Fortinet IR | https://www.fortiguard.com/rss/ir.xml |
| CVEFeed.io | https://cvefeed.io/rssfeed/severity/high.xml |
| NVD/NIST | https://nvd.nist.gov/feeds/xml/cve/misc/nvd-rss-analyzed.xml |
| ESET WLS | https://feeds.feedburner.com/eset/blog |
| Microsoft MSRC | https://api.msrc.microsoft.com/update-guide/rss |

---

## Setup

### 1. Crear proyecto en Supabase

1. Ir a [supabase.com](https://supabase.com) → New project
2. Ir a **SQL Editor** y ejecutar el script:

```
supabase/migrations/001_create_vulns.sql
```

3. Copiar desde **Settings → API**:
   - `Project URL`
   - `anon public` key
   - `service_role` key (secret)

### 2. Variables de entorno

Crear archivo `.env.local` (copiar de `.env.local.example`):

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
CRON_SECRET=una-clave-secreta-larga-y-aleatoria
NVD_API_KEY=opcional-pero-recomendado
```

**Para obtener una API Key de NVD (gratis):**
Ir a https://nvd.nist.gov/developers/request-an-api-key

### 3. Instalar dependencias y probar local

```bash
npm install
npm run dev
```

Abrir http://localhost:3000

Para forzar la actualización de feeds (en desarrollo):
```bash
curl -X POST http://localhost:3000/api/feeds \
  -H "Authorization: Bearer tu-cron-secret"
```

### 4. Deploy en Vercel

1. Subir el código a GitHub
2. Ir a [vercel.com](https://vercel.com) → Import Project → elegir el repo
3. En **Environment Variables** de Vercel, agregar todas las variables de `.env.local`
4. Deploy → la app queda online

El archivo `vercel.json` ya configura el cron job para ejecutarse cada 6 horas automáticamente.

> **Importante:** En Vercel, ir a **Settings → Cron Jobs** y confirmar que el CRON_SECRET está configurado.

---

## Estructura del proyecto

```
accusys-threat-intel/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── feeds/route.ts      # Endpoint manual de actualización
│   │   │   └── cron/route.ts       # Endpoint del cron job automático
│   │   ├── layout.tsx
│   │   ├── page.tsx                # Dashboard principal
│   │   └── globals.css
│   ├── components/
│   │   ├── Sidebar.tsx
│   │   ├── StatCards.tsx
│   │   └── VulnTable.tsx           # Tabla con filtros y modal de detalle
│   └── lib/
│       ├── supabase.ts             # Cliente Supabase
│       ├── feeds.ts                # Lista de fuentes RSS
│       ├── nvd.ts                  # Cliente NVD/NIST API
│       └── rss-parser.ts           # Parser RSS + enriquecimiento CVSS
├── supabase/
│   └── migrations/
│       └── 001_create_vulns.sql
├── vercel.json                     # Cron job cada 6 horas
├── .env.local.example
└── README.md
```

## Notas

- El cron se ejecuta a las 0:00, 6:00, 12:00 y 18:00 UTC
- Cada feed carga hasta 20 items por ejecución
- Los items se deduplican por GUID/URL (no se cargan dos veces)
- Si no hay API Key de NVD, el delay entre consultas es de 6.5s (límite sin key: 5 req/30s)
- Con API Key el delay es 650ms (límite con key: 50 req/30s)
