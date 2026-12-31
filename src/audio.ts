export type ColorVoiceId = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink' | 'brown' | 'rainbow'
export type AudioClipId = ColorVoiceId | 'yay'

export const AUDIO_CLIP_URLS: Record<AudioClipId, string> = {
  red: './audio/color-red.mp3',
  orange: './audio/color-orange.mp3',
  yellow: './audio/color-yellow.mp3',
  green: './audio/color-green.mp3',
  blue: './audio/color-blue.mp3',
  purple: './audio/color-purple.mp3',
  pink: './audio/color-pink.mp3',
  brown: './audio/color-brown.mp3',
  rainbow: './audio/color-rainbow.mp3',
  yay: './audio/yay.mp3',
}
