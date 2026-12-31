export type SoundName = 'tap' | 'stroke' | 'done'

/** 음 높이(Hz)와 시작 시각(초). */
const NOTES: Record<SoundName, [number, number][]> = {
  tap: [[660, 0]],
  stroke: [[660, 0], [880, 0.09]],
  done: [[523, 0], [659, 0.13], [784, 0.26], [1047, 0.39]],
}

const defaultLoad = async (url: string): Promise<ArrayBuffer> => {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.arrayBuffer()
}

/** 짧은 효과음과 미리 만든 음성 클립. 소리에 문제가 있어도 그리기를 막지 않는다. */
export class Sound {
  enabled = true
  private audio: AudioContext | null = null
  private buffers = new Map<string, Promise<AudioBuffer | null>>()
  private activeVoice: AudioBufferSourceNode | null = null
  private activeClips = new Set<AudioBufferSourceNode>()
  private voiceToken = 0
  private stopGen = 0

  constructor(
    private create: () => AudioContext = () => new AudioContext(),
    private load: (url: string) => Promise<ArrayBuffer> = defaultLoad,
  ) {}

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

  stopClip(): void {
    this.stopGen++
    this.voiceToken++
    this.activeVoice = null
    for (const src of this.activeClips) {
      try {
        src.stop()
      } catch {
        // 이미 멈춘 경우 무시
      }
    }
    this.activeClips.clear()
  }

  async playClip(url: string, opts?: { interrupt?: boolean }): Promise<void> {
    if (!this.enabled) return
    this.unlock()
    const audio = this.audio
    if (!audio) return
    const interrupt = opts?.interrupt ?? false
    const gen = this.stopGen
    const token = interrupt ? ++this.voiceToken : 0
    if (interrupt && this.activeVoice) {
      try {
        this.activeVoice.stop()
      } catch {
        // 이미 멈춘 경우 무시
      }
      this.activeClips.delete(this.activeVoice)
      this.activeVoice = null
    }

    const buffer = await this.decode(audio, url)
    if (!buffer || !this.enabled || this.audio !== audio || gen !== this.stopGen) return
    if (interrupt && token !== this.voiceToken) return

    try {
      const src = audio.createBufferSource()
      src.buffer = buffer
      src.connect(audio.destination)
      this.activeClips.add(src)
      if (interrupt) this.activeVoice = src
      src.onended = () => {
        this.activeClips.delete(src)
        if (this.activeVoice === src) this.activeVoice = null
      }
      src.start()
    } catch {
      // 소리만 나지 않는다
    }
  }

  private decode(audio: AudioContext, url: string): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(url)
    if (cached) return cached
    const pending = this.load(url)
      .then((buf) => audio.decodeAudioData(buf.slice(0)))
      .catch(() => {
        this.buffers.delete(url)
        return null
      })
    this.buffers.set(url, pending)
    return pending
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
