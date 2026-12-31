import { build, dot, ellipse, mirror } from './build'

const wing = ellipse(225, 610, 85, 140, 24)
const foot = ellipse(405, 860, 85, 50)

export const chick = build(
  'chick',
  '병아리',
  [
    ['footL', foot],
    ['footR', mirror(foot)],
    ['tuft', [[440, 340], [420, 190], [490, 230], [560, 150], [570, 340]]],
    ['wingL', wing],
    ['wingR', mirror(wing)],
    ['body', ellipse(500, 570, 285, 280)],
    ['beak', ellipse(500, 520, 75, 48)],
  ],
  ['body', 'wingL', 'wingR', 'beak', 'tuft', 'footL', 'footR'],
  [dot(400, 440, 25), dot(600, 440, 25)],
)
