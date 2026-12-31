import type { Point } from '../geometry'
import { brushSize, crayon, icons, rainbowCrayon, stampIcon } from '../icons'
import { addPath, beginOp, beginStamp, drawOp, type BrushSize, type StrokeOp, type StrokeTool, type Tool } from '../paint'
import { strokePaths, type Picture } from '../pictures'
import { SinglePointer } from '../pointer'
import { BLANK_ID, type Session } from '../session'
import type { Mode } from '../settings'
import type { Sound } from '../sound'
import { STAMPS, type StampId } from '../stamps'
import { onTap } from '../tap'
import { advanceTrace, coveredRuns, traceTolerance } from '../trace'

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
const QUICK_COLORS: [string, string][] = [COLORS[0], COLORS[2], COLORS[3], COLORS[4]]
const SIZES: [BrushSize, number, string][] = [
  ['small', 7, '가늘게'],
  ['medium', 13, '보통'],
  ['large', 20, '굵게'],
]
const CONFETTI_COLORS = ['#E53935', '#FB8C00', '#FDD835', '#43A047', '#1E88E5', '#8E24AA', '#F06292']
const LAYER_SIZE = 1600
const CELEBRATE_MS = 1200
const INK = '#37312B'

type Particle = { x: number; y: number; vx: number; vy: number; color: string; size: number; star: boolean; spin: number }
type Deps = { picture: Picture | null; mode: Mode; session: Session; sound: Sound; onHome(): void }

function makeConfetti(): Particle[] {
  return Array.from({ length: 28 }, (_, i) => {
    const angle = (i / 28) * Math.PI * 2 + (i % 3) * 0.12
    const speed = 260 + (i % 5) * 95
    return {
      x: 500,
      y: 480,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 180,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      size: 16 + (i % 3) * 7,
      star: i % 2 === 0,
      spin: (i % 2 ? 1 : -1) * (3 + (i % 4)),
    }
  })
}

/** picture 가 null 이면 빈 종이. */
export function showDraw(root: HTMLElement, { picture, mode, session, sound, onHome }: Deps): () => void {
  const guided = mode === 'guided' && picture !== null
  const sessionMode: Mode = guided ? 'guided' : 'free'
  const pictureId = picture?.id ?? BLANK_ID
  const outline: Point[] = picture ? (strokePaths(picture)[0] ?? []) : []
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

  const screen = document.createElement('main')
  screen.className = 'draw'
  screen.innerHTML = `
    <div class="tools">
      <button class="tool" data-home aria-label="그림 고르기">${icons.home}</button>
      <button class="tool" data-restart aria-label="처음부터">${icons.restart}</button>
    </div>
    <div class="stage"><canvas class="paper" aria-label="종이"></canvas></div>
    <div class="palette paint-only">
      <div class="sizes">
        ${SIZES.map(([s, r, name]) => `<button class="tool" data-size="${s}" aria-label="${name}">${brushSize(r)}</button>`).join('')}
        <button class="tool" data-eraser aria-label="지우개">${icons.eraser}</button>
      </div>
      <div class="colors">
        ${COLORS.map(([c, name]) => `<button class="crayon" data-color="${c}" aria-label="${name}">${crayon(c)}</button>`).join('')}
        <button class="crayon" data-rainbow aria-label="무지개">${rainbowCrayon()}</button>
        <button class="tool stamp-toggle" data-stamp-mode aria-label="도장">${stampIcon('star')}</button>
      </div>
      <div class="stamps">
        ${STAMPS.map(([id, name]) => `<button class="tool stamp-btn" data-stamp="${id}" aria-label="${name} 도장">${stampIcon(id)}</button>`).join('')}
        ${QUICK_COLORS.map(([c, name]) => `<button class="crayon" data-color="${c}" aria-label="${name}">${crayon(c)}</button>`).join('')}
        <button class="crayon" data-rainbow aria-label="무지개">${rainbowCrayon()}</button>
      </div>
    </div>`

  const find = <T extends Element>(selector: string) => screen.querySelector<T>(selector)!
  const stage = find<HTMLElement>('.stage')
  const paper = find<HTMLCanvasElement>('.paper')
  const palette = find<HTMLElement>('.palette')
  const view = paper.getContext('2d')!
  const layer = document.createElement('canvas')
  layer.width = layer.height = LAYER_SIZE
  const paint = layer.getContext('2d')!
  paint.scale(LAYER_SIZE / 1000, LAYER_SIZE / 1000)

  const sketch = new Image()
  sketch.onload = () => requestRender()
  if (picture) sketch.src = picture.image

  // 고르기 화면에서 그림을 다시 고르면 항상 깨끗하게 처음부터 시작한다.
  let drawing = session.reset(pictureId, sessionMode, outline.length)
  let lastPaint: StrokeTool = { kind: 'color', color: COLORS[0][0] }
  let lastStamp: StampId = 'star'
  let tool: Tool = lastPaint
  let stamping = false
  let brush: BrushSize = 'medium'
  let pointer = new SinglePointer()
  let last: Point = [0, 0]
  let op: StrokeOp | null = null
  let celebrating = false
  let celebrateAt = 0
  let confetti: Particle[] = []
  let celebrateTimer: ReturnType<typeof setTimeout> | undefined
  let frame = 0

  const tracing = () => guided && !drawing.trace.done

  function drawSketch(alpha: number): void {
    if (!sketch.naturalWidth) return
    view.globalAlpha = alpha
    view.drawImage(sketch, 0, 0, 1000, 1000)
    view.globalAlpha = 1
  }

  function drawConfetti(now: number): void {
    if (!celebrating || calm) return
    const t = Math.max(0, (now - celebrateAt) / 1000)
    const alpha = Math.max(0, 1 - t / (CELEBRATE_MS / 1000))
    view.save()
    view.globalAlpha = alpha
    for (const p of confetti) {
      const x = p.x + p.vx * t
      const y = p.y + p.vy * t + 420 * t * t
      view.save()
      view.translate(x, y)
      view.rotate(p.spin * t)
      view.fillStyle = p.color
      if (p.star) {
        view.beginPath()
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5 - Math.PI / 2
          const d = i % 2 === 0 ? p.size : p.size * 0.45
          const px = Math.cos(a) * d
          const py = Math.sin(a) * d
          if (i === 0) view.moveTo(px, py)
          else view.lineTo(px, py)
        }
        view.closePath()
        view.fill()
      } else {
        view.fillRect(-p.size * 0.6, -p.size * 0.4, p.size * 1.2, p.size * 0.8)
      }
      view.restore()
    }
    view.restore()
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
      drawSketch(0.25)
      return
    }

    if (drawing.trace.done) {
      drawSketch(1)
      drawConfetti(now)
      if (celebrating && !calm) requestRender()
      return
    }

    // 따라 그리기 단계: 안쪽 선은 아주 흐리게, 맨 바깥 윤곽선 전체를 연한 실선으로 한 번에 표시
    drawSketch(0.14)
    if (outline.length > 1) {
      view.lineWidth = 14
      view.strokeStyle = '#7FB6BC'
      view.beginPath()
      addPath(view, outline)
      view.closePath()
      view.stroke()

      const runs = coveredRuns(drawing.trace.covered, true)
      if (runs.length) {
        view.lineWidth = 16
        view.strokeStyle = INK
        view.beginPath()
        for (const run of runs) {
          if (run.length === 1) {
            const p = outline[run[0]]
            view.moveTo(p[0], p[1])
            view.lineTo(p[0] + 0.1, p[1])
          } else {
            addPath(
              view,
              run.map((idx) => outline[idx]),
            )
          }
        }
        view.stroke()
      }
    }
  }

  function requestRender(): void {
    frame ||= requestAnimationFrame(render)
  }

  function refreshButtons(): void {
    screen.classList.toggle('tracing', tracing() || celebrating)
    palette.classList.toggle('stamping', stamping)
    find('[data-eraser]').setAttribute('aria-pressed', String(tool.kind === 'eraser'))
    find('[data-stamp-mode]').setAttribute('aria-pressed', String(tool.kind === 'stamp'))
    for (const b of screen.querySelectorAll<HTMLElement>('[data-size]')) {
      b.setAttribute('aria-pressed', String(brush === b.dataset.size))
    }
    for (const b of screen.querySelectorAll<HTMLElement>('[data-color]')) {
      b.setAttribute('aria-pressed', String(tool.kind === 'color' && tool.color === b.dataset.color))
    }
    for (const b of screen.querySelectorAll<HTMLElement>('[data-rainbow]')) {
      b.setAttribute('aria-pressed', String(tool.kind === 'rainbow'))
    }
    for (const b of screen.querySelectorAll<HTMLElement>('[data-stamp]')) {
      b.setAttribute('aria-pressed', String(tool.kind === 'stamp' && tool.stamp === b.dataset.stamp))
    }
  }

  function stopCelebrating(): void {
    clearTimeout(celebrateTimer)
    celebrating = false
    paper.classList.remove('bounce')
  }

  function celebrate(): void {
    celebrating = true
    celebrateAt = performance.now()
    confetti = makeConfetti()
    paper.classList.add('bounce')
    sound.play('done')
    requestRender()
    celebrateTimer = setTimeout(() => {
      stopCelebrating()
      refreshButtons()
      requestRender()
    }, CELEBRATE_MS)
  }

  function trace(to: Point): void {
    const before = drawing.trace
    const tolerance = traceTolerance(Math.min(innerWidth, innerHeight), paper.clientWidth)
    drawing.trace = advanceTrace(before, outline, last, to, tolerance)
    if (drawing.trace.done && !before.done) celebrate()
    if (drawing.trace !== before) refreshButtons()
  }

  function startPaint(at: Point): void {
    if (tool.kind === 'stamp') {
      const st = beginStamp(tool.stamp, at, brush)
      drawing.ops.push(st)
      drawOp(paint, st, picture)
      sound.play('tap')
      return
    }
    // 따라 그리기를 마친 뒤에도 칸 제한 없이 자유롭게 칠한다. 완성된 그림 선은 색칠 레이어 위에 그려져 덮이지 않는다.
    op = beginOp(tool, at, null, brush)
    if (!op) return
    drawing.ops.push(op)
    drawOp(paint, op, picture)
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
    else startPaint(last)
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
      else if (!celebrating && tool.kind !== 'stamp') startPaint(to) // 축하 중 대기 시작한 손가락도 바로 이어서 칠하게 한다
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
  }
  document.addEventListener('visibilitychange', onHidden)

  function resetDrawing(): void {
    stopCelebrating()
    op = null
    drawing = session.reset(pictureId, sessionMode, outline.length)
    if (tool.kind === 'eraser') tool = lastPaint
    paint.clearRect(0, 0, 1000, 1000)
    refreshButtons()
    requestRender()
  }

  onTap(screen, (button) => {
    if ('home' in button.dataset) return onHome()
    if ('restart' in button.dataset) return resetDrawing()
    if ('eraser' in button.dataset) tool = { kind: 'eraser' }
    else if ('stampMode' in button.dataset) {
      stamping = true
      tool = { kind: 'stamp', stamp: lastStamp }
    } else if (button.dataset.stamp) {
      lastStamp = button.dataset.stamp as StampId
      stamping = true
      tool = { kind: 'stamp', stamp: lastStamp }
    } else if ('rainbow' in button.dataset) {
      stamping = false
      tool = lastPaint = { kind: 'rainbow' }
    } else if (button.dataset.size) brush = button.dataset.size as BrushSize
    else if (button.dataset.color) {
      stamping = false
      tool = lastPaint = { kind: 'color', color: button.dataset.color }
    }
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
    layer.width = layer.height = 0 // 아이폰은 캔버스 메모리를 늦게 돌려준다
    screen.remove()
  }
}
