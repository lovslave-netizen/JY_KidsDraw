const SLOP = 24
const QUIET_MS = 450

let quietFrom = -Infinity

/** 화면이 바뀐 직후의 누름을 잠깐 무시한다. 두 번 톡톡 누를 때 새 화면의 버튼까지 눌리지 않게 한다. */
export function quietTaps(): void {
  quietFrom = performance.now()
}

const tooSoon = (e: Event) => e.timeStamp > quietFrom && e.timeStamp < quietFrom + QUIET_MS

/**
 * 버튼 누름을 받는다. 다른 손가락이 화면에 닿아 있으면 브라우저가 click 을 보내지 않으므로
 * 손가락 신호로 직접 판단한다. 키보드·보조 기기의 click(detail 0)은 그대로 받는다.
 */
export function onTap(root: HTMLElement | Document, handler: (button: HTMLButtonElement) => void): void {
  const pressed = new Map<number, HTMLButtonElement>()
  const buttonOf = (e: Event) => (e.target as Element).closest('button')

  root.addEventListener('pointerdown', (e) => {
    const button = buttonOf(e)
    if (button && (e as PointerEvent).button === 0 && !tooSoon(e)) pressed.set((e as PointerEvent).pointerId, button)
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
