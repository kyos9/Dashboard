import { version as reactVersion } from 'react'
import { version as reactDomVersion } from 'react-dom'
import { describe, expect, it } from 'vitest'

/**
 * react 와 react-dom 은 판이 글자까지 같아야 한다. 하나만 올라가면 앱이 켜지자마자
 * "React error #527" 로 멈추고 화면이 하얗게 빈다 — 다른 테스트는 이걸 잡지 못한다.
 * 2026-12-01 Dependabot 이 react 만 19.3.1 로 올리고 react-dom 은 19.3.0 에 남겨 실제로 서버 화면이 멈췄다.
 */
describe('react 판', () => {
  it('react 와 react-dom 의 판이 같다', () => {
    expect(reactDomVersion).toBe(reactVersion)
  })
})
