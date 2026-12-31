import { smooth, type Point } from './geometry'
import { strokePaths, type Picture } from './pictures'

const svg = (body: string, box = '0 0 64 64') =>
  `<svg viewBox="${box}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`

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
}

export const crayon = (color: string) =>
  `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M25 6q7-6 14 0l5 15H20z" fill="${color}"/><path d="M16 21h32v43H16z" fill="${color}"/><path d="M16 29h32M16 36h32" stroke="#fff" stroke-opacity=".6" stroke-width="3"/></svg>`

const d = (points: Point[]) => 'M' + points.filter((_, i) => i % 3 === 0 || i === points.length - 1).map(([x, y]) => `${x | 0} ${y | 0}`).join('L')

/** 고르기 화면의 작은 그림. */
export function thumbnail(p: Picture, [main, accent]: [string, string]): string {
  const fills = p.regions.map((r, i) => `<path d="${d(r.points)}Z" fill="${i % 2 ? main : accent}" stroke="none"/>`)
  const lines = strokePaths(p).map((s) => `<path d="${d(s)}"/>`)
  const details = p.details.map((s) => `<path d="${d(smooth(s.points, s.closed))}"${s.closed ? ' fill="currentColor"' : ''}/>`)
  return svg([...fills, ...lines, ...details].join(''), '0 0 1000 1000').replace('stroke-width="4"', 'stroke-width="20"')
}
