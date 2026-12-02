import { useEffect, useState } from 'react'
import {
  createChart,
  LineSeries,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type Time,
} from 'lightweight-charts'
import { chartDate, chartTick } from '../lib/chartFormat'
import type { MacroHistory } from '../types'
import { orUndefined, readChartPalette, useChartThemeKey } from './chartTheme'

/**
 * 매크로 지표 차트.
 *
 * **시세 차트(`PriceChart`)를 그대로 쓸 수 없다.** 그쪽은 세로축이 로그 스케일인데,
 * 로그는 0 이하를 그리지 못한다. 여기 오는 값 중에는 음수가 되는 것이 있다 —
 * 장단기 금리차가 마이너스가 되는 것(장단기 역전)이 이 화면에서 가장 볼 만한 장면이고,
 * 물가 전년비도 2015년과 2020년에 실제로 음수였다. 로그로 두면 하필 그 구간이 사라진다.
 *
 * 그래서 선형 스케일로 가고, 대신 **0선을 그린다.** 금리 4%가 3.9%가 되는 것과 물가가
 * +0.1%에서 −0.1%가 되는 것은 눈금상 같은 한 칸이지만 뜻이 전혀 다르다.
 */
/**
 * 0선을 그릴 것인가 — **음수가 한 번이라도 나오면** 그린다.
 *
 * 항상 그리면 금리 4% 짜리 차트에 0선을 넣으려고 세로축이 0까지 늘어나, 정작 보고 싶은
 * 4.0~4.2의 움직임이 납작해진다. 반대로 음수가 나오는 차트에서는 0이 그 차트의 전부다 —
 * 금리차가 −0.2인지 +0.2인지가 장단기 역전 여부이고, 물가 전년비의 부호는 디플레이션
 * 여부다. 구간 전체가 음수여도 그린다: "얼마나 아래인가"를 보려면 기준선이 있어야 한다.
 */
export function needsZeroLine(points: { value: number }[]): boolean {
  return points.some((p) => p.value < 0)
}

interface Props {
  history: MacroHistory | null
  height?: number
  /** 확대 · 축소 · 처음대로 단추 (PC 매크로, 주인 요청). 휠 · 끌기는 원래 된다 */
  zoomControls?: boolean
}

export function MacroChart({ history, height = 340, zoomControls = false }: Props) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  const [handles, setHandles] = useState<{
    chart: IChartApi
    series: ISeriesApi<'Line'>
    zero: ISeriesApi<'Line'>
    /** 차트를 지웠나 — 지운 차트에 그리기를 부르면 다음 프레임에 "Object is disposed" 로 넘어진다 (PriceChart 와 같다) */
    dead: boolean
  } | null>(null)
  const themeKey = useChartThemeKey()

  // 콜백 ref + state로 받는다. 모달로 띄우면 컨테이너가 나중에 나타나는데, useRef는
  // 채워져도 다시 렌더되지 않아 차트를 만드는 effect가 영영 안 돈다 (PriceChart와 같다).
  useEffect(() => {
    if (!container) return
    const colors = readChartPalette()
    const chart = createChart(container, {
      height,
      layout: {
        textColor: orUndefined(colors.text),
        background: { color: orUndefined(colors.bg) },
        fontFamily: orUndefined(colors.font),
        attributionLogo: false,
      },
      // 브라우저 언어 태그가 이상해도("en-US@posix") 넘어지지 않게 — PriceChart 와 같다
      localization: { locale: 'ko-KR', timeFormatter: chartDate },
      grid: { vertLines: { color: orUndefined(colors.grid) }, horzLines: { color: orUndefined(colors.grid) } },
      rightPriceScale: { borderColor: orUndefined(colors.grid) },
      timeScale: { borderColor: orUndefined(colors.grid), tickMarkFormatter: chartTick },
      crosshair: {
        vertLine: { labelBackgroundColor: orUndefined(colors.line) },
        horzLine: { labelBackgroundColor: orUndefined(colors.line) },
      },
    })
    const series = chart.addSeries(LineSeries, { color: orUndefined(colors.line), lineWidth: 2 })
    const zero = chart.addSeries(LineSeries, {
      color: orUndefined(colors.zero),
      lineWidth: 1,
      lineStyle: LineStyle.Dashed,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
    })
    const made = { chart, series, zero, dead: false }
    setHandles(made)

    const observer = new ResizeObserver(() => chart.applyOptions({ width: container.clientWidth }))
    observer.observe(container)
    chart.applyOptions({ width: container.clientWidth })

    return () => {
      observer.disconnect()
      made.dead = true
      chart.remove()
      setHandles(null)
    }
  }, [container, themeKey, height])

  useEffect(() => {
    if (!handles || handles.dead) return
    const points = history?.points ?? []
    handles.series.setData(points.map((p) => ({ time: p.as_of as Time, value: p.value })))
    handles.zero.setData(
      needsZeroLine(points) ? points.map((p) => ({ time: p.as_of as Time, value: 0 })) : [],
    )
    handles.chart.timeScale().fitContent()
  }, [handles, history])

  /** 보이는 구간을 가운데 기준으로 factor 배 — 1 보다 작으면 확대 */
  const zoom = (factor: number) => {
    if (!handles || handles.dead) return
    const ts = handles.chart.timeScale()
    const range = ts?.getVisibleLogicalRange()
    if (!ts || !range) return
    const center = (range.from + range.to) / 2
    const half = Math.max(5, ((range.to - range.from) / 2) * factor)
    ts.setVisibleLogicalRange({ from: center - half, to: center + half })
  }

  return (
    <div className="chart-shell">
      {zoomControls && (
        <div className="chart-zoom" role="group" aria-label="차트 확대 축소">
          <button type="button" className="icon-btn" onClick={() => zoom(0.6)} aria-label="확대" title="확대 (휠로도 됩니다)">
            +
          </button>
          <button type="button" className="icon-btn" onClick={() => zoom(1 / 0.6)} aria-label="축소" title="축소">
            −
          </button>
          <button type="button" className="icon-btn" onClick={() => {
              if (handles && !handles.dead) handles.chart.timeScale().fitContent()
            }} aria-label="처음대로" title="처음대로">
            ↺
          </button>
        </div>
      )}
      <div ref={setContainer} style={{ width: '100%' }} />
    </div>
  )
}
