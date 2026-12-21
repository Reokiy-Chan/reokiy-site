import type { Metadata } from 'next'
import MaintenanceClient from './MaintenanceClient'

export const metadata: Metadata = {
  title: 'Maintenance',
  description: 'Site is under maintenance',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <MaintenanceClient />
}