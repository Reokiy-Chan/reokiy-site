'use client'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import AgeGate, { ageRemembered, setAgeCookie } from '../../../(site)/components/AgeGate'
import type { GateInfo } from '../../../lib/commissions/queue'
import type { Draft, ShopConfig } from '../../../lib/commissions/types'
import { useLivePrices } from '../../../lib/commissions/useLivePrices'
import { Shell, setPose, say } from './kit'
import { TopBar, Hero, Models, Flow, Constellation, AskMe, type Avatar } from './cine'
import { Products, OrderRoom, Footer, ProductsProvider, ConfigProvider, buildProducts, type ClientInfo } from './cine2'
import OrderPopup from './OrderPopup'
import TermsSheet from './TermsSheet'
import Loader from '../../../(site)/components/Loader'
import PromoPopup from '../../../(site)/components/PromoPopup'
import './studio.css'

// How each past work is staged; the words, photos and model come from the admin (shop settings > past work & reviews)
const STAGING: Pick<Avatar, 'tone' | 'pose' | 'line'>[] = [
  { tone: 'var(--straw)', pose: 'boopBack', line: 'up top! ♡' },
  { tone: 'var(--lilac)', pose: 'cheekyCover', line: 'we look sooo good' },
]

import type { ActiveOrderSummary } from '../../../lib/commissions/orders'
export default function Landing({ config: served, gated, client, draft, startOpen, estimates, gate, mine: mine0, requestedOrderId }: { config: ShopConfig; gated: boolean; client: ClientInfo | null; draft: Draft; startOpen: boolean; estimates: Record<string, number>; gate: GateInfo; mine: ActiveOrderSummary[]; requestedOrderId: string | null }) {
  const live = useLivePrices()
  const config = useMemo(() => (live ? { ...served, types: live.types, usage: live.usage, gallery: live.gallery, promos: live.promos } : served), [served, live])
  const offset = live?.offset ?? 0
  const [gateOpen, setGateOpen] = useState(gated)
  // like the main site: the page is locked while the 18+ gate is up; a remembered age skips it
  // the loader comes after the gate (as on the main site): the page stays locked until the mascot is ready too
  const [loading, setLoading] = useState(true)
  const noRef = useRef<HTMLElement>(null) // no hero title/panel to morph into here: the loader just fades out
  const loaderUp = !gateOpen && loading
  useLayoutEffect(() => {
    if (gateOpen || loaderUp) document.body.classList.add('locked')
    return () => document.body.classList.remove('locked')
  }, [gateOpen, loaderUp])
  useLayoutEffect(() => {
    if (gated && ageRemembered()) { setGateOpen(false); setAgeCookie() }
  }, [gated])

  const [chosen, setChosen] = useState(0)
  const avatars = useMemo<Avatar[]>(() => (served.collabs ?? []).map((c, k) => ({ ...STAGING[k % STAGING.length], ...c, id: String(k) })), [served.collabs])
  const reviews = served.reviews ?? []
  const choose = (k: number) => { setChosen(k); setPose(avatars[k].pose); say(avatars[k].line) }
  const [joined, setJoined] = useState(false)
  const onJoin = useCallback(() => setJoined(true), [])
  const products = useMemo(() => buildProducts(config.types, config.promos, Date.now() + offset), [config.types, config.promos, offset])
  const av: Avatar | undefined = avatars[chosen]
  // Select from the customer's active commissions.
  const [mine, setMine] = useState(mine0)
  const [pop, setPop] = useState<{ id: string | null; open: boolean; from: DOMRect | null }>({ id: null, open: false, from: null })
  const openOrder = (from: DOMRect | null) => setPop({ id: null, open: true, from })
  const onRead = useCallback((id: string, closed: boolean) => {
    setMine((orders) => closed ? orders.filter((o) => o.id !== id) : orders.map((o) => o.id === id && o.news ? { ...o, news: 0 } : o))
    if (closed) window.dispatchEvent(new Event('ck:orders-changed'))
  }, [])
  const auto = useRef<string | null>(null)
  useEffect(() => {
    const open = () => setPop({ id: null, open: true, from: null })
    window.addEventListener('ck:order', open)
    return () => window.removeEventListener('ck:order', open)
  }, [])
  useEffect(() => {
    if (gateOpen || !requestedOrderId || auto.current === requestedOrderId) return
    const timer = setTimeout(() => { auto.current = requestedOrderId; setPop({ id: requestedOrderId, open: true, from: null }) }, 1200)
    return () => clearTimeout(timer)
  }, [gateOpen, requestedOrderId])
  // Keep the order picker current, especially while it is open.
  const signedIn = !!client
  useEffect(() => {
    if (!signedIn) return
    let stop = false
    let request = 0
    const sync = () => {
      if (document.visibilityState !== 'visible') return
      const current = ++request
      fetch('/api/me', { cache: 'no-store' }).then((r) => r.json()).then((d: { me?: { orders: ActiveOrderSummary[] } | null }) => {
        if (stop || current !== request || !d.me) return
        setMine(d.me.orders.map((o) => pop.id === o.id && pop.open ? { ...o, news: 0 } : o))
      }).catch(() => {})
    }
    sync()
    const t = setInterval(sync, pop.open ? 5000 : 15_000)
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('ck:sent', sync)
    window.addEventListener('ck:orders-changed', sync)
    return () => { stop = true; clearInterval(t); document.removeEventListener('visibilitychange', sync); window.removeEventListener('ck:sent', sync); window.removeEventListener('ck:orders-changed', sync) }
  }, [signedIn, pop.open, pop.id])
  return (
    <ProductsProvider value={products}>
      <ConfigProvider value={{ config, client, estimates, offset }}>
      <div inert={gateOpen || loaderUp}>
        <a className="skip-main" href="#main-content">Skip to main content</a>
        <Shell name="studio" bar={(flip, light) => <TopBar hide={[...(avatars.length ? [] : ['models']), ...(reviews.length ? [] : ['reviews'])]} flip={flip} light={light} onOrder={openOrder} news={mine.reduce((n, o) => n + o.news, 0)} number={mine[0]?.number} />}>
          <OrderPopup id={pop.id} open={pop.open} from={pop.from} onClose={() => setPop((p) => ({ ...p, open: false }))} onRead={onRead} orders={mine} onSelect={(id) => setPop((p) => ({ ...p, id }))} />
          <main id="main-content" tabIndex={-1}>
            <Hero products={products} />
            {avatars.length > 0 && <Models avatars={avatars} chosen={chosen} onChoose={choose} />}
            <Flow avatar={av} onJoin={onJoin} />
            <Products />
            <OrderRoom buddy={joined} avatar={av} initialDraft={draft} startOpen={startOpen} gate={gate} />
            {reviews.length > 0 && <Constellation reviews={reviews} />}
            <AskMe faq={config.faq} />
          </main>
          <Footer type={products[0]?.key} />
          <TermsSheet />
        </Shell>
      </div>
      {loaderUp && <Loader onDone={() => setLoading(false)} heroTitle={noRef} heroPanel={noRef} />}
      {gateOpen && <AgeGate onPass={() => setGateOpen(false)} />}
      <PromoPopup ready={!gateOpen && !loading} go={{ href: '#order', label: 'see the prices →' }} />
    </ConfigProvider>
    </ProductsProvider>
  )
}
