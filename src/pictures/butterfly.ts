import { build, dot, ellipse, line, mirror } from './build'

const upper = [[500, 480], [420, 280], [260, 160], [110, 220], [100, 390], [240, 510], [420, 530]] as const
const lower = [[500, 500], [330, 510], [190, 610], [210, 780], [340, 840], [450, 740], [500, 620]] as const

export const butterfly = build(
  'butterfly',
  '나비',
  [
    ['lowerL', [...lower]],
    ['lowerR', mirror([...lower])],
    ['upperL', [...upper]],
    ['upperR', mirror([...upper])],
    ['body', ellipse(500, 520, 58, 270)],
  ],
  ['body', 'upperL', 'upperR', 'lowerL', 'lowerR'],
  [dot(480, 330, 10), dot(520, 330, 10), line([482, 365], [500, 377], [518, 365]), line([485, 252], [460, 170], [410, 120]), line([515, 252], [540, 170], [590, 120])],
)
