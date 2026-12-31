import type { Picture } from './pictures'
import type { StampId } from './stamps'

const svg = (body: string) =>
  `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`

export const icons = {
  free: svg(
    '<path d="M8 20c8-14 16 10 24-2s14-6 22-4" stroke="#E53935" stroke-width="6"/><path fill="#fff" d="M26 56 16 43c-3-4 2-8 5-5l5 5V26c0-6 8-6 8 0v11l12 3c5 1 6 4 5 8l-3 8z"/>',
  ),
  guided: svg(
    '<path d="M8 52C14 34 26 50 34 38" stroke-dasharray="0.1 9" stroke-width="6"/><path fill="#FDD835" d="m44 8 5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z"/>',
  ),
  soundOn: svg('<path fill="#fff" d="M10 25h10l14-12v38L20 39H10z"/><path d="M43 24c5 5 5 11 0 16M50 16c10 10 10 22 0 32"/>'),
  soundOff: svg('<path fill="#fff" d="M10 25h10l14-12v38L20 39H10z"/><path d="m44 25 14 14M58 25 44 39"/>'),
  home: svg('<path fill="#fff" d="M14 54V27L8 32 32 10l24 22-6-5v27z"/><path fill="#FB8C00" d="M26 54V38h12v16z"/>'),
  restart: svg('<path fill="#fff" d="M17 9h22l9 9v37H17z"/><path d="M39 9v9h9"/><path d="M41 38a9 9 0 1 1-3-7m1-6v7h-7"/>'),
  eraser: svg('<path fill="#F8BBD0" d="M36 10 54 28 34 48H20L10 38z"/><path fill="#fff" d="m22 24 18 18-6 6H20L10 38z"/><path d="M20 56h34"/>'),
  blank: svg('<path fill="#fff" d="M12 8h40v48H12z"/><path d="M20 40c5-16 9 6 13-5s7-4 11-9" stroke="#1E88E5" stroke-width="5"/>'),
  save: svg(
    '<rect x="10" y="10" width="44" height="44" rx="8" fill="#fff"/><path d="M32 18v19m-9-8 9 9 9-9" stroke="#1E88E5" stroke-width="5"/><path d="M18 46h28" stroke="#1E88E5" stroke-width="5"/>',
  ),
  check: svg('<circle cx="32" cy="32" r="22" fill="#43A047"/><path d="m21 33 8 8 15-16" stroke="#fff" stroke-width="6"/>'),
}

export const crayon = (color: string) =>
  `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M25 6q7-6 14 0l5 15H20z" fill="${color}"/><path d="M16 21h32v43H16z" fill="${color}"/><path d="M16 29h32M16 36h32" stroke="#fff" stroke-opacity=".6" stroke-width="3"/></svg>`

export const rainbowCrayon = () =>
  `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M25 6q7-6 14 0l5 15H20z" fill="#E53935"/><rect x="16" y="21" width="32" height="8" fill="#FB8C00"/><rect x="16" y="29" width="32" height="7" fill="#FDD835"/><rect x="16" y="36" width="32" height="7" fill="#43A047"/><rect x="16" y="43" width="32" height="8" fill="#1E88E5"/><rect x="16" y="51" width="32" height="13" fill="#8E24AA"/><path d="M16 29h32M16 36h32" stroke="#fff" stroke-opacity=".7" stroke-width="2.5"/></svg>`

export const stampIcon = (id: StampId): string => {
  if (id === 'star')
    return svg('<path fill="#FDD835" d="m32 8 7 15 17 2-12 11 3 17-15-8-15 8 3-17L8 25l17-2z"/>')
  if (id === 'heart')
    return svg('<path fill="#F06292" d="M32 54C12 40 8 24 17 15c6-6 12-3 15 3 3-6 9-9 15-3 9 9 5 25-15 39z"/>')
  if (id === 'flower')
    return svg('<circle cx="32" cy="17" r="10" fill="#FF80AB"/><circle cx="46" cy="27" r="10" fill="#FF80AB"/><circle cx="41" cy="44" r="10" fill="#FF80AB"/><circle cx="23" cy="44" r="10" fill="#FF80AB"/><circle cx="18" cy="27" r="10" fill="#FF80AB"/><circle cx="32" cy="32" r="9" fill="#FDD835"/>')
  if (id === 'sun')
    return svg('<path stroke="#FB8C00" stroke-width="5" d="M32 6v8M32 50v8M6 32h8M50 32h8M14 14l6 6M44 44l6 6M50 14l-6 6M20 44l-6 6"/><circle cx="32" cy="32" r="13" fill="#FDD835"/>')
  return svg('<path fill="#81D4FA" d="M18 48h28a12 12 0 0 0 2-24 15 15 0 0 0-29-2 11 11 0 0 0-1 26z"/>')
}

export const brushSize = (radius: number) =>
  `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${radius}" fill="currentColor"/></svg>`

/** 고르기 화면의 작은 그림. 연한 색을 깔고 그 위에 선 그림을 얹는다. */
export function thumbnail(p: Picture, tint: string): string {
  const path = p.regions.flatMap((r) => r.rings).map((ring) => `M${ring.join('L')}Z`).join('')
  return `<svg viewBox="0 0 1000 1000" aria-hidden="true"><path d="${path}" fill="${tint}" stroke="${tint}" stroke-width="3" fill-rule="evenodd"/><image href="${p.image}" width="1000" height="1000"/></svg>`
}
