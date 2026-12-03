import { describe, expect, it } from 'vitest'

/*
 * 색표 지키기 — 디자인 4차 (DESIGN_PROMPT v6 "만드는 법 다섯" 3).
 * 색 값은 styles/tokens.css 에만 쓴다. CSS 변수를 못 쓰는 곳(index.html 의 theme-color, manifest)은
 * tokens.css 의 --bg 와 같은 값이어야 한다.
 *
 * 테스트 설정이 CSS 를 싣지 않아(css: false) `?raw` 로 읽은 CSS 가 빈 글이 된다 — 그래서 파일을 직접 읽는다.
 * (tsconfig 에 node 타입이 없어 이름을 변수로 불러온다)
 */
type Fs = {
  readFileSync(path: string, encoding: 'utf8'): string
  readdirSync(path: string): string[]
  statSync(path: string): { isDirectory(): boolean }
}
const fsName = 'node:fs'
const fs = (await import(/* @vite-ignore */ fsName)) as Fs
const cwd = (globalThis as unknown as { process: { cwd(): string } }).process.cwd() // vitest 는 frontend 에서 돈다
const read = (rel: string) => fs.readFileSync(`${cwd}/${rel}`, 'utf8')

function files(dir: string, ext: RegExp): string[] {
  return fs.readdirSync(`${cwd}/${dir}`).flatMap((name) => {
    const rel = `${dir}/${name}`
    if (fs.statSync(`${cwd}/${rel}`).isDirectory()) return files(rel, ext)
    return ext.test(name) ? [rel] : []
  })
}

const tokens = read('src/styles/tokens.css')

function bgOf(selector: string): string {
  const block = tokens.slice(tokens.indexOf(selector))
  const m = /--bg:\s*(#[0-9a-fA-F]{6})/.exec(block)
  if (!m) throw new Error(`${selector} 에 --bg 가 없다`)
  return m[1].toLowerCase()
}

// 색 값 — hex, rgb()/hsl()/oklch(), color-mix(). currentColor 를 섞는 것만 허용(색표의 색이 아니라 글자색의 옅은 꼴)
const COLOR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(|color-mix\((?![^)]*currentColor)/
// CSS 속성 값 안의 이름 색(white·black …) — 변수 이름(--red)은 빼고
const NAMED = /^\s*[a-z-]+\s*:[^;{]*(?<![-\w])(?:white|black|red|blue|green|gray|grey|orange|purple|yellow|navy|silver)\b/

describe('색표 (tokens.css)', () => {
  it('index.html 과 manifest 의 바탕색이 tokens.css 의 --bg 와 같다', () => {
    const dark = bgOf(':root {\n  color-scheme: dark;')
    const light = bgOf(":root[data-theme='light']")
    const html = read('index.html').toLowerCase()
    expect(html).toContain(`name="theme-color" content="${dark}"`)
    expect(html).toContain(`'${light}'`)
    const manifest = JSON.parse(read('public/manifest.webmanifest')) as { background_color: string; theme_color: string }
    expect(manifest.background_color.toLowerCase()).toBe(dark)
    expect(manifest.theme_color.toLowerCase()).toBe(dark)
  })

  it('tokens.css 밖의 스타일과 화면 코드에 색 값을 직접 쓰지 않는다', () => {
    const css = [...files('src/styles', /\.css$/).filter((f) => !f.endsWith('/tokens.css')), 'src/index.css']
    const code = files('src', /\.tsx?$/).filter((f) => !/\.test\.tsx?$/.test(f) && !f.startsWith('src/test/'))
    expect(css.length).toBeGreaterThan(30)
    expect(code.length).toBeGreaterThan(50)
    const found = [...css, ...code].flatMap((f) =>
      read(f)
        .split('\n')
        .map((line, i) => ({ f, n: i + 1, line }))
        .filter(({ f, line }) => COLOR.test(line) || (f.endsWith('.css') && !/white-space/.test(line) && NAMED.test(line))),
    )
    expect(found.map(({ f, n, line }) => `${f}:${n} ${line.trim()}`)).toEqual([])
  })

  it('라이트의 글자 회색 · 뜻 색은 Tailwind 기본값이 아니다 — 청람 먹으로 다시 뽑았고 바탕 위 대비 4.5 이상 (목업 13 ①)', () => {
    const light = tokens.slice(tokens.indexOf(":root[data-theme='light']"))
    const block = light.slice(0, light.indexOf('}'))
    const val = (name: string) => {
      const m = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(block)
      if (!m) throw new Error(`라이트에 --${name} 가 없다`)
      return m[1].toLowerCase()
    }
    // gray-900 · gray-700 · green-800 · red-700 · amber-800 · blue-700 · teal-700
    const TAILWIND = ['#111827', '#374151', '#166534', '#b91c1c', '#92400e', '#1d4ed8', '#0f766e']
    const names = ['text', 'text-dim', 'text-faint', 'green', 'red', 'amber', 'rise-down', 'teal-sig']
    for (const n of names) expect(TAILWIND).not.toContain(val(n))
    const lum = (hex: string) => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    }
    const ratio = (a: string, b: string) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
      return (x + 0.05) / (y + 0.05)
    }
    for (const n of names) for (const bg of [val('bg'), val('panel'), val('panel-soft')]) expect(ratio(val(n), bg)).toBeGreaterThanOrEqual(4.5)
  })
})

/*
 * 글씨 단계 지키기 — 디자인 6차 묶음 1 준비 커밋(plan.md 2-2 "1 준비"). 화면을 옮기기 전에 먼저 건다.
 * 브라우저에서 계산한 크기는 docs/design/audit.mjs 의 input-font · font-small 이 잰다. 여기서는 CSS 글을 본다.
 */
describe('글씨 단계 (디자인 6차)', () => {
  const styleFiles = [...files('src/styles', /\.css$/), 'src/index.css']
  const codeFiles = files('src', /\.tsx?$/).filter((f) => !/\.test\.tsx?$/.test(f) && !f.startsWith('src/test/'))
  // CSS 규칙(선택자 { 선언 }) — 주석을 지우고 가장 안쪽 블록만 본다(@media 안의 규칙도 잡힌다)
  const rules = (f: string) =>
    [...read(f).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
      f,
      selector: m[1].trim().replace(/\s+/g, ' '),
      body: m[2],
    }))

  it('아홉 단계 · 입력칸 · 단위 이름이 tokens.css 에 있다', () => {
    const names = ['screen-title', 'section-title', 'card-title', 'content', 'note', 'label', 'hero-num', 'summary-num', 'card-num']
    for (const n of names) {
      expect(tokens).toMatch(new RegExp(`--fs-${n}:\\s*\\d+px;`))
      expect(tokens).toMatch(new RegExp(`--fw-${n}:\\s*\\d00;`))
    }
    for (const n of ['--fs-input', '--unit-ratio', '--fs-unit']) expect(tokens).toContain(`${n}:`)
  })

  // plan.md D1: 옛 여섯 이름은 화면을 옮길 때마다 줄인다. 묶음마다 이 상한을 내리고, 묶음 7 끝에 0
  it('옛 글씨 이름(--fs-caption · sub · body · strong · title · big)을 쓰는 곳이 늘지 않는다', () => {
    const OLD_NAME_LIMIT = 191 // 디자인 6차 3b (기준선 215 → 준비 커밋 214 → 3b 에서 --fs-strong 23곳을 역할 이름으로)
    const uses = [...styleFiles, ...codeFiles].flatMap((f) => read(f).match(/var\(--fs-(?:caption|sub|body|strong|title|big)\)/g) ?? [])
    expect(uses.length).toBeLessThanOrEqual(OLD_NAME_LIMIT)
  })

  // plan.md D4: 옛 이름은 묶음 1 동안 폰에서도 PC 값 — 폰(미디어 쿼리)에서 옛 이름을 다시 정하지 않는다
  it('옛 글씨 이름은 tokens.css 의 :root 에서만 정한다', () => {
    const redefined = styleFiles.flatMap((f) =>
      read(f)
        .split('\n')
        .map((line, i) => ({ f, n: i + 1, line }))
        .filter(({ line }) => /^\s*--fs-(?:caption|sub|body|strong|title|big)\s*:/.test(line))
        .map(({ f, n }) => `${f}:${n}`),
    )
    expect(redefined.every((w) => w.startsWith('src/styles/tokens.css:'))).toBe(true)
    expect(redefined).toHaveLength(6)
  })

  // plan.md 2-2 3d: 폰(720px 이하)은 새 이름 세 개만 폰 값으로 덮어쓴다 — 화면 제목 22, 묶음 제목 17, 큰 숫자 32
  it('폰에서는 새 이름 세 개만 폰 값으로 바꾼다', () => {
    for (const [name, px] of [['screen-title', 22], ['section-title', 17], ['hero-num', 32]] as const)
      expect(tokens).toMatch(new RegExp(`--fs-${name}-phone:\\s*${px}px;`))
    const narrow = read('src/styles/components/narrow.css').replace(/\/\*[\s\S]*?\*\//g, '')
    const phoneRoot = /@media \(max-width: 720px\)\s*\{\s*:root\s*\{([^}]*)\}/.exec(narrow)
    expect(phoneRoot).not.toBeNull()
    const names = [...phoneRoot![1].matchAll(/(--fs-[\w-]+)\s*:\s*([^;]+);/g)].map((m) => `${m[1]}: ${m[2].trim()}`)
    expect(names).toEqual([
      '--fs-screen-title: var(--fs-screen-title-phone)',
      '--fs-section-title: var(--fs-section-title-phone)',
      '--fs-hero-num: var(--fs-hero-num-phone)',
    ])
  })

  // 완료 조건 3: 12px 미만 0 (3a 에서 폰 --fs-caption 11px, 3b 에서 리밸런싱 11px 두 곳을 뺐다)
  it('12px 보다 작은 글자 크기를 적은 곳이 없다', () => {
    const SMALL_LIMIT = 0
    const small = styleFiles.flatMap((f) =>
      read(f)
        .split('\n')
        .map((line, i) => ({ f, n: i + 1, line }))
        .filter(({ line }) => {
          const m = /(?:font-size|--fs-[\w-]+)\s*:\s*(\d+(?:\.\d+)?)px/.exec(line)
          return m !== null && Number(m[1]) < 12
        })
        .map(({ f, n, line }) => `${f}:${n} ${line.trim()}`),
    )
    expect(small.length, small.join('\n')).toBeLessThanOrEqual(SMALL_LIMIT)
  })

  // 완료 조건 3: 크기는 토큰 이름으로만 — 묶음 1 예외 표의 자리도 tokens.css 의 이름(--fs-x-*, --fs-logo)을 쓴다
  it('tokens.css 밖에서 font-size 에 값을 직접 쓰지 않는다', () => {
    const raw = [...styleFiles.filter((f) => !f.endsWith('/tokens.css'))].flatMap((f) =>
      read(f)
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .split('\n')
        .map((line, i) => ({ f, n: i + 1, line }))
        .filter(({ line }) => /font-size\s*:/.test(line) && !/font-size\s*:\s*(?:var\(--fs-[\w-]+\)|inherit|1em|100%)\s*;/.test(line))
        .map(({ f, line }) => `${f} ${line.trim()}`),
    )
    expect(raw).toEqual([])
  })

  // 디자인 6차 3c: 굵기도 역할 이름으로 — 크기와 짝인 --fw-* (로고만 --fw-logo)
  it('tokens.css 밖에서 font-weight 에 값을 직접 쓰지 않는다', () => {
    const raw = [...styleFiles.filter((f) => !f.endsWith('/tokens.css'))].flatMap((f) =>
      read(f)
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .split('\n')
        .filter((line) => /font-weight\s*:/.test(line) && !/font-weight\s*:\s*(?:var\(--fw-[\w-]+\)|inherit)\s*;/.test(line))
        .map((line) => `${f} ${line.trim()}`),
    )
    expect(raw).toEqual([])
  })

  // plan.md D5(막음): 16px 보다 작은 입력칸을 누르면 아이폰 사파리가 화면을 확대하고 되돌려주지 않는다
  it('폰(손가락)에서 입력칸 · 고르기 칸 · 긴 글 칸의 글자는 --fs-input 이고 16px 이상이다', () => {
    const defs = styleFiles.flatMap((f) => [...read(f).matchAll(/--fs-input:\s*([^;]+);/g)].map((m) => `${f} ${m[1].trim()}`))
    expect(defs.length).toBeGreaterThan(0)
    for (const d of defs) {
      const m = /(\d+(?:\.\d+)?)px$/.exec(d)
      expect(m && Number(m[1]), d).toBeGreaterThanOrEqual(16)
    }
    const login = read('src/styles/pages/login.css').replace(/\/\*[\s\S]*?\*\//g, '')
    const coarse = login.slice(login.indexOf('@media (pointer: coarse)'))
    expect(coarse).toMatch(/input,\s*select,\s*textarea\s*\{\s*font-size:\s*var\(--fs-input\);/)
    // 위 규칙을 이기는 규칙이 없어야 한다: 입력칸을 고르는 규칙이 글자 크기를 정하면 --fs-input 이거나,
    // 요소 이름만으로 고르고(같은 무게) login.css 보다 먼저 읽혀야 한다(PC 의 작은 입력칸 글자)
    const order = [...read('src/index.css').matchAll(/@import '\.\/(styles\/[^']+)'/g)].map((m) => `src/${m[1]}`)
    const loginAt = order.indexOf('src/styles/pages/login.css')
    expect(loginAt).toBeGreaterThan(0)
    const bad = styleFiles
      .flatMap(rules)
      .filter(({ selector, body }) => /(?:^|[\s,>+~(])(?:input|select|textarea)\b/.test(selector) && /font-size\s*:/.test(body))
      .filter(({ f, selector, body }) => {
        if (/font-size\s*:\s*var\(--fs-input\)/.test(body)) return false
        const bareElements = selector.split(',').every((s) => /^(?:input|select|textarea|button)$/.test(s.trim()))
        const before = order.indexOf(f) >= 0 && order.indexOf(f) < loginAt
        return !(bareElements && before)
      })
      .map(({ f, selector }) => `${f} ${selector}`)
    expect(bad).toEqual([])
  })
})

// 디자인 6차 커밋 2 (완료 조건 1): 원티드 산스 한 가지, 받는 글꼴 파일 하나 307,200 바이트(300 KiB) 이하, swap.
// 브라우저에서 불러온 상태(loaded)와 본문 계산 글꼴은 docs/design/audit.mjs 의 font-missing 이 잰다.
describe('글꼴 (디자인 6차)', () => {
  type FsSize = { statSync(path: string): { size: number } }
  const faces = [...tokens.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1])

  it('@font-face 는 원티드 산스 하나 — 가변 400~800, swap, 파일 307,200 바이트 이하', () => {
    expect(faces).toHaveLength(1)
    const face = faces[0]
    expect(face).toMatch(/font-family:\s*'Wanted Sans';/)
    expect(face).toMatch(/font-weight:\s*400 800;/)
    expect(face).toMatch(/font-display:\s*swap;/)
    const url = /url\('\.\.\/(assets\/fonts\/[^']+\.woff2)'\)/.exec(face)
    expect(url).not.toBeNull()
    const size = (fs as unknown as FsSize).statSync(`${cwd}/src/${url![1]}`).size
    expect(size).toBeLessThanOrEqual(307_200)
    const fontFiles = fs.readdirSync(`${cwd}/src/assets/fonts`).filter((n) => /\.(woff2?|ttf|otf)$/.test(n))
    expect(fontFiles).toEqual([url![1].split('/').pop()])
  })

  it('본문 글꼴의 첫 이름이 Wanted Sans 이고, 뺀 두 글꼴 이름이 화면 코드 · 스타일에 없다', () => {
    expect(tokens).toMatch(/--font-sans:\s*'Wanted Sans',/)
    expect(tokens).not.toContain('--font-summary-num')
    const all = [...files('src', /\.(css|tsx?)$/).filter((f) => !/\.test\.tsx?$/.test(f)), 'index.html']
    const found = all.filter((f) => /pretendard|spoqa/i.test(read(f)))
    expect(found).toEqual([])
  })
})
