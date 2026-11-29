import { redirect } from 'next/navigation'
// The order page is a popup on the commissions site now.
export default function Order() { redirect('/lab/commissions/studio?order') }
