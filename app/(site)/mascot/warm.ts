// Light bridge so components can ask the (lazy-loaded) stage to start building a model without importing three.js.
let fn: (slug: string) => void = () => {}
export const setWarm = (f: (slug: string) => void) => { fn = f }
/** Starts building a model in idle time (e.g. when the visitor hovers the family strip that will ask for it), so opening it shows no gap. */
export const warmModel = (slug: string) => fn(slug)
