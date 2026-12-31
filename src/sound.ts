export type SoundName = 'tap' | 'stroke' | 'done'

/** 음 높이(Hz)와 시작 시각(초). */
const NOTES: Record<SoundName, [number, number][]> = {
  tap: [[660, 0]],
  stroke: [[660, 0], [880, 0.09]],
  done: [[523, 0], [659, 0.13], [784, 0.26], [1047, 0.39]],
}

/** 짧은 효과음. 소리에 문제가 있어도 그리기를 막지 않는다. */
export class Sound {
  enabled = true
  private audio: AudioContext | null = null

  constructor(private create: () => AudioContext = () => new AudioContext()) {}

  /** 손이 닿을 때마다 부른다. 폰은 터치 뒤에만 소리를 허락하고, 다른 앱에 다녀오면 멈춘다. */
  unlock(): void {
    if (!this.enabled) return
    try {
      this.audio ??= this.create()
      if (this.audio.state !== 'running') this.audio.resume().catch(() => {})
    } catch {
      this.audio = null
    }
  }

  play(name: SoundName): void {
    if (!this.enabled || !this.audio) return
    try {
      for (const [frequency, delay] of NOTES[name]) this.note(this.audio, frequency, this.audio.currentTime + delay)
    } catch {
      // 소리만 나지 않는다
    }
  }

  private note(audio: AudioContext, frequency: number, at: number): void {
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.type = 'triangle'
    osc.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.linearRampToValueAtTime(0.2, at + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.25)
    osc.connect(gain)
    gain.connect(audio.destination)
    osc.start(at)
    osc.stop(at + 0.27)
  }
}
