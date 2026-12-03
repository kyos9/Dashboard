import { render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { HistoryResponse, MacroHistory } from '../types'
import { MacroChart } from './MacroChart'
import { PriceChart } from './PriceChart'

/**
 * 지운 차트에는 그리기를 부르지 않는다.
 *
 * 지운 차트에 setData · applyOptions · fitContent 같은 그리기를 부르면 라이브러리가 다음 프레임에 그리기를 예약하고,
 * 이미 지운 캔버스를 만지다 "Object is disposed" 로 넘어진다(폰 종목 안, 느린 기기에서 탭을 바꿀 때 실제로 났다).
 * 차트를 다시 만드는 렌더(높이 · 칸 · 테마가 바뀜)와 새 데이터가 한 렌더에 겹치면, 데이터 effect 는 아직 옛 차트를 들고 있다.
 */

type Fake = { removed: boolean; drewAfterRemove: string[]; data: unknown[] }
const charts: Fake[] = []

vi.mock('lightweight-charts', () => {
  const make = () => {
    const me: Fake = { removed: false, drewAfterRemove: [], data: [] }
    charts.push(me)
    const draw =
      (name: string, keep = false) =>
      (arg?: unknown) => {
        if (me.removed) me.drewAfterRemove.push(name)
        if (keep) me.data.push(arg)
      }
    const scale = {
      fitContent: draw('fitContent'),
      width: () => 300,
      height: () => 30,
      coordinateToLogical: () => 0,
      getVisibleLogicalRange: () => ({ from: 0, to: 10 }),
      setVisibleLogicalRange: draw('setVisibleLogicalRange'),
      subscribeVisibleLogicalRangeChange: () => {},
      unsubscribeVisibleLogicalRangeChange: () => {},
    }
    return {
      addSeries: () => ({ setData: draw('setData', true) }),
      applyOptions: draw('applyOptions'),
      remove: () => {
        me.removed = true
      },
      subscribeCrosshairMove: () => {},
      unsubscribeCrosshairMove: () => {},
      setCrosshairPosition: draw('setCrosshairPosition'),
      clearCrosshairPosition: draw('clearCrosshairPosition'),
      timeScale: () => scale,
    }
  }
  return {
    createChart: make,
    createSeriesMarkers: (series: { setData: unknown }) => {
      void series
      const owner = charts[charts.length - 1]
      return {
        setMarkers: () => {
          if (owner.removed) owner.drewAfterRemove.push('setMarkers')
        },
      }
    },
    LineSeries: 'Line',
    LineStyle: { Dashed: 2 },
    PriceScaleMode: { Normal: 0 },
  }
})

beforeEach(() => {
  charts.length = 0
})

const price = (close: number): HistoryResponse => ({
  ticker: 'AAPL',
  prices: [
    { date: '2026-11-30', close },
    { date: '2026-12-01', close: close + 1 },
  ],
  markers: [],
  coverage: { first_date: '2026-11-30', last_date: '2026-12-01', rows: 2 },
})

const macro = (value: number): MacroHistory => ({
  code: 'VIX',
  name: 'VIX',
  unit: '',
  transform: 'level',
  transform_label: null,
  points: [{ as_of: '2026-12-01', value }],
})

describe('지운 차트에 그리지 않는다', () => {
  it('종목 차트 — 다시 만드는 렌더와 새 데이터가 겹쳐도 옛 차트에는 그리지 않고, 새 차트가 새 데이터를 받는다', () => {
    const { rerender } = render(<PriceChart history={price(100)} height={200} />)
    rerender(<PriceChart history={price(200)} height={300} />)

    expect(charts).toHaveLength(2)
    expect(charts[0].removed).toBe(true)
    expect(charts[0].drewAfterRemove).toEqual([])
    expect(JSON.stringify(charts[1].data.at(-1))).toContain('200')
  })

  it('매크로 차트도 같다', () => {
    const { rerender } = render(<MacroChart history={macro(15)} height={200} />)
    rerender(<MacroChart history={macro(25)} height={300} />)

    expect(charts).toHaveLength(2)
    expect(charts[0].removed).toBe(true)
    expect(charts[0].drewAfterRemove).toEqual([])
    expect(JSON.stringify(charts[1].data)).toContain('25')
  })
})
