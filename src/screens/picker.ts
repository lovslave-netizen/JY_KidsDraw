import { icons, thumbnail } from '../icons'
import { pictures } from '../pictures'
import { BLANK_ID } from '../session'
import type { Mode, Settings } from '../settings'

const TINTS: Record<string, [string, string]> = {
  bird: ['#90CAF9', '#FFE082'],
  dog: ['#FFE0B2', '#D7A77A'],
  cat: ['#FFCC80', '#FFB74D'],
  fish: ['#FFAB91', '#FFD54F'],
  rabbit: ['#F8BBD0', '#FFF3F6'],
  butterfly: ['#CE93D8', '#F48FB1'],
  turtle: ['#A5D6A7', '#66BB6A'],
  chick: ['#FFF176', '#FFB74D'],
}

type Deps = { settings: Settings; onPick(id: string): void; onChange(s: Settings): void }

export function showPicker(root: HTMLElement, { settings, onPick, onChange }: Deps): () => void {
  let current = settings
  const screen = document.createElement('main')
  screen.className = 'picker'
  screen.innerHTML = `
    <div class="picker-top">
      <button class="mode" data-mode="free" aria-label="자유롭게">${icons.free}</button>
      <button class="mode" data-mode="guided" aria-label="도와주기">${icons.guided}</button>
      <button class="tool" data-sound aria-label="소리"></button>
    </div>
    <div class="pictures">
      ${pictures.map((p) => `<button class="card" data-pick="${p.id}" aria-label="${p.name}">${thumbnail(p, TINTS[p.id])}</button>`).join('')}
      <button class="card" data-pick="${BLANK_ID}" aria-label="빈 종이">${icons.blank}</button>
    </div>`

  const soundButton = screen.querySelector<HTMLButtonElement>('[data-sound]')!
  const refresh = () => {
    for (const b of screen.querySelectorAll<HTMLElement>('[data-mode]')) {
      b.setAttribute('aria-pressed', String(b.dataset.mode === current.mode))
    }
    soundButton.innerHTML = current.sound ? icons.soundOn : icons.soundOff
    soundButton.setAttribute('aria-pressed', String(current.sound))
  }
  const change = (next: Partial<Settings>) => {
    current = { ...current, ...next }
    onChange(current)
    refresh()
  }

  screen.addEventListener('click', (e) => {
    const button = (e.target as Element).closest('button')
    if (!button) return
    if (button.dataset.pick) onPick(button.dataset.pick)
    else if (button.dataset.mode) change({ mode: button.dataset.mode as Mode })
    else change({ sound: !current.sound })
  })

  refresh()
  root.replaceChildren(screen)
  return () => screen.remove()
}
