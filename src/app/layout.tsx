import type { Metadata } from 'next'
import './globals.css'
import Sidebar from '@/components/Sidebar'

export const metadata: Metadata = {
  title: 'Accusys Threat Intelligence',
  description: 'Dashboard de vulnerabilidades y amenazas de ciberseguridad',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="font-sans bg-canvas text-ink">
        <div className="flex h-screen overflow-hidden">
          <Sidebar />
          <div className="flex-1 overflow-y-auto flex flex-col">
            {children}
          </div>
        </div>
      </body>
    </html>
  )
}
