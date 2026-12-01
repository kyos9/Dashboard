import { useEffect, useMemo, useState } from 'react'
import { api } from '../api/client'
import { useBackToClose } from '../lib/backToClose'
import { setSignalRules } from '../lib/signalRules'
import type { SignalRules, SignalThresholdKey, SignalThresholds } from '../types'
import { NumberInput } from './NumberInput'
import { lockBodyScroll } from '../lib/scrollLock'

/**
 * 시그널 기준 — 내 기준 (0.42.0, 명세 12장).
 *
 * 무릎매수·어깨매도의 **조건은 그대로**, 기준값 넷만 내 것으로 바꾼다. 공용 판정은 그대로이고, 바꾼 사람의 화면·차트·
 * 알림·리밸런싱·AI 가 모두 그 기준을 따른다. "기본값으로" 한 번이면 넷 다 처음으로 돌아간다.
 *
 * 바꾼 순간 이미 켜져 있는 매수는 알림을 보내지 않는다(서버가 상태만 적는다) — 그 뒤 새로 켜지는 것부터 알린다.
 */

const FIELDS: { key: SignalThresholdKey; label: string; unit: string; help: string; negative?: boolean; decimal: boolean }[] = [
  {
    key: 'adx_trend',
    label: 'ADX 기준',
    unit: '',
    decimal: true,
    help: "ADX(추세의 세기)가 이 값보다 크면 '추세가 있다'로 봅니다. 매수 조건 'ADX'에 쓰입니다. 올리면 매수 시그널이 드물어집니다.",
  },
  {
    key: 'vol_ratio_expand',
    label: '거래량비 기준',
    unit: '배',
    decimal: true,
    help: "거래량비는 최근 5일 평균 거래량을 20일 평균으로 나눈 값입니다. 5일과 20일은 정해져 있어 아래 '비교 기간'과 다릅니다. 이 값보다 크면 '거래가 붙는다'로 봅니다. 매수 조건 '변동성·거래량'에 쓰이고, 변동성이 줄었으면 거래량비와 상관없이 충족입니다.",
  },
  {
    key: 'disparity_below',
    label: '이격도 기준',
    unit: '%',
    decimal: true,
    negative: true,
    help: '종가가 20일 평균(MA20)보다 몇 % 아래인지입니다. 0 이면 평균 아래이기만 하면 충족, −2 면 2% 넘게 아래일 때만 충족합니다. 매수 조건 \'이격도\'에 쓰입니다.',
  },
  {
    key: 'lookback_days',
    label: '비교 기간',
    unit: '거래일',
    decimal: false,
    help: "며칠(거래일) 전과 비교할지입니다. 매수 '변동성 축소'와 매도 'ADX 상승' 두 조건에 같이 쓰입니다.",
  },
]

function show(n: number): string {
  return String(n).replace('-', '−')
}

function toDraft(t: SignalThresholds): Record<SignalThresholdKey, string> {
  return Object.fromEntries(FIELDS.map((f) => [f.key, String(t[f.key])])) as Record<SignalThresholdKey, string>
}

export function SignalThresholdsModal({
  rules,
  onClose,
  onSaved,
}: {
  rules: SignalRules
  onClose: () => void
  /** 저장·되돌리기 뒤 — 카드·차트를 다시 받는다. 화면에 잠깐 보일 한 줄을 준다 */
  onSaved: (message: string) => void
}) {
  const defaults = rules.defaults ?? rules.thresholds
  const limits = rules.limits
  const [draft, setDraft] = useState(() => toDraft(rules.thresholds))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useBackToClose(onClose)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const release = lockBodyScroll()
    return () => {
      document.removeEventListener('keydown', onKey)
      release()
    }
  }, [onClose])

  /** 칸마다 틀린 까닭 (없으면 null) — 서버도 같은 범위로 거른다 */
  const problems = useMemo(() => {
    const out: Partial<Record<SignalThresholdKey, string>> = {}
    for (const f of FIELDS) {
      const raw = draft[f.key]
      const value = Number(raw)
      const limit = limits?.[f.key]
      if (raw === '' || raw === '-' || !Number.isFinite(value)) {
        out[f.key] = '숫자를 넣어 주세요'
      } else if (limit && (value < limit.min || value > limit.max)) {
        out[f.key] = `${show(limit.min)} ~ ${show(limit.max)} 사이로 넣어 주세요`
      } else if (limit && Math.abs((value - limit.min) / limit.step - Math.round((value - limit.min) / limit.step)) > 1e-6) {
        out[f.key] = `${show(limit.step)} 단위로 넣어 주세요`
      }
    }
    return out
  }, [draft, limits])

  const valid = Object.keys(problems).length === 0
  // 지금 쓰는 값에서 아무것도 안 바꿨으면 저장할 것이 없다
  const unchanged = FIELDS.every((f) => Number(draft[f.key]) === rules.thresholds[f.key])
  const atDefaults = FIELDS.every((f) => Number(draft[f.key]) === defaults[f.key])

  const finish = (next: SignalRules) => {
    setSignalRules(next)
    onSaved(next.custom ? '시그널 기준을 저장했습니다. 내 기준으로 다시 그립니다' : '기본 기준으로 되돌렸습니다')
    onClose()
  }

  const save = async () => {
    setBusy(true)
    setError(null)
    try {
      const body = Object.fromEntries(FIELDS.map((f) => [f.key, Number(draft[f.key])])) as SignalThresholds
      finish(await api.putSignalThresholds(body))
    } catch (e) {
      setError(e instanceof Error ? e.message : '저장하지 못했습니다')
      setBusy(false)
    }
  }

  const reset = async () => {
    // 아직 기본을 쓰는 중이면 고치던 칸만 되돌린다 — 저장할 것이 없다
    if (!rules.custom) {
      setDraft(toDraft(defaults))
      return
    }
    setBusy(true)
    setError(null)
    try {
      finish(await api.resetSignalThresholds())
    } catch (e) {
      setError(e instanceof Error ? e.message : '되돌리지 못했습니다')
      setBusy(false)
    }
  }

  const fieldRow = (f: (typeof FIELDS)[number]) => {
    const id = `threshold-${f.key}`
    const changed = Number(draft[f.key]) !== defaults[f.key]
    return (
      <section key={f.key} className="threshold-row">
        <label htmlFor={id}>{f.label}</label>
        <div className="threshold-input">
          <NumberInput
            id={id}
            inputMode="decimal"
            value={draft[f.key]}
            allowDecimal={f.decimal}
            allowNegative={f.negative}
            aria-describedby={`${id}-help`}
            aria-invalid={problems[f.key] ? true : undefined}
            onChange={(v) => setDraft((d) => ({ ...d, [f.key]: v }))}
          />
          {f.unit && <span className="unit">{f.unit}</span>}
          {/* 기본값은 입력칸 옆에 글로, 넣을 수 있는 범위는 칸 아래 줄로 — 자리로 구분한다 (디자인 5차, 주인: 둘 다 흐린 글자라 구분이 안 됐다 · 네모 꼬리표는 별로) */}
          <span className={`threshold-default${changed ? ' changed' : ''}`}>
            기본값 <b>{show(defaults[f.key])}{f.unit}</b>
            {changed && ' 에서 바꿈'}
          </span>
        </div>
        {/* 넣을 수 있는 범위를 틀리기 전에 보이게 (0.42.0 사용자 확인) */}
        {limits?.[f.key] && (
          <p className="hint threshold-range">
            {show(limits[f.key].min)} ~ {show(limits[f.key].max)} 사이로 넣을 수 있습니다
          </p>
        )}
        {problems[f.key] && (
          <p className="field-error" role="alert">
            {problems[f.key]}
          </p>
        )}
        <p className="hint" id={`${id}-help`}>
          {f.help}
        </p>
      </section>
    )
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal thresholds-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="thresholds-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div className="modal-title">
            <h3 id="thresholds-title">시그널 기준</h3>
            <span className="hint">{rules.custom ? '내 기준을 쓰는 중' : '기본 기준을 쓰는 중'}</span>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>

        <p className="hint">
          매수·매도 시그널의 조건은 그대로 두고 기준 숫자만 바꿉니다. 내 화면·차트·알림·리밸런싱·AI 가 모두 이 기준을
          따르고, 다른 사람에게는 영향이 없습니다. 바꾼 순간 이미 켜진 매수는 알림을 보내지 않습니다.
        </p>

        {/* 매수 · 매도 · 비중조절을 색 띠 머리로 나눈다 (디자인 5차 목업 02e — 주인: 머리가 구분 없이 보였다) */}
        <section className="threshold-group buy" aria-label="매수 조건">
          <h4 className="threshold-group-head">매수 조건</h4>
          <p className="threshold-fixed">
            <span>하락 우세</span>
            <span>−DI 가 +DI 보다 클 때</span>
          </p>
          {FIELDS.filter((f) => f.key !== 'lookback_days').map(fieldRow)}
          {FIELDS.filter((f) => f.key === 'lookback_days').map(fieldRow)}
        </section>
        <section className="threshold-group sell" aria-label="매도 조건">
          <h4 className="threshold-group-head">매도 조건 (참고)</h4>
          <p className="threshold-fixed">
            <span>MA50 대비</span>
            <span>종가가 MA50 보다 클 때</span>
          </p>
          <p className="threshold-fixed">
            <span>ADX 오름</span>
            <span>비교 기간 전보다 클 때</span>
          </p>
          <p className="threshold-fixed">
            <span>5일 거래량</span>
            <span>20일 평균보다 클 때</span>
          </p>
          <p className="hint threshold-group-note">매도 조건의 기준은 지금 바꿀 수 없습니다.</p>
        </section>

        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}

        <div className="btn-group thresholds-actions">
          <button className="primary" onClick={() => void save()} disabled={busy || !valid || unchanged}>
            저장
          </button>
          <button
            className="ghost"
            onClick={() => void reset()}
            disabled={busy || (!rules.custom && atDefaults)}
          >
            기본값으로
          </button>
          <button className="ghost" onClick={onClose} disabled={busy}>
            닫기
          </button>
        </div>
      </div>
    </div>
  )
}
