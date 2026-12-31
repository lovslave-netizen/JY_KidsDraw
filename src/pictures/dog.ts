import { build, dot, ellipse, mirror, mouth } from './build'

const ear = ellipse(235, 410, 85, 175, 14)
const paw = ellipse(400, 885, 85, 55)

export const dog = build(
  'dog',
  '강아지',
  [
    ['pawL', paw],
    ['pawR', mirror(paw)],
    ['body', ellipse(500, 730, 200, 170)],
    ['earL', ear],
    ['earR', mirror(ear)],
    ['head', ellipse(500, 380, 250, 220)],
    ['muzzle', ellipse(500, 480, 115, 85)],
  ],
  ['head', 'earL', 'earR', 'muzzle', 'body', 'pawL', 'pawR'],
  [dot(415, 340, 23), dot(585, 340, 23), dot(500, 440, 36, 25), mouth(500, 490)],
)
