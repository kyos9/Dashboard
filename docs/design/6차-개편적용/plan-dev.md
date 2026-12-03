# 디자인 6차 — 기획 초안 검토 (UI/UX 개발자, 2026-12-03)

읽은 것: 6차 PROMPT, plan-draft, 5차 PROMPT 2-2, `styles/`, `SignalShape.tsx`, `PriceChart.tsx`, `lib/display.ts` · `fundamentals.ts`, `tokens.css` @font-face, `public/sw.js`, 관련 테스트. 글꼴은 scratchpad 에서 `font-subset.py` 로 직접 잘라 봄.

## 묶음 순서표(1~7) — 찬성
화면이 겹치지 않고, 전역 값 → 화면 순서가 맞다. **제안**: 묶음 7 의 "옛 이름 지우기"는 grep 0 을 `tokens.test.ts` 검사로 묶음 2 부터 걸어(새 CSS 의 옛 이름 사용 0) 위험 4 를 기계로 막는다.

## 묶음 1 순서 0~5 — 찬성, 3 만 쪼개자
- 0 · 1 · 2 · 4 · 5 는 커밋 하나씩 되돌리기 쉽다. 2(글꼴)는 파일 + @font-face + `--font-summary-num` 제거(`dashboard.css:51`) + 설정 문구 2곳 + `SettingsPage.test.tsx:32,48` 이 한 덩어리라 같이 가야 한다.
- **걱정(고쳐야 함)** 3 은 전 화면에 퍼지는 네 가지(옛 토큰 값, 박힌 28곳, 본문 굵기 500, 폰 값)를 한 커밋에 묶는다. 360 에서 넘침이 나면 어느 것 탓인지 못 가른다. → **3a 옛 토큰 값 / 3b 박힌 28곳 / 3c 굵기 500 / 3d 폰 값** 네 커밋, 각각 audit.
- **걱정(고쳐야 함)** 3b "같은 거리면 작은 쪽"은 역할과 어긋난다: 14→13 이 되는 `.fd-card h4`(`fundamentals.css:232`, 카드 제목) · 폰 홈 탭(`home.css:1166`)은 본문이 14→15 로 커지는 동안 작아진다. 24→22 `.stock-detail-name`(`stocks.css:197`), 38→40 `.home-sum-big`(`home.css:36`), 28→26(`home.css:691`)은 "큰 크기 변화는 화면 묶음에서"와 부딪친다. → 거리 대신 **역할로** 고르고, 큰 숫자 · 제목 자리 5곳(38, 28, 26, 24, 22)은 묶음 1 에서 같은 값 토큰으로만 옮기고 값은 화면 묶음에서.
- **걱정(고쳐야 함)** 폰 값: 지금 `tokens.css:130-135` 에 폰 덮어쓰기가 없다. 옛 `--fs-title` 이 "묶음 제목"을 가리키면 폰에서 20→17 이 되는데, 이 토큰은 실제로 화면 제목 자리(`page.css:22 .page-head h2`, `shell.css:175`, `rebalance.css:165`)라 묶음 2~6 에서 다시 22 로 오른다(두 번 출렁임). → 폰 덮어쓰기는 **새 이름에만**, 옛 이름은 묶음 1 동안 PC 값 고정.

## 옛 `--fs-*` 값 바꿀 때 퍼지는 곳
caption 87곳/29파일(값 같음), sub 63/29(같음), **body 29/16 + `base.css:15` 본문 전체**, strong 24/16, title 9/8, big 3/3.
- **걱정(막음)** `login.css:62` 폰 입력칸 `input, select, textarea { font-size: var(--fs-strong) }` — iOS 확대 방지로 16 이상이어야 한다(같은 파일 주석). strong 을 글 자리 15 로 나누면 폰에서 입력할 때마다 화면이 확대된다. → 이 자리는 17 로 못 박거나 `--fs-input`(17) 을 따로. 24곳 분류표에 반드시 넣는다.
- 참고: strong 24곳 나눔 초안 — 숫자 17: `.detail-kv dd`, `.macro-row-value b`, `.order-row-act b`, `.home-sum-review b`, `.macro-facts dd`, `.macro-regime b` 둘 / 글 15: 각 h3 · h4 · 이름 · 버튼 · 브랜드. 로고 글자(`app-header.css:30`, `login.css:26`)는 로고라 값 유지가 낫다.
- 참고: 명시적 `font-weight: 400` 18곳은 본문이 500 이 되면 본문보다 가늘어진다 — 3c 에서 같이 본다.

## 글꼴 — 찬성(가변 글꼴 하나)
wanted-sans@1.0.3 `WantedSansVariable.woff2`(축 wght 400~1000) 를 지금 스크립트로 잘라 봄: **400~700 = 297,176B, 400~800 = 299,508B**, 500~800 = 316,880B(오히려 큼). 파일 하나, 22 의 800 까지 된다.
- **걱정(고쳐야 함)** 한도 300KB 와 492B 차이. "KB"가 1000 인지 1024 인지 완료 조건에 적자(KiB 면 292.5 로 여유 7KB). 줄일 길: `liga`, `calt` 를 빼면 297,756B. 기호를 더하면 넘는다.
- 참고: ▲▼◆ 는 원티드 산스에 없어(cmap 에 없음) 지금도 시스템 글꼴로 그린다. 순서 바꾸기 ▲▼ 는 그대로 둬도 된다. `−`(U+2212) 는 있다.
- 참고: `sw.js` 는 손댈 것 없음 — CSS 가 부른 글꼴은 `/assets/…-해시.woff2` 로 나와 규칙 3(캐시 먼저)에 걸린다. 다만 첫 방문은 SW 가 붙기 전이라 안 잡힌다 → 완료 조건 2 "한 번 연 뒤"는 "두 번 연 뒤"로 재야 한다.
- 참고: `document.fonts.check()` 는 맞는 face 가 없어도 참을 돌려준다. 조건 1 은 `[...document.fonts].some(f => f.family==='Wanted Sans' && f.status==='loaded')` 로.
- 참고: CLS 0.1 — 영문 폭이 넓어 swap 때 밀림이 늘 수 있다. 넘으면 대체 글꼴 `size-adjust` 를 쓰는 것까지 계획에 적어 두자.

## 시그널 점 — 찬성
- `SignalShape` 한 파일에서 polygon → circle 이면 부르는 5파일(SignalBadges, PhoneLists, PriceChart, StockDetail, RebalancePanel)은 그대로. 부르는 자리 모두 옆에 글자가 있다(`PhoneLists.tsx:37`, `SignalBadges.tsx:19`, `PriceChart.tsx:367,477`, `RebalancePanel.tsx:647`).
- 차트: lightweight-charts 5.3.0 `SeriesMarkerShape = "circle" | "square" | "arrowUp" | "arrowDown"`, `size?` 도 있다 → `PriceChart.tsx:119` 한 줄 + `PriceChart.markers.test.tsx:102-103` 두 줄. `position`(위/아래)은 그대로.
- **걱정(고쳐야 함)** 조건 점 안 맞음: 지금 `.cmark` 기본이 `--border-strong` 로 채운 회색 점(`buy-conditions.css:4-12`). 빈 고리로 바꾸면 선 색이 바탕 대비 3:1 이어야 하는데 `--border-strong` 은 테두리용이라 모자랄 수 있다 → `--text-faint` 등 두 테마 대비를 재고 고른다(판정 불가 점선 고리와도 구분돼야).
- 참고: "기간 내 매도" 회색 꼬리표의 점은 회색이 되지 않는다 — `.signal-shape.sell { color: var(--signal-sell) }`(`dashboard.css:228`) 가 이긴다. 위험 6 문장을 고치거나 회색으로 할지 정하자.
- 문구: `DisplayModal.tsx:75-76`, `SettingsPage.tsx:367`, `DesktopHome.tsx:421`(순서 바꾸기, 둠). 테스트에 ▲▼◆ 로 찾는 것 없음.

## 부호와 단위
- **걱정(고쳐야 함)** 범위가 `display.ts` 만이 아니다. `lib/fundamentals.ts:30-41 bigAmount` 도 `₩79.1조` 를 만든다(테스트 `fundamentals.test.ts:27`). 빼기는 이미 `−` 를 쓰는 곳이 `display.ts:124`, `fundamentals.ts:31`, `orderPlan.ts:239`, `macro.ts:44`, `RebalancePanel.tsx:952`, `SignalThresholdsModal.tsx:51`, `-` 를 쓰는 곳이 `num()`/`signed()`(toLocaleString) + 다른 toLocaleString 12곳. → **`−`(U+2212) 로 통일 추천**: 고칠 곳이 `num`/`signed` 쪽으로 적고 테스트 40줄(10파일)이 이미 `−` 를 기대한다. 입력칸(`NumberInput`, `formatNumeric`)의 `-` 는 손대지 않는다.
- **걱정(고쳐야 함)** `CURRENCY_META.symbol` 을 '원'으로 바꾸면 안 된다 — 기준통화 토글(`SettingsForm.tsx:164`, 테스트 `RebalancePanel.test.tsx:687,1279` 가 `['₩','$']` 기대), 입력칸 앞 단위(`StockEditModal.tsx:387`, `RebalancePanel.tsx:228,895`, `SettingsForm.tsx:127,184`) 도 같은 값을 쓴다. → META 에 "앞/뒤" 자리만 더하고 symbol 은 둔다. 토글 · 홈 통화 칩(`DesktopHome.tsx:414` 하드코딩 ₩) · 입력칸 단위를 "원"으로 바꿀지는 기획자가 표로 정해 달라(로고처럼 예외로 둘지).
- **₩ 테스트 41줄**: DesktopHome 4 + 주석 1, HoldingTab 2, fundamentals 1, display 8, prefs 3, RebalancePanel 22. 대부분 `₩1,300,000 → 1,300,000원` 기계적 치환, `title` 속 글(`RebalancePanel.test.tsx:259`)과 `/^−?-?₩40,000$/`(172) 정규식 1곳만 손으로. 반나절 안. 토글 2줄(687, 1279)은 위 결정에 따른다.
- 단위 작게: `--fs-big` 3곳 + 요약 칸 + 카드 숫자 자리. Q2 부품이 서식 끝난 글을 받아 숫자/단위로 가르면 `lib` 를 더 안 고친다(`•••••`, `—` 는 그대로 통과).

## 주인에게 Q1~Q4 — 개발자 의견
- **Q1 가 찬성**, 단 범위를 "표시 함수 = `lib/display.ts` + `lib/fundamentals.ts`(bigAmount)" 로 적어 묻자. 빼기 통일을 `−` 로 하면 그 밖 lib 는 안 건드린다. 검토자의 `lib/` diff 0 규칙에 이 두 파일 예외를 적어 둔다.
- **Q2 가 찬성**. 상태 없는 `<Num>`(글 → 숫자 span + 단위 span, 같은 줄 `nowrap`). 읽어 주기는 글 그대로라 aria 손댈 일 없다.
- **Q3 가 찬성**. `fxInput.ts:14` 가 이미 "원/100엔" 이라 맞는다. USD 만 앞, KRW · JPY 는 뒤.
- **Q4 가 찬성**. 15 에서 0.6배는 9 → 최소 12 로 올라 거의 차이 없이 들쭉날쭉만 생긴다.

## 그 밖
12px 아래 2곳은 `.rb-kind`·`.rb-zero`(`rebalance-orders.css:229,242`) — 폰 360 리밸런싱 표에서 12 로 커질 때 줄바꿈을 3b audit 에서 본다. 차트 안내 "▶"(`PriceChart.tsx:380`)는 등락이 아니라 그대로.
