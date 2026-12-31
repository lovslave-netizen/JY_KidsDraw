import { build, dot, ellipse, line, mirror, mouth } from './build'

const ear = [[290, 360], [270, 240], [275, 120], [370, 170], [460, 240]] as const

export const cat = build(
  'cat',
  '고양이',
  [
    ['tail', [[630, 810], [770, 790], [830, 680], [800, 560], [860, 510], [920, 580], [920, 740], [840, 870], [640, 910]]],
    ['body', ellipse(500, 740, 190, 190)],
    ['earL', [...ear]],
    ['earR', mirror([...ear])],
    ['head', ellipse(500, 390, 245, 200)],
  ],
  ['head', 'earL', 'earR', 'body', 'tail'],
  [
    dot(410, 370, 22, 30),
    dot(590, 370, 22, 30),
    dot(500, 440, 22, 16),
    mouth(500, 475),
    line([340, 430], [180, 405]),
    line([340, 465], [180, 480]),
    line([660, 430], [820, 405]),
    line([660, 465], [820, 480]),
  ],
)
