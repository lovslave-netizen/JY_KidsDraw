import { AUDIO_CLIP_URLS, type ColorVoiceId } from '../audio'
import { PaintCoverage } from '../coverage'
import { renderFinalCanvas, saveDrawingPng } from '../export'
import type { Point } from '../geometry'
import { brushSize, crayon, icons, rainbowCrayon, stampIcon } from '../icons'
import {
  addPath,
  beginOp,
  beginStamp,
  drawOp,
  trimOutsidePaint,
  type BrushSize,
  type StrokeOp,
  type StrokeTool,
  type Tool,
} from '../paint'
import { strokePaths, type Picture } from '../pictures'
import { SinglePointer } from '../pointer'
import { BLANK_ID, type Session } from '../session'
import type { Mode } from '../settings'
import type { Sound } from '../sound'
import { STAMPS, type StampId } from '../stamps'
import { onTap } from '../tap'
import { advanceTrace, coveredRuns, traceTolerance } from '../trace'

const COLORS: [string, string, ColorVoiceId][] = [
  ['#E53935', '빨강', 'red'],
  ['#FB8C00', '주황', 'orange'],
  ['#FDD835', '노랑', 'yellow'],
  ['#43A047', '초록', 'green'],
  ['#1E88E5', '파랑', 'blue'],
  ['#8E24AA', '보라', 'purple'],
  ['#F06292', '분홍', 'pink'],
  ['#6D4C41', '갈색', 'brown'],
]
const QUICK_COLORS: [string, string, ColorVoiceId][] = [COLORS[0], COLORS[2], COLORS[3], COLORS[4]]
const SIZES: [BrushSize, number, string][] = [
  ['small', 7, '가늘게'],
  ['medium', 13, '보통'],
  ['large', 20, '굵게'],
]
const CONFETTI_COLORS = ['#E53935', '#FB8C00', '#FDD835', '#43A047', '#1E88E5', '#8E24AA', '#F06292']
const LAYER_SIZE = 1600
const CELEBRATE_MS = 1200
const FINAL_CELEBRATE_MS = 2000
const SAVE_FEEDBACK_MS = 1400
const INK = '#37312B'

type Particle = { x: number; y: number; vx: number; vy: number; color: string; size: number; star: boolean; spin: number }
type Deps = { picture: Picture | null; mode: Mode; session: Session; sound: Sound; onHome(): void }

function makeConfetti(count = 28): Particle[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.12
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
  const coverage = new PaintCoverage(picture)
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
        ${COLORS.map(([c, name, voice]) => `<button class="crayon" data-color="${c}" data-voice="${voice}" aria-label="${name}">${crayon(c)}</button>`).join('')}
        <button class="crayon" data-rainbow data-voice="rainbow" aria-label="무지개">${rainbowCrayon()}</button>
        <button class="tool stamp-toggle" data-stamp-mode aria-label="도장">${stampIcon('star')}</button>
      </div>
      <div class="stamps">
        ${STAMPS.map(([id, name]) => `<button class="tool stamp-btn" data-stamp="${id}" aria-label="${name} 도장">${stampIcon(id)}</button>`).join('')}
        ${QUICK_COLORS.map(([c, name, voice]) => `<button class="crayon" data-color="${c}" data-voice="${voice}" aria-label="${name}">${crayon(c)}</button>`).join('')}
        <button class="crayon" data-rainbow data-voice="rainbow" aria-label="무지개">${rainbowCrayon()}</button>
      </div>
    </div>
    <div class="finish-bar">
      <button class="tool finish-btn" data-save aria-label="이미지 저장">${icons.save}</button>
      <button class="tool finish-btn" data-restart aria-label="새로하기">${icons.restart}</button>
      <button class="tool finish-btn" data-home aria-label="그림 고르기">${icons.home}</button>
    </div>`

  const find = <T extends Element>(selector: string) => screen.querySelector<T>(selector)!
  const stage = find<HTMLElement>('.stage')
  const paper = find<HTMLCanvasElement>('.paper')
  const palette = find<HTMLElement>('.palette')
  const saveBtn = find<HTMLButtonElement>('[data-save]')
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
  let celebrateMs = CELEBRATE_MS
  let confetti: Particle[] = []
  let celebrateTimer: ReturnType<typeof setTimeout> | undefined
  let saveTimer: ReturnType<typeof setTimeout> | undefined
  let saving = false
  let disposed = false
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
    const alpha = Math.max(0, 1 - t / (celebrateMs / 1000))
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
      drawSketch(drawing.paintDone ? 1 : 0.25)
      if (drawing.paintDone) {
        drawConfetti(now)
        if (celebrating && !calm) requestRender()
      }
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
    screen.classList.toggle('finished', drawing.paintDone)
    screen.classList.toggle('tracing', !drawing.paintDone && (tracing() || celebrating))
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

  function celebrate(final = false): void {
    stopCelebrating()
    celebrating = true
    celebrateAt = performance.now()
    celebrateMs = final ? FINAL_CELEBRATE_MS : CELEBRATE_MS
    confetti = makeConfetti(final ? 42 : 28)
    paper.classList.add('bounce')
    sound.play('done')
    if (final) void sound.playClip(AUDIO_CLIP_URLS.yay, { interrupt: false })
    requestRender()
    celebrateTimer = setTimeout(() => {
      stopCelebrating()
      refreshButtons()
      requestRender()
    }, celebrateMs)
  }

  function finishPainting(): void {
    if (drawing.paintDone || !picture) return
    drawing.paintDone = true
    op = null
    trimOutsidePaint(paint, picture)
    celebrate(true)
    refreshButtons()
    requestRender()
  }

  function checkPaintComplete(): void {
    if (!drawing.paintDone && picture && coverage.done) finishPainting()
  }

  function trace(to: Point): void {
    const before = drawing.trace
    const tolerance = traceTolerance(Math.min(innerWidth, innerHeight), paper.clientWidth)
    drawing.trace = advanceTrace(before, outline, last, to, tolerance)
    if (drawing.trace.done && !before.done) celebrate(false)
    if (drawing.trace !== before) refreshButtons()
  }

  function startPaint(at: Point): void {
    if (drawing.paintDone) return
    if (tool.kind === 'stamp') {
      const st = beginStamp(tool.stamp, at, brush)
      drawing.ops.push(st)
      drawOp(paint, st, picture)
      sound.play('tap')
      coverage.applyStamp(at, st.size)
      checkPaintComplete()
      return
    }
    // 따라 그리기를 마친 뒤에도 칸 제한 없이 자유롭게 칠한다. 완성된 그림 선은 색칠 레이어 위에 그려져 덮이지 않는다.
    op = beginOp(tool, at, null, brush)
    if (!op) return
    drawing.ops.push(op)
    drawOp(paint, op, picture)
    coverage.applySegment(at, at, op.width / 2, op.tool.kind === 'eraser')
    checkPaintComplete()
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
    if (celebrating || drawing.paintDone) return
    if (tracing()) trace(last)
    else startPaint(last)
    requestRender()
  })

  paper.addEventListener('pointermove', (e) => {
    if (!pointer.move(e.pointerId)) return
    if (drawing.paintDone) return
    const events = e.getCoalescedEvents?.() ?? []
    for (const one of events.length ? events : [e]) {
      const to = toPoint(one)
      if (op) {
        const prev = op.points[op.points.length - 1]
        op.points.push(to)
        drawOp(paint, op, picture, op.points.length - 2)
        coverage.applySegment(prev, to, op.width / 2, op.tool.kind === 'eraser')
        checkPaintComplete()
        if (drawing.paintDone) break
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

  function clearSaveFeedback(): void {
    clearTimeout(saveTimer)
    saveBtn.classList.remove('saved')
    saveBtn.innerHTML = icons.save
  }

  function resetDrawing(): void {
    stopCelebrating()
    clearSaveFeedback()
    sound.stopClip()
    op = null
    coverage.reset()
    drawing = session.reset(pictureId, sessionMode, outline.length)
    if (tool.kind === 'eraser') tool = lastPaint
    paint.clearRect(0, 0, 1000, 1000)
    refreshButtons()
    requestRender()
  }

  async function saveImage(): Promise<void> {
    if (saving || disposed || !drawing.paintDone) return
    saving = true
    let out: HTMLCanvasElement | null = null
    try {
      out = renderFinalCanvas(layer, sketch, LAYER_SIZE)
      const ok = await saveDrawingPng(out, `kidsdraw-${pictureId}-${Date.now()}.png`)
      if (ok && !disposed && drawing.paintDone) {
        saveBtn.classList.add('saved')
        saveBtn.innerHTML = icons.check
        clearTimeout(saveTimer)
        saveTimer = setTimeout(clearSaveFeedback, SAVE_FEEDBACK_MS)
      }
    } catch {
      // 저장 실패는 조용히 무시하고 그리기를 유지한다
    } finally {
      if (out) out.width = out.height = 0
      saving = false
    }
  }

  onTap(screen, (button) => {
    if ('home' in button.dataset) return onHome()
    if ('restart' in button.dataset) return resetDrawing()
    if ('save' in button.dataset) {
      void saveImage()
      return
    }
    if (button.dataset.voice) {
      const id = button.dataset.voice as ColorVoiceId
      void sound.playClip(AUDIO_CLIP_URLS[id], { interrupt: true })
    }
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

  drawing.ops.forEach((o) => {
    drawOp(paint, o, picture)
    coverage.applyOp(o)
  })
  refreshButtons()
  root.replaceChildren(screen)
  const observer = new ResizeObserver(fit)
  observer.observe(stage)
  fit()

  return () => {
    disposed = true
    observer.disconnect()
    document.removeEventListener('visibilitychange', onHidden)
    cancelAnimationFrame(frame)
    clearTimeout(celebrateTimer)
    clearTimeout(saveTimer)
    sound.stopClip()
    layer.width = layer.height = 0 // 아이폰은 캔버스 메모리를 늦게 돌려준다
    screen.remove()
  }
}
