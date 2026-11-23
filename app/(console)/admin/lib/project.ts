import { geoNaturalEarth1 } from 'd3-geo'
import proj from './map-proj.json'

export type MapKind = 'desk' | 'phone'

const cache: Partial<Record<MapKind, ReturnType<typeof geoNaturalEarth1>>> = {}

function projection(kind: MapKind) {
  return (cache[kind] ??= geoNaturalEarth1()
    .scale(proj[kind].scale)
    .translate(proj[kind].translate as [number, number]))
}

/** lat/lon -> [x%, y%] of the baked map box, 2 decimals; null if off-map */
export function project(kind: MapKind, lat: number, lon: number): [number, number] | null {
  const xy = projection(kind)([lon, lat])
  if (!xy) return null
  const { w, h } = proj[kind]
  const x = (xy[0] / w) * 100
  const y = (xy[1] / h) * 100
  if (!(x >= 0 && x <= 100 && y >= 0 && y <= 100)) return null
  return [+x.toFixed(2), +y.toFixed(2)]
}
