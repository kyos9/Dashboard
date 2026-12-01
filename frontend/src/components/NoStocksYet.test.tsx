import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { NoStocksYet } from './NoStocksYet'

describe('종목 0개 빈 화면 (리밸런싱 · 재무)', () => {
  it('"홈으로"는 홈으로 — 종목 탭이 없어져 홈의 종목 추가에서 담는다 (디자인 5차 ④)', async () => {
    render(
      <MemoryRouter initialEntries={['/rebalance']}>
        <Routes>
          <Route path="/rebalance" element={<NoStocksYet title="리밸런싱할 종목이 없습니다" shows="목표 비중과 지금 비중이" />} />
          <Route path="/" element={<p>홈 화면</p>} />
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: '리밸런싱할 종목이 없습니다' })).toBeInTheDocument()
    expect(screen.getByText('홈의 종목 추가에서 종목을 담으면 여기에 목표 비중과 지금 비중이 보입니다.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('link', { name: '홈으로' }))
    expect(await screen.findByText('홈 화면')).toBeInTheDocument()
  })
})
