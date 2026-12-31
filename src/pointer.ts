/** 먼저 닿은 손가락 하나만 받는다. 반환값은 그 이벤트를 써도 되는지. */
export class SinglePointer {
  private active: number | null = null

  down(id: number): boolean {
    if (this.active !== null) return false
    this.active = id
    return true
  }

  move(id: number): boolean {
    return this.active === id
  }

  /** 손을 뗐을 때와 터치가 취소됐을 때 모두 부른다. */
  end(id: number): boolean {
    if (this.active !== id) return false
    this.active = null
    return true
  }
}
