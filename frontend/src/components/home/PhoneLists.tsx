import { useState } from 'react'
import { Icon } from '../icons/Icon'
import { SignalShape, type ShapeKind } from '../SignalShape'
import { amount, currencyMeta, num, price, qty, rowLabel, signed, signedAmount, stockLabel } from '../../lib/display'
import { pnlIn, signalsOf, tone, type PnlCurrency, type PortfolioItem, type SignalKind } from '../../lib/portfolio'
import { cardConditions } from '../../lib/signalRules'
import type { Currency, FxInfo } from '../../types'

/**
 * 폰 홈 목록 (디자인 5차 목업 16b 다 — 주인 고름). 카드 상자 대신 테두리 없는 두 줄 + 흐린 셋째 줄.
 * 왼쪽 이름과 수량, 오른쪽 평가금액과 손익(수익률), 셋째 줄 신호와 "비중 34.7%, 목표 6%".
 * 줄을 누르면 종목 안(/stocks/:ticker). 종목 수정 중에는 고르기 칸과 ▲ ▼ 로 순서.
 */

function labelOf(item: PortfolioItem): string {
  return item.card ? stockLabel(item.card) : rowLabel(item.row)
}

/** 사람이 적은 비중 그대로 — 6 은 6, 2.5 는 2.5 */
function pctText(value: number): string {
  return String(Number(value.toFixed(2)))
}

// 디자인 6차 사용자 확인: "비중" 하나로 줄이면 옆 "비중 55.6%" 의 이름표로도 읽히고 많다 · 적다를 숫자로 비교해야 알았다 —
// PC 표 · 종목 안과 같은 "비중 초과 / 비중 미달"
const MARK_TEXT: Record<SignalKind, string> = { buy: '매수', sell: '매도', over: '비중 초과', under: '비중 미달' }
type Group = 'buy' | 'sell' | 'weight'
const MARK_SHAPE: Record<SignalKind, Group> = { buy: 'buy', sell: 'sell', over: 'weight', under: 'weight' }
const SHAPE: Record<Group, ShapeKind> = { buy: 'buy', sell: 'sell', weight: 'rebalance' }

function Marks({ item }: { item: PortfolioItem }) {
  const signals = signalsOf(item)
  if (signals.length === 0) return null
  // 비중 초과 · 미달은 한 종목에 하나뿐이다 (목업 16b)
  return (
    <span className="pl-marks">
      {signals.map((s) => (
        <span key={s.kind} className={`pl-mark ${MARK_SHAPE[s.kind]}`} title={s.label}>
          <SignalShape kind={SHAPE[MARK_SHAPE[s.kind]]} size={8} />
          {MARK_TEXT[s.kind]}
        </span>
      ))}
    </span>
  )
}

export interface EditControls {
  editing: boolean
  picked: Set<string>
  onPick: (ticker: string) => void
  /** 한 칸 위(-1) · 아래(1) */
  onMove: (ticker: string, dir: -1 | 1) => void
}

function Row({
  item,
  index,
  count,
  edit,
  onOpen,
  children,
}: {
  item: PortfolioItem
  index: number
  count: number
  edit: EditControls
  onOpen: (item: PortfolioItem) => void
  children: React.ReactNode
}) {
  const t = item.row.ticker
  const label = labelOf(item)
  if (edit.editing) {
    const on = edit.picked.has(t)
    return (
      <li className={`pl-row editing${on ? ' picked' : ''}`} data-ticker={t}>
        <label className="pl-pick">
          <input type="checkbox" checked={on} onChange={() => edit.onPick(t)} aria-label={`${label} 고르기`} />
          <span className="pl-body">{children}</span>
        </label>
        <span className="pl-move">
          <button type="button" className="icon-only" aria-label={`${label} 위로`} disabled={index === 0} onClick={() => edit.onMove(t, -1)}>
            <Icon name="back" size={16} className="rot-up" />
          </button>
          <button type="button" className="icon-only" aria-label={`${label} 아래로`} disabled={index === count - 1} onClick={() => edit.onMove(t, 1)}>
            <Icon name="back" size={16} className="rot-down" />
          </button>
        </span>
      </li>
    )
  }
  return (
    <li className="pl-row" data-ticker={t}>
      <button type="button" className="pl-open" onClick={() => onOpen(item)} aria-label={`${label} 종목 안으로`}>
        <span className="pl-body">{children}</span>
      </button>
    </li>
  )
}

export function HeldList({
  items,
  base,
  pnlCurrency,
  fx,
  edit,
  onOpen,
}: {
  items: PortfolioItem[]
  base: Currency
  pnlCurrency: PnlCurrency
  fx: FxInfo
  edit: EditControls
  onOpen: (item: PortfolioItem) => void
}) {
  return (
    <ul className="phone-list" aria-label="보유 종목">
      {items.map((item, i) => {
        const row = item.row
        const pnl = pnlIn(row, pnlCurrency, fx)
        const ret = row.shown_return_pct ?? row.return_pct
        return (
          <Row key={row.ticker} item={item} index={i} count={items.length} edit={edit} onOpen={onOpen}>
            <span className="pl-line">
              <b className="pl-name">{labelOf(item)}</b>
              <b className="pl-value mono">{amount(row.current_value_base, base)}</b>
            </span>
            <span className="pl-line">
              <span className="pl-sub mono">{qty(row.quantity)}주</span>
              <span className={`pl-pnl mono ${tone(pnl.value, currencyMeta(pnl.currency).amountDigits)}`}>
                {row.avg_cost === null ? (
                  <span className="faint">평단가 없음</span>
                ) : (
                  <>
                    {signedAmount(pnl.value, pnl.currency)}({signed(ret, 1, '%')})
                  </>
                )}
              </span>
            </span>
            <span className="pl-line pl-third">
              <Marks item={item} />
              <span className="pl-weight mono">
                현재 {num(row.actual_weight_pct, 1)}%, 목표 {pctText(row.target_weight_pct)}%
              </span>
            </span>
          </Row>
        )
      })}
    </ul>
  )
}

export function WatchList({ items, edit, onOpen }: { items: PortfolioItem[]; edit: EditControls; onOpen: (item: PortfolioItem) => void }) {
  return (
    <ul className="phone-list" aria-label="관심 종목">
      {items.map((item, i) => {
        const row = item.row
        const conds = item.card ? Object.values(cardConditions(item.card)) : []
        const met = conds.filter((v) => v === true).length
        return (
          <Row key={row.ticker} item={item} index={i} count={items.length} edit={edit} onOpen={onOpen}>
            <span className="pl-line">
              <b className="pl-name">{labelOf(item)}</b>
              <b className="pl-value mono">{price(row.last_close, row.currency)}</b>
            </span>
            <span className="pl-line">
              <span className="pl-sub">{conds.length > 0 ? `매수 조건 ${met}/${conds.length}` : '지표 없음'}</span>
              <span className={`pl-pnl mono ${tone(row.change_pct ?? null, 2)}`}>{signed(row.change_pct ?? null, 2, '%')}</span>
            </span>
            {signalsOf(item).length > 0 && (
              <span className="pl-line pl-third">
                <Marks item={item} />
              </span>
            )}
          </Row>
        )
      })}
    </ul>
  )
}

type SigFilter = 'all' | 'buy' | 'sell' | 'weight'

/** 폰 시그널 탭 — 매수 · 매도 · 비중조절 숫자 칸(누르면 그것만), 아래 신호 뜬 종목. 누르면 종목 안 */
export function SignalList({ items, onOpen }: { items: PortfolioItem[]; onOpen: (item: PortfolioItem) => void }) {
  const [filter, setFilter] = useState<SigFilter>('all')
  if (items.length === 0) {
    return (
      <div className="empty-state compact">
        <p>오늘은 신호가 뜬 종목이 없습니다. 매수, 매도, 비중조절 모두 조용합니다.</p>
      </div>
    )
  }
  const has = (item: PortfolioItem, f: SigFilter) =>
    f === 'all' || signalsOf(item).some((s) => MARK_SHAPE[s.kind] === f)
  const count = (f: SigFilter) => items.filter((i) => has(i, f)).length
  const shown = items.filter((i) => has(i, filter))
  const chips: { key: SigFilter; label: string }[] = [
    { key: 'buy', label: '매수' },
    { key: 'sell', label: '매도' },
    { key: 'weight', label: '비중조절' },
  ]
  return (
    <>
      <div className="pl-chips" role="group" aria-label="신호 거르기">
        {chips.map((c) => (
          <button
            key={c.key}
            type="button"
            className={`pl-chip ${c.key}${filter === c.key ? ' active' : ''}`}
            aria-pressed={filter === c.key}
            onClick={() => setFilter(filter === c.key ? 'all' : c.key)}
          >
            <b className="mono">{count(c.key)}</b>
            <span>
              <SignalShape kind={SHAPE[c.key as Group]} size={8} /> {c.label}
            </span>
          </button>
        ))}
      </div>
      <ul className="phone-list" aria-label="신호가 뜬 종목">
        {shown.map((item) => (
          <li key={item.row.ticker} className="pl-row" data-ticker={item.row.ticker}>
            <button type="button" className="pl-open" onClick={() => onOpen(item)} aria-label={`${labelOf(item)} 종목 안으로`}>
              <span className="pl-body">
                <span className="pl-line">
                  <b className="pl-name">{labelOf(item)}</b>
                  <b className="pl-value mono">{price(item.row.last_close, item.row.currency)}</b>
                </span>
                <span className="pl-line">
                  <Marks item={item} />
                  <span className={`pl-pnl mono ${tone(item.row.change_pct ?? null, 2)}`}>{signed(item.row.change_pct ?? null, 2, '%')}</span>
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
