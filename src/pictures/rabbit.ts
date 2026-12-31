import { build, dot, ellipse, mirror, mouth } from './build'

const ear = ellipse(395, 230, 68, 175, -8)

export const rabbit = build(
  'rabbit',
  '토끼',
  [
    ['earL', ear],
    ['earR', mirror(ear)],
    ['body', ellipse(500, 770, 200, 165)],
    ['head', ellipse(500, 480, 220, 185)],
    ['tummy', ellipse(500, 800, 105, 95)],
  ],
  ['head', 'earL', 'earR', 'body', 'tummy'],
  [dot(420, 460, 23), dot(580, 460, 23), dot(500, 525, 24, 17), mouth(500, 562)],
)
