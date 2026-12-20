'use client'
// The products section: "the deck" (one card per product, pick extras, see the price tick, send it to the order room).
import type { Cfg, Product } from '../cine2'
import Deck from './Deck'
import './products.css'

export default function ProductsStage({ products, cfg }: { products: Product[]; cfg: Cfg }) {
  return (
    <section id="order" className="cpx">
      <Deck products={products} cfg={cfg} />
    </section>
  )
}
