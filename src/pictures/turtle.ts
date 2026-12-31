import { build, dot, ellipse, line } from './build'

export const turtle = build(
  'turtle',
  '거북이',
  [
    ['tail', [[230, 560], [140, 580], [70, 640], [140, 670], [240, 660]]],
    ['legL', ellipse(310, 700, 80, 100)],
    ['legR', ellipse(640, 700, 80, 100)],
    ['head', ellipse(830, 490, 110, 100)],
    ['shell', [[170, 620], [200, 430], [330, 290], [480, 240], [630, 290], [750, 430], [780, 620], [640, 670], [480, 680], [310, 670]]],
    ['patch', ellipse(475, 460, 130, 105)],
  ],
  ['shell', 'head', 'legL', 'legR', 'tail', 'patch'],
  [dot(860, 465, 20), line([855, 530], [885, 540], [912, 522])],
)
