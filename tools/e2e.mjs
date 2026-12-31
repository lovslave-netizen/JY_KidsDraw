// 폰 크기의 Edge 에서 터치로 전체 흐름을 점검한다.
// 먼저 `npx vite --port 5199` 를 켜고: node tools/e2e.mjs <캡처를 둘 폴더>
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const out = process.argv[2]
const edge = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--no-first-run', '--remote-debugging-port=9333', '--user-data-dir=' + mkdtempSync(join(tmpdir(), 'kd-')), 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let page
for (let i = 0; i < 40 && !page; i++) { await sleep(500); try { page = (await (await fetch('http://127.0.0.1:9333/json')).json()).find((t) => t.type === 'page') } catch {} }
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((r) => (ws.onopen = r))
let id = 0; const wait = new Map(); const problems = []
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)(d); return }
  if (d.method === 'Runtime.exceptionThrown') problems.push(d.params.exceptionDetails.exception?.description)
  if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type)) problems.push(d.params.args.map((a) => a.value).join(' '))
  if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') problems.push(d.params.entry.text + ' ' + d.params.entry.url) }
const cdp = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
const js = async (expression) => { const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails)); return r.result.result.value }
const size = (width, height) => cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true })
const shot = async (n) => writeFileSync(join(out, n + '.png'), Buffer.from((await cdp('Page.captureScreenshot')).result.data, 'base64'))
const touch = (type, pts) => cdp('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) })
const center = (s) => js(`(()=>{const b=document.querySelector('${s}').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`)
const tap = async (s) => { await js(`document.querySelector('${s}').scrollIntoView({block:'nearest'})`); await sleep(50); const c = await center(s); await touch('touchStart', [c]); await touch('touchEnd', []); await sleep(500) }
const toScreen = async (pts) => { const b = await js(`(()=>{const b=document.querySelector('.paper').getBoundingClientRect();return [b.x,b.y,b.width]})()`); return pts.map(([x, y]) => [b[0] + (x / 1000) * b[2], b[1] + (y / 1000) * b[2]]) }
const drag = async (pts) => { const s = await toScreen(pts); await touch('touchStart', [s[0]]); for (const p of s.slice(1)) await touch('touchMove', [p]); await touch('touchEnd', []); await sleep(15) }
const pixel = (x, y) => js(`new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>{const c=document.querySelector('.paper');r([...c.getContext('2d').getImageData(${x}/1000*c.width,${y}/1000*c.height,1,1).data].slice(0,3).join())})))`)
const layout = () => js(`(()=>{const bad=[];for(const b of document.querySelectorAll('button')){if(getComputedStyle(b).visibility==='hidden')continue;const r=b.getBoundingClientRect();if(!b.closest('.pictures')&&(r.left<0||r.top<0||r.right>innerWidth+.5||r.bottom>innerHeight+.5))bad.push('밖:'+b.ariaLabel);if(b.offsetWidth<64||b.offsetHeight<64)bad.push('작음:'+b.ariaLabel+b.offsetWidth+'x'+b.offsetHeight)}const cards=[...document.querySelectorAll('.card')].map(c=>c.getBoundingClientRect());cards.forEach((a,i)=>cards.slice(i+1).forEach(b=>{if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)bad.push('겹침')}));const p=document.querySelector('.paper');return {bad,paper:p&&p.clientWidth,win:[innerWidth,innerHeight],scroll:document.documentElement.scrollHeight}})()`)
const results = []
const check = (name, ok, extra = '') => { results.push(ok); console.log(ok ? '통과' : '실패', name, extra) }
try {
  await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable')
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  await size(360, 640)
  await cdp('Page.navigate', { url: 'http://localhost:5199/' })
  for (let i = 0; i < 60 && !(await js(`!!document.querySelector('.card')`)); i++) await sleep(500)
  await sleep(500); await shot('1-picker')
  let l = await layout(); check('고르기 배치 세로', !l.bad.length, JSON.stringify(l))
  await size(640, 360); await sleep(300); await shot('2-picker-land'); l = await layout(); check('고르기 배치 가로', !l.bad.length, JSON.stringify(l))
  await size(360, 640); await sleep(200)
  const data = await js(`import('/src/pictures/index.ts').then(m=>m.pictures.map(p=>({id:p.id,paths:m.strokePaths(p).map(s=>s.filter((_,i)=>i%3===0||i===s.length-1))})))`)
  const lion = data.find((p) => p.id === 'lion').paths
  await tap('[data-pick=lion]'); await sleep(500); await shot('3-guided-start')
  check('따라 그릴 때 색과 크기 숨김', await js(`getComputedStyle(document.querySelector('.palette')).visibility==='hidden'`))
  // 선에서 멀리 대충 그어서는 진행하지 않는다
  const startPt = lion[0][0]
  await drag(lion[0].map(([x, y]) => [x + 55, y + 55]))
  check('멀리 대충 그으면 시작점이 그대로 남음', (await pixel(startPt[0], startPt[1])) !== '55,49,43', await pixel(startPt[0], startPt[1]))
  await drag(lion[0].slice(0, Math.floor(lion[0].length / 2))); await shot('4-half')
  await drag(lion[0].slice(Math.floor(lion[0].length / 2) - 1))
  for (const p of lion.slice(1)) {
    const len = p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0)
    const d = len < 150 ? 3 : 6
    await drag(p.map(([x, y]) => [x + d, y - d]))
  }
  await sleep(300); await shot('5-celebrate')
  await sleep(1300)
  check('다 그리면 색과 크기 나타남', await js(`getComputedStyle(document.querySelector('.palette')).visibility==='visible'`))
  l = await layout(); check('그리기 배치 세로', !l.bad.length, JSON.stringify(l))
  await tap('[data-color="#1E88E5"]')
  await drag([[400, 300], [500, 300], [600, 300], [600, 150]])
  check('얼굴 색칠', (await pixel(500, 300)) === '30,136,229', await pixel(500, 300))
  check('다 그린 뒤 칸 제한 없이 자유 색칠', (await pixel(600, 150)) === '30,136,229', await pixel(600, 150))
  // 그린 선 위를 빨간색으로 문질러도 선이 덮이지 않는다
  const linePt = lion[0][Math.floor(lion[0].length / 2)]
  await tap('[data-color="#E53935"]')
  await drag([[linePt[0] - 40, linePt[1]], linePt, [linePt[0] + 40, linePt[1]]])
  const onLineColor = (await pixel(linePt[0], linePt[1])).split(',').map(Number)
  check('색칠할 때 그린 선은 덮어쓰지 않음', onLineColor[0] < 100 && onLineColor[1] < 100 && onLineColor[2] < 100, onLineColor.join())
  await shot('6-colored')
  await size(640, 360); await sleep(400); await shot('7-landscape')
  l = await layout(); check('그리기 배치 가로', !l.bad.length, JSON.stringify(l))
  check('회전 후 색 유지', (await pixel(500, 300)) === '30,136,229')
  await size(360, 640); await sleep(300)
  await tap('[data-eraser]'); await drag([[450, 300], [550, 300]])
  check('지우개', (await pixel(500, 300)) === '255,255,255')
  await drag([[linePt[0] - 30, linePt[1]], linePt, [linePt[0] + 30, linePt[1]]])
  const onLineAfterErase = (await pixel(linePt[0], linePt[1])).split(',').map(Number)
  check('지우개도 그린 선은 남김', onLineAfterErase[0] < 100 && onLineAfterErase[1] < 100 && onLineAfterErase[2] < 100, onLineAfterErase.join())
  await tap('[data-home]'); await sleep(600); check('집 버튼', await js(`!!document.querySelector('.picker')`))
  await tap('[data-pick=lion]'); await sleep(200); check('다시 들어오면 처음부터 깨끗하게 시작', await js(`document.querySelector('.draw').classList.contains('tracing')`))
  await js(`history.back()`); await sleep(600); check('뒤로 가기는 고르기로', await js(`!!document.querySelector('.picker')`))
  for (const p of data.filter((p) => p.id !== 'lion')) {
    await tap(`[data-pick=${p.id}]`); await sleep(100)
    for (const s of p.paths) await drag(s)
    await sleep(1500)
    check('끝까지 따라 그리기 ' + p.id, await js(`!document.querySelector('.draw').classList.contains('tracing')`))
    await tap('[data-home]'); await sleep(600)
  }
  // 아이가 흔히 하는 두 번 누르기와 두 손가락 누르기
  await tap('[data-pick=dog]'); await sleep(600)
  const home = await center('[data-home]')
  for (let i = 0; i < 2; i++) { await touch('touchStart', [home]); await touch('touchEnd', []); await sleep(120) }
  await sleep(600)
  check('집을 두 번 눌러도 방식이 그대로', await js(`document.querySelector('[data-mode=guided]')?.ariaPressed==='true'`))
  await js(`document.querySelector('[data-mode=guided]').ariaPressed==='true'||document.querySelector('[data-mode=guided]').click()`); await sleep(600)
  await tap('[data-pick=chick]'); await sleep(600)
  await touch('touchStart', [home, [home[0] + 12, home[1] + 12]]); await touch('touchEnd', []); await sleep(900)
  const stayed = await js(`!!document.querySelector('.picker')`)
  check('집을 두 손가락으로 눌러도 앱에 남음', stayed)
  if (!stayed) { await cdp('Page.navigate', { url: 'http://localhost:5199/' }); await sleep(2500) }
  const chick = data.find((p) => p.id === 'chick').paths
  await tap('[data-pick=chick]'); await sleep(600)
  for (const p of chick) await drag(p)
  const rub = await toScreen([[400, 700], [450, 700], [500, 700], [550, 700]])
  await touch('touchStart', [rub[0]]); await touch('touchMove', [rub[1]]); await sleep(1500)
  await touch('touchMove', [rub[2]]); await touch('touchMove', [rub[3]]); await touch('touchEnd', [])
  check('축하 중에 대기 시작한 손가락도 칠함', (await pixel(530, 700)) === '229,57,53', await pixel(530, 700))
  await tap('[data-eraser]')
  await tap('[data-restart]'); await sleep(200)
  check('새로고침 한 번 누르면 바로 처음부터', await js(`document.querySelector('.draw').classList.contains('tracing')`))
  check('처음부터 하면 다시 색이 골라짐', await js(`document.querySelector('[data-eraser]').ariaPressed==='false'`))
  await tap('[data-home]'); await sleep(600)
  await tap('[data-mode=free]'); await tap('[data-pick=cat]'); await sleep(200)
  await tap('[data-color="#E53935"]')
  const [a, b, c] = await toScreen([[100, 900], [300, 900], [700, 100]])
  await touch('touchStart', [a]); await touch('touchMove', [b]); await touch('touchStart', [b, c]); await touch('touchMove', [b, [c[0], c[1] + 40]]); await touch('touchEnd', []); await sleep(100)
  check('자유 칠하기', (await pixel(200, 900)) === '229,57,53', await pixel(200, 900))
  check('두 번째 손가락 무시', (await pixel(700, 100)) === '255,255,255', await pixel(700, 100))
  await shot('8-free')
  await tap('[data-home]'); await sleep(600); check('두 손가락을 댄 직후 집 버튼', await js(`!!document.querySelector('.picker')`))
  if (!(await js(`!!document.querySelector('.picker')`))) { await tap('[data-home]'); await sleep(600) }
  check('집 버튼이 뒤 화면까지 누르지 않음', await js(`document.querySelector('[data-mode=free]').ariaPressed==='true'`))
  await tap('[data-pick=blank]'); await sleep(200)
  const [rest] = await toScreen([[100, 100]]); const green = await center('[data-color="#43A047"]')
  await touch('touchStart', [rest]); await touch('touchStart', [rest, green]); await touch('touchEnd', [rest]); await touch('touchEnd', []); await sleep(100)
  check('한 손을 얹은 채 색 고르기', await js(`document.querySelector('[data-color="#43A047"]').ariaPressed==='true'`))
  await tap('[data-color="#E53935"]'); await tap('[data-home]'); await sleep(600); await tap('[data-pick=blank]'); await sleep(200)
  await tap('[data-size=small]'); await drag([[200, 300], [800, 300]])
  await tap('[data-size=large]'); await drag([[200, 600], [800, 600]])
  check('가는 펜은 좁게 칠해짐', (await pixel(500, 300)) === '229,57,53' && (await pixel(500, 326)) === '255,255,255', `${await pixel(500, 300)} / ${await pixel(500, 326)}`)
  check('굵은 펜은 넓게 칠해짐', (await pixel(500, 600)) === '229,57,53' && (await pixel(500, 626)) === '229,57,53', `${await pixel(500, 600)} / ${await pixel(500, 626)}`)
  await shot('9-sizes')
  await tap('[data-restart]'); await sleep(200)
  check('빈 종이 새로고침 1탭 즉시 지우기', (await pixel(500, 600)) === '255,255,255', await pixel(500, 600))
  await drag([[200, 600], [800, 600]]); await tap('[data-home]'); await sleep(600); await tap('[data-pick=blank]'); await sleep(200)
  check('빈 종이 나갔다 들어오면 초기화', (await pixel(500, 600)) === '255,255,255', await pixel(500, 600))
  await cdp('Page.reload'); await sleep(2500); check('방식 기억', await js(`document.querySelector('[data-mode=free]').ariaPressed==='true'`))
  check('오류 없음', !problems.length, problems.join('\n'))
} catch (e) { console.log('중단', e); await shot('x') } finally { console.log(results.filter(Boolean).length + '/' + results.length); await cdp('Browser.close'); edge.kill(); process.exit() }
