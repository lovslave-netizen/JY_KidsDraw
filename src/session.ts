import type { PaintOp } from './paint'
import type { Mode } from './settings'
import { startTrace, type TraceState } from './trace'

export type Drawing = { trace: TraceState; ops: PaintOp[] }

export const BLANK_ID = 'blank'

/** 앱을 닫기 전까지 그리던 그림을 방식별로 보관한다. get 이 준 객체를 직접 고치면 남는다. */
export class Session {
  private drawings = new Map<string, Drawing>()

  get(pictureId: string, mode: Mode): Drawing {
    return this.drawings.get(`${pictureId}/${mode}`) ?? this.reset(pictureId, mode)
  }

  reset(pictureId: string, mode: Mode): Drawing {
    const fresh: Drawing = { trace: startTrace(), ops: [] }
    this.drawings.set(`${pictureId}/${mode}`, fresh)
    return fresh
  }
}
