import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { OrderRowButton, type OrderRowItem } from './OrderRows'

const item = (over: Partial<OrderRowItem> = {}): OrderRowItem => ({
  ticker: 'AAPL',
  label: 'AAPL',
  action: 'sell',
  shares: '−16주',
  money: '−34,561,697원',
  weights: '현재 11.4%, 목표 5%',
  weightSignal: false,
  spoken: 'AAPL 16주 팔기',
  ...over,
})

describe('주문 줄의 비중 신호 (디자인 6차 사용자 확인 묶음 1)', () => {
  it('글자 없는 ◆ 대신 비중 색 점 + "비중 초과" — 다른 화면과 같은 말', () => {
    const { container } = render(<OrderRowButton item={item({ weightSignal: true, weightLabel: '비중 초과' })} onOpen={vi.fn()} />)
    expect(screen.getByText('비중 초과')).toHaveClass('order-row-flag')
    expect(container.querySelector('.order-row-flag .signal-shape.rebalance')).not.toBeNull()
    expect(container.textContent).not.toContain('◆')
    expect(container.querySelector('.weight-dot')).toBeNull()
  })

  it('비중 신호가 없으면 점도 글자도 없다', () => {
    const { container } = render(<OrderRowButton item={item()} onOpen={vi.fn()} />)
    expect(container.querySelector('.order-row-flag')).toBeNull()
    expect(container.textContent).toContain('현재 11.4%, 목표 5%')
  })
})
