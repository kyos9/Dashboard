import { Link } from 'react-router-dom'

/**
 * 종목 0개일 때 차트·재무·리밸런싱의 빈 화면 (0.45.0 D5). 세 곳의 말이 달랐고 리밸런싱에만 누를 곳이 있었다 —
 * 종목 탭은 없어져(디자인 5차 ④) 홈의 종목 추가로 보낸다.
 */
export function NoStocksYet({ title, shows }: { title: string; shows: string }) {
  return (
    <div className="empty-state">
      <h3>{title}</h3>
      <p>홈의 종목 추가에서 종목을 담으면 여기에 {shows} 보입니다.</p>
      <Link to="/" className="link-button">
        홈으로
      </Link>
    </div>
  )
}
