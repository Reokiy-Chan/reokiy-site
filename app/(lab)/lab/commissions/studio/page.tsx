'use client'
import { useCallback, useEffect, useState } from 'react'
import { Shell, setPose, say } from '../kit'
import { TopBar, Hero, Models, Flow, Constellation, AskMe, type Avatar } from './cine'
import { Products, OrderRoom, Footer } from './cine2'
import { OrderPopup, type Ev } from './orderpop'
import './studio.css'

// Avatars made through commissions. Their 3D files arrive later; an empty 3d slot stands in.
const AVATARS: Avatar[] = [
  { id: 'a', name: '[COLLAB ONE]', for: '@[client]', kind: 'avatar edit', tone: 'var(--straw)', pics: [2, 4, 6], scene: 'high five', pose: 'boopBack', line: 'up top! ♡' },
  { id: 'b', name: '[COLLAB TWO]', for: '@[client]', kind: 'custom build', tone: 'var(--lilac)', pics: [1, 3, 5], scene: 'back to back', pose: 'cheekyCover', line: 'we look sooo good' },
]

export default function Studio() {
  const [chosen, setChosen] = useState(0)
  const choose = (k: number) => { setChosen(k); setPose(AVATARS[k].pose); say(AVATARS[k].line) }
  const [joined, setJoined] = useState(false)
  const onJoin = useCallback(() => setJoined(true), [])
  const av = AVATARS[chosen]
  // your order: a popup that pops out of the #0043 pill; three changes waiting since your last visit
  const [order, setOrder] = useState<{ open: boolean; from: DOMRect | null }>({ open: false, from: null })
  const [news, setNews] = useState<Ev[]>(['queue', 'deposit', 'msg'])
  const openOrder = (from: DOMRect | null) => { setOrder({ open: true, from }) }
  const closeOrder = () => { setOrder((o) => ({ ...o, open: false })); setNews([]) }
  useEffect(() => { if (new URLSearchParams(location.search).has('order')) setTimeout(() => openOrder(null), 1200) }, [])
  return (
    <Shell name="studio" bar={(flip, light) => <TopBar flip={flip} light={light} onOrder={openOrder} news={news.length} />}>
      <OrderPopup open={order.open} from={order.from} onClose={closeOrder} news={news} />
      <Hero />
      <Models avatars={AVATARS} chosen={chosen} onChoose={choose} />
      <Flow avatar={av} onJoin={onJoin} />
      <Products />
      <OrderRoom buddy={joined} avatar={av} />
      <Constellation />
      <AskMe />
      <Footer buddy={joined} avatar={av} />
    </Shell>
  )
}
