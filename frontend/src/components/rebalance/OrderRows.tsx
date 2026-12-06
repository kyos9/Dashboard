import { useState, type ReactNode } from 'react'
import { Icon } from '../icons/Icon'
import { SignalShape } from '../SignalShape'
import { NumUnit } from '../ui/NumUnit'

/** 한 주문 줄에 보일 것 — 계산은 리밸런싱 화면(buildOrderPlan)이 하고 여기는 그리기만 한다 */
export interface OrderRowItem {
  ticker: string
  label: string
  action: 'buy' | 'sell' | 'hold'
  /** "−1,638주" · "+621주" · 시세가 없으면 금액 */
  shares: string
  /** "−138,800,237원" (가리기면 •••) */
  money: string
  /** "33.2% → 6%" */
  weights: string
  /** 비중이 밴드 밖(비중조절 신호) — 비중 색 점 + 글자 */
  weightSignal: boolean
  /** 그 글자 — "비중 초과" · "비중 미달" (홈 · 종목 안과 같은 말) */
  weightLabel?: string
  /** 읽기 프로그램용 한 줄 — 글씨 "사기·팔기"를 화면에서 뺐으니 여기서는 말로 ("AAPL 16주 팔기") */
  spoken: string
}

/**
 * 주문 한 줄 (디자인 4차 목업 12c) — 왼쪽 띠 색 · 부호 주수로 사고팖을 보인다. "사기 · 팔기" 글씨는 쓰지 않는다
 * (주인: "사기 팔기를 글씨로 쓰니까 별로다" · "1번에 3번 띠를 넣어줘"). 누르면 자세히 + 거래 입력 시트.
 */
export function OrderRowButton({ item, onOpen }: { item: OrderRowItem; onOpen: (ticker: string) => void }) {
  return (
    <li>
      <button
        type="button"
        className={`order-row is-${item.action}`}
        onClick={() => onOpen(item.ticker)}
        aria-label={`${item.spoken} — 자세히`}
        data-ticker={item.ticker}
      >
        <span className="order-row-name">
          <span className="order-row-title">
            <span className="order-row-label">{item.label}</span>
          </span>
          {/* 디자인 6차: 글자 없는 ◆ 대신 다른 화면과 같은 색 점 + "비중 초과 / 미달" (사용자 확인 묶음 1) */}
          <span className="order-row-sub">
            {item.weightSignal && (
              <span className="order-row-flag">
                <SignalShape kind="rebalance" size={8} />
                {item.weightLabel ?? '비중 밴드 밖'}
              </span>
            )}
            <span className="mono">{item.weights}</span>
          </span>
        </span>
        {/* 디자인 6차 보완 4(주인: "폰에도 주식수 말고 금액을 색으로 강조") — 위에 금액(카드 숫자 · 색), 아래에 부호 주 수.
            목업 23 ⑥ 다(RC)와 같은 위계. "매도 / 매수" 글씨는 붙이지 않는다(4차 주인 말). 유지 줄은 "—" 하나 그대로 */}
        <span className="order-row-act">
          {item.action === 'hold' ? (
            <b className="mono">{item.shares}</b>
          ) : (
            <>
              <b className="mono">
                <NumUnit text={item.money} />
              </b>
              <span className="mono">{item.shares}</span>
            </>
          )}
        </span>
        <Icon name="forward" size={18} className="order-row-go" />
      </button>
    </li>
  )
}

/** 줄일 종목 · 늘릴 종목 — 둥근 카드 묶음 하나 */
export function OrderGroup({
  title,
  total,
  tone,
  items,
  limit,
  onOpen,
  children,
}: {
  title: string
  total?: string
  tone: 'buy' | 'sell' | 'hold'
  items: OrderRowItem[]
  /** 처음에 보일 줄 수 — 나머지는 "n종목 더 보기" (목업 12d A, 주인: "너무 길게 나온다") */
  limit?: number
  onOpen: (ticker: string) => void
  children?: ReactNode
}) {
  const [all, setAll] = useState(false)
  if (items.length === 0) return null
  const folded = limit !== undefined && items.length > limit
  const shown = folded && !all ? items.slice(0, limit) : items
  return (
    <section className="order-group" aria-label={title}>
      <div className="order-group-head">
        <h4>{title}</h4>
        {total && <span className={`mono tone-${tone}`}>{total}</span>}
      </div>
      <div className="order-card">
        <ul className="order-list">
          {shown.map((item) => (
            <OrderRowButton key={item.ticker} item={item} onOpen={onOpen} />
          ))}
        </ul>
        {folded && (
          <button type="button" className="order-more" aria-expanded={all} onClick={() => setAll((a) => !a)}>
            {all ? '접기' : `${items.length - limit!}종목 더 보기`}
            <Icon name="forward" size={16} className={`order-more-go${all ? ' open' : ''}`} />
          </button>
        )}
      </div>
      {children}
    </section>
  )
}

