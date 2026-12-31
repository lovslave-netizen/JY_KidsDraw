import { pictures, strokePaths } from './pictures'
import { smooth, type Point } from './geometry'

const tints = ['#ffcdd2', '#ffe0b2', '#fff9c4', '#c8e6c9', '#bbdefb', '#e1bee7', '#f8bbd0']
for (const p of pictures) {
  const c = document.createElement('canvas')
  c.width = c.height = 380
  document.body.append(c)
  const g = c.getContext('2d')!
  g.scale(0.38, 0.38)
  g.lineWidth = 14
  g.lineCap = g.lineJoin = 'round'
  const trace = (pts: Point[]) => {
    g.beginPath()
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  }
  p.regions.forEach((r, i) => {
    trace(r.points)
    g.fillStyle = tints[i % tints.length]
    g.fill()
  })
  strokePaths(p).forEach((s) => (trace(s), g.stroke()))
  g.fillStyle = '#000'
  p.details.forEach((d) => (trace(smooth(d.points, d.closed)), d.closed ? g.fill() : g.stroke()))
}
