(() => {
  'use strict'

  const $ = (id) => document.getElementById(id)

  const storyEl = $('story')
  const stage = $('stage')
  const navWords = [...document.querySelectorAll('#site-nav .sn-word')]
  const skies = [...document.querySelectorAll('#sky .sky-l')]

  const LR = (window.LR = {
    p: 0,
    m: 0,
    s2: 0,
    q: 0,
    scan: 0,
    lens: { cx: 960, cy: 540, w: 560, tilt: -4.7 }
  })

  let lensFade = 0
  let Q = 0

  const isMob = () => window.innerWidth <= 860

  // ===== 1. Вступление: стекло закладки идёт за курсором и увеличивает картину и слова =====
  const zoomBox = $('zoom'), lensEl = $('lens'), heroTitle = $('hero-title')
  const LW = 584, LH = 284 // исходный размер рамки
  const ZOOM = 1.55

  // Под стеклом лежит вторая копия экрана: та же картина и те же слова, только крупнее
  zoomBox.innerHTML = '<div class="sky-l is-morning"></div>'
  ;['hero-title', 'hero-sub', 'hero-cta'].forEach((id) => {
    const twin = $(id).cloneNode(true)
    twin.dataset.twin = id
    twin.removeAttribute('id'); twin.removeAttribute('href')
    zoomBox.appendChild(twin)
  })

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let vw = 1, vh = 1, home = { x: 0, y: 0 }, lensK = 1, titleBox = null
  function measureHero() {
    vw = stage.clientWidth; vh = stage.clientHeight
    lensK = isMob() ? Math.min(0.62, (vw * 0.8) / LW) : Math.max(0.72, Math.min(1.12, vw / 1500))
    zoomBox.style.width = vw + 'px'; zoomBox.style.height = vh + 'px'
    home = { x: vw * (isMob() ? 0.5 : 0.56), y: vh * (isMob() ? 0.56 : 0.63) }
    titleBox = { top: heroTitle.offsetTop, bottom: heroTitle.offsetTop + heroTitle.offsetHeight }
  }
  measureHero()
  window.addEventListener('resize', measureHero)
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureHero)

  let lx = home.x, ly = home.y, aimX = home.x, aimY = home.y
  let held = false, lastMove = -1e9, tilt = 0
  let realSec = 14 * 3600 + 59 * 60, bookSec = 17.78, slow = 1, t = 0, last = performance.now()

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' && !held) return
    aimX = e.clientX; aimY = e.clientY - (e.pointerType === 'touch' ? 60 : 0)
    lastMove = performance.now()
  })
  lensEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return
    held = true
    try { lensEl.setPointerCapture(e.pointerId) } catch (_) {}
  })
  ;['pointerup', 'pointercancel'].forEach((ev) => window.addEventListener(ev, () => { held = false }))
  document.addEventListener('pointerleave', () => { lastMove = -1e9 })

  const t1 = $('t1'), t2 = $('t2'), rate = $('rate')
  const p2 = (n) => String(n).padStart(2, '0')
  const formatReal = (sec) => `${p2(Math.floor(sec / 3600) % 24)}.${p2(Math.floor((sec % 3600) / 60))}.${p2(Math.floor(sec % 60))}.${p2(Math.floor((sec * 100) % 100))}`
  const formatBook = (sec) => `${p2(Math.floor(sec / 60) % 100)}.${p2(Math.floor(sec % 60))}.${p2(Math.floor((sec * 100) % 100))}`

  function moveLens(dt, now) {
    // Пока курсор молчит, стекло само медленно читает заголовок
    let gx = aimX, gy = aimY
    if (now - lastMove > 4000 && !held) {
      const w = still ? 0 : 1
      gx = home.x + Math.sin(t * 0.32) * vw * 0.2 * w
      gy = home.y - vh * 0.16 * w + Math.cos(t * 0.45) * vh * 0.17 * w
    }
    // Уходя к следующей главе, стекло возвращается в середину: там его ждёт объёмная закладка
    const back = sm(0, 0.16, LR.p)
    gx += (vw * 0.5 - gx) * back; gy += (vh * 0.5 - gy) * back

    const k = 1 - Math.exp(-dt * (6 + back * 10)), prev = lx
    lx += (gx - lx) * k; ly += (gy - ly) * k
    const lean = Math.max(-7, Math.min(7, (lx - prev) / Math.max(dt, 0.008) * 0.006))
    tilt += (lean * (1 - back) - tilt) * Math.min(1, dt * 7)

    lensEl.style.transform = `translate3d(${(lx - LW / 2).toFixed(1)}px,${(ly - LH / 2).toFixed(1)}px,0) rotate(${tilt.toFixed(2)}deg) scale(${lensK.toFixed(4)})`
    lensEl.style.opacity = 1 - lensFade
    zoomBox.style.transform = `translate(${LW / 2}px,${LH / 2}px) rotate(${(-tilt).toFixed(2)}deg) scale(${(ZOOM / lensK).toFixed(4)}) translate(${(-lx).toFixed(1)}px,${(-ly).toFixed(1)}px)`

    const half = (LH * lensK) / 2
    const reading = ly + half * 0.6 > titleBox.top && ly - half * 0.6 < titleBox.bottom && LR.p < 0.04
    slow += ((reading ? 0.1 : 1) - slow) * Math.min(1, dt * 4)
    realSec += dt * slow
    if (reading) bookSec += dt
    t1.textContent = formatReal(realSec); t2.textContent = formatBook(bookSec)
    rate.textContent = '×' + slow.toFixed(2)

    LR.lens.cx = lx; LR.lens.cy = ly; LR.lens.w = 560 * lensK
  }

  // ===== 3. Смысловой скролл-движок (чистые плавные переходы без наложения 2D на 3D) =====
  const s2 = $('s2'), s3 = $('s3'), s4 = $('s4'), s5 = $('s5'), veil = $('veil')
  const menuOrb = $('menu-orb'), chapterMenu = $('chapter-menu')
  const menuItems = [...document.querySelectorAll('#chapter-menu .cm-item')]
  const heroParts = [heroTitle, $('hero-sub'), $('hero-cta')]

  const clamp01 = (v) => Math.min(1, Math.max(0, v))
  const sm = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u) }

  // Середины плато для каждой из 5 глав
  const CHAPTER_SCROLL_STOPS = [0.0, 0.28, 0.53, 0.77, 1.0]

  // ===== Засовы: дальше главы не пролистать, пока её действие не закончено =====
  // Лента страницы просто заканчивается на закрытой главе, поэтому прокрутка упирается сама, без рывков.
  // Назад листать можно всегда; переход из меню открывает всё, что было до выбранной главы.
  const GATES = { 1: 0.32, 2: 0.57, 3: 0.8 }
  const GATE_KEY = 'lumread-gates'
  const openGates = new Set()
  try { JSON.parse(sessionStorage.getItem(GATE_KEY) || '[]').forEach((n) => openGates.add(n)) } catch (_) {}

  const closedGate = () => [1, 2, 3].find((n) => !openGates.has(n)) || 0
  const storySpan = () => GATES[closedGate()] || 1
  const syncStoryLength = () => storyEl && storyEl.style.setProperty('--story-span', storySpan())

  function openGate(...list) {
    list.forEach((n) => openGates.add(n))
    try { sessionStorage.setItem(GATE_KEY, JSON.stringify([...openGates])) } catch (_) {}
    syncStoryLength()
    LR.hideGateNote()
  }
  LR.openGate = openGate

  const gateNote = $('gate-note'), gateNoteText = $('gate-note-text')
  let gateTimer = 0
  LR.gateTask = {
    1: () => ({ text: 'закладка тебя ещё не знает: приложи палец к отпечатку', target: LR.s2 > 0.9 && $('scan').classList.contains('is-back') ? document.querySelector('#s2-dock [data-zone="3"]') : $('scan') })
  }
  LR.showGateNote = (n) => {
    const task = LR.gateTask[n] && LR.gateTask[n]()
    if (!task || !gateNote) return
    if (!gateNote.classList.contains('show') && task.target) {
      task.target.classList.add('is-nudged')
      setTimeout(() => task.target.classList.remove('is-nudged'), 1000)
    }
    gateNoteText.textContent = task.text
    gateNote.classList.add('show')
    clearTimeout(gateTimer)
    gateTimer = setTimeout(() => gateNote.classList.remove('show'), 2600)
  }

  LR.hideGateNote = () => gateNote && gateNote.classList.remove('show')

  // Полная длина ленты в пикселях, даже когда она укорочена
  const maxScrollY = () => {
    const span = storySpan()
    const vh = (storyEl ? storyEl.offsetHeight : window.innerHeight) / (600 * span + 100)
    return Math.max(1, vh * 700 - window.innerHeight)
  }
  syncStoryLength()

  // Пока открыто оглавление или выбор эмоции, страница под ними стоит на месте
  const pageHeld = () => chapterMenu.classList.contains('open') || $('ch2-emo-modal').classList.contains('show')
  const canScrollInside = (el) => {
    const box = el && el.closest && el.closest('#ch2-emo-modal')
    return Boolean(box && box.scrollHeight > box.clientHeight + 1)
  }
  const atStoryEnd = () => window.scrollY >= document.documentElement.scrollHeight - window.innerHeight - 3
  const pushForward = () => { if (closedGate() && atStoryEnd()) LR.showGateNote(closedGate()) }

  window.addEventListener('wheel', (e) => {
    if (pageHeld()) { if (!canScrollInside(e.target)) e.preventDefault(); return }
    if (e.deltaY > 3 && !e.defaultPrevented) pushForward()
  }, { passive: false })

  let touchY = 0
  window.addEventListener('touchstart', (e) => { touchY = e.touches[0].clientY }, { passive: true })
  window.addEventListener('touchmove', (e) => {
    if (pageHeld()) { if (e.cancelable && !canScrollInside(e.target)) e.preventDefault(); return }
    if (e.target && e.target.closest && e.target.closest('.ch2-book.is-loupe-touch, .ch2-book.is-marking')) return
    if (touchY - e.touches[0].clientY > 44) pushForward()
  }, { passive: false })

  window.addEventListener('keydown', (e) => {
    const onControl = e.target.closest && e.target.closest('button, a, input, [role="button"]')
    const forward = ['ArrowDown', 'PageDown', 'End'].includes(e.key) || (e.key === ' ' && !onControl)
    if (!forward && !['ArrowUp', 'PageUp', 'Home'].includes(e.key)) return
    if (pageHeld()) e.preventDefault()
    else if (forward) pushForward()
  })

  function scrollFractionToPQ(s) {
    const p = sm(0.08, 0.20, s)
    const q = sm(0.36, 0.45, s) + sm(0.61, 0.69, s) + sm(0.84, 0.92, s)
    return { p, q }
  }

  let targetP = 0, targetQ = 0, curP = 0, curQ = 0

  function readScrollTarget(instant = false) {
    const s = clamp01(window.scrollY / maxScrollY())
    const { p, q } = scrollFractionToPQ(s)
    targetP = p; targetQ = q
    if (window.ENG) window.ENG.pourSand(s)
    if (instant) { curP = p; curQ = q; apply(curP); applyQ(curQ) }
  }

  window.addEventListener('scroll', () => readScrollTarget(false), { passive: true })
  window.addEventListener('resize', () => readScrollTarget(true))

  const currentChapterIndex = () => (LR.p < 0.5 ? 0 : Math.min(4, Math.max(1, Math.round(Q) + 1)))

  function updateGlobalMenuState() {
    const ch = currentChapterIndex()
    document.body.dataset.ch = ch
    navWords.forEach((w) => w.classList.toggle('is-current', Number(w.dataset.ch) === ch))
    menuItems.forEach((btn) => btn.classList.toggle('is-current', Number(btn.dataset.go) === ch))
  }

  const cmCloseBtn = $('cm-close')
  const cmScenes = [...document.querySelectorAll('#chapter-menu .cm-scene')]

  function setMenuPreview(idx) {
    const i = Math.max(0, Math.min(4, Number(idx) || 0))
    chapterMenu.dataset.preview = String(i)
    cmScenes.forEach((sc) => sc.classList.toggle('is-on', Number(sc.dataset.cmScene) === i))
  }

  const openChapterMenu = () => {
    setMenuPreview(currentChapterIndex())
    chapterMenu.classList.add('open')
    chapterMenu.setAttribute('aria-hidden', 'false')
    menuOrb && menuOrb.setAttribute('aria-expanded', 'true')
  }
  const closeChapterMenu = () => {
    chapterMenu.classList.remove('open')
    chapterMenu.setAttribute('aria-hidden', 'true')
    menuOrb && menuOrb.setAttribute('aria-expanded', 'false')
  }

  if (menuOrb) {
    menuOrb.addEventListener('click', (e) => {
      e.stopPropagation()
      chapterMenu.classList.contains('open') ? closeChapterMenu() : openChapterMenu()
    })
  }
  if (cmCloseBtn) cmCloseBtn.addEventListener('click', closeChapterMenu)

  menuItems.forEach((btn) => {
    btn.addEventListener('pointerenter', () => setMenuPreview(btn.dataset.cmIdx))
    btn.addEventListener('focus', () => setMenuPreview(btn.dataset.cmIdx))
  })

  // Небо меняется раньше, чем приходит глава: картины перетекают одна в другую
  function paintSky() {
    const seen = [1, sm(0.1, 0.7, LR.p), sm(0.2, 0.8, Q), sm(1.2, 1.8, Q), sm(2.2, 2.8, Q)]
    skies.forEach((el, i) => {
      el.style.opacity = seen[i].toFixed(3)
      el.style.visibility = seen[i] < 0.004 || seen.slice(i + 1).some((v) => v > 0.996) ? 'hidden' : 'visible'
    })
  }

  function apply(p) {
    LR.p = p
    const out = sm(0, 0.52, p)
    heroParts.forEach((el) => {
      el.style.opacity = 1 - out
      el.style.transform = `translateY(${(-60 * out).toFixed(1)}px)`
      el.style.pointerEvents = out > 0.5 ? 'none' : ''
    })
    stage.style.visibility = p > 0.985 ? 'hidden' : ''
    paintSky()

    lensFade = sm(0.05, 0.4, p)
    if (lensEl) lensEl.style.opacity = 1 - lensFade

    LR.s2 = sm(0.08, 0.54, p) * (1 - sm(0.06, 0.48, Q))
    s2.style.opacity = LR.s2
    s2.style.visibility = LR.s2 > 0.01 ? 'visible' : 'hidden'

    LR.m = Math.min(1, Math.max(0, (p - 0.08) / 0.7))
    s2.style.setProperty('--ch', sm(0.6, 0.85, p))
    s2.style.setProperty('--ui', sm(0.74, 0.94, p))
    s2.classList.toggle('ui-on', p > 0.74 && Q < 0.25)

    if (p < 0.5) resetScan()
    updateGlobalMenuState()
  }

  // Последовательное затухание и проявление глав (никогда не мешаются 2D и 3D в одном кадре!)
  function applyQ(q) {
    Q = q; LR.q = q

    // Глава 1 плавно уходит к q = 0.48
    const out1 = sm(0.05, 0.48, q)
    LR.s2 = sm(0.08, 0.54, LR.p) * (1 - out1)
    s2.style.opacity = LR.s2
    s2.style.visibility = LR.s2 > 0.01 ? 'visible' : 'hidden'
    s2.style.transform = `translateY(${(-26 * out1).toFixed(1)}px)`
    s2.classList.toggle('ui-on', LR.p > 0.74 && q < 0.22)

    // Глава 2 входит с q = 0.52..0.95 и уходит с q = 1.05..1.48
    const in2 = sm(0.52, 0.95, q)
    const out2 = sm(1.05, 1.48, q)
    const o3 = in2 * (1 - out2)
    s3.style.opacity = o3
    s3.style.visibility = o3 > 0.01 ? 'visible' : 'hidden'
    s3.style.transform = `translateY(${((1 - in2) * 26 - out2 * 26).toFixed(1)}px)`
    try { if (window.CH2 && window.CH2.setActive) window.CH2.setActive(o3 > 0.45) } catch (e) {}

    // Глава 3 входит с q = 1.52..1.95 и уходит с q = 2.05..2.48
    const in3 = sm(1.52, 1.95, q)
    const out3 = sm(2.05, 2.48, q)
    const o4 = in3 * (1 - out3)
    s4.style.opacity = o4
    s4.style.visibility = o4 > 0.01 ? 'visible' : 'hidden'
    s4.style.transform = `translateY(${((1 - in3) * 26 - out3 * 26).toFixed(1)}px)`
    try { if (window.CH3 && window.CH3.setActive) window.CH3.setActive(o4 > 0.45) } catch (e) {}

    // Глава 4 входит с q = 2.52..2.95
    const in4 = sm(2.52, 2.95, q)
    s5.style.opacity = in4
    s5.style.visibility = in4 > 0.01 ? 'visible' : 'hidden'
    s5.style.transform = `translateY(${((1 - in4) * 26).toFixed(1)}px)`
    try { if (window.CH4 && window.CH4.setActive) window.CH4.setActive(in4 > 0.45) } catch (e) {}

    paintSky()
    if (q > 0.22) resetScan()
    if (o3 <= 0.45) hideCh2HeldBookmark()
    updateGlobalMenuState()
  }

  function navigateTo(ch) {
    closeChapterMenu()
    const idx = Math.max(0, Math.min(4, Number(ch) || 0))
    openGate(...[1, 2, 3].filter((n) => n < idx))
    const destY = Math.round(CHAPTER_SCROLL_STOPS[idx] * maxScrollY())
    if (Math.abs(idx - currentChapterIndex()) > 1 && veil) {
      veil.classList.add('on')
      setTimeout(() => {
        resetScan()
        window.scrollTo({ top: destY, behavior: 'instant' })
        readScrollTarget(true)
        requestAnimationFrame(() => veil.classList.remove('on'))
      }, 260)
    } else {
      window.scrollTo({ top: destY, behavior: 'smooth' })
    }
  }
  LR.navigateTo = navigateTo

  document.querySelectorAll('[data-go]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault()
      const go = Number(el.dataset.go), then = el.dataset.then && document.querySelector(el.dataset.then)
      const near = currentChapterIndex() === go
      if (!near) navigateTo(go)
      // Слово из строки меню ведёт не просто в главу, а сразу к нужному месту в ней
      if (then) setTimeout(() => then.click(), near ? 0 : 1100)
    })
  })
  const heroCta = $('hero-cta')
  if (heroCta) heroCta.addEventListener('click', (e) => { e.preventDefault(); navigateTo(1) })

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && chapterMenu.classList.contains('open')) closeChapterMenu()
  })

  // ===== 4. Глава 2: мгновенная закладка под курсором + голографическая анимация выбора эмоции =====
  const ch2BmBtn = $('ch2-bookmark-btn')
  const ch2BookEl = $('ch2-book')
  const ch2HeldBm = $('ch2-held-bm')

  let ch2PtrX = window.innerWidth * 0.72, ch2PtrY = window.innerHeight * 0.5
  let ch2SmoothX = ch2PtrX, ch2SmoothY = ch2PtrY, ch2Tilt = 0, ch2OverBook = false

  const isCh2BookmarkLifted = () =>
    ch2BmBtn && ch2BmBtn.classList.contains('is-lifted') && s3 && s3.style.visibility === 'visible'
  const hideCh2HeldBookmark = () => { if (ch2HeldBm) ch2HeldBm.classList.remove('is-shown') }

  if (ch2BmBtn && ch2HeldBm) {
    ch2BmBtn.addEventListener('click', (e) => {
      ch2PtrX = e.clientX || window.innerWidth * 0.75
      ch2PtrY = e.clientY || window.innerHeight * 0.5
      ch2SmoothX = ch2PtrX; ch2SmoothY = ch2PtrY
      requestAnimationFrame(() => {
        ch2HeldBm.classList.toggle('is-shown', isCh2BookmarkLifted() && !ch2OverBook)
      })
    })

    window.addEventListener('pointermove', (e) => {
      ch2PtrX = e.clientX; ch2PtrY = e.clientY
      if (!isCh2BookmarkLifted()) { ch2HeldBm.classList.remove('is-shown'); return }
      if (ch2BookEl) {
        const r = ch2BookEl.getBoundingClientRect()
        ch2OverBook = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
      } else ch2OverBook = false
      ch2HeldBm.classList.toggle('is-shown', !ch2OverBook)
    })
  }

  // Мягкий 3D-наклон закладки за курсором в окне выбора эмоции
  const emoModalEl = $('ch2-emo-modal')
  const emoShellEl = $('ch2-emo-bm-shell')
  const emoPageEl = document.querySelector('#ch2-emo-modal .emo-page')

  if (emoModalEl && emoShellEl) {
    emoModalEl.addEventListener('pointermove', (e) => {
      if (!emoModalEl.classList.contains('show')) return
      const nx = (e.clientX / window.innerWidth - 0.5) * 2
      const ny = (e.clientY / window.innerHeight - 0.5) * 2
      emoShellEl.style.setProperty('--ry', `${(nx * 10).toFixed(2)}deg`)
      emoShellEl.style.setProperty('--rx', `${(-ny * 7).toFixed(2)}deg`)
      // Свет скользит по странице за курсором
      const r = emoPageEl.getBoundingClientRect()
      const at = (v, from, size) => `${Math.max(4, Math.min(96, ((v - from) / size) * 100)).toFixed(1)}%`
      emoPageEl.style.setProperty('--lx', at(e.clientX, r.left, r.width))
      emoPageEl.style.setProperty('--ly', at(e.clientY, r.top, r.height))
    })
  }

  // ===== 5. Главный цикл =====
  function frame(now) {
    requestAnimationFrame(frame)
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now

    const dp = targetP - curP, dq = targetQ - curQ
    if (Math.abs(dp) > 0.0004 || Math.abs(dq) > 0.0004) {
      const kScroll = 1 - Math.exp(-dt * 6.4)
      curP += dp * kScroll; curQ += dq * kScroll
      if (Math.abs(targetP - curP) <= 0.0004) curP = targetP
      if (Math.abs(targetQ - curQ) <= 0.0004) curQ = targetQ
      apply(curP); applyQ(curQ)
    }

    if (ch2HeldBm && ch2HeldBm.classList.contains('is-shown')) {
      const prevX = ch2SmoothX
      const kBm = Math.min(1, dt * 18)
      ch2SmoothX += (ch2PtrX - ch2SmoothX) * kBm
      ch2SmoothY += (ch2PtrY - ch2SmoothY) * kBm
      const vx = (ch2SmoothX - prevX) / Math.max(dt, 0.008)
      ch2Tilt += (Math.max(-5, Math.min(5, vx * 0.004)) - ch2Tilt) * Math.min(1, dt * 10)
      ch2HeldBm.style.transform = `translate3d(${ch2SmoothX.toFixed(1)}px, ${ch2SmoothY.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${ch2Tilt.toFixed(2)}deg)`
    }

    if (LR.p > 0.985) return
    t += dt
    moveLens(dt, now)
  }
  requestAnimationFrame(frame)

  // ===== 6. Сканер отпечатка =====
  const scanEl = $('scan'), scanPrg = $('scan-prg'), scanCap = $('scan-cap'), scanRes = $('scan-result')
  let scanHold = false, scanDone = false, scanRaf = 0

  function resetScan() {
    if (!scanDone && LR.scan === 0 && !scanHold && !scanRes.classList.contains('show')) return
    scanHold = false; scanDone = false; LR.scan = 0; cancelAnimationFrame(scanRaf)
    scanPrg.style.strokeDashoffset = 1
    scanCap.textContent = 'удерживай'
    scanRes.classList.remove('show'); scanRes.setAttribute('aria-hidden', 'true')
  }

  function scanTick(lastTime) {
    const now = performance.now(), dt = (now - lastTime) / 1000
    LR.scan = Math.min(1, Math.max(0, LR.scan + (scanHold ? dt / 1.85 : -dt / 0.75)))
    scanPrg.style.strokeDashoffset = 1 - LR.scan
    scanCap.textContent = scanDone ? 'сохранено' : LR.scan > 0 ? `${Math.round(LR.scan * 100)}%` : 'удерживай'
    if (LR.scan >= 1 && !scanDone) {
      scanDone = true; scanHold = false; scanCap.textContent = 'сохранено'
      if (window.ENG) $('sr-art').innerHTML = window.ENG.bookplate(Math.floor(Math.random() * 1e6))
      $('sr-date').textContent = new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
      scanRes.classList.add('show'); scanRes.setAttribute('aria-hidden', 'false')
      openGate(1)
      return
    }
    if (LR.scan > 0 || scanHold) scanRaf = requestAnimationFrame(() => scanTick(now))
  }

  scanEl.addEventListener('pointerdown', (e) => {
    if (scanDone) return
    e.preventDefault(); e.stopPropagation()
    try { scanEl.setPointerCapture(e.pointerId) } catch (_) {}
    scanHold = true; cancelAnimationFrame(scanRaf); scanTick(performance.now())
  })
  ;['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => {
    scanEl.addEventListener(ev, () => {
      scanHold = false
    })
  })

  // То же с клавиатуры: удерживать пробел или Enter
  const isHoldKey = (e) => e.key === ' ' || e.key === 'Enter'
  scanEl.addEventListener('keydown', (e) => {
    if (!isHoldKey(e)) return
    e.preventDefault()
    if (scanDone || scanHold) return
    scanHold = true; cancelAnimationFrame(scanRaf); scanTick(performance.now())
  })
  scanEl.addEventListener('keyup', (e) => { if (isHoldKey(e)) scanHold = false })
  scanEl.addEventListener('blur', () => { scanHold = false })

  $('to-ch2').addEventListener('click', () => { resetScan(); navigateTo(2) })

  readScrollTarget(true)
})()
