import { MemoryRouter, useLocation } from 'react-router-dom'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../api/client'
import { AppStateProvider } from '../AppState'
import { FUNDAMENTALS } from '../test/fundamentalsFixture'
import { forgetPhone, pretendPhone } from '../test/phone'
import type { FundamentalsResponse } from '../types'
import { FundamentalsPage } from './FundamentalsPage'

vi.mock('lightweight-charts', () => ({
  createChart: () => ({
    addSeries: () => ({ setData: vi.fn() }),
    applyOptions: vi.fn(),
    remove: vi.fn(),
    subscribeCrosshairMove: vi.fn(),
    unsubscribeCrosshairMove: vi.fn(),
    subscribeClick: vi.fn(),
    unsubscribeClick: vi.fn(),
    subscribeDblClick: vi.fn(),
    unsubscribeDblClick: vi.fn(),
    setCrosshairPosition: vi.fn(),
    timeScale: () => ({ fitContent: vi.fn() }),
  }),
  createSeriesMarkers: () => ({ setMarkers: vi.fn() }),
  LineSeries: 'Line',
  PriceScaleMode: { Logarithmic: 1 },
}))

const GOOG: FundamentalsResponse = { ...FUNDAMENTALS, name: 'Alphabet', quarters: [] }
const ETF: FundamentalsResponse = {
  ...FUNDAMENTALS,
  ticker: '379800.KS',
  name: 'KODEX 미국S&P500',
  currency: 'KRW',
  state: 'none',
  message: 'DART 상장사 목록에 없습니다 — ETF·ETN·우선주이거나 상장사가 아닙니다',
  metrics: [],
  per_range: null,
  quarters: [],
}
const NOT_YET: FundamentalsResponse = { ...ETF, ticker: 'NEW', name: null, currency: 'USD', state: null, message: null }

// 아래는 폰 재무 화면 (디자인 5차 ④ 목업 16 ⑤ ⑥: 목록 한 장 → 누르면 자세히) — PC 는 DesktopFundamentals.test.tsx
beforeEach(() => {
  vi.restoreAllMocks()
  pretendPhone()
})
afterEach(() => forgetPhone())

function Where() {
  const l = useLocation()
  return <p data-testid="where">{l.pathname + l.search}</p>
}

function renderPage(at = '/fundamentals') {
  return render(
    <MemoryRouter initialEntries={[at]}>
      <AppStateProvider>
        <FundamentalsPage />
        <Where />
      </AppStateProvider>
    </MemoryRouter>,
  )
}

describe('폰 재무 화면', () => {
  it('목록 한 장 — 종목마다 PER 과 몇 분기까지, 재무 없는 종목은 띄워서 따로 이유와 함께', async () => {
    vi.spyOn(api, 'listFundamentals').mockResolvedValue([GOOG, ETF, NOT_YET])
    renderPage()
    const list = await screen.findByRole('list', { name: '종목' })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(1)
    expect(items[0]).toHaveTextContent('PER 28.1배')
    expect(items[0]).toHaveTextContent('2026.06 분기까지')
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.queryByText('PER 한눈에')).toBeNull()
    const off = screen.getByRole('list', { name: '재무가 없는 종목' })
    expect(within(off).getByText('KODEX 미국S&P500')).toBeInTheDocument()
    expect(within(off).getByText(/DART 상장사 목록에 없습니다/)).toBeInTheDocument()
    expect(within(off).getByText(/아직 재무를 받지 않았습니다/)).toBeInTheDocument()
  })

  it('누르면 그 종목 자세히 — ‹ 로 목록에 돌아간다', async () => {
    vi.spyOn(api, 'listFundamentals').mockResolvedValue([GOOG])
    vi.spyOn(api, 'getFundamentals').mockResolvedValue(FUNDAMENTALS)
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'GOOG 재무 자세히' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/fundamentals?ticker=GOOG')
    expect(screen.getByRole('heading', { level: 2, name: '재무' })).toBeInTheDocument()
    expect(within(screen.getByRole('article')).getByRole('region', { name: 'PER' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: '재무 목록으로' }))
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/fundamentals$/)
  })

  it('담은 종목이 없으면 그렇게 말한다', async () => {
    vi.spyOn(api, 'listFundamentals').mockResolvedValue([])
    render(<MemoryRouter><AppStateProvider><FundamentalsPage /></AppStateProvider></MemoryRouter>)
    expect(await screen.findByText('담은 종목이 없습니다')).toBeInTheDocument()
    // 누를 곳 — 리밸런싱·차트와 같은 말·단추 (0.45.0 D5)
    expect(screen.getByText('종목 탭에서 종목을 담으면 여기에 재무가 보입니다.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '종목 담으러 가기' })).toHaveAttribute('href', '/stocks')
  })

  it('못 불러오면 오류를 보여준다', async () => {
    vi.spyOn(api, 'listFundamentals').mockRejectedValue(new Error('백엔드가 응답하지 않습니다'))
    render(<MemoryRouter><AppStateProvider><FundamentalsPage /></AppStateProvider></MemoryRouter>)
    expect(await screen.findByText(/백엔드가 응답하지 않습니다/)).toBeInTheDocument()
    expect(screen.queryByText('불러오는 중…')).toBeNull()
  })
})
