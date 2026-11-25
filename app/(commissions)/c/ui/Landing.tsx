'use client'
import { useCallback, useLayoutEffect, useMemo, useState } from 'react'
import AgeGate, { ageRemembered, setAgeCookie } from '../../../(site)/components/AgeGate'
import type { GateInfo } from '../../../lib/commissions/queue'
import type { Draft, ShopConfig } from '../../../lib/commissions/types'
import { Shell, setPose, say } from './kit'
import { TopBar, Hero, Models, Flow, Constellation, AskMe, type Avatar } from './cine'
import { Products, OrderRoom, Footer, ProductsProvider, ConfigProvider, buildProducts, type ClientInfo } from './cine2'
import './studio.css'

// Avatars made through commissions. Their 3D files arrive later; an empty 3d slot stands in.
const AVATARS: Avatar[] = [
  { id: 'a', name: '[COLLAB ONE]', for: '@[client]', kind: 'avatar edit', tone: 'var(--straw)', pics: [2, 4, 6], scene: 'high five', pose: 'boopBack', line: 'up top! ♡' },
  { id: 'b', name: '[COLLAB TWO]', for: '@[client]', kind: 'custom build', tone: 'var(--lilac)', pics: [1, 3, 5], scene: 'back to back', pose: 'cheekyCover', line: 'we look sooo good' },
]

export default function Landing({ config, gated, client, draft, startOpen, estimates, gate }: { config: ShopConfig; gated: boolean; client: ClientInfo | null; draft: Draft; startOpen: boolean; estimates: Record<string, number>; gate: GateInfo }) {
  const [gateOpen, setGateOpen] = useState(gated)
  // like the main site: the page is locked while the 18+ gate is up; a remembered age skips it
  useLayoutEffect(() => {
    if (gateOpen) document.body.classList.add('locked')
    return () => document.body.classList.remove('locked')
  }, [gateOpen])
  useLayoutEffect(() => {
    if (gated && ageRemembered()) { setGateOpen(false); setAgeCookie() }
  }, [gated])

  const [chosen, setChosen] = useState(0)
  const choose = (k: number) => { setChosen(k); setPose(AVATARS[k].pose); say(AVATARS[k].line) }
  const [joined, setJoined] = useState(false)
  const onJoin = useCallback(() => setJoined(true), [])
  const products = useMemo(() => buildProducts(config.types), [config.types])
  const av = AVATARS[chosen]
  return (
    <ProductsProvider value={products}>
      <ConfigProvider value={{ config, client, estimates }}>
      <div inert={gateOpen}>
        <Shell name="studio" bar={(flip, light) => <TopBar flip={flip} light={light} />}>
          <Hero types={config.types} />
          <Models avatars={AVATARS} chosen={chosen} onChoose={choose} />
          <Flow avatar={av} onJoin={onJoin} />
          <Products />
          <OrderRoom buddy={joined} avatar={av} initialDraft={draft} startOpen={startOpen} gate={gate} />
          <Constellation />
          <AskMe faq={config.faq} />
          <Footer buddy={joined} avatar={av} />
        </Shell>
      </div>
      {gateOpen && <AgeGate onPass={() => setGateOpen(false)} />}
    </ConfigProvider>
    </ProductsProvider>
  )
}
