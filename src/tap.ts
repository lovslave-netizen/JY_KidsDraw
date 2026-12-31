const SLOP = 24

/**
 * 버튼 누름을 받는다. 다른 손가락이 화면에 닿아 있으면 브라우저가 click 을 보내지 않으므로
 * 손가락 신호로 직접 판단한다. 키보드·보조 기기의 click(detail 0)은 그대로 받는다.
 */
export function onTap(root: HTMLElement | Document, handler: (button: HTMLButtonElement) => void): void {
  const pressed = new Map<number, HTMLButtonElement>()
  const buttonOf = (e: Event) => (e.target as Element).closest('button')

  root.addEventListener('pointerdown', (e) => {
    const button = buttonOf(e)
    if (button && (e as PointerEvent).button === 0) pressed.set((e as PointerEvent).pointerId, button)
  })
  root.addEventListener('pointercancel', (e) => void pressed.delete((e as PointerEvent).pointerId))
  root.addEventListener('pointerup', (e) => {
    const { pointerId, clientX: x, clientY: y } = e as PointerEvent
    const button = pressed.get(pointerId)
    pressed.delete(pointerId)
    if (!button) return
    const r = button.getBoundingClientRect()
    if (x > r.left - SLOP && x < r.right + SLOP && y > r.top - SLOP && y < r.bottom + SLOP) handler(button)
  })
  root.addEventListener('click', (e) => {
    const button = buttonOf(e)
    if (button && (e as MouseEvent).detail === 0) handler(button)
  })
}
