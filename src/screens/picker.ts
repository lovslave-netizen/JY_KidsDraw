import { icons, thumbnail } from '../icons'
import { pictures } from '../pictures'
import { BLANK_ID } from '../session'
import type { Mode, Settings } from '../settings'
import { onTap } from '../tap'

const TINTS: Record<string, string> = {
  dog: '#F3D3A9',
  cat: '#FFCB8A',
  elephant: '#C3D0DC',
  lion: '#FFD666',
  fish: '#FFB199',
  whale: '#A9D3F5',
  crab: '#FF9E8F',
  shark: '#B4C8DA',
  turtle: '#AEDB9F',
  bird: '#9AD4F0',
  chick: '#FFEE85',
  duck: '#FFE070',
  butterfly: '#E3BDF0',
  bee: '#FFDD5C',
  ladybug: '#FF9C94',
  car: '#FFAB91',
  train: '#90CAF9',
  airplane: '#B3E5FC',
  dino: '#A5D6A7',
  apple: '#EF9A9A',
  strawberry: '#F48FB1',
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

  onTap(screen, (button) => {
    if (button.dataset.pick) onPick(button.dataset.pick)
    else if (button.dataset.mode) change({ mode: button.dataset.mode as Mode })
    else change({ sound: !current.sound })
  })

  refresh()
  root.replaceChildren(screen)
  return () => screen.remove()
}
