import './style.css'
import { pictures } from './pictures'
import { showDraw } from './screens/draw'
import { showPicker } from './screens/picker'
import { BLANK_ID, Session } from './session'
import { loadSettings, saveSettings } from './settings'
import { Sound } from './sound'

const root = document.getElementById('app')!
const session = new Session()
const sound = new Sound()
let settings = loadSettings()
sound.enabled = settings.sound
let cleanup = () => {}

function show(id: string | null): void {
  cleanup()
  if (id === null) {
    cleanup = showPicker(root, {
      settings,
      onPick(picked) {
        // 뒤로 가기가 앱을 닫지 않고 고르기 화면으로 오게 한다.
        history.pushState({ draw: picked }, '')
        show(picked)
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
  cleanup = showDraw(root, { picture, mode: settings.mode, session, sound, onHome: () => history.back() })
}

addEventListener('popstate', (e) => show(e.state?.draw ?? null))
history.replaceState(null, '')

for (const type of ['pointerdown', 'pointerup', 'click']) document.addEventListener(type, () => sound.unlock(), true)
document.addEventListener('click', (e) => {
  if ((e.target as Element).closest('button:not([data-restart])')) sound.play('tap')
}, true)
for (const type of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(type, (e) => e.preventDefault())

show(null)
