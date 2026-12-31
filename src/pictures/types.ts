import type { Point } from '../geometry'

export type Stroke = { points: Point[]; closed: boolean }
/** 색칠 칸. points 는 이미 부드럽게 이은 닫힌 테두리. 뒤에 있는 칸이 위에 놓인다. */
export type Region = { id: string; points: Point[] }
/** details(눈·입 등)는 따라 그리지 않고 늘 보인다. 닫힌 것은 속을 채운다. */
export type Picture = { id: string; name: string; strokes: Stroke[]; regions: Region[]; details: Stroke[] }
