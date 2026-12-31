import './style.css'
import { AUDIO_CLIP_URLS } from './audio'
import { pictures } from './pictures'
import { showDraw } from './screens/draw'
import { showPicker } from './screens/picker'
import { BLANK_ID, Session } from './session'
import { loadSettings, saveSettings } from './settings'
import { Sound } from './sound'
import { onTap, quietTaps } from './tap'

const root = document.getElementById('app')!
const session = new Session()
const sound = new Sound()
let settings = loadSettings()
sound.enabled = settings.sound
let cleanup = () => {}

function show(id: string | null): void {
  cleanup()
  quietTaps()
  // 두 손가락으로 한꺼번에 눌러도 화면은 한 번만 바뀐다.
  let leaving = false
  const leaveOnce = (go: () => void) => {
    if (leaving) return
    leaving = true
    go()
  }
  if (id === null) {
    cleanup = showPicker(root, {
      settings,
      onPick(picked) {
        leaveOnce(() => {
          // 뒤로 가기가 앱을 닫지 않고 고르기 화면으로 오게 한다.
          history.pushState({ draw: picked }, '')
          show(picked)
        })
      },
      onChange(next) {
        settings = next
        sound.enabled = next.sound
        sound.unlock()
        saveSettings(next)
      },
    })
    return
  }
  const picture = id === BLANK_ID ? null : pictures.find((p) => p.id === id) ?? null
  cleanup = showDraw(root, { picture, mode: settings.mode, session, sound, onHome: () => leaveOnce(() => history.back()) })
}

addEventListener('popstate', (e) => show(e.state?.draw ?? null))
history.replaceState(null, '')

for (const type of ['pointerdown', 'pointerup', 'click']) document.addEventListener(type, () => sound.unlock(), true)
onTap(document, (button) => {
  if (!button.dataset.voice) sound.play('tap')
})
for (const type of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(type, (e) => e.preventDefault())

show(null)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {})
  // 이 버전에 필요한 파일을 모두 알려 주어 인터넷 없이도 열리게 한다.
  navigator.serviceWorker.ready.then((ready) => {
    const linked = [...document.querySelectorAll<HTMLElement>('script[src], link[href]')]
    const files = linked.map((el) => (el as HTMLScriptElement).src || (el as HTMLLinkElement).href)
    const audioFiles = Object.values(AUDIO_CLIP_URLS).map((u) => new URL(u, location.href).href)
    ready.active?.postMessage([...files, ...pictures.map((p) => new URL(p.image, location.href).href), ...audioFiles])
  })
}
