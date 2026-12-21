import type { Metadata } from 'next'
import RafflesClient from './RafflesClient'

export const metadata: Metadata = {
  title: 'Giveaways',
  description: 'Active giveaways and raffles',
  alternates: { canonical: '/raffles' },
}

export default function Page() {
  return <RafflesClient />
}