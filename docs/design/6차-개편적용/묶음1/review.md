# 디자인 6차 묶음 1 — 규칙 검토 판정 (round-reviewer)

**판정: 조건부 합격**

- 대상: `claude/sharp-newton-07e3my` 의 `ab3ed34`. 범위는 커밋 0 기준선 `be54de8`(status.md "커밋 0 기준선(be54de8)")부터 `ab3ed34` 까지 커밋 14개(d591716 … ab3ed34)
- 방법: 두 커밋을 `git archive` 로 저장소 밖에 풀어 `base/`(be54de8), `now/`(ab3ed34) 로 두고, 각각 `npm run build` 한 뒤 가짜 서버를 띄웠다(8231 기준선, 8232 지금, 데이터 폴더는 저장소 밖). 두 화면 모두 **ab3ed34 의 같은 audit.mjs `--grid6`** 로 쟀다. 실행자 수치는 쓰지 않았다
- 조건: 회귀 없음, 규칙 위반 새로 생긴 곳 없음. 조건 1개(아래 4-3 커밋 트레일러, 주인 확인), 기준선부터 있던 위반은 기획자 판정 몫으로 넘긴다(아래 "넘기는 것")

## 1. 접근성

| 규칙 | 판정 | 근거 |
| --- | --- | --- |
| 글자 대비 4.5:1 | **합격(회귀 0)** | audit contrast 기준선 12 → 지금 12, **자리와 수치가 같음**(`home-signal` · `home-signal-xcond`, PC 1400 · 150% 다크의 `button.sig-item.active` 안 `holding-badge.tone-sell` "매도" 3.72(상승 초록) · 4.09(상승 빨강), `span.up` "+1.80%" 4.44(상승 빨강)). 묶음 1이 만든 것은 아님 — 아래 "넘기는 것" |
| 그래픽 3:1 (점 · 빈 고리 · 차트 선) | **합격** | `graphics.mjs` 로 두 테마 × 상승 초록 · 빨강 × 기본 · 로즈 × PC 1400 · 폰 390, 홈 세 보기 · 리밸런싱 · 종목 안. 시그널 점 대 바탕 최소 **3.57**(PC 다크 · 상승 초록 · 로즈, 매도 점, active 시그널 줄 위), 빈 고리 테두리 최소 **6.10**(라이트), 채운 조건 점 최소 **4.83**, 차트 선 대 바탕 최소 **6.74**, 차트 점 대 바탕 최소 **5.87**. 상승 빨강 선 대 점(계획 4-2 ④ 기준 2.0): 선 · 매도 최소 **2.14**, 선 · 매수 최소 **2.38** — 통과. 상승 초록 선 대 점 1.01~1.85 는 계획상 기준 밖(위치로 가름), 기록만 |
| 폰 입력칸 계산 글자 16 이상 | **합격** | audit input-font 기준선 **464 → 0**(폰 390 · 360 × 두 테마 × 상승 둘) |
| 터치 자리 44 | **합격** | audit touch 기준선 0 → 0. CSS diff 에 min-height · min-width 바뀐 줄 없음 |
| 포커스 링 | **합격(회귀 0)** | `focus.mjs`: PC 1400 두 테마 × 홈 · 리밸런싱 · 매크로 · 설정 · 종목 안, Tab 40번씩 — 포커스 받은 요소 모두 outline/box-shadow 있음, 테두리 없음 0(기준선도 0). CSS diff 에 focus · outline 줄 없음. audit focus-ring 기준선 1156 → 1156 같은 자리 — 라이트 PC 머리줄 테두리가 흰 바탕에 흰색(대비 1.0), 기준선부터 있던 것 |
| audit `--grid6` 기준선 대비 회귀 | **합격** | 628 화면 × 16조건, 못 연 화면 0. 합계 기준선 → 지금: page-overflow 8→8, clipped 12→12, orphan 24→16, num-split 4→4, folded3 0→0, folded2-360 8→12, touch 0→0, contrast 12→12, console 0→0, fake-button 12→0, font-small 7640→0, font-missing 628→0, input-font 464→0. **자리별 비교**(`adiff.py`): 늘어난 자리는 folded2-360 `macro` 의 `.macro-row-name > small` 4→12(폰 360 에서 "연준이 보는 물가, 전년비, 2026년 10월분" 등 설명 세 줄이 두 줄) 하나뿐 — 3-2 표상 폰 360 두 줄 단추는 "목록으로 남김"이라 실패 아님(3줄 0). 나머지 자리는 같거나 줄었다(리밸런싱 주문 줄 두 줄 4→0, 목표 창 외톨이 8→4, 재무 가짜 단추 12→0). page-overflow 넘친 폭은 85 → 71px 로 줄었다 |

## 2. 자르지 않기

| 규칙 | 판정 | 근거 |
| --- | --- | --- |
| text-overflow · line-clamp · ellipsis · overflow hidden/clip 새로 더함 | **합격** | `git diff be54de8 ab3ed34 -- frontend/src` 더한 줄에 해당 없음(지운 줄도 없음). clipped 12 는 기준선부터 있던 `.pl-name` 말줄임(폰 홈 · 수정 모드) 같은 자리 |
| " · " 로 낱말 잇는 새 문구 | **합격** | 더한 줄 중 " · " 가 든 것 5줄 모두 주석(display.ts 주석 2, buy-conditions.css · narrow.css · tokens.css 주석). 화면 문구로 나가는 새 " · " 없음. 새 문구는 쉼표 · "/" 로 잇는다("비중 초과/미달", "현재 x%, 목표 y%") |

## 3. 기능 불변

| 규칙 | 판정 | 근거 |
| --- | --- | --- |
| backend 변경 없음 | **합격** | `git diff --stat be54de8 ab3ed34 -- backend` 빈 출력 |
| api · types · AppState · package 변경 없음 | **합격** | `frontend/src/api`, `types.ts`, `AppState.tsx`, `package.json`, `package-lock.json` diff 빈 출력 |
| lib 변경은 표시 함수만 | **합격** | 바뀐 파일 display.ts · fundamentals.ts · macro.ts · portfolio.ts(+각 테스트, prefs.test.ts 문구). display.ts: `CURRENCY_META.symbol` ₩→원 · ¥→엔 + `symbolAfter`, `withSymbol`, `MINUS`, `shownZero`, `num` · `signed` · `price` · `avgPrice` · `amount` · `signedAmount` · `readDi` 글자. fundamentals.ts: `bigAmount` 글자만. macro.ts: `macroChange` 부호 한 줄 + `macroValue` 가 `num` 을 쓰게(5b, 음수를 −로 — 총괄 목록의 "한 줄"보다 한 군데 더지만 글자만 바뀜). portfolio.ts: `tone(value, digits)` 색 이름만. `symbol` 을 읽는 곳(SettingsForm:169 · 189, fxInput.ts:14, AddStockSheet:117, StockEditModal, RebalancePanel 단위 칸) 모두 화면 글자이고, 바뀐 함수 결과를 parseFloat · 입력칸 value 로 되읽는 곳 없음(grep). 계산 · 저장 · 권한 줄 변경 없음 |
| .tsx 한 줄씩 | **합격** | 28 파일 diff 를 다 읽음: 문구, 감싸는 span · nowrap, tone 자릿수 인자, SignalShape 원, 차트 표시 `shape: 'circle'`, 단위 칸 앞/뒤, 현금 이름표, 라이선스 줄. aria-label · role 삭제 0(지운 aria-hidden 1줄은 요소째 뺀 `<i class="weight-dot">`). 새 상태 · 이동 경로 · 컴포넌트 나누기 없음. 홈 PC 평단가 `avgPrice`→`price`(원 정수 표시, 사용자 확인 대응)는 표시만 |
| `npm run lint` 경고 ≤ 21 | **합격** | 종료 0, warning **21** |
| `npx tsc -b` | **합격** | 종료 0, 출력 없음 |
| `npx vitest run` 1049 | **합격** | `Test Files 71 passed (71)`, `Tests 1049 passed (1049)`(기준선 1024) |
| backend `pytest -q` | **합격** | `1612 passed, 5 skipped`(기준선과 같음) |
| 테스트 지우기 · 건너뛰기 | **합격** | 지운 `it(` 4줄은 모두 같은 자리 새 이름으로 바뀐 것(차트 표시 모양, "현재 x%", 빼기 −, ±→부호 없음). `.skip` · `.only` 더한 줄 0 |

## 4. 보안 · 저장소 규칙

| 규칙 | 판정 | 근거 |
| --- | --- | --- |
| 실제 보유 · .env · 키 | **합격** | 바뀐 93 파일에 .env · 키 · 그림 파일 없음, 키 패턴(sk-, AIza, ghp_, BEGIN) 더한 줄 0. 문서의 금액(536,056,032원, 188,176,000원 등)은 5차 목업(`docs/design/mockups/5차/22-색점-전체.html:223` 등, 이미 저장소에 있음)과 가짜 서버 데모 종목(TIGER 2,000주 등, 지금 가짜 서버 홈과 같은 구성)에서 온 값 |
| 글꼴 자체 호스팅 | **합격** | `tokens.css:25-31` @font-face 하나, `url('../assets/fonts/WantedSansVariable-ko.woff2')`, swap, 297,584 B. index.html · src · public 에 글꼴 CDN 주소 0. CSP `font-src 'self' data:`(security_headers.py:74) 그대로. audit font-missing 0(16조건 모두 Wanted Sans loaded) |
| 커밋 메시지에 모델 이름 | **조건(주인 확인)** | 본문(제목 · 설명)에는 모델 이름 0. 다만 14개 커밋 모두 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` 트레일러가 있다 — 실행 환경이 붙이게 하는 귀속 줄이고, 기준선 이전 커밋에도 같은 줄이 있다(be54de8 이전 40개 중 23개). 규칙을 글자 그대로 읽으면 걸린다. 푸시된 기록을 다시 쓰는 것은 권하지 않는다 — 총괄이 주인에게 "트레일러는 예외인가"를 한 번 묻고 앞으로의 커밋에 적용 |

## 넘기는 것 (묶음 1 회귀 아님, 기준선부터 있음 — 기획자 판정과 다음 묶음 몫)

계획 완료 조건 8 은 "3-2 자동 검사 네 폭 × 두 테마 전부 합격, 기준선 대비 회귀 0" 이다. 회귀 0 은 맞지만 "전부 합격"은 아래 때문에 아직 아니다 — 묶음 1 범위로 볼지 기획자가 정한다.

1. 대비 12: PC 1400 · 150% 다크 홈 시그널 보기에서 고른 줄(`button.sig-item.active`) 안 "매도" 배지 3.72 / 4.09, 등락 "+1.80%" 4.44 (12px). 고친다면 홈 묶음(2)
2. 잘림 12: 폰 홈 · 수정 모드 `.pl-name` 말줄임 — status.md 가 이미 묶음 2 로 남김
3. 가로 넘침 8: PC 150% `home-edit` · `modal-stock-edit` 71px(기준선 85px) — 묶음 2
4. 숫자 갈라짐 4: 진단 창 바닥 경로 줄(`diag-foot .hint.mono`) — 오탐 성격
5. 포커스 테두리 1156: 라이트 PC 머리줄 단추 · 탭 테두리가 흰 머리줄 위 흰색(대비 1.0). Tab 은 테두리가 있다고 나오지만 안 보인다. 접근성 규칙상 고쳐야 함
6. 폰 360 두 줄 단추 목록: 매크로 목록 설명 `small` 4→12 (3a 의 caption 11→12 때문, status.md 에 기록됨)

## 명령과 산출물 (모두 저장소 밖)

`/tmp/claude-0/-home-user-Dashboard/979acadd-d4e4-5916-a806-8811b74f935c/scratchpad/6차/review-b1/` 아래
- `audit-base/summary.md` · `audit-now/summary.md` · `results.json`, 자리별 차이 `audit-diff.txt`(`adiff.py`)
- `graphics.txt`(`graphics.mjs`), `focus-now.txt` · `focus-base.txt`(`focus.mjs`)
- `lint.log`, `tsc.log`, `vitest.log`, `pytest.log`, `src.diff`, `tsx.diff`, `msgs.txt`
- 가짜 서버 둘(8231, 8232)은 PID 파일로 껐다(`kill $(cat server-*.pid)`, 끈 뒤 두 포트 응답 000)

## 작업 트리

검토 중에 `git checkout --detach ab3ed34` 로 보고 끝에 원래 가지로 돌렸다. 저장소 파일은 고치지 않았고 커밋하지 않았다.

```
$ git status
On branch worktree-agent-a08d62092bc292cf2
nothing to commit, working tree clean
```
