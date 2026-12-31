import { smooth, type Point } from '../geometry'
import { Hold } from '../hold'
import { crayon, icons } from '../icons'
import { addPath, beginOp, drawOp, type PaintOp, type Tool } from '../paint'
import { strokePaths, type Picture } from '../pictures'
import { SinglePointer } from '../pointer'
import { BLANK_ID, type Session } from '../session'
import type { Mode } from '../settings'
import type { Sound } from '../sound'
import { onTap } from '../tap'
import { advanceTrace } from '../trace'

const COLORS: [string, string][] = [
  ['#E53935', '빨강'],
  ['#FB8C00', '주황'],
  ['#FDD835', '노랑'],
  ['#43A047', '초록'],
  ['#1E88E5', '파랑'],
  ['#8E24AA', '보라'],
  ['#F06292', '분홍'],
  ['#6D4C41', '갈색'],
]
const LAYER_SIZE = 1600
const HOLD_MS = 1000
const CELEBRATE_MS = 1200
const INK = '#37312B'

type Deps = { picture: Picture | null; mode: Mode; session: Session; sound: Sound; onHome(): void }

/** picture 가 null 이면 빈 종이. */
export function showDraw(root: HTMLElement, { picture, mode, session, sound, onHome }: Deps): () => void {
  const guided = mode === 'guided' && picture !== null
  const sessionMode: Mode = guided ? 'guided' : 'free'
  const pictureId = picture?.id ?? BLANK_ID
  const strokes = picture ? strokePaths(picture) : []
  const details = picture ? picture.details.map((s) => ({ points: smooth(s.points, s.closed), closed: s.closed })) : []
  const openDetails = details.filter((d) => !d.closed).map((d) => d.points)
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

  const screen = document.createElement('main')
  screen.className = 'draw'
  screen.innerHTML = `
    <div class="tools">
      <button class="tool" data-home aria-label="그림 고르기">${icons.home}</button>
      <button class="tool" data-restart aria-label="처음부터, 길게 누르기">${icons.restart}<svg class="ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" pathLength="100"/></svg></button>
      <button class="tool paint-only" data-eraser aria-label="지우개">${icons.eraser}</button>
    </div>
    <div class="stage"><canvas class="paper" aria-label="종이"></canvas></div>
    <div class="colors paint-only">
      ${COLORS.map(([c, name]) => `<button class="crayon" data-color="${c}" aria-label="${name}">${crayon(c)}</button>`).join('')}
    </div>`
  const find = <T extends Element>(selector: string) => screen.querySelector<T>(selector)!
  const stage = find<HTMLElement>('.stage')
  const paper = find<HTMLCanvasElement>('.paper')
  const restart = find<HTMLButtonElement>('[data-restart]')
  const view = paper.getContext('2d')!
  const layer = document.createElement('canvas')
  layer.width = layer.height = LAYER_SIZE
  const paint = layer.getContext('2d')!
  paint.scale(LAYER_SIZE / 1000, LAYER_SIZE / 1000)

  let drawing = session.get(pictureId, sessionMode)
  let tool: Tool = { kind: 'color', color: COLORS[0][0] }
  let pointer = new SinglePointer()
  let last: Point = [0, 0]
  let op: PaintOp | null = null
  let celebrating = false
  let celebrateTimer: ReturnType<typeof setTimeout> | undefined
  let frame = 0

  const tracing = () => guided && !drawing.trace.done

  /** 여러 선을 한 번에 그어 흐리게 그려도 겹친 곳이 진해지지 않는다. */
  function strokeLines(lines: Point[][], width: number, color: string): void {
    view.lineWidth = width
    view.strokeStyle = color
    view.beginPath()
    lines.forEach((points) => addPath(view, points))
    view.stroke()
  }

  function fillDetails(): void {
    view.fillStyle = INK
    view.beginPath()
    details.filter((d) => d.closed).forEach((d) => addPath(view, d.points))
    view.fill()
  }

  function render(now: number): void {
    frame = 0
    view.setTransform(1, 0, 0, 1, 0, 0)
    view.fillStyle = '#fff'
    view.fillRect(0, 0, paper.width, paper.height)
    view.drawImage(layer, 0, 0, paper.width, paper.height)
    view.setTransform(paper.width / 1000, 0, 0, paper.width / 1000, 0, 0)
    view.lineCap = view.lineJoin = 'round'

    if (!guided) {
      view.globalAlpha = 0.25
      strokeLines([...strokes, ...openDetails], 14, INK)
      fillDetails()
      view.globalAlpha = 1
      return
    }

    const { stroke, index, done } = drawing.trace
    strokeLines([...strokes.slice(0, done ? strokes.length : stroke), ...openDetails], 16, INK)
    fillDetails()
    if (done) return

    const path = strokes[stroke]
    view.setLineDash([0.1, 32])
    strokeLines([path.slice(index)], 15, '#8FA3A8')
    view.setLineDash([])
    if (index > 0) strokeLines([path.slice(0, index + 1)], 20, INK)
    const pulse = calm ? 0.5 : (Math.sin(now / 200) + 1) / 2
    view.fillStyle = '#43A047'
    view.globalAlpha = 0.3
    view.beginPath()
    view.arc(path[index][0], path[index][1], 40 + pulse * 24, 0, Math.PI * 2)
    view.fill()
    view.globalAlpha = 1
    view.beginPath()
    view.arc(path[index][0], path[index][1], 28, 0, Math.PI * 2)
    view.fill()
    if (!calm) requestRender()
  }

  function requestRender(): void {
    frame ||= requestAnimationFrame(render)
  }

  function refreshButtons(): void {
    screen.classList.toggle('tracing', tracing() || celebrating)
    find('[data-eraser]').setAttribute('aria-pressed', String(tool.kind === 'eraser'))
    for (const b of screen.querySelectorAll<HTMLElement>('[data-color]')) {
      b.setAttribute('aria-pressed', String(tool.kind === 'color' && tool.color === b.dataset.color))
    }
  }

  function stopCelebrating(): void {
    clearTimeout(celebrateTimer)
    celebrating = false
    paper.classList.remove('bounce')
  }

  function celebrate(): void {
    celebrating = true
    paper.classList.add('bounce')
    sound.play('done')
    celebrateTimer = setTimeout(() => {
      stopCelebrating()
      refreshButtons()
    }, CELEBRATE_MS)
  }

  function trace(to: Point): void {
    const before = drawing.trace
    const tolerance = (Math.min(innerWidth, innerHeight) * 0.08 * 1000) / paper.clientWidth
    drawing.trace = advanceTrace(before, strokes, last, to, tolerance)
    if (drawing.trace.done) celebrate()
    else if (drawing.trace.stroke > before.stroke) sound.play('stroke')
    if (drawing.trace !== before) refreshButtons()
  }

  const toPoint = (e: PointerEvent): Point => {
    const box = stage.getBoundingClientRect()
    const size = paper.clientWidth
    const left = box.left + (box.width - size) / 2
    const top = box.top + (box.height - size) / 2
    return [((e.clientX - left) / size) * 1000, ((e.clientY - top) / size) * 1000]
  }

  paper.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !pointer.down(e.pointerId)) return
    paper.setPointerCapture(e.pointerId)
    last = toPoint(e)
    if (celebrating) return
    if (tracing()) trace(last)
    else {
      op = beginOp(tool, last, guided ? picture : null)
      if (op) {
        drawing.ops.push(op)
        drawOp(paint, op, picture)
      }
    }
    requestRender()
  })

  paper.addEventListener('pointermove', (e) => {
    if (!pointer.move(e.pointerId)) return
    const events = e.getCoalescedEvents?.() ?? []
    for (const one of events.length ? events : [e]) {
      const to = toPoint(one)
      if (op) {
        op.points.push(to)
        drawOp(paint, op, picture, op.points.length - 2)
      } else if (tracing()) trace(to)
      last = to
    }
    requestRender()
  })

  const lift = (e: PointerEvent) => {
    if (pointer.end(e.pointerId)) op = null
  }
  paper.addEventListener('pointerup', lift)
  paper.addEventListener('pointercancel', lift)

  // 다른 앱으로 나갈 때 손을 뗀 신호가 오지 않는 폰이 있어 직접 푼다.
  const onHidden = () => {
    if (!document.hidden) return
    pointer = new SinglePointer()
    op = null
    release()
  }
  document.addEventListener('visibilitychange', onHidden)

  const hold = new Hold(HOLD_MS, () => {
    release()
    stopCelebrating()
    op = null
    drawing = session.reset(pictureId, sessionMode)
    paint.clearRect(0, 0, 1000, 1000)
    sound.play('tap')
    refreshButtons()
    requestRender()
  })
  const press = () => {
    restart.classList.add('holding')
    hold.start()
  }
  function release(): void {
    restart.classList.remove('holding')
    hold.cancel()
  }
  restart.addEventListener('pointerdown', press)
  for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'blur', 'keyup']) restart.addEventListener(type, release)
  restart.addEventListener('keydown', (e) => {
    if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) press()
  })

  onTap(screen, (button) => {
    if ('home' in button.dataset) return onHome()
    if ('eraser' in button.dataset) tool = { kind: 'eraser' }
    else if (button.dataset.color) tool = { kind: 'color', color: button.dataset.color }
    refreshButtons()
  })

  const fit = () => {
    const size = Math.floor(Math.min(stage.clientWidth, stage.clientHeight))
    paper.style.width = paper.style.height = `${size}px`
    paper.width = paper.height = Math.round(size * Math.min(devicePixelRatio || 1, 3))
    requestRender()
  }

  drawing.ops.forEach((o) => drawOp(paint, o, picture))
  refreshButtons()
  root.replaceChildren(screen)
  const observer = new ResizeObserver(fit)
  observer.observe(stage)
  fit()

  return () => {
    observer.disconnect()
    document.removeEventListener('visibilitychange', onHidden)
    cancelAnimationFrame(frame)
    clearTimeout(celebrateTimer)
    hold.cancel()
    layer.width = layer.height = 0 // 아이폰은 캔버스 메모리를 늦게 돌려준다
    screen.remove()
  }
}
