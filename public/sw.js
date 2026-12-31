// 인터넷 없이도 열리게 한다. 저장할 파일 목록은 페이지(src/main.ts)가 알려 준다.
const CACHE = 'jy-kidsdraw'
const HOME = new URL('./', self.registration.scope).href

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('message', (e) => e.waitUntil(store(e.data)))

/** 새 파일을 모두 받은 뒤에 첫 페이지를 바꾸고 옛 파일을 지운다. 중간에 끊기면 옛 버전이 그대로 남는다. */
async function store(files) {
  const cache = await caches.open(CACHE)
  const kept = new Set((await cache.keys()).map((r) => r.url))
  await cache.addAll(files.filter((url) => !kept.has(url)))
  await cache.add(new Request(HOME, { cache: 'reload' }))
  const needed = new Set([...files, HOME])
  await Promise.all([...kept].filter((url) => !needed.has(url)).map((url) => cache.delete(url)))
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return
  const saved = (key) => caches.open(CACHE).then((c) => c.match(key, { ignoreVary: true }))
  if (e.request.mode === 'navigate') {
    e.respondWith(openPage(e.request, () => saved(HOME)))
  } else {
    e.respondWith(saved(e.request).then((hit) => hit ?? fetch(e.request)))
  }
})

/** 새 페이지를 먼저 찾되, 3초 안에 제대로 오지 않으면 저장본을 연다. */
async function openPage(request, saved) {
  const late = new AbortController()
  const timer = setTimeout(() => late.abort(), 3000)
  const fresh = await fetch(request.url, { signal: late.signal }).catch(() => null)
  clearTimeout(timer)
  if (fresh?.ok) return fresh
  return (await saved()) ?? fresh ?? fetch(request)
}
