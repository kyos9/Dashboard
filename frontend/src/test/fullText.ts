/**
 * 글 전체로 찾기 — 큰 숫자는 숫자와 작은 단위를 나눠 그린다(`components/ui/NumUnit`, 디자인 6차 5c).
 * 보이는 글은 그대로지만 조각이 나뉘어 `getByText('2,100,000원')` 이 못 찾는다 — 글(textContent)이 같은 가장 안쪽 요소를 찾는다.
 */
export function fullText(text: string) {
  return (_content: string, el: Element | null) =>
    !!el && el.textContent === text && !Array.from(el.children).some((child) => child.textContent === text)
}
