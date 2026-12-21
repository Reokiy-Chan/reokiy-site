import type { Metadata } from 'next'
import RedeemClient from './RedeemClient'

export const metadata: Metadata = {
  title: 'Redeem Code',
  description: 'Redeem a reward code',
  alternates: { canonical: '/redeem' },
}

export default function Page() {
  return <RedeemClient />
}