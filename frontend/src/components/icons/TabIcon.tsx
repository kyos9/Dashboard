/**
 * 폰 아래 탭 그림 (디자인 5차 목업 16d — 주인 고름: 나 채운 그림, 매크로만 다의 추세선).
 * 늘 채워 그리고, 고른 탭은 글자와 같이 강조색이 된다(색은 바깥 color 를 따른다).
 */
const PATHS: Record<string, React.ReactNode> = {
  '/': (
    <path d="M12 3.2 3.2 10a1 1 0 0 0-.4.8V20a1.6 1.6 0 0 0 1.6 1.6h4.4V15.5a1 1 0 0 1 1-1h4.4a1 1 0 0 1 1 1v6.1h4.4a1.6 1.6 0 0 0 1.6-1.6v-9.2a1 1 0 0 0-.4-.8z" />
  ),
  '/fundamentals': (
    <>
      <rect x="4" y="11" width="4" height="9" rx="1.2" />
      <rect x="10" y="4" width="4" height="16" rx="1.2" />
      <rect x="16" y="13" width="4" height="7" rx="1.2" />
    </>
  ),
  '/rebalance': <path d="M11 3.1v9.9h9.9A9.9 9.9 0 1 1 11 3.1zM13.6 2a9 9 0 0 1 8.4 8.4h-8.4z" />,
  '/macro': (
    <path
      d="M3 17.5 9 11.5l4 4 8-8M15 7h6v6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  '/settings': (
    <>
      <rect x="3.5" y="5" width="17" height="2.6" rx="1.3" />
      <rect x="3.5" y="10.7" width="17" height="2.6" rx="1.3" />
      <rect x="3.5" y="16.4" width="17" height="2.6" rx="1.3" />
    </>
  ),
}

export function TabIcon({ to, size = 24 }: { to: string; size?: number }) {
  return (
    <svg className="icon tab-icon" viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden data-tab-icon={to}>
      {PATHS[to]}
    </svg>
  )
}
