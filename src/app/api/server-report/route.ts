import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function POST(req: NextRequest) {
  try {
    // Verificar API key simple
    const apiKey = req.headers.get('x-api-key')
    if (apiKey !== process.env.SERVER_REPORT_API_KEY) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { hostname, ip, os_name, os_version, os_build, software, hotfixes } = body

    if (!hostname) {
      return NextResponse.json({ error: 'hostname requerido' }, { status: 400 })
    }

    // Upsert por hostname
    const { error } = await supabase
      .from('servers')
      .upsert({
        hostname,
        ip,
        os_name,
        os_version,
        os_build,
        software,
        hotfixes,
        last_seen: new Date().toISOString(),
      }, { onConflict: 'hostname' })

    if (error) {
      console.error('Error guardando servidor:', error)
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ ok: true, hostname, last_seen: new Date().toISOString() })
  } catch (err) {
    console.error('Error en server-report:', err)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('servers')
      .select('*')
      .order('last_seen', { ascending: false })

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ servers: data })
  } catch (err) {
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
