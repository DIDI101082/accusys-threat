import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET() {
  return NextResponse.json({ ok: true, message: 'Server report endpoint activo' })
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = req.headers.get('x-api-key')
    if (!apiKey || apiKey !== process.env.SERVER_REPORT_API_KEY) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await req.json()
    const { hostname, ip, os_name, os_version, os_build, software, hotfixes } = body

    if (!hostname) {
      return NextResponse.json({ error: 'hostname requerido' }, { status: 400 })
    }

    const { error } = await supabase.from('servers').upsert(
      {
        hostname,
        ip,
        os_name,
        os_version,
        os_build,
        software,
        hotfixes,
        last_seen: new Date().toISOString(),
      },
      { onConflict: 'hostname' }
    )

    if (error) {
      console.error('Supabase error:', error)
      return NextResponse.json({ error: 'Error al guardar en base de datos', detail: error.message }, { status: 500 })
    }

    return NextResponse.json({
      ok: true,
      hostname,
      last_seen: new Date().toISOString(),
    })
  } catch (err) {
    console.error('Error en server-report:', err)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}

