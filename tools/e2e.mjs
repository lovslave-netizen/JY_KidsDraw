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
const layout = () => js(`(()=>{const bad=[];for(const b of document.querySelectorAll('button')){if(getComputedStyle(b).visibility==='hidden'||!b.offsetParent)continue;const r=b.getBoundingClientRect();if(!b.closest('.pictures')&&(r.left<0||r.top<0||r.right>innerWidth+.5||r.bottom>innerHeight+.5))bad.push('밖:'+b.ariaLabel);if(b.offsetWidth<64||b.offsetHeight<64)bad.push('작음:'+b.ariaLabel+b.offsetWidth+'x'+b.offsetHeight)}const cards=[...document.querySelectorAll('.card')].map(c=>c.getBoundingClientRect());cards.forEach((a,i)=>cards.slice(i+1).forEach(b=>{if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)bad.push('겹침')}));const p=document.querySelector('.paper');return {bad,paper:p&&p.clientWidth,win:[innerWidth,innerHeight],scroll:document.documentElement.scrollHeight}})()`)
const results = []
const check = (name, ok, extra = '') => { results.push(ok); console.log(ok ? '통과' : '실패', name, extra) }
try {
  await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable')
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  await size(360, 640)
  await cdp('Page.navigate', { url: 'http://localhost:5199/' })
  for (let i = 0; i < 60 && !(await js(`!!document.querySelector('.card')`)); i++) await sleep(500)
  await sleep(500); await shot('1-picker')
  check('그림 21종 + 빈 종이 = 22개 카드', (await js(`document.querySelectorAll('.card').length`)) === 22)
  let l = await layout(); check('고르기 배치 세로', !l.bad.length, JSON.stringify(l))
  await size(640, 360); await sleep(300); await shot('2-picker-land'); l = await layout(); check('고르기 배치 가로', !l.bad.length, JSON.stringify(l))
  await size(360, 640); await sleep(200)

  const data = await js(`import('/src/pictures/index.ts').then(m=>m.pictures.map(p=>({id:p.id,outline:m.strokePaths(p)[0].filter((_,i)=>i%6===0||i===m.strokePaths(p)[0].length-1)})))`)
  const lion = data.find((p) => p.id === 'lion').outline
  await tap('[data-pick=lion]'); await sleep(500); await shot('3-outline-start')
  check('따라 그릴 때 팔레트 숨김', await js(`getComputedStyle(document.querySelector('.palette')).visibility==='hidden'`))

  // 순서 없이 중간 구간부터 먼저 그려도 채워진다
  const mid = Math.floor(lion.length / 2)
  await drag(lion.slice(mid, mid + 25))
  const midPt = lion[mid + 10]
  const midCol = (await pixel(midPt[0], midPt[1])).split(',').map(Number)
  check('순서 없이 중간부터 그려도 채워짐', midCol[0] < 90 && midCol[1] < 90 && midCol[2] < 90, midCol.join())
  await shot('4-mid-traced')

  // 나머지 윤곽선을 채워 95% 이상 완성
  await drag([...lion.slice(0, mid + 2), ...lion.slice(mid + 20), lion[0]])
  await sleep(300); await shot('5-confetti')
  await sleep(1300)
  check('95% 채우면 완성되어 팔레트 나타남', await js(`getComputedStyle(document.querySelector('.palette')).visibility==='visible'`))
  l = await layout(); check('그리기 배치 세로', !l.bad.length, JSON.stringify(l))

  // 자유 색칠 + 선 보호
  await tap('.colors [data-color="#1E88E5"]')
  await drag([[400, 300], [500, 300], [600, 300], [600, 150]])
  check('얼굴 색칠', (await pixel(500, 300)) === '30,136,229', await pixel(500, 300))
  const linePt = lion[Math.floor(lion.length * 0.25)]
  await tap('.colors [data-color="#E53935"]')
  await drag([[linePt[0] - 40, linePt[1]], linePt, [linePt[0] + 40, linePt[1]]])
  const onLine = (await pixel(linePt[0], linePt[1])).split(',').map(Number)
  check('색칠할 때 그린 선은 덮어쓰지 않음', onLine[0] < 100 && onLine[1] < 100 && onLine[2] < 100, onLine.join())

  // 무지개 크레용
  await tap('.colors [data-rainbow]')
  await drag([[150, 820], [500, 820], [850, 820]])
  const rb1 = await pixel(200, 820), rb2 = await pixel(500, 820), rb3 = await pixel(800, 820)
  check('무지개 크레용이 여러 색으로 그려짐', new Set([rb1, rb2, rb3]).size >= 2 && rb1 !== '255,255,255', `${rb1} / ${rb2} / ${rb3}`)

  // 도장 스티커 모드 + 배치 + 찍기 + 빠른 색 복귀
  await tap('[data-stamp-mode]')
  l = await layout(); check('도장 모드 배치 세로', !l.bad.length, JSON.stringify(l))
  await tap('[data-stamp=star]')
  const [stPt] = await toScreen([[500, 500]])
  await touch('touchStart', [stPt]); await touch('touchEnd', []); await sleep(150)
  check('별 도장 찍힘', (await pixel(500, 500)) === '253,216,53', await pixel(500, 500))
  await shot('6-stamps-rainbow')

  await size(640, 360); await sleep(400); await shot('7-landscape')
  l = await layout(); check('도장 모드 배치 가로', !l.bad.length, JSON.stringify(l))
  await tap('.stamps [data-color="#1E88E5"]')
  l = await layout(); check('그리기 배치 가로', !l.bad.length, JSON.stringify(l))
  check('회전 후 도장·색 유지', (await pixel(500, 500)) === '253,216,53')
  await size(360, 640); await sleep(300)

  // 지우개로 도장과 색 지우되 선은 남김
  await tap('[data-eraser]'); await drag([[450, 500], [550, 500]])
  check('지우개로 도장 지움', (await pixel(500, 500)) === '255,255,255', await pixel(500, 500))

  // 사자 그림을 바깥까지 삐져나가며 95% 이상 칠해 최종 완성 검증
  await tap('[data-size=large]')
  await tap('.colors [data-color="#1E88E5"]')
  for (let y = 40; y <= 960; y += 55) {
    await drag([[30, y], [970, y]])
    if (await js(`document.querySelector('.draw').classList.contains('finished')`)) break
  }
  await sleep(400); await shot('8-final-finished')
  check('색칠 95% 도달 시 최종 완성 상태 진입', await js(`document.querySelector('.draw').classList.contains('finished')`))
  check('완성 시 바깥 삐져나온 칠 제거', (await pixel(30, 40)) === '255,255,255', await pixel(30, 40))
  check('완성 시 안쪽 칠은 그대로 유지', (await pixel(500, 500)) === '30,136,229', await pixel(500, 500))
  l = await layout(); check('최종 완성 바 배치 세로', !l.bad.length, JSON.stringify(l))
  await size(640, 360); await sleep(250); l = await layout(); check('최종 완성 바 배치 가로', !l.bad.length, JSON.stringify(l))
  await size(360, 640); await sleep(250)
  // 완성 상태에서 종이를 문질러도 바깥이 다시 칠해지지 않음
  await drag([[20, 20], [80, 80]])
  check('완성 후 종이 터치 잠금', (await pixel(30, 40)) === '255,255,255', await pixel(30, 40))
  // 완성 화면의 새로하기 누르면 초기화되어 다시 따라 그리기 상태
  await tap('.finish-bar [data-restart]'); await sleep(250)
  check('완성 후 새로하기 초기화', await js(`!document.querySelector('.draw').classList.contains('finished') && document.querySelector('.draw').classList.contains('tracing')`))

  await tap('[data-home]'); await sleep(600)

  // 막 그리기 모드에서도 그림 95% 색칠 시 최종 완성 + 바깥 정리 동작 확인
  await tap('[data-mode=free]'); await sleep(200)
  await tap('[data-pick=apple]'); await sleep(300)
  await tap('[data-size=large]')
  await tap('.colors [data-color="#E53935"]')
  for (let y = 40; y <= 960; y += 55) {
    await drag([[30, y], [970, y]])
    if (await js(`document.querySelector('.draw').classList.contains('finished')`)) break
  }
  await sleep(400); await shot('9-free-finished')
  check('막 그리기 모드도 95% 색칠 시 최종 완성', await js(`document.querySelector('.draw').classList.contains('finished')`))
  check('막 그리기 완성 시 바깥 삐져나온 칠 제거', (await pixel(30, 40)) === '255,255,255', await pixel(30, 40))
  await tap('.finish-bar [data-home]'); await sleep(500)
  await tap('[data-mode=guided]'); await sleep(200)

  // 새 그림 6종 포함 전체 21종 바깥 윤곽선 95% 완성 확인
  for (const p of data.filter((p) => p.id !== 'lion')) {
    await tap(`[data-pick=${p.id}]`); await sleep(100)
    await drag([...p.outline, p.outline[0]])
    await sleep(1400)
    check('바깥 윤곽선 95% 완성 ' + p.id, await js(`!document.querySelector('.draw').classList.contains('tracing')`))
    await tap('[data-home]'); await sleep(500)
  }

  // 빈 종이에서 펜 크기 3단계 + 새로고침 1탭 + 재진입 초기화
  await tap('[data-pick=blank]'); await sleep(200)
  await tap('[data-size=small]'); await drag([[200, 300], [800, 300]])
  await tap('[data-size=large]'); await drag([[200, 600], [800, 600]])
  check('가는 펜은 좁게 칠해짐', (await pixel(500, 300)) === '229,57,53' && (await pixel(500, 326)) === '255,255,255')
  check('굵은 펜은 넓게 칠해짐', (await pixel(500, 600)) === '229,57,53' && (await pixel(500, 626)) === '229,57,53')
  await tap('[data-restart]'); await sleep(200)
  check('새로고침 1탭 즉시 지우기', (await pixel(500, 600)) === '255,255,255')
  check('오류 없음', !problems.length, problems.join('\n'))
} catch (e) { console.log('중단', e); await shot('x') } finally { console.log(results.filter(Boolean).length + '/' + results.length); await cdp('Browser.close'); edge.kill(); process.exit() }
