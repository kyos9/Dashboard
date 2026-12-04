import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { splitNumUnit } from '../../lib/numUnit'
import { NumUnit } from './NumUnit'

describe('큰 숫자 + 작은 단위 부품 (디자인 6차 5c, 주인 Q2 가)', () => {
  it('숫자와 뒤 단위를 나눈다 — 원, %, %p, 주, 배, 조원', () => {
    expect(splitNumUnit('536,056,032원')).toEqual({ sign: '', pre: '', num: '536,056,032', unit: '원' })
    expect(splitNumUnit('+12.2%')).toEqual({ sign: '+', pre: '', num: '12.2', unit: '%' })
    expect(splitNumUnit('+0.36%p')).toEqual({ sign: '+', pre: '', num: '0.36', unit: '%p' })
    expect(splitNumUnit('−1,658주')).toEqual({ sign: '−', pre: '', num: '1,658', unit: '주' })
    expect(splitNumUnit('17.5배')).toEqual({ sign: '', pre: '', num: '17.5', unit: '배' })
    expect(splitNumUnit('79.1조원')).toEqual({ sign: '', pre: '', num: '79.1', unit: '조원' })
  })

  it('앞 단위 $ 도 가른다 — 목업 23 ① 처럼 작게', () => {
    expect(splitNumUnit('$1,234.56')).toEqual({ sign: '', pre: '$', num: '1,234.56', unit: '' })
    expect(splitNumUnit('−$12.50')).toEqual({ sign: '−', pre: '$', num: '12.50', unit: '' })
    const { container } = render(<NumUnit text="$1,234.56" />)
    expect(container.querySelector('.num-unit-u.pre')?.textContent).toBe('$')
  })

  it('화면의 글은 넘겨받은 글 그대로 — 나눈 조각은 줄 안 글자, 숫자와 단위는 한 덩어리(nowrap)', () => {
    for (const text of ['536,056,032원', '+12.2%', '$1,234.56', '−5,000원', '1,343.64원/$']) {
      const { container, unmount } = render(<NumUnit text={text} />)
      expect(container.textContent).toBe(text)
      const box = container.querySelector('.num-unit')!
      expect(box).not.toBeNull()
      // 단위만 작게 — 숫자는 감싸지 않는다
      expect(Array.from(box.querySelectorAll('.num-unit-u')).map((u) => u.textContent).join('')).not.toMatch(/\d/)
      unmount()
    }
  })

  it('환율 단위 "원/$", "원/100엔" 은 숫자에 붙은 한 단위로 가른다 — 빈칸 없이', () => {
    expect(splitNumUnit('1,343.64원/$')).toEqual({ sign: '', pre: '', num: '1,343.64', unit: '원/$' })
    expect(splitNumUnit('910.00원/100엔')).toEqual({ sign: '', pre: '', num: '910.00', unit: '원/100엔' })
    const { container } = render(<NumUnit text="910.00원/100엔" />)
    expect(container.textContent).toBe('910.00원/100엔')
    expect(container.querySelector('.num-unit-u')?.textContent).toBe('원/100엔')
    // 날짜 꼴은 가르지 않는다
    expect(splitNumUnit('2026-12-04')).toBeNull()
  })

  it('단위가 없거나 숫자 꼴이 아니면 넘겨받은 글을 그대로 그린다', () => {
    for (const text of ['21.0', '—', '•••••', '8.2 ~ 24.5', '평단가 없음', '유지']) {
      const { container, unmount } = render(<NumUnit text={text} />)
      expect(container.textContent).toBe(text)
      expect(container.querySelector('.num-unit')).toBeNull()
      unmount()
    }
  })
})
