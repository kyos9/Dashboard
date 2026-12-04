/** 다 만든 숫자 글을 부호 · 앞 단위 · 숫자 · 뒤 단위로 가른다 — `components/ui/NumUnit` 이 그린다 (디자인 6차 5c).
 *  "−1,658주" → { sign: '−', pre: '', num: '1,658', unit: '주' }, "$1,476.67" → { pre: '$', num: '1,476.67' }.
 *  환율 "910.00원/100엔" 처럼 "/" 뒤 숫자까지는 단위로 본다. 숫자 꼴이 아니면 null ("—", "•••••", "8.2 ~ 24.5"). 계산은 하지 않는다 — 글만 가른다 */
const SHAPE = /^([+−-]?)(\$?)(\d[\d,]*(?:\.\d+)?)(\D*(?:\/\d+\D*)?)$/

export function splitNumUnit(text: string): { sign: string; pre: string; num: string; unit: string } | null {
  const m = SHAPE.exec(text)
  if (!m) return null
  return { sign: m[1], pre: m[2], num: m[3], unit: m[4] }
}
