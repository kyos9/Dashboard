import { splitNumUnit } from '../../lib/numUnit'

/**
 * 큰 숫자 + 작은 단위 (디자인 6차 5c, 주인 Q2 가 · Q4 가 — 목업 23 ①).
 *
 * 다 만든 글("536,056,032원", "+12.2%", "$1,234.56", "17.5배", "+0.36%p", "−1,658주", "79.1조원")을 받아
 * 숫자와 단위를 나눠 그리기만 한다 — 데이터 · 상태 없음. 단위 크기는 tokens.css 의 `--fs-unit`
 * (숫자 글자의 `--unit-ratio` 배, 이름표 크기 아래로는 내려가지 않음)이라 쓰는 자리마다 크기를 박지 않는다.
 *
 * - 글은 그대로다: 나눈 조각은 줄 안 글자(span)라 화면 읽기 · 복사 · 테스트의 글(textContent)이 넘겨받은 글과 같다.
 * - 숫자와 단위는 줄바꿈으로 떨어지지 않는다(.num-unit 은 nowrap).
 * - 앞 단위 "$" 도 작게 — 목업 23 ① 이 "$1,476.67" 의 $ 를 뒤 단위와 같은 크기(u p)로 그렸다. 원 · % 는 작은데 $ 만
 *   숫자 크기면 같은 줄의 단위끼리 무게가 달라 보인다.
 * - 숫자 꼴이 아니면("—", "•••••", "8.2 ~ 24.5") 넘겨받은 글을 그대로 그린다.
 *
 * 쓰는 자리는 카드 숫자(17) 이상인 큰 숫자뿐이다(Q4 가) — 표 칸 · 문장 속 숫자는 단위도 같은 크기로 둔다.
 */
export function NumUnit({ text }: { text: string }) {
  const part = splitNumUnit(text)
  if (!part || (!part.pre && !part.unit)) return <>{text}</>
  return (
    <span className="num-unit">
      {part.sign}
      {part.pre && <span className="num-unit-u pre">{part.pre}</span>}
      {part.num}
      {part.unit && <span className="num-unit-u">{part.unit}</span>}
    </span>
  )
}
