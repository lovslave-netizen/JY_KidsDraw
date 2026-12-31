import type { PaintOp } from './paint'
import type { Mode } from './settings'
import { startTrace, type TraceState } from './trace'

export type Drawing = { trace: TraceState; ops: PaintOp[]; paintDone: boolean }

export const BLANK_ID = 'blank'

/** 앱을 닫기 전까지 그리던 그림을 방식별로 보관한다. get 이 준 객체를 직접 고치면 남는다. */
export class Session {
  private drawings = new Map<string, Drawing>()

  get(pictureId: string, mode: Mode, pointCount = 0): Drawing {
    return this.drawings.get(`${pictureId}/${mode}`) ?? this.reset(pictureId, mode, pointCount)
  }

  reset(pictureId: string, mode: Mode, pointCount = 0): Drawing {
    const fresh: Drawing = { trace: startTrace(pointCount), ops: [], paintDone: false }
    this.drawings.set(`${pictureId}/${mode}`, fresh)
    return fresh
  }
}
