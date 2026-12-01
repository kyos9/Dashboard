import { Suspense, useCallback, useEffect, useState } from 'react'
import { DesktopHome } from '../components/home/DesktopHome'
import { DesktopFirstSteps } from '../components/home/DesktopFirstSteps'
import { useAppState } from '../AppState'
import { api } from '../api/client'
import { lazyChunk } from '../lib/lazyChunk'
import { useCachedLoad } from '../lib/cache'
import { ChartModal, preloadChartModal } from '../lib/chartChunk'
import { ModalLoading } from '../components/ModalLoading'
import { PageSkeleton } from '../components/Skeleton'
import { useRecheck } from '../lib/recheck'
import { useAuth } from '../components/AuthGate'
import { ErrorNotice } from '../components/ErrorNotice'
import { stockLabel } from '../lib/display'
import { canCustomize, useSignalRules } from '../lib/signalRules'
import type { DashboardCard, RebalanceCurrent, Stock } from '../types'

// 차트는 누를 때 받는다 (첫 화면에 차트 코드를 싣지 않는다 — lib/chartChunk)
// 시그널 기준(0.42.0)도 누를 때 받는다 — 첫 화면 JS 를 늘리지 않게
const SignalThresholdsModal = lazyChunk(() => import('../components/SignalThresholdsModal'), 'SignalThresholdsModal')

/**
 * 홈 (디자인 5차 — PC 목업 01 · 02, 폰 목업 16). 받기 · 빈 화면 · 시세 받는 중 알림 · 차트 창 · 시그널 기준 창만 여기,
 * 화면은 PC · 폰 모두 DesktopHome 이 그린다. 예전 폰 홈(포트폴리오 카드 · 시그널 보기 표)과 종목 탭은 지웠다(④ 정리).
 */
export function Dashboard() {
  const { refreshKey, notifyDataChanged } = useAppState()
  const { canAdvise } = useAuth()
  const [cards, setCards] = useState<DashboardCard[]>([])
  // 리밸런싱과 같은 응답 — 홈과 리밸런싱의 합계가 원 단위까지 같다 (ROADMAP 8-3)
  const [current, setCurrent] = useState<RebalanceCurrent | null>(null)
  const [stocks, setStocks] = useState<Stock[]>([])
  const [error, setError] = useState<unknown>(null)
  const [chart, setChart] = useState<DashboardCard | null>(null)
  const [showThresholds, setShowThresholds] = useState(false)
  // 기준을 저장한 뒤 잠깐 보이는 한 줄 — 비교 기간만 바꾸면 화면 숫자가 그대로라 저장됐는지 몰랐다 (0.42.0 사용자 확인)
  const [thresholdsNote, setThresholdsNote] = useState<string | null>(null)
  useEffect(() => {
    if (!thresholdsNote) return
    const timer = setTimeout(() => setThresholdsNote(null), 6000)
    return () => clearTimeout(timer)
  }, [thresholdsNote])

  // 시그널 규칙 — 카드가 다른 판을 말하면(정의를 바꿔 배포한 뒤) 다시 받는다
  const rules = useSignalRules(cards[0]?.signal_rules_version)

  const fetchAll = useCallback(() => Promise.all([api.getDashboard(), api.getRebalanceCurrent(), api.listStocks()]), [])

  // 탭을 옮겨 와도 들고 있던 값을 먼저 그린다 (ROADMAP 8-1)
  const { loading } = useCachedLoad(
    'page:dashboard',
    fetchAll,
    ([c, rebalance, stockList]) => {
      setError(null)
      setCards(c)
      setCurrent(rebalance)
      setStocks(stockList)
    },
    setError,
    [refreshKey],
  )

  // 표가 그려지면 차트 팝업 조각을 미리 받아 둔다 — 이름을 누르자마자 열리게 (ROADMAP 8-1)
  useEffect(() => {
    if (cards.length > 0) preloadChartModal()
  }, [cards.length])

  // 방금 등록한 종목의 시세를 서버가 뒤에서 받는 중이면, 다 받을 때까지 몇 초마다 다시 본다.
  // 다 받으면 전체를 새로 그린다(비중·손익까지 그 종목 시세가 들어가야 맞으므로).
  const loadingCards = cards.filter((c) => c.data_status === 'loading')
  const recheck = useCallback(() => {
    api
      .getDashboard()
      .then((next) => {
        if (next.some((c) => c.data_status === 'loading')) setCards(next)
        else notifyDataChanged()
      })
      .catch(() => {}) // 한 번 못 물어봐도 다음에 다시 묻는다
  }, [notifyDataChanged])
  useRecheck(loadingCards.length > 0, recheck, cards, 4000)

  if (loading) return <PageSkeleton blocks={4} rows={6} />
  if (error && cards.length === 0) return <ErrorNotice error={error} />

  // 넓은 상자 하나에 종목 추가 단추 하나 (디자인 5차 목업 09e, 폰은 목업 16 ⑪ — 같은 부품이 좁으면 세로로)
  // 서버 한도와 같은 숫자인지 backend/tests/test_policy_page.py 가 DesktopFirstSteps 의 "종목은 30개까지" 글을 본다
  if (cards.length === 0) return <DesktopFirstSteps onAdded={notifyDataChanged} onError={setError} />

  return (
    <div>
      <ErrorNotice error={error} onDismiss={() => setError(null)} />

      {loadingCards.length > 0 && (
        <div className="callout blue" role="status">
          <span className="ico">⏳</span>
          <div>{loadingCards.map(stockLabel).join(', ')} 시세를 받는 중입니다. 다 받으면 저절로 채워집니다.</div>
        </div>
      )}

      {thresholdsNote && (
        <p className="hint saved-note" role="status">
          {thresholdsNote}
        </p>
      )}

      {current && (
        <DesktopHome
          current={current}
          cards={cards}
          stocks={stocks}
          canAdvise={canAdvise}
          canEditThresholds={canCustomize(rules)}
          onThresholds={() => setShowThresholds(true)}
          onChart={setChart}
          onSaved={notifyDataChanged}
          onError={setError}
        />
      )}

      {chart && (
        <Suspense
          fallback={
            <ModalLoading
              title={stockLabel(chart)}
              subtitle={stockLabel(chart) !== chart.ticker ? chart.ticker : undefined}
              onClose={() => setChart(null)}
            />
          }
        >
          <ChartModal key={chart.ticker} ticker={chart.ticker} name={stockLabel(chart)} card={chart} initialTab="chart" onClose={() => setChart(null)} />
        </Suspense>
      )}

      {showThresholds && (
        <Suspense fallback={null}>
          <SignalThresholdsModal
            rules={rules}
            onClose={() => setShowThresholds(false)}
            onSaved={(message) => {
              setThresholdsNote(message)
              notifyDataChanged()
            }}
          />
        </Suspense>
      )}
    </div>
  )
}
