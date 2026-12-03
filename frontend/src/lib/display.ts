import type { Currency, DashboardCard, Market, ReviewPeriod, ReviewStatus, SignalRules } from '../types'
import { buyRule, LEGACY_SIGNAL_RULES } from './signalRules'

/* ---------- 통화 ----------
   원화와 달러는 자릿수 감각이 다르다. 79,600원을 "79,600.00"으로 쓰면 읽기 어렵고,
   $458.92를 "$459"로 반올림하면 정보가 사라진다. 통화별로 소수 자릿수를 나눈다. */

interface CurrencyMeta {
  /** 금액에 붙이는 표 — 원 · 엔은 숫자 뒤 글자, 달러는 숫자 앞 기호 (디자인 6차 5b, 주인 Q1 나 · Q3 가) */
  symbol: string
  /** 표를 숫자 뒤에 붙이나 — "536,056,032원", "2,850엔" / "$458.92" */
  symbolAfter: boolean
  label: string
  /** 가격 표시 소수 자릿수 */
  priceDigits: number
  /** 금액(평가금액/주문금액) 표시 소수 자릿수 */
  amountDigits: number
}

export const CURRENCY_META: Record<Currency, CurrencyMeta> = {
  KRW: { symbol: '원', symbolAfter: true, label: '원', priceDigits: 0, amountDigits: 0 },
  USD: { symbol: '$', symbolAfter: false, label: '달러', priceDigits: 2, amountDigits: 2 },
  // 엔도 소수점이 의미 없다 (1주 2,850엔) — 원과 같은 이유로 0자리
  JPY: { symbol: '엔', symbolAfter: true, label: '엔', priceDigits: 0, amountDigits: 0 },
}

export const MARKET_LABEL: Record<Market, string> = { US: '미국', KR: '한국', JP: '일본' }

export const CURRENCY_BY_MARKET: Record<Market, Currency> = { US: 'USD', KR: 'KRW', JP: 'JPY' }

/**
 * 표에 적을 종목 이름.
 *
 * 미국주식만 티커(VOO)를 쓰고 나머지는 종목명을 쓴다. 미국은 티커가 곧 이름이라
 * "Vanguard S&P 500 ETF"를 길게 적어봐야 칸만 넓어지는 반면, `005930.KS`나 `7203.T`는
 * 사람이 읽고 무슨 회사인지 알 수 없다. 이름이 비어 있으면 티커로 떨어진다.
 */
export function stockLabel(stock: {
  ticker: string
  name?: string | null
  /** 종목 목록(`/api/stocks`)이 주는 보일 이름 — 내가 비운 이름이면 공용 종목명 (0.42.0) */
  shown_name?: string | null
  market: Market
}): string {
  if (stock.market === 'US') return stock.ticker
  const name = (stock.shown_name ?? stock.name ?? '').trim()
  return name === '' ? stock.ticker : name
}

/**
 * 리밸런싱 행(시장 대신 통화를 싣는다)의 표시 이름 — `stockLabel`과 같은 규칙.
 * 달러 종목은 미국 종목이라 티커, 나머지는 종목명. 예전에는 배분 막대가 `005930.KS` 같은
 * 티커를 그대로 찍어서, 표에서는 "삼성전자"인 종목이 숫자로 보였다.
 */
export function rowLabel(row: { ticker: string; name?: string | null; currency: Currency }): string {
  return stockLabel({ ticker: row.ticker, name: row.name, market: row.currency === 'USD' ? 'US' : 'KR' })
}

export function currencyMeta(currency: Currency | null | undefined): CurrencyMeta {
  return CURRENCY_META[currency ?? 'USD'] ?? CURRENCY_META.USD
}

/** 숫자 글에 통화 표를 붙인다 — 원 · 엔은 뒤("79,600원"), 달러는 앞("$458.92"). 부호는 부르는 쪽이 맨 앞에 붙인다 */
export function withSymbol(body: string, currency: Currency | null | undefined): string {
  const { symbol, symbolAfter } = currencyMeta(currency)
  return symbolAfter ? `${body}${symbol}` : `${symbol}${body}`
}

/* ---------- 숫자 포맷 ----------
   디자인 6차 5a (주인 Q1 나): 빼기 글자는 하이픈(-)이 아니라 빼기(−) 하나. 화면에 보일 자릿수로 반올림해 0 이면
   부호도 오름 · 내림 색도 붙이지 않는다 — "−0.00%" 는 내렸다로, "0.00% 인데 파랑"은 움직였다로 읽혔다. */

/** 화면에 보이는 빼기 글자 */
export const MINUS = '−'

/** 이 자릿수로 적으면 0 으로 보이나 — 예 −0.004 를 2자리로 적으면 "0.00" (부호 · 색을 붙이지 않는다) */
export function shownZero(value: number, digits: number): boolean {
  return !/[1-9]/.test(Math.abs(value).toFixed(digits))
}

export function num(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  const body = Math.abs(value).toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  return value < 0 && /[1-9]/.test(body) ? `${MINUS}${body}` : body
}

export function signed(value: number | null | undefined, digits = 2, suffix = ''): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  const body = num(Math.abs(value), digits)
  const sign = !/[1-9]/.test(body) ? '' : value > 0 ? '+' : MINUS
  return `${sign}${body}${suffix}`
}

/** 종목 가격 — 원화는 정수, 달러는 센트까지 */
export function price(value: number | null | undefined, currency: Currency): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  const { priceDigits } = currencyMeta(currency)
  return withSymbol(
    value.toLocaleString('ko-KR', {
      minimumFractionDigits: priceDigits,
      maximumFractionDigits: priceDigits,
    }),
    currency,
  )
}

/**
 * 평단가 — 가격처럼 쓰되 **적은 소수를 버리지 않는다** (ROADMAP 9-2).
 * 증권사 평단가는 원화도 71,234.56원처럼 나온다. 원화 자릿수(0)로 자르면 적은 값과 다르게 보인다.
 */
export function avgPrice(value: number | null | undefined, currency: Currency): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  const { priceDigits } = currencyMeta(currency)
  return withSymbol(
    value.toLocaleString('ko-KR', {
      minimumFractionDigits: priceDigits,
      maximumFractionDigits: Math.max(priceDigits, 2),
    }),
    currency,
  )
}

/* ---------- 금액 가리기 (ROADMAP 9-3) ----------
   옆 사람이 화면을 볼 때 — 평가금액·손익 금액·현금·주문 금액과 **보유 수량**을 가린다. 수량을
   두면 수량 × 현재가로 금액이 나온다. 수익률·비중 같은 %와 주당 가격은 그대로 둔다 — 그것만으로는
   얼마를 가졌는지 알 수 없다. 값은 `lib/prefs` 가 기기에 적고 여기로 알려준다. 입력 칸은 고치는
   자리라 가리지 않는다. */

export const HIDDEN_TEXT = '•••••'

let amountsHidden = false

export function setAmountsHidden(hidden: boolean) {
  amountsHidden = hidden
}

/** 평가금액·주문금액 — 통화 기호를 붙여 어느 돈인지 분명히 한다 */
export function amount(value: number | null | undefined, currency: Currency): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  if (amountsHidden) return HIDDEN_TEXT
  const { amountDigits } = currencyMeta(currency)
  const body = Math.abs(value).toLocaleString('ko-KR', {
    minimumFractionDigits: amountDigits,
    maximumFractionDigits: amountDigits,
  })
  // 빼기는 맨 앞에 − 로 — "−5,000원", "−$12.50", 보이는 자릿수로 0 이면 부호 없이 (디자인 6차 5a · 5b)
  return `${value < 0 && /[1-9]/.test(body) ? MINUS : ''}${withSymbol(body, currency)}`
}

/** 부호를 붙인 금액 — 조정 필요금액처럼 방향이 중요한 자리에 쓴다 */
export function signedAmount(value: number | null | undefined, currency: Currency): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  if (amountsHidden) return HIDDEN_TEXT
  const body = amount(Math.abs(value), currency)
  // 보이는 자릿수로 0 이면 부호 없이 — 원화 −0.4 는 "0원" (디자인 6차 5a)
  const sign = !/[1-9]/.test(body) ? '' : value > 0 ? '+' : MINUS
  return `${sign}${body}`
}

/** 보유수량처럼 소수가 길어질 수 있는 값을 읽기 좋게 자른다 */
export function qty(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  if (amountsHidden) return HIDDEN_TEXT
  return Number(value.toFixed(4)).toLocaleString('ko-KR', { maximumFractionDigits: 4 })
}

/* ---------- 날짜 ----------
   서버가 주는 날짜는 "YYYY-MM-DD" 글자다. `new Date("2026-09-12")`는 UTC 자정으로 읽혀
   한국에서는 날짜가 하루 밀릴 수 있어서, 숫자로 쪼개 달력 날짜끼리 뺀다. */

function dayNumber(year: number, month: number, day: number): number {
  return Math.round(Date.UTC(year, month - 1, day) / 86_400_000)
}

/** `date`가 오늘부터 며칠 전인가. 앞으로의 날이면 음수. 읽을 수 없으면 null */
export function daysFrom(date: string | null | undefined, today: Date = new Date()): number | null {
  const match = date ? /^(\d{4})-(\d{2})-(\d{2})/.exec(date) : null
  if (!match) return null
  const then = dayNumber(Number(match[1]), Number(match[2]), Number(match[3]))
  const now = dayNumber(today.getFullYear(), today.getMonth() + 1, today.getDate())
  return now - then
}

/** "오늘" · "3일 전" · "5일 뒤" */
export function relativeDay(days: number | null): string {
  if (days === null) return '—'
  if (days === 0) return '오늘'
  return days > 0 ? `${days}일 전` : `${-days}일 뒤`
}

export const REVIEW_PERIOD_LABEL: Record<ReviewPeriod, string> = {
  quarterly: '분기',
  semiannual: '반기',
  annual: '연 1회',
}

/** 다음 리뷰를 한 마디로 — "D-6", "오늘", "3일 지남" */
export function reviewCountdown(review: Pick<ReviewStatus, 'next_date'>, today: Date = new Date()): string {
  const days = daysFrom(review.next_date, today)
  if (days === null) return '—'
  if (days === 0) return '오늘'
  return days < 0 ? `D-${-days}` : `${days}일 지남`
}

export type Tone = 'green' | 'amber' | 'red' | 'blue' | 'grey' | 'up' | 'down'

export interface Reading {
  tone: Tone
  note: string
}

/* ---------- 지표 해석 ----------
   숫자만 보고 판단하기 어려운 지표에 한 줄 해석을 붙인다.

   색 규칙은 하나로 통일한다: 초록 = 강세/상승, 빨강 = 약세/하락, 방향이 없는 지표는 중립색.
   "지금 사야 하나"는 색이 아니라 지표 칸에 붙는 조건 표시와 종합 신호등만 말한다. (약세
   구간이 곧 매수 조건이라 색과 신호가 반대로 보이는 일이 생기는데, 그게 정상이다.) */

/** 이격도 = (종가/MA20 - 1) x 100. 매수 시그널은 이격도가 기준(`disparity_below`)보다 작기를 요구한다. */
export function readDisparity(v: number | null): Reading {
  if (v === null) return { tone: 'grey', note: '데이터 없음' }
  // 값의 부호로 칠하는 칩은 오르내림 색(`up`/`down`)을 쓴다 — 상승 색을 빨강으로 바꾸면 따라 바뀐다 (0.42.0).
  // 매수 조건 ✓ 는 이 색과 따로다(시그널 색이 아니라 부호다)
  if (v >= 5) return { tone: 'up', note: 'MA20 크게 상회' }
  if (v >= 0) return { tone: 'up', note: 'MA20 상회' }
  if (v > -5) return { tone: 'down', note: 'MA20 하회' }
  return { tone: 'down', note: 'MA20 크게 하회' }
}

/** ADX = 추세의 강도(방향은 말하지 않음). 매수 시그널은 ADX 가 기준(`adx_trend`)보다 크기를 요구한다 —
 *  그 아래는 "추세 없음". 기준은 시그널 규칙에서 받는다(조건 칩과 풀이가 다른 숫자를 말하지 않게). */
export function readAdx(v: number | null, trend: number = LEGACY_SIGNAL_RULES.thresholds.adx_trend): Reading {
  if (v === null) return { tone: 'grey', note: '데이터 없음' }
  if (v < trend) return { tone: 'grey', note: '추세 없음' }
  // "추세 형성"은 기준 위 5 만큼 — 기준을 올려도 이 구간이 사라지지 않게 (지금 기준 20 이면 25 까지)
  if (v < trend + 5) return { tone: 'blue', note: '추세 형성' }
  if (v < 40) return { tone: 'amber', note: '추세 강함' }
  return { tone: 'amber', note: '추세 매우 강함' }
}

/** +DI/-DI 우열 = 추세의 방향. 매수 시그널은 -DI > +DI(약세 구간)를 요구한다. */
export function readDi(plus: number | null, minus: number | null): Reading {
  if (plus === null || minus === null) return { tone: 'grey', note: '데이터 없음' }
  const gap = plus - minus
  // 부호는 signed 가 붙인다 — 보이는 자릿수로 0 이면 "+0.0" 대신 "0.0" (디자인 6차 5a)
  if (gap > 0) return { tone: 'up', note: `강세 우위 ${signed(gap, 1)}` }
  if (gap < 0) return { tone: 'down', note: `약세 우위 ${signed(gap, 1)}` }
  return { tone: 'grey', note: '방향 중립' }
}

/** 거래량비율 = 거래량MA5 / 거래량MA20. 매수 시그널은 기준(`vol_ratio_expand`)보다 크면 대체조건으로 본다. */
export function readVolume(
  v: number | null,
  expand: number = LEGACY_SIGNAL_RULES.thresholds.vol_ratio_expand,
): Reading {
  if (v === null) return { tone: 'grey', note: '데이터 없음' }
  if (v >= 1.5) return { tone: 'amber', note: '거래량 급증' }
  if (v > expand) return { tone: 'blue', note: '거래량 증가' }
  if (v < 0.8) return { tone: 'grey', note: '거래량 한산' }
  return { tone: 'grey', note: '거래량 보통' }
}

/** 종가와 MA200의 거리 — 장기 추세 방어선 */
export function readMa200(close: number | null, ma200: number | null): Reading & { pct: number | null } {
  if (close === null || ma200 === null || ma200 === 0) {
    return { tone: 'grey', note: '데이터 없음', pct: null }
  }
  const pct = (close / ma200 - 1) * 100
  return pct >= 0
    ? { tone: 'up', note: '장기 상승추세', pct }
    : { tone: 'down', note: '200일선 이탈', pct }
}

/* ---------- 종합 신호등 ----------
   스펙상의 이름은 무릎매수 v2 / 어깨매도(참고)지만, 화면에는 "매수 시그널 / 매도 시그널"로
   적는다. 조건이 여러 갈래여도 사람이 볼 때 알아야 하는 건 결국 사라는 건지 팔라는 건지다.
   두 시그널은 원리상 동시에 뜰 수 있으므로, 실행 가능한 쪽인 매수를 우선한다.
   개별 배지는 따로 표시하므로 어느 쪽도 가려지지 않는다. */

export type TrafficState = 'buy' | 'watch' | 'hot' | 'stale'

export interface Traffic {
  state: TrafficState
  tone: Tone
  label: string
  desc: string
}

/** 시세 제공자 이름 → 화면 표기. 값이 이상할 때 어디를 볼지 알려준다. */
const PROVIDER_LABEL: Record<string, string> = {
  naver: '네이버',
  yahoo: '야후',
  stooq: 'Stooq',
}

export function providerLabel(source: string | null | undefined): string | null {
  if (!source) return null
  return PROVIDER_LABEL[source] ?? source
}

export function trafficLight(card: DashboardCard, rules: SignalRules = LEGACY_SIGNAL_RULES): Traffic {
  if (card.data_stale) {
    return { state: 'stale', tone: 'grey', label: '갱신 필요', desc: '최근 시세가 없어 판정할 수 없습니다.' }
  }
  if (card.knee_buy_v2) {
    return { state: 'buy', tone: 'green', label: '매수', desc: `매수 시그널: 매수 조건 ${buyRule(rules).conditions.length}개를 모두 만족합니다.` }
  }
  if (card.shoulder_sell_ref) {
    return { state: 'hot', tone: 'red', label: '매도', desc: '매도 시그널(참고): 매도 조건 충족. 실제 매도 실행일은 리뷰 마감일입니다.' }
  }
  return { state: 'watch', tone: 'amber', label: '관망', desc: '매수, 매도 어느 조건도 충족하지 않습니다.' }
}

/* ---------- 비중조절 사유 — 배지는 짧게, 풀이는 설명으로 (8-4) ----------
   서버가 주는 사유 글("밴드 미달(매수 검토)")을 그대로 배지에 쓰면 신호 칸이 꺾인다. 배지에는 짧게 쓰고 왜 그런지는
   설명(툴팁)과 범례로 옮긴다. 모르는 사유가 오면 그대로 보여준다.
   0.44.0 (주인 결정): 배지 말은 **상태**로 — "비중 초과 / 비중 미달". "매도 검토 / 매수 검토"는 지표 시그널의 "▼ 매도 /
   ▲ 매수"와 겹쳐 같은 카드에서 "팔라는데 사라고도?"로 읽혔다. "채우기·줄이기"는 할 일만 남아 명령처럼 읽힌다(규제).
   서버 사유 글은 그대로다 — 옛 화면과 `weightSignal.ts`·`portfolio.ts` 가 그 글을 보고 센다. */

export interface ReasonBadge {
  label: string
  desc: string
  /** 비중조절(과중·미달)이면 비중 색 점(`SignalShape` rebalance) — 정기 리뷰는 모든 종목에 걸리는 날짜라 점을 붙이지 않는다 */
  rebalance: boolean
}

const REASON_BADGE: Record<string, ReasonBadge> = {
  '밴드 초과(매도 검토)': {
    label: '비중 초과',
    desc: '비중 초과: 목표 비중보다 밴드 넘게 많습니다. 줄일지 검토하세요.',
    rebalance: true,
  },
  '밴드 미달(매수 검토)': {
    label: '비중 미달',
    desc: '비중 미달: 목표 비중보다 밴드 넘게 적습니다. 채울지 검토하세요.',
    rebalance: true,
  },
  '정기 리뷰 도래': {
    label: '정기 리뷰',
    desc: '정기 리뷰: 리뷰 마감일이 됐습니다. 전체 비중을 맞춰 보세요.',
    rebalance: false,
  },
}

export function reasonBadge(reason: string): ReasonBadge {
  return REASON_BADGE[reason] ?? { label: reason, desc: reason, rebalance: false }
}

/* ---------- 매수 조건 분해 ----------
   시그널이 왜 떴는지 / 무엇이 하나 모자라는지 화면에서 바로 보이게 한다.

   조건은 각각 자기가 나온 지표 칸에 붙는다. 네 개를 한곳에 모아두면 "DI 약세"가 무슨
   숫자에서 나온 말인지 눈으로 이을 수 없어서, 조건을 봐도 지표를 다시 찾아 읽어야 했다. */

// 조건 목록·문구·기준값은 서버 규칙에서 온다 (`lib/signalRules.ts`, 0.41.0). 옛 서버면 0.40.0 의 규칙.

/** 조건 충족 여부를 점(CSS .cmark)과 말로. null은 "판정 불가"이지 "미충족"이 아니다.
   디자인 5차: ✓ · ? 글자 대신 점. 디자인 6차: 채운 점(충족), 빈 고리(미충족), 점선 고리(판정 불가) */
export type MarkTone = 'on' | 'off' | 'unknown'
export function conditionMark(met: boolean | null | undefined): { tone: MarkTone; word: string } {
  if (met === true) return { tone: 'on', word: '충족' }
  if (met === false) return { tone: 'off', word: '미충족' }
  return { tone: 'unknown', word: '판정 불가' }
}

export const CATEGORY_UNSET = '미분류'

export function categoryOf(value: string | null | undefined): string {
  const trimmed = (value ?? '').trim()
  return trimmed === '' ? CATEGORY_UNSET : trimmed
}

/** 서버 시각(UTC, 시간대 표시 없음)을 보는 사람의 시계로 "9/21 16:11". */
export function whenLabel(value: string | null): string {
  if (!value) return '—'
  const when = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`)
  if (Number.isNaN(when.getTime())) return '—'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${when.getFullYear()}.${when.getMonth() + 1}.${when.getDate()} ${pad(when.getHours())}:${pad(when.getMinutes())}`
}

/**
 * 일괄 수정을 닫은 뒤 한 줄 (0.45.2 A3) — "SCHD 1종목을 저장했습니다"("을(를)" 꼴은 둘 이상과 달라 보였다 — A 사용자 확인), "SCHD·삼성전자 2종목을 저장했습니다", 셋 넘으면 "SCHD 외 3종목을 저장했습니다".
 * 팝업이 말없이 닫혀 저장됐는지 몰랐다(0.45.1 사용자 확인). 어느 종목인지도 — 평가금액 순이면 고친 종목이 아래로 내려간다.
 */
export function savedStocksText(labels: string[]): string {
  const n = labels.length
  if (n === 0) return ''
  if (n <= 3) return `${labels.join(', ')} ${n}종목을 저장했습니다`
  return `${labels[0]} 외 ${n - 1}종목을 저장했습니다`
}

/**
 * 조건 칩의 풀이(마우스를 올리면) — 이음표 대신 콜론·괄호 (0.45.3 C). 신호 칸의 흐린 "—"(관망)와 한 화면에서 뜻이 겹쳤다.
 * 서버 풀이 안의 " — "("-DI > +DI — 하락 방향이 우위")도 화면에서만 쉼표로 — 서버 문자열은 그대로(규칙 파일 "운영 중인 앱")
 */
export function conditionTitle(detail: string, word: string, label?: string): string {
  const plain = detail.replace(/\s+—\s+/g, ', ')
  return `${label ? `${label}: ` : ''}${plain} (${word})`
}
