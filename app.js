(() => {
  'use strict'

  const $ = (id) => document.getElementById(id)

  const storyEl = $('story')
  const stage = $('stage')
  const srFill = $('sr-fill')
  const washEl = $('chapter-wash')
  const navLinks = [...document.querySelectorAll('#site-nav .sn-link')]
  const snExpand = $('sn-expand')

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
  let scale = 1

  const isMob = () => window.innerWidth <= 860

  function fit() {
    if (isMob()) {
      scale = 1
      stage.style.transform = 'none'
    } else {
      scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080)
      stage.style.transform = `translate(${-960 * scale}px, ${-540 * scale}px) scale(${scale})`
    }
  }
  window.addEventListener('resize', fit)
  fit()

  // ===== 1. Печатная машинка в Главе 0 =====
  const TW_TEXT = 'закладка, которая замедляет время во время чтения'
  const twLive = $('tw-live')
  const twCaret = $('tw-caret')

  function startTypewriter() {
    if (!twLive) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      twLive.textContent = TW_TEXT
      if (twCaret) twCaret.classList.add('is-done')
      return
    }
    let idx = 0
    twLive.textContent = ''
    const typeNext = () => {
      idx++
      twLive.textContent = TW_TEXT.slice(0, idx)
      if (idx < TW_TEXT.length) {
        const ch = TW_TEXT[idx - 1]
        setTimeout(typeNext, ch === ',' ? 140 : 30 + Math.random() * 20)
      } else if (twCaret) {
        twCaret.classList.add('is-done')
      }
    }
    setTimeout(typeNext, 320)
  }
  startTypewriter()

  // ===== 2. Книжные обрезки, линза и таймеры Главы 0 =====
  const zoomBox = $('zoom')
  const lensEl = $('lens')
  const stickerEl = $('sticker')
  const papers = [...document.querySelectorAll('#papers .paper')]

  const PA = [742 / 1216, 603 / 819, 560 / 752]
  const WC = PA.map((a) => Math.round(650 * Math.sqrt(PA[0] / a)))
  const SLOT = {
    C: { x: 1090, y: 742, k: 1.0, r: 1.5, b: 0, d: 0.55 },
    L: { x: 150, y: 760, k: 0.78, r: -7, b: 1, d: 1.25 },
    R: { x: 1790, y: 748, k: 0.85, r: 6, b: 1, d: 1.25 }
  }
  const slotOf = ['C', 'R', 'L']

  const BOOK_CLIPPINGS = [
    {
      w: 1216, h: 742, seed: 11, spine: 'left', paperTop: '#f5ede0', paperBot: '#e8dcc7',
      header: 'ДЖЕЙН ОСТЕН  ·  ГОРДОСТЬ И ПРЕДУБЕЖДЕНИЕ', page: '— 84 —', fontSize: 31, lineHeight: 47,
      paragraphs: [
        '«Право, нет на свете удовольствия, которое могло бы сравниться с чтением! Всё надоедает гораздо скорее, чем книга. Когда у меня будет свой дом, я буду чувствовать себя совершенно несчастной, если в нём не окажется прекрасной библиотеки.»',
        'Элизабет подняла глаза от страницы и невольно улыбнулась. В тишине гостиной слышалось лишь ровное тиканье каминных часов да шелест перевёрнутого листа — и казалось, будто сам вечер замедлил свой ход.'
      ]
    },
    {
      w: 1092, h: 804, seed: 29, spine: 'right', paperTop: '#f1ece2', paperBot: '#e3dacb',
      header: 'Ф. М. ДОСТОЕВСКИЙ  ·  БЕЛЫЕ НОЧИ', page: '— 19 —', fontSize: 30, lineHeight: 46,
      paragraphs: [
        'Была чудная ночь, такая ночь, которая разве только и может быть тогда, когда мы молоды, любезный читатель. Небо было такое звёздное, такое светлое небо, что, взглянув на него, невольно нужно было спросить себя: неужели же могут жить под таким небом разные сердитые и капризные люди?',
        'Есть что-то неизъяснимо трогательное в нашей петербургской природе, когда она, с наступлением весны, вдруг выкажет всю мощь свою...'
      ]
    },
    {
      w: 1080, h: 804, seed: 47, spine: 'left', paperTop: '#f2e8d6', paperBot: '#e2d3b9',
      header: 'ШАРЛОТТА БРОНТЕ  ·  ДЖЕЙН ЭЙР', page: '— 11 —', fontSize: 30, lineHeight: 46,
      paragraphs: [
        'Забравшись на подоконник, я поджала под себя ноги и задёрнула красную штору; так я оказалась в двойном укрытии. Справа складки алой материи заслоняли меня от комнаты, слева прозрачные стёкла защищали от хмурого дня.',
        'Время от времени, переворачивая страницу книги, я поглядывала на зимний вечер за окном. С книгой на коленях я чувствовала себя счастливой.'
      ]
    }
  ]

  function buildBookClipping(clip) {
    const { w, h, seed } = clip
    let s = seed * 9301 + 49297
    const rand = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 }

    const sharp = document.createElement('canvas')
    sharp.width = w; sharp.height = h
    const ctx = sharp.getContext('2d')
    const mX = 26, mY = 24, pw = w - mX * 2, ph = h - mY * 2

    const traceClipping = () => {
      const steps = 42
      ctx.beginPath()
      ctx.moveTo(mX, mY)
      for (let i = 1; i <= steps; i++) {
        const t = i / steps
        ctx.lineTo(mX + pw * t, mY + (i === steps ? 0 : Math.sin(t * 17 + seed) * 1.4 + (rand() - 0.5) * 2.2))
      }
      ctx.lineTo(mX + pw, mY + ph)
      for (let i = steps - 1; i >= 0; i--) {
        const t = i / steps
        ctx.lineTo(mX + pw * t, mY + ph + (i === 0 ? 0 : Math.cos(t * 19 + seed) * 1.5 + (rand() - 0.5) * 2.2))
      }
      ctx.closePath()
    }

    ctx.save()
    traceClipping()
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 9
    ctx.fillStyle = clip.paperTop; ctx.fill()
    ctx.restore()

    ctx.save()
    traceClipping(); ctx.clip()
    const bg = ctx.createLinearGradient(mX, mY, mX + pw, mY + ph)
    bg.addColorStop(0, clip.paperTop); bg.addColorStop(1, clip.paperBot)
    ctx.fillStyle = bg; ctx.fillRect(mX, mY, pw, ph)

    const spineW = 105
    const sx0 = clip.spine === 'left' ? mX : mX + pw
    const sx1 = clip.spine === 'left' ? mX + spineW : mX + pw - spineW
    const sg = ctx.createLinearGradient(sx0, 0, sx1, 0)
    sg.addColorStop(0, 'rgba(66, 50, 32, 0.24)'); sg.addColorStop(0.45, 'rgba(66, 50, 32, 0.07)'); sg.addColorStop(1, 'rgba(66, 50, 32, 0)')
    ctx.fillStyle = sg; ctx.fillRect(clip.spine === 'left' ? mX : mX + pw - spineW, mY, spineW, ph)

    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(118, 96, 68, 0.045)' : 'rgba(255, 252, 244, 0.08)'
      ctx.fillRect(mX + rand() * pw, mY + rand() * ph, 2 + (i % 3), 2)
    }

    const padX = clip.spine === 'left' ? 104 : 84
    const rightPad = clip.spine === 'right' ? 104 : 84
    const textW = pw - padX - rightPad, textX = mX + padX

    ctx.fillStyle = '#6c5a45'; ctx.font = '500 18px Georgia, serif'; ctx.fillText(clip.header, textX, mY + 64)
    ctx.fillStyle = 'rgba(104, 86, 64, 0.3)'; ctx.fillRect(textX, mY + 82, textW, 1.5)
    ctx.fillStyle = '#211b15'; ctx.font = `400 ${clip.fontSize}px Georgia, serif`

    const indent = 44
    let curY = mY + 144
    clip.paragraphs.forEach((para) => {
      let line = '', isFirst = true
      for (const word of para.split(' ')) {
        const test = line ? `${line} ${word}` : word
        if (ctx.measureText(test).width > (isFirst ? textW - indent : textW) && line) {
          ctx.fillText(line, textX + (isFirst ? indent : 0), curY)
          curY += clip.lineHeight; line = word; isFirst = false
        } else line = test
      }
      if (line) { ctx.fillText(line, textX + (isFirst ? indent : 0), curY); curY += clip.lineHeight + 18 }
    })

    ctx.save(); ctx.textAlign = 'center'; ctx.fillStyle = '#6a5844'; ctx.font = '400 22px Georgia, serif'
    ctx.fillText(clip.page, mX + pw / 2, mY + ph - 38); ctx.restore()

    traceClipping(); ctx.strokeStyle = 'rgba(116, 94, 68, 0.28)'; ctx.lineWidth = 2; ctx.stroke()
    ctx.restore()

    const blur = document.createElement('canvas')
    blur.width = Math.round(w * 1.2); blur.height = Math.round(h * 1.2)
    const bctx = blur.getContext('2d')
    bctx.filter = 'blur(16px)'; bctx.drawImage(sharp, w * 0.1, h * 0.1)
    return { sharpUrl: sharp.toDataURL('image/png'), blurUrl: blur.toDataURL('image/png') }
  }

  const crispClipUrls = []
  papers.forEach((el, i) => {
    const clip = BOOK_CLIPPINGS[i]
    if (!clip) return
    const { sharpUrl, blurUrl } = buildBookClipping(clip)
    crispClipUrls.push(sharpUrl)
    const shImg = el.querySelector('.sh'), blImg = el.querySelector('.bl')
    if (shImg) { shImg.src = sharpUrl; shImg.alt = clip.header }
    if (blImg) { blImg.src = blurUrl; blImg.style.left = '-10%'; blImg.style.top = '-10%'; blImg.style.width = '120%'; blImg.style.height = 'auto' }
  })
  const cmPage0 = $('cm-art-page0'), cmSpL = $('cm-art-spread-l'), cmSpR = $('cm-art-spread-r')
  if (cmPage0 && crispClipUrls[0]) cmPage0.src = crispClipUrls[0]
  if (cmSpL && crispClipUrls[0]) cmSpL.src = crispClipUrls[0]
  if (cmSpR && crispClipUrls[1]) cmSpR.src = crispClipUrls[1]

  const mirrors = papers.map((el, i) => {
    el.style.width = WC[i] + 'px'
    const m = document.createElement('div')
    m.className = 'paper'; m.style.width = WC[i] + 'px'
    const im = document.createElement('img'); im.alt = ''; im.src = el.querySelector('.sh').src
    m.appendChild(im); zoomBox.appendChild(m)
    return m
  })

  const PS = papers.map((el, i) => {
    const s = SLOT[slotOf[i]]
    return Object.assign({ el, sh: el.querySelector('.sh'), bl: el.querySelector('.bl'), z: slotOf[i] === 'C' ? 3 : 1, from: { ...s }, animT: 1, animDur: 0.82, arcDir: 0 }, s)
  })

  function paperClasses() {
    papers.forEach((el, i) => {
      el.classList.toggle('side', slotOf[i] !== 'C')
      el.style.zIndex = mirrors[i].style.zIndex = PS[i].z
    })
  }
  paperClasses()

  const swipeCueEl = document.createElement('div')
  swipeCueEl.id = 'hero-swipe-cue'
  swipeCueEl.innerHTML = `
    <div class="hsc-dots" role="tablist" aria-label="Выбор страницы">
      <button type="button" class="hsc-dot is-active" data-clip="0" aria-label="Страница 1"></button>
      <button type="button" class="hsc-dot" data-clip="1" aria-label="Страница 2"></button>
      <button type="button" class="hsc-dot" data-clip="2" aria-label="Страница 3"></button>
    </div>
    <div class="hsc-label"><span>‹</span><span>свайпни страницу</span><span>›</span></div>
  `
  stage.appendChild(swipeCueEl)
  const cueDots = [...swipeCueEl.querySelectorAll('.hsc-dot')]
  const syncCueDots = () => cueDots.forEach((d, idx) => d.classList.toggle('is-active', idx === slotOf.indexOf('C')))

  let heroSwipe = null, swipeDragTarget = 0, swipeDragSmooth = 0, suppressLensClick = false

  function beginPaperGlide(incomingIdx, outgoingIdx) {
    if (isMob() && Math.abs(swipeDragSmooth) > 0.1) {
      PS.forEach((p, idx) => {
        p.x += idx === outgoingIdx ? swipeDragSmooth : swipeDragSmooth * 0.48
        if (idx === outgoingIdx) p.r += swipeDragSmooth * 0.045
      })
      swipeDragSmooth = swipeDragTarget = 0
    }
    PS.forEach((p, idx) => {
      p.from = { x: p.x, y: p.y, k: p.k, r: p.r, b: p.b, d: p.d }
      p.animT = 0; p.animDur = 0.82
      p.arcDir = idx === incomingIdx ? -1 : idx === outgoingIdx ? 1 : 0
    })
    paperClasses(); syncCueDots(); swipeCueEl.classList.add('is-swiped')
  }

  function focusPaper(i) {
    if (slotOf[i] === 'C' || LR.p > 0.04) return
    const j = slotOf.indexOf('C')
    slotOf[j] = slotOf[i]; slotOf[i] = 'C'
    PS.forEach((p) => (p.z = 1)); PS[i].z = 3; PS[j].z = 2
    beginPaperGlide(i, j)
  }

  function cyclePaper(dir) {
    if (LR.p > 0.04) return
    const cIdx = slotOf.indexOf('C'), lIdx = slotOf.indexOf('L'), rIdx = slotOf.indexOf('R')
    const incomingIdx = dir > 0 ? rIdx : lIdx
    if (dir > 0) { slotOf[rIdx] = 'C'; slotOf[cIdx] = 'L'; slotOf[lIdx] = 'R' }
    else { slotOf[lIdx] = 'C'; slotOf[cIdx] = 'R'; slotOf[rIdx] = 'L' }
    PS.forEach((p) => (p.z = 1)); PS[incomingIdx].z = 3; PS[cIdx].z = 2
    beginPaperGlide(incomingIdx, cIdx)
  }

  cueDots.forEach((dot, i) => dot.addEventListener('click', (e) => { e.stopPropagation(); focusPaper(i) }))
  papers.forEach((el, i) => el.addEventListener('click', () => focusPaper(i)))

  function startHeroSwipe(e) {
    if (!isMob() || LR.p > 0.04) return
    heroSwipe = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, moved: false }
  }
  $('papers').addEventListener('pointerdown', startHeroSwipe)
  lensEl.addEventListener('pointerdown', startHeroSwipe)

  window.addEventListener('pointermove', (e) => {
    if (!heroSwipe || e.pointerId !== heroSwipe.id) return
    const dx = e.clientX - heroSwipe.x0, dy = e.clientY - heroSwipe.y0
    heroSwipe.dx = dx
    if (!heroSwipe.moved && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) heroSwipe.moved = true
    if (heroSwipe.moved) swipeDragTarget = Math.max(-135, Math.min(135, dx * 0.72))
  })

  const endHeroSwipe = (e) => {
    if (!heroSwipe || e.pointerId !== heroSwipe.id) return
    const { dx, moved } = heroSwipe
    heroSwipe = null; swipeDragTarget = 0
    if (moved) {
      suppressLensClick = true; setTimeout(() => { suppressLensClick = false }, 120)
      if (Math.abs(dx) > 42) cyclePaper(dx < 0 ? 1 : -1)
    }
  }
  window.addEventListener('pointerup', endHeroSwipe)
  window.addEventListener('pointercancel', endHeroSwipe)

  function syncHeroSlots(snap = false) {
    const mob = isMob(), W = window.innerWidth, H = window.innerHeight
    const baseW = mob ? Math.min(W * 0.76, 320) : 650
    PA.forEach((a, i) => {
      WC[i] = Math.round(baseW * Math.sqrt(PA[0] / a))
      papers[i].style.width = mirrors[i].style.width = WC[i] + 'px'
    })
    if (mob) {
      SLOT.C = { x: W * 0.51, y: H * 0.56, k: 1.0, r: 1.4, b: 0, d: 0.2 }
      SLOT.L = { x: W * 0.04, y: H * 0.575, k: 0.76, r: -8, b: 1, d: 0.45 }
      SLOT.R = { x: W * 0.96, y: H * 0.568, k: 0.78, r: 7.5, b: 1, d: 0.45 }
    } else {
      const extraX = Math.max(0, (W / scale - 1920) / 2)
      SLOT.C = { x: 1090, y: 742, k: 1.0, r: 1.5, b: 0, d: 0.55 }
      SLOT.L = { x: 150 - extraX, y: 760, k: 0.78, r: -7, b: 1, d: 1.25 }
      SLOT.R = { x: 1790 + extraX, y: 748, k: 0.85, r: 6, b: 1, d: 1.25 }
    }
    if (snap) {
      PS.forEach((p, i) => { const s = SLOT[slotOf[i]]; Object.assign(p, s); p.from = { ...s }; p.animT = 1 })
    }
  }
  syncHeroSlots(true); syncCueDots()
  window.addEventListener('resize', () => syncHeroSlots(false))

  const LW = 584, LH = 284, LK = 1.267, LCX = 960, LCY = 690
  const HOT = { x0: 560, x1: 1440, y0: 500, y1: 930 }

  let zoom = 1.12, zt = 1.12, active = false
  let realSec = 14 * 3600 + 59 * 60, bookSec = 17.78
  let mx = 0, my = 0, px = 0, py = 0, t = 0, slow = 1, last = performance.now()

  window.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect()
    const x = (e.clientX - r.left) / scale, y = (e.clientY - r.top) / scale
    if (isMob()) {
      mx = (x / window.innerWidth - 0.5) * 2; my = (y / window.innerHeight - 0.5) * 2
      if (e.pointerType !== 'touch') active = y > window.innerHeight * 0.36 && y < window.innerHeight * 0.82
    } else {
      active = x > HOT.x0 && x < HOT.x1 && y > HOT.y0 && y < HOT.y1
      mx = (x / 1920 - 0.5) * 2; my = (y / 1080 - 0.5) * 2
    }
  })

  lensEl.addEventListener('click', () => {
    if (!isMob() || LR.p > 0.04 || suppressLensClick) return
    active = !active; zt = active ? 1.38 : 1.12
  })

  document.addEventListener('pointerleave', () => { active = false; mx = my = 0 })

  const t1 = $('t1'), t2 = $('t2'), rate = $('rate'), c2 = $('c2')
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const p2 = (n) => String(n).padStart(2, '0')
  const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
  const formatReal = (sec) => `${p2(Math.floor(sec / 3600) % 24)}.${p2(Math.floor((sec % 3600) / 60))}.${p2(Math.floor(sec % 60))}.${p2(Math.floor((sec * 100) % 100))}`
  const formatBook = (sec) => `${p2(Math.floor(sec / 60) % 100)}.${p2(Math.floor(sec % 60))}.${p2(Math.floor((sec * 100) % 100))}`

  // ===== 3. Смысловой скролл-движок (чистые плавные переходы без наложения 2D на 3D) =====
  const s2 = $('s2'), s3 = $('s3'), s4 = $('s4'), s5 = $('s5'), veil = $('veil')
  const menuOrb = $('menu-orb'), chapterMenu = $('chapter-menu')
  const menuItems = [...document.querySelectorAll('#chapter-menu .cm-item')]
  const heroParts = [...document.querySelectorAll('#papers, #hero-mark, #stage h1, #hero-sub, #hero-cta, #hero-swipe-cue')]

  const clamp01 = (v) => Math.min(1, Math.max(0, v))
  const sm = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u) }

  // Середины плато для каждой из 5 глав
  const CHAPTER_SCROLL_STOPS = [0.0, 0.28, 0.53, 0.77, 1.0]
  const maxScrollY = () => Math.max(1, (storyEl ? storyEl.offsetHeight : window.innerHeight) - window.innerHeight)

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
    if (srFill) srFill.style.transform = `scaleY(${s.toFixed(4)})`
    if (instant) { curP = p; curQ = q; apply(curP); applyQ(curQ) }
  }

  window.addEventListener('scroll', () => readScrollTarget(false), { passive: true })
  window.addEventListener('resize', () => readScrollTarget(true))

  const currentChapterIndex = () => (LR.p < 0.5 ? 0 : Math.min(4, Math.max(1, Math.round(Q) + 1)))

  function updateGlobalMenuState() {
    const ch = currentChapterIndex()
    navLinks.forEach((btn) => btn.classList.toggle('is-current', Number(btn.dataset.go) === ch))
    menuItems.forEach((btn) => btn.classList.toggle('is-current', Number(btn.dataset.go) === ch))
    // Автоматически приоткрываем «чтение / след на коже» в шапке, когда пользователь в Главе 2 или 3
    if (snExpand) snExpand.classList.toggle('is-open', ch === 2 || ch === 3)
  }

  const cmCloseBtn = $('cm-close')
  const cmScenes = [...document.querySelectorAll('#chapter-menu .cm-scene')]
  const cmTattooArt = $('cm-tattoo-art')
  const cmTicketSym = $('cm-ticket-sym')

  function setMenuPreview(idx) {
    const i = Math.max(0, Math.min(4, Number(idx) || 0))
    chapterMenu.dataset.preview = String(i)
    cmScenes.forEach((sc) => sc.classList.toggle('is-on', Number(sc.dataset.cmScene) === i))
  }

  const openChapterMenu = () => {
    const tatSrc = window.LR && window.LR.tattoo && window.LR.tattoo.src
    if (tatSrc) {
      if (cmTattooArt) cmTattooArt.src = tatSrc
      if (cmTicketSym) cmTicketSym.src = tatSrc
    }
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

  function apply(p) {
    LR.p = p
    const out = sm(0, 0.52, p)
    if (stickerEl) stickerEl.style.opacity = 1 - out
    heroParts.forEach((el) => {
      el.style.opacity = 1 - out
      if (el.id === 'hero-sub' || el.id === 'hero-cta' || el.id === 'hero-mark') {
        el.style.transform = `translateX(-50%) translateY(${-48 * out}px)`
      } else {
        el.style.transform = `translateY(${-48 * out}px)`
      }
      el.style.pointerEvents = out > 0.5 ? 'none' : ''
    })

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

    // Мягкая золотистая дымка-связка точно на стыках 0.5 / 1.5 / 2.5
    if (washEl) {
      const seam = Math.max(
        Math.exp(-Math.pow((q - 0.5) / 0.14, 2)),
        Math.exp(-Math.pow((q - 1.5) / 0.14, 2)),
        Math.exp(-Math.pow((q - 2.5) / 0.14, 2))
      )
      washEl.style.opacity = (seam * 0.72).toFixed(3)
    }

    if (q > 0.22) resetScan()
    if (o3 <= 0.45) hideCh2HeldBookmark()
    updateGlobalMenuState()
  }

  function navigateTo(ch) {
    closeChapterMenu()
    const idx = Math.max(0, Math.min(4, Number(ch) || 0))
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
    el.addEventListener('click', (e) => { e.preventDefault(); navigateTo(Number(el.dataset.go)) })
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

  if (emoModalEl && emoShellEl) {
    emoModalEl.addEventListener('pointermove', (e) => {
      if (!emoModalEl.classList.contains('show')) return
      const nx = (e.clientX / window.innerWidth - 0.5) * 2
      const ny = (e.clientY / window.innerHeight - 0.5) * 2
      emoShellEl.style.setProperty('--ry', `${(nx * 10).toFixed(2)}deg`)
      emoShellEl.style.setProperty('--rx', `${(-ny * 7).toFixed(2)}deg`)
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

    slow += ((active && LR.p < 0.04 ? 0.1 : 1) - slow) * Math.min(1, dt * 4)
    t += dt * slow

    const k = 1 - Math.pow(0.002, dt * slow)
    px += (mx - px) * k; py += (my - py) * k
    const drift = still ? 0 : 1, kk = 1 - Math.exp(-dt * 4.5)
    const mob = isMob(), parAmp = mob ? 0.35 : 1
    const par = (d, i) => [
      (-px * d * 40 + Math.sin(t * 0.6 + i * 2) * d * 12 * drift) * parAmp,
      (-py * d * 28 + Math.cos(t * 0.45 + i * 2) * d * 9 * drift) * parAmp
    ]

    swipeDragSmooth += (swipeDragTarget - swipeDragSmooth) * Math.min(1, dt * 14)

    PS.forEach((p, i) => {
      const g = SLOT[slotOf[i]]
      let arc = 0
      if (p.animT < 1) {
        p.animT = Math.min(1, p.animT + dt / p.animDur)
        const e = easeInOutCubic(p.animT)
        for (const key of ['x', 'y', 'k', 'r', 'b', 'd']) p[key] = p.from[key] + (g[key] - p.from[key]) * e
        arc = Math.sin(Math.PI * p.animT) * (mob ? 34 : 74) * p.arcDir
      } else {
        for (const key of ['x', 'y', 'k', 'r', 'b', 'd']) p[key] += (g[key] - p[key]) * kk
      }
      const [ox, oy] = par(p.d, i), w = WC[i], h = w * PA[i]
      const dragX = mob ? (slotOf[i] === 'C' ? swipeDragSmooth : swipeDragSmooth * 0.48) : 0
      const dragRot = mob && slotOf[i] === 'C' ? swipeDragSmooth * 0.045 : 0
      const tr = `translate3d(${(p.x + ox + dragX - w / 2).toFixed(1)}px,${(p.y + oy + arc - h / 2).toFixed(1)}px,0) rotate(${(p.r + dragRot).toFixed(2)}deg) scale(${p.k.toFixed(4)})`
      p.el.style.transform = mirrors[i].style.transform = tr
      p.bl.style.opacity = p.b.toFixed(3)
      p.sh.style.opacity = (1 - p.b).toFixed(3)
      p.el.style.opacity = (1 - 0.18 * p.b).toFixed(3)
    })

    const lkNow = mob ? Math.min((window.innerWidth * 0.84) / LW, 0.62) : LK
    const lcxNow = mob ? window.innerWidth * 0.5 : LCX
    const lcyNow = mob ? window.innerHeight * 0.51 : LCY
    const [lx0, ly0] = par(0.32, 7)
    const lx = lcxNow + lx0, ly = lcyNow + ly0
    lensEl.style.transform = `translate3d(${(lx - (LW * lkNow) / 2).toFixed(1)}px,${(ly - (LH * lkNow) / 2).toFixed(1)}px,0) scale(${lkNow.toFixed(4)})`
    lensEl.style.opacity = 1 - lensFade

    const [sx, sy] = par(0.85, 5)
    if (mob) {
      stickerEl.style.transform = `translate3d(${(lx - LW * lkNow * 0.44 + sx * 0.15).toFixed(1)}px,${(ly + LH * lkNow * 0.31 + sy * 0.15).toFixed(1)}px,0) rotate(-4.5deg)`
    } else {
      stickerEl.style.transform = `translate3d(${(392 + sx).toFixed(1)}px,${(676 + sy).toFixed(1)}px,0) rotate(-3deg)`
    }

    const sr = stage.getBoundingClientRect()
    LR.lens.cx = sr.left + lx * scale; LR.lens.cy = sr.top + ly * scale; LR.lens.w = 560 * lkNow * scale

    zoom += (zt - zoom) * Math.min(1, dt * 10)
    zoomBox.style.transform = `translate(${LW / 2}px,${LH / 2}px) scale(${(zoom / lkNow).toFixed(4)}) translate(${(-lx).toFixed(1)}px,${(-ly).toFixed(1)}px)`

    realSec += dt * slow
    if (active) bookSec += dt
    t1.textContent = formatReal(realSec); t2.textContent = formatBook(bookSec)
    rate.textContent = 'X' + slow.toFixed(2); c2.classList.toggle('off', !active)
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
      scanRes.classList.add('show'); scanRes.setAttribute('aria-hidden', 'false')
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

  $('to-ch2').addEventListener('click', () => { resetScan(); navigateTo(2) })

  readScrollTarget(true)
})()
