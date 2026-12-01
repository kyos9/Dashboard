import { Link, useSearchParams } from 'react-router-dom'
import { useState } from 'react'
import { DesktopFundamentals, FundamentalsDetail } from '../components/fundamentals/DesktopFundamentals'
import { Icon } from '../components/icons/Icon'
import { NoStocksYet } from '../components/NoStocksYet'
import { useNarrow } from '../lib/narrow'
import { api } from '../api/client'
import { useAppState } from '../AppState'
import { ErrorNotice } from '../components/ErrorNotice'
import { PageSkeleton } from '../components/Skeleton'
import { useCachedLoad } from '../lib/cache'
import { num, rowLabel } from '../lib/display'
import { emptyReason, latestQuarter, metricValue, quarterLabel } from '../lib/fundamentals'
import type { FundamentalsResponse } from '../types'

/** 폰 재무 목록 한 줄 — 왼쪽 이름과 5년 평균, 오른쪽 PER */
function PhoneItem({ row, onOpen }: { row: FundamentalsResponse; onOpen: (ticker: string) => void }) {
  const per = row.metrics.find((m) => m.key === 'per')
  const mean = row.per_range?.mean ?? null
  const until = latestQuarter(row.metrics)
  return (
    <li className="pl-row" data-ticker={row.ticker}>
      <button type="button" className="pl-open" onClick={() => onOpen(row.ticker)} aria-label={`${rowLabel(row)} 재무 자세히`}>
        <span className="pl-body">
          <span className="pl-line">
            <b className="pl-name">{rowLabel(row)}</b>
            <b className="pl-value mono">PER {metricValue(per, row.currency)}</b>
          </span>
          <span className="pl-line">
            <span className="pl-sub">{until ? `${quarterLabel(until)} 분기까지` : ''}</span>
            <span className="pl-sub mono">{mean != null ? `5년 평균 ${num(mean, 1)}배` : ''}</span>
          </span>
        </span>
        <Icon name="forward" size={18} />
      </button>
    </li>
  )
}

/**
 * "재무" 화면 (디자인 5차). PC 는 왼쪽 종목 · 오른쪽 자세히(목업 04 나), 폰은 목업 16 ⑤ ⑥ — 종목 목록 한 장,
 * 누르면 그 종목 자세히(주소 ?ticker=, 뒤로가기로 목록). 재무가 없는 종목은 띄워서 따로.
 */
export function FundamentalsPage() {
  const { refreshKey } = useAppState()
  const [rows, setRows] = useState<FundamentalsResponse[] | null>(null)
  const [error, setError] = useState<unknown>(null)

  // 탭을 옮겨 와도 들고 있던 값을 먼저 그린다 (ROADMAP 8-1)
  useCachedLoad('page:fundamentals', api.listFundamentals, setRows, setError, [refreshKey])

  const narrow = useNarrow()
  const [params, setParams] = useSearchParams()
  const ticker = params.get('ticker')
  const shown = (rows ?? []).filter((r) => r.metrics.length > 0)
  const hidden = (rows ?? []).filter((r) => r.metrics.length === 0)
  const picked = narrow && ticker ? (rows ?? []).find((r) => r.ticker === ticker) ?? null : null

  return (
    <>
      <div className="page-head">
        <div>
          {picked ? (
            <div className="sub-head">
              <Link to="/fundamentals" className="sub-back" aria-label="재무 목록으로">
                <Icon name="back" size={22} />
              </Link>
              {/* 종목 이름은 아래 자세히의 제목에 있다 — 여기는 돌아갈 곳 이름 */}
              <h2>재무</h2>
            </div>
          ) : (
            <h2>재무</h2>
          )}
          {narrow && !picked && <p className="hint">공시된 숫자로 계산합니다. 종목을 누르면 자세히 봅니다.</p>}
        </div>
      </div>

      <ErrorNotice error={error} onDismiss={() => setError(null)} />

      {rows === null ? (
        !error && <PageSkeleton blocks={0} rows={5} />
      ) : rows.length === 0 ? (
        <NoStocksYet title="담은 종목이 없습니다" shows="재무가" />
      ) : !narrow ? (
        // PC (디자인 5차 목업 04 나 · 04c): 왼쪽 종목, 오른쪽 자세히 — 팝업 없이 화면에 바로
        <DesktopFundamentals
          rows={rows}
          selected={ticker}
          onSelect={(t) => setParams({ ticker: t }, { replace: true })}
        />
      ) : picked ? (
        <FundamentalsDetail row={picked} />
      ) : (
        <>
          {shown.length > 0 ? (
            <ul className="phone-list phone-card-list" aria-label="종목">
              {shown.map((row) => (
                <PhoneItem key={row.ticker} row={row} onOpen={(t) => setParams({ ticker: t })} />
              ))}
            </ul>
          ) : (
            <p className="hint">아직 재무가 있는 종목이 없습니다.</p>
          )}
          {hidden.length > 0 && (
            <>
              <h3 className="fd-group-title" id="fd-off">
                재무가 없는 종목
              </h3>
              <ul className="phone-list phone-card-list" aria-labelledby="fd-off">
                {hidden.map((row) => (
                  <li key={row.ticker} className="pl-row" data-ticker={row.ticker}>
                    <span className="pl-open">
                      <span className="pl-body">
                        <b className="pl-name">{rowLabel(row)}</b>
                        <span className="pl-sub">{emptyReason(row)}</span>
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </>
  )
}
