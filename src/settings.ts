export type Mode = 'free' | 'guided'
export type Settings = { mode: Mode; sound: boolean }

const KEY = 'jy-kidsdraw'

/** 사생활 보호 모드에서는 localStorage 를 읽는 것만으로 오류가 날 수 있어 모두 try 안에서 한다. */
export function loadSettings(storage?: Storage): Settings {
  let saved: Partial<Settings> | null = null
  try {
    saved = JSON.parse((storage ?? localStorage).getItem(KEY) ?? 'null')
  } catch {
    // 기본값을 쓴다
  }
  return { mode: saved?.mode === 'free' ? 'free' : 'guided', sound: saved?.sound !== false }
}

export function saveSettings(s: Settings, storage?: Storage): void {
  try {
    ;(storage ?? localStorage).setItem(KEY, JSON.stringify(s))
  } catch {
    // 기억하지 못할 뿐 놀이는 계속된다
  }
}
