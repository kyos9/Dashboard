import { reasonBadge } from '../lib/display'

/**
 * 시그널 표시 — 색 점 + 글자 (디자인 6차, 5차 목업 22 "색 점" 문법. 예전 ▲ ▼ ◆ 모양을 뺐다).
 *
 * 점은 혼자 쓰지 않는다 — 부르는 곳마다 바로 옆에 "매수" · "매도" · 비중 사유 같은 글자가 붙는다. 그래서 "상승 빨강"을
 * 고른 사람에게도 빨간 점이 "올랐다"인지 "시그널"인지 글자로 갈린다(색만으로 뜻을 전하지 않는다).
 * 글자(●)가 아니라 그림으로 그린다 — 글꼴마다 크기 · 높이가 달라 줄이 흔들린다. 색은 아래 .signal-shape 의 시그널 색.
 * `kind` 는 색만 고른다(모양은 셋 다 같은 점).
 */
export type ShapeKind = 'buy' | 'sell' | 'rebalance'

export function SignalShape({ kind, size = 10 }: { kind: ShapeKind; size?: number }) {
  return (
    <svg className={`signal-shape ${kind}`} width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
      <circle cx="6" cy="6" r="5" fill="currentColor" />
    </svg>
  )
}

/** 비중조절 사유 배지 — 비중조절 점 + 짧은 이름, 풀이는 설명으로. 배지 안에서는 꺾이지 않는다 */
export function ReasonTag({ reason }: { reason: string }) {
  const badge = reasonBadge(reason)
  return (
    <span className="badge badge-purple badge-nowrap" title={badge.desc}>
      {badge.rebalance && <SignalShape kind="rebalance" size={9} />}
      {badge.label}
    </span>
  )
}

