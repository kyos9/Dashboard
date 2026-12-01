import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppStateProvider } from '../AppState'
import { api } from '../api/client'
import type {
  DashboardCard,
  LatestIndicators,
  RebalanceCurrent,
  RebalanceRow,
  Stock,
} from '../types'
import { forgetPhone, pretendPhone } from '../test/phone'
import { LEGACY_SIGNAL_RULES, resetSignalRules } from '../lib/signalRules'
import { Dashboard } from './Dashboard'

const INDICATORS: LatestIndicators = {
  date: '2026-09-16',
  close: 0,
  prev_close: null,
  change_pct: null,
  ma5: null,
  ma20: null,
  ma50: null,
  ma200: null,
  stddev20: null,
  vol_ratio: null,
  roc5: null,
  disparity: null,
  plus_di: null,
  minus_di: null,
  adx: null,
}

function card(overrides: Partial<DashboardCard> & { ticker: string }): DashboardCard {
  return {
    name: null,
    category: null,
    market: 'US',
    currency: 'USD',
    data_stale: false,
    price_source: 'yahoo',
    indicators: INDICATORS,
    knee_buy_v2: false,
    knee_conditions: {
      di_bearish: null,
      disparity_negative: null,
      volatility_or_volume: null,
      adx_trending: null,
    },
    shoulder_sell_ref: false,
    last_buy_signal_date: null,
    rebalance_signal: { active: false, reasons: [] },
    ...overrides,
  }
}

function weightRow(overrides: Partial<RebalanceRow> & { ticker: string }): RebalanceRow {
  return {
    name: null,
    currency: 'USD',
    target_weight_pct: 0,
    actual_weight_pct: 0,
    excess_pct: 0,
    band_pct: 5,
    shoulder_signal_fired_in_period: false,
    rebalance_signal: { active: false, reasons: [] },
    quantity: 0,
    avg_cost: null,
    last_close: null,
    current_value: 0,
    current_value_base: 0,
    cost_value: null,
    unrealized_pnl: null,
    return_pct: null,
    ...overrides,
  }
}

const CARDS: DashboardCard[] = [
  card({
    ticker: '005930.KS',
    name: '삼성전자',
    market: 'KR',
    currency: 'KRW',
    category: '지수',
    indicators: { ...INDICATORS, close: 76_937, change_pct: -0.14 },
    last_buy_signal_date: '2026-09-12',
  }),
  card({
    ticker: 'VOO',
    category: '지수',
    indicators: { ...INDICATORS, close: 408.03, change_pct: 1.3 },
  }),
]

const REBALANCE: RebalanceCurrent = {
  base_currency: 'KRW',
  fx: { rates: { USD: { currency: 'USD', krw_rate: 1300, source: 'stored', updated_at: null, is_estimate: false } }, is_estimate: false },
  total_value_base: 2_100_000,
  holdings_value_base: 2_100_000,
  cost_value_base: null,
  unrealized_pnl_base: null,
  cash: { amounts: {}, value_base: 0, target_pct: 0, actual_pct: 0, excess_pct: 0 },
  target_sum_pct: 100,
  review: {
    period: 'quarterly',
    next_date: '2099-12-31',
    due: false,
    override: null,
    last_snapshot_at: null,
  },
  rows: [
    weightRow({
      ticker: '005930.KS',
      currency: 'KRW',
      actual_weight_pct: 38.1,
      current_value: 800_000,
      current_value_base: 800_000,
    }),
    weightRow({
      ticker: 'VOO',
      actual_weight_pct: 61.9,
      current_value: 1_000,
      current_value_base: 1_300_000,
    }),
  ],
}

function stockOf(card: DashboardCard): Stock {
  return {
    ticker: card.ticker,
    name: card.name,
    category: card.category,
    market: card.market,
    currency: card.currency,
    active: true,
    added_at: '2026-01-01T00:00:00',
    target_weight_pct: 0,
    rebalance_band_pct: null,
    sort_order: 0,
  }
}

function mockApi(cards = CARDS, rebalance = REBALANCE) {
  vi.spyOn(api, 'getDashboard').mockResolvedValue(cards)
  vi.spyOn(api, 'getRebalanceCurrent').mockResolvedValue(rebalance)
  vi.spyOn(api, 'listStocks').mockResolvedValue(cards.map(stockOf))
  // 손님 첫 화면 매크로 목록 (components/macro/GuestMacroList.tsx) — 기본은 빈 줄로 둔다
  vi.spyOn(api, 'getMacroPinned').mockResolvedValue({ codes: [], series: [], badges: [] })
  vi.spyOn(api, 'getHealth').mockResolvedValue({
    status: 'ok',
    version: 'test',
    providers_by_market: { US: [], KR: [], JP: [] },
  })
}

function renderDashboard() {
  // 이 파일은 시그널 목록을 본다 — 위 탭이 없어져(디자인 4차 묶음 2) 주소로 연다.
  // 처음 목록은 신호 뜬 종목만이라(주인 답), 카드 그리기를 보는 테스트는 "전체"로 연다 — 홈에서 종류를 골라 넘어오는 길과 같은 state
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/', search: '?view=signal', state: { quick: 'all' } }]}>
      <AppStateProvider>
        <Dashboard />
      </AppStateProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.restoreAllMocks()
  // 표 보기가 기본이 되도록 넓은 화면을 가정한다
  vi.stubGlobal('innerWidth', 1440)
  // 이 파일은 시그널 보기(예전 대시보드)를 본다 — 포트폴리오 보기는 Dashboard.portfolio.test.tsx
  localStorage.setItem('dashboard.view', 'signal')
  // 디자인 5차 — PC 홈은 새 부품(DesktopHome, components/home/DesktopHome.test.tsx). 이 파일은 폰 홈(예전 그대로)을 본다
  pretendPhone()
})

afterEach(() => forgetPhone())

describe('대시보드 · 차트 열기', () => {
  it('"AI 종목 정리"는 AI 정리 화면으로 가는 한 줄 — 누르기만으로 부르지 않는다 (디자인 4차 묶음 2)', async () => {
    mockApi()
    const analyze = vi.spyOn(api, 'aiAnalyzeStream')
    renderDashboard()
    const link = await screen.findByRole('link', { name: /AI 종목 정리/ })
    expect(link).toHaveAttribute('href', '/ai/watchlist')
    expect(analyze).not.toHaveBeenCalled()
  })

})

describe('방금 등록한 종목의 시세를 받는 동안', () => {
  it('받는 중이라고 알리고, 다 받으면 전체를 다시 그린다', async () => {
    const loading = card({ ticker: 'TSM', data_status: 'loading' })
    mockApi([loading])
    const getDashboard = vi
      .spyOn(api, 'getDashboard')
      .mockResolvedValueOnce([loading]) // 처음
      .mockResolvedValue([card({ ticker: 'TSM' })]) // 다시 물었을 때 — 다 받음
    renderDashboard()

    expect(await screen.findByText(/TSM 시세를 받는 중입니다/)).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText(/시세를 받는 중입니다/)).not.toBeInTheDocument(), {
      timeout: 6000,
    })
    // 한 번은 다시 물었고(4초 뒤), 다 받았으니 전체를 새로 받았다
    expect(getDashboard.mock.calls.length).toBeGreaterThanOrEqual(3)
  }, 10000)
})

describe('대시보드 · 탭을 옮겨 와도 (ROADMAP 8-1)', () => {
  it('처음 열 때는 표 모양의 자리표시를 보여준다', () => {
    mockApi()
    vi.spyOn(api, 'getDashboard').mockReturnValue(new Promise(() => {}))
    renderDashboard()
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByText('불러오는 중…')).toBeInTheDocument()
  })

})

describe('대시보드 · 시그널 규칙은 서버에서 (0.41.0)', () => {
  beforeEach(() => resetSignalRules())
  afterEach(() => resetSignalRules())

  const OLD_SHAPE = card({
    ticker: 'VOO',
    knee_conditions: { di_bearish: true, disparity_negative: true, volatility_or_volume: true, adx_trending: false },
  })

  it('카드가 다른 판을 말하면 규칙을 다시 받는다 (며칠 떠 있는 앱)', async () => {
    mockApi([{ ...OLD_SHAPE, signal_rules_version: 'next' }])
    const rules = vi
      .spyOn(api, 'getSignalRules')
      .mockResolvedValueOnce(LEGACY_SIGNAL_RULES)
      .mockResolvedValue({ ...LEGACY_SIGNAL_RULES, version: 'next' })
    renderDashboard()
    await waitFor(() => expect(rules).toHaveBeenCalledTimes(2))
  })
})

describe('대시보드 · PC 빈 홈 (디자인 5차 목업 09e)', () => {
  it('넓은 상자 하나에 종목 추가 단추 하나 — 누르면 종목 추가 창이 뜬다', async () => {
    forgetPhone()
    mockApi([])
    const user = userEvent.setup()
    renderDashboard()
    const heading = await screen.findByRole('heading', { name: '종목을 담으면 시작합니다' })
    const box = heading.closest('.first-steps-pc') as HTMLElement
    expect(box).not.toBeNull()
    expect(within(box).getAllByRole('listitem')).toHaveLength(3)
    expect(screen.getAllByRole('button', { name: '종목 추가' })).toHaveLength(1)
    expect(screen.queryByRole('link', { name: '종목 담으러 가기' })).toBeNull()
    await user.click(screen.getByRole('button', { name: '종목 추가' }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })
})
