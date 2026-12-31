import type { Point } from '../geometry'

export type Stroke = { points: Point[]; closed: boolean }
/** 색칠 칸. 서로 겹치지 않는다. rings 는 바깥 테두리와 안쪽 구멍들. */
export type Region = { id: string; rings: Point[][] }
/** image 는 투명 바탕의 선 그림 주소. strokes 는 그중 아이가 따라 그릴 큰 선. */
export type Picture = { id: string; name: string; image: string; strokes: Stroke[]; regions: Region[] }
