/** The page ends at the footer: if anything (a hosted mascot canvas bleeding past the footer, a late image, an overshooting wheel)
 *  makes the document taller than its footer, scrolling past it is pulled back. Returns the cleanup. */
export function clampToFooter(footer: HTMLElement): () => void {
  let raf = 0
  const run = () => {
    raf = 0
    const max = footer.getBoundingClientRect().bottom + scrollY - innerHeight
    if (scrollY > max + 1) scrollTo(0, Math.max(0, max))
  }
  const on = () => { if (!raf) raf = requestAnimationFrame(run) }
  addEventListener('scroll', on, { passive: true })
  addEventListener('resize', on)
  on()
  return () => { removeEventListener('scroll', on); removeEventListener('resize', on); cancelAnimationFrame(raf) }
}
