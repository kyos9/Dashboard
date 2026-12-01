import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetPhone, pretendMidWidth } from '../test/phone'
import { AppStateProvider } from '../AppState'
import { ApiError, api } from '../api/client'
import type { AdminUser, AuthStatus } from '../types'
import { AppHeader } from './AppHeader'
import { TabBar } from './TabBar'
import { SettingsPage } from '../pages/SettingsPage'
import { AuthGate, browser } from './AuthGate'
import { RequireLogin } from './LoginPrompt'
import { UsersModal } from './UsersModal'
import { whenLabel } from '../lib/display'
import { resetScrollLock } from '../lib/scrollLock'
import { resetBackToClose } from '../lib/backToClose'

/** 가입 신청 → 관리자 승인 (ROADMAP 4-4b) — 신청한 사람의 화면과 관리자의 사용자 목록. */

function person(overrides: Partial<AdminUser> & { id: number }): AdminUser {
  return {
    email: `u${overrides.id}@example.com`,
    name: null,
    status: 'active',
    is_owner: false,
    created_at: '2026-09-20T01:00:00',
    last_login_at: '2026-09-24T01:00:00',
    stock_count: 0,
    ...overrides,
  }
}

const OWNER = person({ id: 1, email: 'me@example.com', name: '나', is_owner: true, stock_count: 12 })
const WAITING = person({ id: 7, email: 'new@example.com', name: '새 사람', status: 'pending', last_login_at: null })
const FRIEND = person({ id: 3, email: 'friend@example.com', name: '친구', stock_count: 4 })

function renderApp(status: AuthStatus, body: React.ReactNode = null) {
  vi.spyOn(api, 'getHealth').mockResolvedValue({ status: 'ok', version: '0.21.0' })
  vi.spyOn(api, 'getAuthStatus').mockResolvedValue(status)
  return render(
    <MemoryRouter>
      <AuthGate>
        <AppStateProvider>
          <AppHeader />
          <TabBar />
          <SettingsPage />
          {body}
        </AppStateProvider>
      </AuthGate>
    </MemoryRouter>,
  )
}

afterEach(() => forgetPhone())

// 설정 탭의 예전 목록 + 창 배치를 본다 — PC 설정(왼쪽 메뉴 + 오른쪽 내용)은 SettingsPage.pc.test
beforeEach(() => {
  pretendMidWidth()
  vi.restoreAllMocks()
  resetBackToClose() // 앞 시험이 닫은 팝업의 기록 칸 빼기가 다음 시험의 목록을 닫지 않게
  localStorage.clear()
  vi.spyOn(api, 'getAppSettings').mockResolvedValue({ ai_advice_for_users: true })
})

describe('승인을 기다리는 사람', () => {
  const pending: AuthStatus = {
    locked: true,
    authenticated: false,
    mode: 'google',
    user: { email: 'new@example.com', name: '새 사람', is_owner: false, status: 'pending' },
    config_problem: null,
  }

  it('내 화면 자리에 "신청을 받았습니다"를, 로그인 버튼 대신 확인 버튼을 둔다', async () => {
    const go = vi.spyOn(browser, 'go').mockImplementation(() => {})
    renderApp(pending, <RequireLogin title="로그인하면 내 종목을 볼 수 있습니다">내 종목</RequireLogin>)

    expect(await screen.findByRole('heading', { name: '가입 신청을 받았습니다' })).toBeInTheDocument()
    expect(screen.getAllByText('new@example.com').length).toBeGreaterThan(0)
    expect(screen.queryByText('내 종목')).not.toBeInTheDocument()
    // 로그인 버튼은 또 눌러도 같은 화면이라 보여주지 않는다
    expect(screen.queryByRole('button', { name: '로그인' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '구글 계정으로 로그인' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: '승인됐는지 확인' }))
    expect(go).toHaveBeenCalledWith('/')
  })

  it('설정 탭에 승인 대기 표시와 나가기가 있고, 탈퇴·관리자 줄은 없다', async () => {
    renderApp(pending)
    const name = await screen.findByText('새 사람', { selector: '.settings-account .account-name' })
    expect(within(name.closest('.settings-account') as HTMLElement).getByText('승인 대기')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '나가기' })).toBeInTheDocument()
    for (const name of ['탈퇴', '전체 새로고침', '서버 상태', '사용자']) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
    }
  })
})

describe('관리자 헤더', () => {
  it('기다리는 신청 수를 사용자 버튼에 띄운다', async () => {
    renderApp({
      locked: true, authenticated: true, mode: 'google', config_problem: null, pending_count: 2,
      user: { email: 'me@example.com', name: '나', is_owner: true, status: 'active' },
    })
    // 설정 탭을 열지 않아도 보인다 — PC 톱니는 점 하나(주인: 숫자와 점을 같이 두지 않는다), 몇 건인지는 읽기 이름에
    expect(await screen.findByLabelText('가입 신청 2건', { selector: '.tab-dot' })).toHaveTextContent('')
    const button = screen.getByRole('button', { name: /^사용자/ })
    expect(within(button).getByLabelText('가입 신청 2건')).toHaveTextContent('2')
  })

  it('기다리는 신청이 없으면 숫자를 붙이지 않는다', async () => {
    renderApp({
      locked: true, authenticated: true, mode: 'google', config_problem: null, pending_count: 0,
      user: { email: 'me@example.com', name: '나', is_owner: true, status: 'active' },
    })
    const button = await screen.findByRole('button', { name: '사용자' })
    expect(document.querySelector('.tab-badge')).toBeNull()
    expect(within(button).queryByText('0')).not.toBeInTheDocument()
  })

  it('비밀번호 문(혼자 쓰는 서버)에는 사용자 버튼이 없다 — 계정이 하나다', async () => {
    renderApp({ locked: true, authenticated: true, mode: 'password' })
    expect(await screen.findByRole('button', { name: '서버 상태' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /사용자/ })).not.toBeInTheDocument()
  })

  it('승인하면 목록과 헤더의 숫자가 같이 줄어든다', async () => {
    const status = vi.fn<() => Promise<AuthStatus>>()
    const admin: AuthStatus = {
      locked: true, authenticated: true, mode: 'google', config_problem: null, pending_count: 1,
      user: { email: 'me@example.com', name: '나', is_owner: true, status: 'active' },
    }
    status.mockResolvedValueOnce(admin).mockResolvedValue({ ...admin, pending_count: 0 })
    vi.spyOn(api, 'getHealth').mockResolvedValue({ status: 'ok', version: '0.21.0' })
    vi.spyOn(api, 'getAuthStatus').mockImplementation(status)
    vi.spyOn(api, 'listUsers').mockResolvedValue([WAITING, OWNER])
    vi.spyOn(api, 'setUserStatus').mockResolvedValue({ ...WAITING, status: 'active' })
    render(
      <MemoryRouter>
        <AuthGate>
          <AppStateProvider>
            <AppHeader />
            <TabBar />
            <SettingsPage />
          </AppStateProvider>
        </AuthGate>
      </MemoryRouter>,
    )

    await screen.findByLabelText('가입 신청 1건', { selector: '.tab-dot' })
    await userEvent.click(screen.getByRole('button', { name: /^사용자/ }))
    const row = await screen.findByTestId('user-7')
    await userEvent.click(within(row).getByRole('button', { name: '승인' }))

    expect(api.setUserStatus).toHaveBeenCalledWith(7, 'active')
    await waitFor(() => expect(within(row).getByText('사용 중')).toBeInTheDocument())
    await waitFor(() => expect(document.querySelector('.tab-dot')).toBeNull())
  })
})

describe('사용자 목록', () => {
  function open(users: AdminUser[]) {
    vi.spyOn(api, 'listUsers').mockResolvedValue(users)
    const onChanged = vi.fn()
    const onClose = vi.fn()
    render(<UsersModal onClose={onClose} onChanged={onChanged} />)
    return { onChanged, onClose }
  }

  it('닫으면 뒤 화면이 다시 스크롤된다 — 확인 창을 거쳐도 (0.45.0 스크롤 잠금)', async () => {
    resetScrollLock()
    document.body.style.overflow = ''
    vi.spyOn(api, 'listUsers').mockResolvedValue([FRIEND, OWNER])
    const { unmount } = render(<UsersModal onClose={() => {}} onChanged={() => {}} />)
    expect(document.body.style.overflow).toBe('hidden')
    await screen.findByText('friend@example.com')
    unmount()
    expect(document.body.style.overflow).toBe('')
  })

  it('반년 넘게 안 들어온 사람은 수집을 쉬고 있다고 표시한다 (차단 버튼은 그대로)', async () => {
    open([FRIEND, person({ id: 8, name: '오래된 친구', dormant: true }), OWNER])
    const away = await screen.findByTestId('user-8')
    expect(within(away).getByText('반년 미접속, 수집 쉼')).toBeInTheDocument()
    expect(within(away).getByRole('button', { name: '차단' })).toBeInTheDocument()
    expect(within(screen.getByTestId('user-3')).queryByText('반년 미접속, 수집 쉼')).not.toBeInTheDocument()
  })

  it('상태마다 할 수 있는 것만 — 관리자 줄에는 버튼이 없다', async () => {
    open([
      WAITING,
      FRIEND,
      person({ id: 4, name: '거절된 사람', status: 'rejected' }),
      person({ id: 5, name: '차단된 사람', status: 'blocked' }),
      OWNER,
    ])
    const buttons = async (id: number) =>
      within(await screen.findByTestId(`user-${id}`))
        .queryAllByRole('button')
        .map((b) => b.textContent)

    // 지우기는 승인 대기·거절·차단에만, 맨 끝 (0.46.0 D) — 쓰는 중이면 먼저 차단
    expect(await buttons(7)).toEqual(['승인', '거절', '지우기'])
    expect(await buttons(3)).toEqual(['차단'])
    expect(await buttons(4)).toEqual(['승인', '지우기'])
    expect(await buttons(5)).toEqual(['차단 풀기', '지우기'])
    expect(await buttons(1)).toEqual([])
    expect(screen.getByText('가입 신청 1건이 기다리고 있습니다')).toBeInTheDocument()
    expect(within(screen.getByTestId('user-3')).getByText(/종목 4개/)).toBeInTheDocument()
  })

  it('차단은 한 번 더 묻는다 — 그 사람이 바로 로그아웃된다', async () => {
    const set = vi.spyOn(api, 'setUserStatus').mockResolvedValue({ ...FRIEND, status: 'blocked' })
    const { onChanged, onClose } = open([FRIEND, OWNER])

    await userEvent.click(within(await screen.findByTestId('user-3')).getByRole('button', { name: '차단' }))
    expect(set).not.toHaveBeenCalled()
    const dialog = screen.getByRole('alertdialog', { name: '차단할까요?' })
    await userEvent.click(within(dialog).getByRole('button', { name: '차단' }))

    expect(set).toHaveBeenCalledWith(3, 'blocked')
    await waitFor(() => expect(within(screen.getByTestId('user-3')).getByText('차단')).toBeInTheDocument())
    expect(onChanged).toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled() // 확인 창을 닫아도 목록은 그대로
  })

  it('지우기는 한 번 더 묻는다 — 이름·이메일·종목 수, 거절과의 차이, 되돌릴 수 없음 (0.46.0 D)', async () => {
    const del = vi.spyOn(api, 'deleteUser').mockResolvedValue(undefined)
    const blocked = person({ id: 5, name: '차단된 사람', email: 'b@example.com', status: 'blocked', stock_count: 3 })
    const { onChanged, onClose } = open([blocked, OWNER])

    await userEvent.click(within(await screen.findByTestId('user-5')).getByRole('button', { name: '지우기' }))
    expect(del).not.toHaveBeenCalled()
    const dialog = screen.getByRole('alertdialog', { name: '계정을 지울까요?' })
    expect(dialog).toHaveTextContent('차단된 사람 (b@example.com) 님의 계정과 기록(종목 3개 포함)을 지웁니다. 되돌릴 수 없습니다.')
    expect(dialog).toHaveTextContent(/거절과 차단은 기록을 남겨 다시 신청하지 못하게 합니다. 지우기는/)
    expect(dialog).toHaveTextContent(/서버 설정에 미리 넣어 둔 이메일이면 승인 없이 바로 들어옵니다/)
    await userEvent.click(within(dialog).getByRole('button', { name: '지우기' }))

    expect(del).toHaveBeenCalledWith(5)
    await waitFor(() => expect(screen.queryByTestId('user-5')).toBeNull())
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(onChanged).toHaveBeenCalled() // 헤더의 대기 숫자를 다시 센다
    expect(onClose).not.toHaveBeenCalled()
  })

  it('지우기 실패 — 서버의 까닭(쓰는 중이면 먼저 차단)을 보이고 줄은 남는다, 옛 서버면 한국어로', async () => {
    const del = vi.spyOn(api, 'deleteUser').mockRejectedValue(
      new ApiError(409, '쓰는 중인 계정은 지울 수 없습니다. 먼저 차단한 뒤 지우세요.', 'block first'),
    )
    open([WAITING])
    await userEvent.click(within(await screen.findByTestId('user-7')).getByRole('button', { name: '지우기' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: '지우기' }))
    expect(await screen.findByText(/먼저 차단한 뒤 지우세요/)).toBeInTheDocument()
    expect(screen.getByTestId('user-7')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).toBeNull()

    del.mockRejectedValue(new ApiError(404, null, 'Not Found'))
    await userEvent.click(within(screen.getByTestId('user-7')).getByRole('button', { name: '지우기' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: '지우기' }))
    expect(await screen.findByText(/서버가 아직 이 기능을 모릅니다/)).toBeInTheDocument()
    expect(screen.queryByText('Not Found')).toBeNull()
  })

  it('목록 위 풀이가 지우는 길을 알려 준다', async () => {
    open([FRIEND])
    expect(await screen.findByText(/계정과 기록을 없애려면 ‘지우기’를 누르세요/)).toBeInTheDocument()
  })

  it('실패하면 사유를 보여주고 상태는 그대로 둔다', async () => {
    vi.spyOn(api, 'setUserStatus').mockRejectedValue(new ApiError(403, '관리자 계정은 바꿀 수 없습니다.', 'x'))
    open([WAITING])
    await userEvent.click(within(await screen.findByTestId('user-7')).getByRole('button', { name: '거절' }))
    expect(await screen.findByText(/관리자 계정은 바꿀 수 없습니다/)).toBeInTheDocument()
    expect(within(screen.getByTestId('user-7')).getByText('승인 대기')).toBeInTheDocument()
  })
})

describe('사용자에게 AI 진단·종목 분석 열기 (9-15)', () => {
  it('지금 값을 보여주고, 끄면 바로 저장한다 — 다시 켤 수도 있다', async () => {
    vi.spyOn(api, 'listUsers').mockResolvedValue([FRIEND, OWNER])
    const save = vi
      .spyOn(api, 'setAppSettings')
      .mockImplementation(async (settings) => settings)
    const user = userEvent.setup()
    render(<UsersModal onClose={() => {}} onChanged={() => {}} />)
    const box = await screen.findByRole('checkbox', { name: /사용자에게 AI 포트폴리오 점검과 종목 분석 열기/ })
    expect(box).toBeChecked()
    await user.click(box)
    expect(save).toHaveBeenLastCalledWith({ ai_advice_for_users: false })
    await waitFor(() => expect(box).not.toBeChecked())
    await user.click(box)
    expect(save).toHaveBeenLastCalledWith({ ai_advice_for_users: true })
    await waitFor(() => expect(box).toBeChecked())
  })

  it('저장에 실패하면 이유를 보여주고 스위치는 그대로다', async () => {
    vi.spyOn(api, 'listUsers').mockResolvedValue([FRIEND, OWNER])
    vi.spyOn(api, 'setAppSettings').mockRejectedValue(new ApiError(500, '저장하지 못했습니다.', 'x'))
    const user = userEvent.setup()
    render(<UsersModal onClose={() => {}} onChanged={() => {}} />)
    const box = await screen.findByRole('checkbox', { name: /사용자에게 AI/ })
    await user.click(box)
    expect(await screen.findByText('저장하지 못했습니다.')).toBeInTheDocument()
    expect(box).toBeChecked()
  })
})

describe('시각 표시', () => {
  it('서버의 UTC 시각을 보는 사람의 시계로, 없으면 대시', () => {
    // 테스트 기계는 대개 UTC 라 시간대를 안 붙여도 맞아 보인다 — 한국 시계로 고정해 본다
    vi.stubEnv('TZ', 'Asia/Seoul')
    try {
      expect(whenLabel(null)).toBe('—')
      expect(whenLabel('엉터리')).toBe('—')
      expect(whenLabel('2026-09-24T01:05:00')).toBe('2026.9.24 10:05')
      // 시간대가 이미 붙어 있으면 두 번 붙이지 않는다
      expect(whenLabel('2026-09-24T01:05:00Z')).toBe('2026.9.24 10:05')
      expect(whenLabel('2026-09-24T10:05:00+09:00')).toBe('2026.9.24 10:05')
    } finally {
      vi.unstubAllEnvs()
    }
  })
})
