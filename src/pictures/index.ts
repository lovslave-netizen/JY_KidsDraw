import { pointInPolygon, smooth, type Point } from '../geometry'
import data from './data.json'
import type { Picture, Region } from './types'

export type { Picture, Region, Stroke } from './types'

const images = import.meta.glob<string>('./lines/*.png', { eager: true, query: '?url', import: 'default' })

/** 자료는 tools/build_pictures.py 가 sketches 폴더의 그림에서 만든다. */
export const pictures: Picture[] = (data as unknown as Omit<Picture, 'image'>[]).map((p) => ({
  ...p,
  image: images[`./lines/${p.id}.png`],
}))

export const strokePaths = (p: Picture): Point[][] => p.strokes.map((s) => smooth(s.points, s.closed))

export function regionAt(p: Picture, at: Point): Region | null {
  const inside = (r: Region) => r.rings.filter((ring) => pointInPolygon(at, ring)).length % 2 === 1
  return p.regions.find(inside) ?? null
}
