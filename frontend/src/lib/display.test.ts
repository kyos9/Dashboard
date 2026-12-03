import { describe, expect, it } from 'vitest'
import type { DashboardCard, KneeConditions } from '../types'
import {
  amount,
  avgPrice,
  conditionTitle,
  savedStocksText,
  CATEGORY_UNSET,
  categoryOf,
  daysFrom,
  num,
  price,
  providerLabel,
  readAdx,
  readDi,
  readDisparity,
  readMa200,
  readVolume,
  relativeDay,
  reviewCountdown,
  rowLabel,
  signed,
  signedAmount,
  stockLabel,
  reasonBadge,
  trafficLight,
} from './display'

describe('통화 표기', () => {
  it('원화는 소수점 없이, 달러는 센트까지', () => {
    expect(price(79600, 'KRW')).toBe('79,600원')
    expect(price(458.923, 'USD')).toBe('$458.92')
  })

  it('원화 가격을 반올림해 정수로 보여준다', () => {
    expect(price(79600.7, 'KRW')).toBe('79,601원')
  })

  it('값이 없으면 대시', () => {
    expect(price(null, 'KRW')).toBe('—')
    expect(amount(undefined, 'USD')).toBe('—')
    expect(signedAmount(NaN, 'USD')).toBe('—')
  })

  it('금액에 통화 기호를 붙여 어느 돈인지 분명히 한다', () => {
    expect(amount(1_300_000, 'KRW')).toBe('1,300,000원')
    expect(amount(9003.96, 'USD')).toBe('$9,003.96')
  })

  it('부호 있는 금액은 방향을 앞에 세운다', () => {
    expect(signedAmount(5201.68, 'USD')).toBe('+$5,201.68')
    expect(signedAmount(-5201.68, 'USD')).toBe('−$5,201.68')
    expect(signedAmount(0, 'KRW')).toBe('0원')
  })

  it('엔은 소수점 없이 적는다 (1주 2,850엔)', () => {
    expect(price(2850, 'JPY')).toBe('2,850엔')
  })

  it('알 수 없는 통화는 달러 표기로 처리한다 (화면이 깨지지 않게)', () => {
    // @ts-expect-error 백엔드가 아직 모르는 통화를 보내는 상황을 가정
    expect(price(100, 'EUR')).toBe('$100.00')
  })
})

describe('종목 이름', () => {
  it('미국주식은 티커를 쓴다 (티커가 곧 이름이다)', () => {
    expect(stockLabel({ ticker: 'VOO', name: 'Vanguard S&P 500 ETF', market: 'US' })).toBe('VOO')
  })

  it('한국·일본주식은 종목명을 쓴다 — 코드만 봐선 무슨 회사인지 모른다', () => {
    expect(stockLabel({ ticker: '005930.KS', name: '삼성전자', market: 'KR' })).toBe('삼성전자')
    expect(stockLabel({ ticker: '7203.T', name: '도요타자동차', market: 'JP' })).toBe('도요타자동차')
  })

  it('이름이 비어 있으면 티커로 떨어진다', () => {
    expect(stockLabel({ ticker: '7203.T', name: '', market: 'JP' })).toBe('7203.T')
  })
})

describe('통화 표 자리 (디자인 6차 5b, 주인 Q1 나 · Q3 가)', () => {
  it('원 · 엔은 숫자 뒤 글자, 달러는 숫자 앞 기호 — 빼기는 맨 앞', () => {
    expect(amount(536_056_032, 'KRW')).toBe('536,056,032원')
    expect(amount(2850, 'JPY')).toBe('2,850엔')
    expect(amount(458.92, 'USD')).toBe('$458.92')
    expect(signedAmount(-5000, 'KRW')).toBe('−5,000원')
    expect(signedAmount(-12.5, 'USD')).toBe('−$12.50')
    expect(signedAmount(700_000, 'KRW')).toBe('+700,000원')
  })
})

describe('숫자 표기', () => {
  it('소수 자릿수를 맞춘다', () => {
    expect(num(85.5312, 1)).toBe('85.5')
    expect(num(null)).toBe('—')
  })

  it('부호와 단위를 붙인다 — 빼기는 하이픈이 아니라 − (디자인 6차 5a)', () => {
    expect(signed(4.2, 2, '%')).toBe('+4.20%')
    expect(signed(-4.2, 2, '%')).toBe('−4.20%')
  })

  it('빼기 글자는 − 하나 — num 도 하이픈을 쓰지 않는다 (디자인 6차 5a)', () => {
    expect(num(-1234.5, 1)).toBe('−1,234.5')
    expect(readDi(20, 21.2).note).toBe('약세 우위 −1.2')
    expect(readDi(21.2, 20).note).toBe('강세 우위 +1.2')
    expect(readDi(20.04, 20).note).toBe('강세 우위 0.0')
  })

  it('보이는 자릿수로 0 이면 부호를 붙이지 않는다 — "−0.00%" 는 내렸다로 읽힌다 (디자인 6차 5a)', () => {
    expect(signed(-0.004, 2, '%')).toBe('0.00%')
    expect(signed(0.004, 2, '%')).toBe('0.00%')
    expect(signed(0, 1, '%')).toBe('0.0%')
    expect(signed(-0.006, 2, '%')).toBe('−0.01%')
    expect(num(-0.001, 2)).toBe('0.00')
    expect(signedAmount(-0.4, 'KRW')).toBe('0원')
    expect(signedAmount(0.004, 'USD')).toBe('$0.00')
    expect(signedAmount(-1, 'KRW')).toBe('−1원')
    expect(signedAmount(2.5, 'USD')).toBe('+$2.50')
    expect(amount(-5000, 'KRW')).toBe('−5,000원')
    expect(amount(-0.4, 'KRW')).toBe('0원')
  })
})

describe('지표 해석', () => {
  it('이격도: MA20 위면 강세(초록), 아래면 약세(빨강)', () => {
    expect(readDisparity(3).tone).toBe('up')
    expect(readDisparity(-3).tone).toBe('down')
    expect(readDisparity(null).tone).toBe('grey')
  })

  it('ADX 20 이하는 추세 없음 — 무릎매수 조건 경계와 맞아야 한다', () => {
    expect(readAdx(19.9).note).toBe('추세 없음')
    expect(readAdx(21).note).not.toBe('추세 없음')
  })

  it('DI는 우열로 방향을 말한다', () => {
    expect(readDi(30, 20).tone).toBe('up')
    expect(readDi(20, 30).tone).toBe('down')
    expect(readDi(20, 20).tone).toBe('grey')
  })

  it('거래량비 1.1 초과가 무릎매수 대체조건', () => {
    expect(readVolume(1.2).note).toBe('거래량 증가')
    expect(readVolume(1.0).note).toBe('거래량 보통')
  })

  it('200일선 이탈 여부와 거리(%)를 함께 준다', () => {
    const above = readMa200(110, 100)
    expect(above.tone).toBe('up')
    expect(above.pct).toBeCloseTo(10)

    const below = readMa200(90, 100)
    expect(below.tone).toBe('down')
    expect(below.pct).toBeCloseTo(-10)

    expect(readMa200(100, 0).pct).toBeNull() // 0으로 나누지 않는다
  })
})

describe('종합 신호등', () => {
  const card = (overrides: Partial<DashboardCard>): DashboardCard =>
    ({
      ticker: 'VOO',
      name: null,
      category: null,
      market: 'US',
      currency: 'USD',
      data_stale: false,
      price_source: 'yahoo',
      indicators: {} as DashboardCard['indicators'],
      knee_buy_v2: false,
      knee_conditions: {} as KneeConditions,
      shoulder_sell_ref: false,
      last_buy_signal_date: null,
      rebalance_signal: { active: false, reasons: [] },
      ...overrides,
    }) as DashboardCard

  it('시세가 오래되면 판정하지 않는다', () => {
    expect(trafficLight(card({ data_stale: true, knee_buy_v2: true })).state).toBe('stale')
  })

  it('무릎매수가 어깨매도보다 우선한다 (실행 가능한 쪽)', () => {
    expect(trafficLight(card({ knee_buy_v2: true, shoulder_sell_ref: true })).state).toBe('buy')
  })

  it('어깨매도만 뜨면 과열 주의', () => {
    expect(trafficLight(card({ shoulder_sell_ref: true })).state).toBe('hot')
  })

  it('아무 조건도 없으면 관망', () => {
    expect(trafficLight(card({})).state).toBe('watch')
  })

  it('신호등 이름은 한 단어, 풀이는 설명에', () => {
    expect(trafficLight(card({ knee_buy_v2: true }))).toMatchObject({ label: '매수', desc: expect.stringMatching(/^매수 시그널: /) })
    expect(trafficLight(card({ shoulder_sell_ref: true }))).toMatchObject({ label: '매도', desc: expect.stringMatching(/^매도 시그널\(참고\): /) })
    expect(trafficLight(card({ data_stale: true })).label).toBe('갱신 필요')
  })
})

describe('신호 칸의 짧은 이름 (8-4)', () => {
  it('서버의 사유 글을 할 일로 줄인다 — 모르는 사유는 그대로', () => {
    expect(reasonBadge('밴드 미달(매수 검토)')).toEqual({ label: '비중 미달', desc: expect.stringMatching(/^비중 미달: /), rebalance: true })
    expect(reasonBadge('밴드 초과(매도 검토)')).toEqual({ label: '비중 초과', desc: expect.stringMatching(/^비중 초과: /), rebalance: true })
    expect(reasonBadge('정기 리뷰 도래')).toEqual({ label: '정기 리뷰', desc: expect.stringMatching(/^정기 리뷰: /), rebalance: false })
    expect(reasonBadge('새 사유')).toEqual({ label: '새 사유', desc: '새 사유', rebalance: false })
  })
})

describe('구분(카테고리)', () => {
  it('비어 있으면 미분류로 묶는다', () => {
    expect(categoryOf(null)).toBe(CATEGORY_UNSET)
    expect(categoryOf('   ')).toBe(CATEGORY_UNSET)
    expect(categoryOf(' 지수 ')).toBe('지수')
  })
})

describe('시세 출처 표기', () => {
  it('제공자 이름을 화면에서 읽을 수 있게 바꾼다', () => {
    expect(providerLabel('naver')).toBe('네이버')
    expect(providerLabel('yahoo')).toBe('야후')
    expect(providerLabel('stooq')).toBe('Stooq')
  })

  it('출처를 모르는 예전 시세는 아무것도 붙이지 않는다', () => {
    // 출처 기록 전에 받아둔 시세다. 모르는 걸 지어내면 잘못된 근거가 된다.
    expect(providerLabel(null)).toBeNull()
    expect(providerLabel(undefined)).toBeNull()
    expect(providerLabel('')).toBeNull()
  })

  it('처음 보는 제공자는 이름 그대로 보여준다', () => {
    expect(providerLabel('krx')).toBe('krx')
  })
})

describe('날짜 — 며칠 전인가', () => {
  // 달력 날짜끼리 뺀다. 한국 저녁에도 "2026-09-24"는 오늘이어야 한다
  const today = new Date(2026, 8, 24, 21, 30)

  it('오늘·며칠 전·며칠 뒤', () => {
    expect(daysFrom('2026-09-24', today)).toBe(0)
    expect(daysFrom('2026-09-12', today)).toBe(12)
    expect(daysFrom('2026-09-30', today)).toBe(-6)
    // 해를 넘겨도 센다
    expect(daysFrom('2025-12-31', today)).toBe(267)
  })

  it('읽을 수 없는 값은 null', () => {
    expect(daysFrom(null, today)).toBeNull()
    expect(daysFrom('', today)).toBeNull()
    expect(daysFrom('어제', today)).toBeNull()
  })

  it('글로 쓴다', () => {
    expect(relativeDay(0)).toBe('오늘')
    expect(relativeDay(3)).toBe('3일 전')
    expect(relativeDay(-5)).toBe('5일 뒤')
    expect(relativeDay(null)).toBe('—')
  })

  it('리뷰까지 남은 날', () => {
    expect(reviewCountdown({ next_date: '2026-09-30' }, today)).toBe('D-6')
    expect(reviewCountdown({ next_date: '2026-09-24' }, today)).toBe('오늘')
    expect(reviewCountdown({ next_date: '2026-09-21' }, today)).toBe('3일 지남')
  })
})

describe('rowLabel (리밸런싱 행)', () => {
  it('국내·일본 종목은 종목명, 달러 종목은 티커 — 이름이 없으면 티커', () => {
    expect(rowLabel({ ticker: '379800.KS', name: 'KODEX 미국S&P500', currency: 'KRW' })).toBe('KODEX 미국S&P500')
    expect(rowLabel({ ticker: '7203.T', name: '도요타', currency: 'JPY' })).toBe('도요타')
    expect(rowLabel({ ticker: 'TSM', name: 'Taiwan Semiconductor', currency: 'USD' })).toBe('TSM')
    expect(rowLabel({ ticker: '005930.KS', name: null, currency: 'KRW' })).toBe('005930.KS')
  })
})

describe('평단가 — 적은 소수를 버리지 않는다 (9-2)', () => {
  it('원화·엔도 소수 둘째 자리까지, 없으면 정수로', () => {
    expect(avgPrice(71234.56, 'KRW')).toBe('71,234.56원')
    expect(avgPrice(71234.5, 'KRW')).toBe('71,234.5원')
    expect(avgPrice(71000, 'KRW')).toBe('71,000원')
    expect(avgPrice(2850.25, 'JPY')).toBe('2,850.25엔')
    // 가격(price)은 그대로 원화 정수 — 현재가 칸은 거래소 호가 단위다
    expect(price(71234.56, 'KRW')).toBe('71,235원')
  })

  it('달러는 센트까지(두 자리), 모르면 —', () => {
    expect(avgPrice(26, 'USD')).toBe('$26.00')
    expect(avgPrice(26.123, 'USD')).toBe('$26.12')
    expect(avgPrice(null, 'USD')).toBe('—')
  })
})

describe('일괄 수정 뒤 한 줄 (0.45.2 A3)', () => {
  it('하나·셋까지·넷부터', () => {
    expect(savedStocksText([])).toBe('')
    expect(savedStocksText(['SCHD'])).toBe('SCHD 1종목을 저장했습니다')
    expect(savedStocksText(['SCHD', '삼성전자'])).toBe('SCHD, 삼성전자 2종목을 저장했습니다')
    expect(savedStocksText(['A', 'B', 'C'])).toBe('A, B, C 3종목을 저장했습니다')
    expect(savedStocksText(['A', 'B', 'C', 'D'])).toBe('A 외 3종목을 저장했습니다')
  })
})

describe('조건 칩 풀이 (0.45.3 C)', () => {
  it('이음표 대신 콜론·괄호, 서버 풀이 안의 이음표는 쉼표로', () => {
    expect(conditionTitle('-DI > +DI — 하락 방향이 우위', '미충족', 'DI 약세')).toBe('DI 약세: -DI > +DI, 하락 방향이 우위 (미충족)')
    expect(conditionTitle('종가가 MA20 아래', '충족')).toBe('종가가 MA20 아래 (충족)')
    expect(conditionTitle('a — b — c', '판정 불가')).not.toContain('—')
  })
})
