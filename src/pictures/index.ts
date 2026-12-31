import { pointInPolygon, smooth, type Point } from '../geometry'
import { bird } from './bird'
import { butterfly } from './butterfly'
import { cat } from './cat'
import { chick } from './chick'
import { dog } from './dog'
import { fish } from './fish'
import { rabbit } from './rabbit'
import { turtle } from './turtle'
import type { Picture, Region } from './types'

export type { Picture, Region, Stroke } from './types'

export const pictures: Picture[] = [bird, dog, cat, fish, rabbit, butterfly, turtle, chick]

export const strokePaths = (p: Picture): Point[][] => p.strokes.map((s) => smooth(s.points, s.closed))

/** 그 점에서 가장 위에 있는 칸. */
export function regionAt(p: Picture, at: Point): Region | null {
  for (let i = p.regions.length - 1; i >= 0; i--) {
    if (pointInPolygon(at, p.regions[i].points)) return p.regions[i]
  }
  return null
}
