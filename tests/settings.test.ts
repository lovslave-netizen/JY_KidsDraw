import { expect, test } from 'vitest'
import { loadSettings, saveSettings } from '../src/settings'

function memory(): Storage {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as Storage
}
const blocked = {
  getItem() { throw new Error('막힘') },
  setItem() { throw new Error('막힘') },
} as unknown as Storage
const defaults = { mode: 'guided', sound: true }

test('처음에는 도와주기와 소리 켜짐', () => {
  expect(loadSettings(memory())).toEqual(defaults)
})

test('마지막 선택을 기억한다', () => {
  const s = memory()
  saveSettings({ mode: 'free', sound: false }, s)
  expect(loadSettings(s)).toEqual({ mode: 'free', sound: false })
})

test('저장된 내용이 깨졌으면 기본값을 쓴다', () => {
  for (const bad of ['{', 'null', '{"mode":"x","sound":3}']) {
    const s = memory()
    s.getItem = () => bad
    expect(loadSettings(s)).toEqual(defaults)
  }
})

test('저장소가 막혀 있어도 멈추지 않는다', () => {
  expect(loadSettings(blocked)).toEqual(defaults)
  expect(() => saveSettings({ mode: 'free', sound: true }, blocked)).not.toThrow()
})
