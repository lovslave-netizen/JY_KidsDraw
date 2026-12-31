# 그리기 놀이 (JY_KidsDraw)

36개월 아이가 갤럭시·아이폰에서 그림을 따라 그리고 색칠하는 웹앱. TypeScript + Vite + Canvas 2D, 서버 없음.

- 버전 위치: `package.json` 의 `version`
- 폰에서 시험: `npm run build` 후 `npx vite preview --host --port 5199`
- 자동 테스트: `npm test` / 화면 흐름 점검(Edge 필요): `npx vite --port 5199` 를 켜고 `node tools/e2e.mjs <캡처 폴더>`
- 그림 추가: `sketches/<분류>/<id>.png` 를 넣고 `tools/build_pictures.py` 의 `PICTURES` 와 `src/screens/picker.ts` 의 `TINTS` 에 추가한 뒤 `python -I -X utf8 tools/build_pictures.py <확인용 폴더>` 실행. `src/pictures/data.json`, `src/pictures/lines/`, `public/icon-*.png` 는 이 도구가 만드므로 직접 고치지 않는다.
- 갤럭시 앱: `tools/build_apk.ps1` 이 웹 게임을 담은 APK 를 만들어 `W:\JYDashBoard\apk\JY_KidsDraw` 에 둔다 (껍데기는 `android/`, 서명 키는 `W:\JYDashBoard\signing\JY_KidsDraw.jks`). 설치는 `adb install -r` 또는 JYHUB APK 탭.
- 웹앱 주소 (아이폰·갤럭시 공통, 홈 화면 추가·오프라인 지원): `https://lovslave-netizen.github.io/JY_KidsDraw/` (`main` push 시 `.github/workflows/pages.yml` 로 자동 배포, 공개 저장소).

## 지킬 것
- 화면에 글자·점수·실패 표시를 넣지 않는다. 버튼은 64px 이상.
- 버튼은 `src/tap.ts` 의 `onTap` 으로 받는다. `click` 은 다른 손가락이 닿아 있으면 오지 않는다.
- 설계: `docs/superpowers/specs/2026-12-31-kids-draw-design.md`
