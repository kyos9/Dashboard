import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ReasonTag, SignalShape } from './SignalShape'

/*
 * 디자인 6차 4a — 시그널은 색 점 + 글자 (5차 목업 22). 삼각형 · 마름모(▲ ▼ ◆)를 그리지 않는다.
 * 화면 문구 속 ▲ ▼ ◆ 는 0 — 순서 바꾸기 단추의 ▲ ▼ 는 누르는 기호라 예외(plan.md 완료 조건 4-1).
 * (tsconfig 에 node 타입이 없어 이름을 변수로 불러온다 — tokens.test.ts 와 같은 방법)
 */
type Fs = { readFileSync(path: string, encoding: 'utf8'): string; readdirSync(path: string): string[]; statSync(path: string): { isDirectory(): boolean } }
const fsName = 'node:fs'
const fs = (await import(/* @vite-ignore */ fsName)) as Fs
const cwd = (globalThis as unknown as { process: { cwd(): string } }).process.cwd()

function files(dir: string): string[] {
  return fs.readdirSync(`${cwd}/${dir}`).flatMap((name) => {
    const rel = `${dir}/${name}`
    if (fs.statSync(`${cwd}/${rel}`).isDirectory()) return files(rel)
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [rel] : []
  })
}

describe('시그널 점', () => {
  it.each(['buy', 'sell', 'rebalance'] as const)('%s 는 원 하나 — 다각형이 없다', (kind) => {
    const { container } = render(<SignalShape kind={kind} />)
    const svg = container.querySelector('svg.signal-shape')
    expect(svg).toHaveClass(kind)
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg?.querySelectorAll('circle')).toHaveLength(1)
    expect(svg?.querySelector('polygon')).toBeNull()
  })

  it('비중 사유 배지는 점 옆에 글자가 있다', () => {
    const { container } = render(<ReasonTag reason="밴드 초과(매도 검토)" />)
    const badge = container.querySelector('.badge') as HTMLElement
    expect(badge.querySelector('circle')).not.toBeNull()
    expect(badge).toHaveTextContent('비중 초과')
  })

  it('화면 문구에 ▲ ▼ ◆ 가 없다 (주석 · 순서 바꾸기 단추 제외)', () => {
    const found = files('src').flatMap((f) =>
      fs
        .readFileSync(`${cwd}/${f}`, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ''))
        .split('\n')
        .map((line, i) => ({ f, n: i + 1, line: line.replace(/(^|[^:])\/\/.*$/, '$1') }))
        .filter(({ line }) => /[▲▼◆]/.test(line) && !/순서|move-(?:up|down)|위로|아래로/.test(line))
        .map(({ f, n, line }) => `${f}:${n} ${line.trim()}`),
    )
    expect(found).toEqual([])
  })
})
