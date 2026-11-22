import { cookies } from 'next/headers'
import Portfolio from './Portfolio'

export default async function Page() {
  const gated = (await cookies()).get('rk_age')?.value !== '1'
  return <Portfolio gated={gated} />
}
