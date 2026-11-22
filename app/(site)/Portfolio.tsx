'use client'
import Nav from './components/Nav'
import './styles/base.css'

/** Section shells carry the mockup's heights; later tasks fill them in. */
const SECTIONS: [string, string, string?][] = [
  ['home', '100vh'],
  ['avatars', '100vh'],
  ['journey', '700vh'],
  ['collabs', '420vh'],
  ['stats', '560vh'],
  ['commissions', '100vh', '760px'],
  ['raffles', '100vh', '760px'],
  ['music', '100vh', '760px'],
  ['links', '100vh'],
]

export default function Portfolio() {
  return (
    <>
      <Nav />
      {SECTIONS.map(([id, h, min]) => (
        <section key={id} id={id} style={{ height: h, minHeight: min }} />
      ))}
    </>
  )
}
