;(() => {
  'use strict'

  const $ = (id) => document.getElementById(id)

  // ===== 1. Масштаб холста 1920×1080 =====
  const stage = $('stage')
  const hud = $('hud')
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

  function fit() {
    scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080)
    const tf = `translate(${-960 * scale}px, ${-540 * scale}px) scale(${scale})`
    stage.style.transform = tf
    hud.style.transform = tf
  }
  window.addEventListener('resize', fit)
  fit()

  // ===== 2. Кастомный светящийся курсор (Пункт 5) =====
  const cursorEl = $('light-cursor')
  const isTouch = window.matchMedia('(pointer: coarse)').matches
  if (!isTouch && cursorEl) {
    document.body.classList.add('custom-cursor')
    let cx = -100,
      cy = -100,
      tx = -100,
      ty = -100
    let visible = false

    const INTERACTIVE =
      'a, button, [role="button"], .paper.side, .hotspot-pin, #scan, .ch2-book-tab, .ch2-bookmark-dock, .ch2-emo-chip, .ch2-arrow-btn, .ch3-sym-btn, .ch3-step-btn, .ch3-stage-cta, .ch3-action-btn, .ch3-subtle-btn, #ch3-panel-touch'

    window.addEventListener('pointermove', (e) => {
      tx = e.clientX
      ty = e.clientY
      if (!visible) {
        cx = tx
        cy = ty
        visible = true
        cursorEl.classList.add('is-visible')
      }
      const hit = e.target && e.target.closest && e.target.closest(INTERACTIVE)
      cursorEl.classList.toggle('is-hover', Boolean(hit))
    })

    document.addEventListener('pointerleave', () => {
      visible = false
      cursorEl.classList.remove('is-visible')
    })

    window.addEventListener('pointerdown', () =>
      cursorEl.classList.add('is-down')
    )
    window.addEventListener('pointerup', () =>
      cursorEl.classList.remove('is-down')
    )

    const cursorLoop = () => {
      cx += (tx - cx) * 0.24
      cy += (ty - cy) * 0.24
      cursorEl.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`
      requestAnimationFrame(cursorLoop)
    }
    requestAnimationFrame(cursorLoop)
  }

  // ===== 3. Печатная машинка в Главе 0 (Пункт 4) =====
  const TW_TEXT =
    'закладка, которая замедляет время, чтобы\nуслада от прочтения длилась дольше'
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
        const delay =
          ch === '\n' ? 240 : ch === ',' ? 150 : 34 + Math.random() * 24
        setTimeout(typeNext, delay)
      } else if (twCaret) {
        twCaret.classList.add('is-done')
      }
    }
    setTimeout(typeNext, 420)
  }
  startTypewriter()

  // ===== 4. Бумажки, линза-закладка и таймеры Главы 0 =====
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
  function syncSideNotes() {
    const extraX = Math.max(0, (window.innerWidth / scale - 1920) / 2)
    SLOT.L.x = 150 - extraX
    SLOT.R.x = 1790 + extraX
  }
  syncSideNotes()
  window.addEventListener('resize', syncSideNotes)
  const slotOf = ['C', 'R', 'L']
  // Генерация обрезков книжных страниц вместо тетрадных листков
  const BOOK_CLIPPINGS = [
    {
      w: 1216,
      h: 742,
      seed: 11,
      spine: 'left',
      paperTop: '#f5ede0',
      paperBot: '#e8dcc7',
      header: 'ДЖЕЙН ОСТЕН  ·  ГОРДОСТЬ И ПРЕДУБЕЖДЕНИЕ',
      page: '— 84 —',
      fontSize: 31,
      lineHeight: 47,
      paragraphs: [
        '«Право, нет на свете удовольствия, которое могло бы сравниться с чтением! Всё надоедает гораздо скорее, чем книга. Когда у меня будет свой дом, я буду чувствовать себя совершенно несчастной, если в нём не окажется прекрасной библиотеки.»',
        'Элизабет подняла глаза от страницы и невольно улыбнулась. В тишине гостиной слышалось лишь ровное тиканье каминных часов да шелест перевёрнутого листа — и казалось, будто сам вечер замедлил свой ход, не желая прерывать эту минуту покоя.'
      ]
    },
    {
      w: 1092,
      h: 804,
      seed: 29,
      spine: 'right',
      paperTop: '#f1ece2',
      paperBot: '#e3dacb',
      header: 'Ф. М. ДОСТОЕВСКИЙ  ·  БЕЛЫЕ НОЧИ',
      page: '— 19 —',
      fontSize: 30,
      lineHeight: 46,
      paragraphs: [
        'Была чудная ночь, такая ночь, которая разве только и может быть тогда, когда мы молоды, любезный читатель. Небо было такое звёздное, такое светлое небо, что, взглянув на него, невольно нужно было спросить себя: неужели же могут жить под таким небом разные сердитые и капризные люди?',
        'Есть что-то неизъяснимо трогательное в нашей петербургской природе, когда она, с наступлением весны, вдруг выкажет всю мощь свою, все дарованные ей небом силы, опушится, разрядится, упестрится цветами...'
      ]
    },
    {
      w: 1080,
      h: 804,
      seed: 47,
      spine: 'left',
      paperTop: '#f2e8d6',
      paperBot: '#e2d3b9',
      header: 'ШАРЛОТТА БРОНТЕ  ·  ДЖЕЙН ЭЙР',
      page: '— 11 —',
      fontSize: 30,
      lineHeight: 46,
      paragraphs: [
        'Забравшись на подоконник, я поджала под себя ноги и задёрнула красную штору; так я оказалась в двойном укрытии. Справа складки алой материи заслоняли меня от комнаты, слева прозрачные стёкла защищали от хмурого ноябрьского дня, но не скрывали его.',
        'Время от времени, переворачивая страницу книги, я поглядывала на зимний вечер за окном. С книгой на коленях я чувствовала себя счастливой — по-своему счастливой, пока никто не нарушал этого тихого уединения.'
      ]
    }
  ]

  function buildBookClipping(clip) {
    const { w, h, seed } = clip
    let s = seed * 9301 + 49297
    const rand = () => {
      s = (s * 9301 + 49297) % 233280
      return s / 233280
    }

    const sharp = document.createElement('canvas')
    sharp.width = w
    sharp.height = h
    const ctx = sharp.getContext('2d')

    const mX = 26
    const mY = 24
    const pw = w - mX * 2
    const ph = h - mY * 2

    // Аккуратный силуэт обрезка книжной страницы (ровные поля + едва живая линия среза сверху и снизу)
    const traceClipping = () => {
      const steps = 42
      ctx.beginPath()
      ctx.moveTo(mX, mY)
      for (let i = 1; i <= steps; i++) {
        const t = i / steps
        const jitter =
          i === steps ? 0 : Math.sin(t * 17 + seed) * 1.4 + (rand() - 0.5) * 2.2
        ctx.lineTo(mX + pw * t, mY + jitter)
      }
      ctx.lineTo(mX + pw, mY + ph)
      for (let i = steps - 1; i >= 0; i--) {
        const t = i / steps
        const jitter =
          i === 0 ? 0 : Math.cos(t * 19 + seed) * 1.5 + (rand() - 0.5) * 2.2
        ctx.lineTo(mX + pw * t, mY + ph + jitter)
      }
      ctx.closePath()
    }

    // Мягкая тень под обрезком
    ctx.save()
    traceClipping()
    ctx.shadowColor = 'rgba(0, 0, 0, 0.48)'
    ctx.shadowBlur = 22
    ctx.shadowOffsetY = 9
    ctx.fillStyle = clip.paperTop
    ctx.fill()
    ctx.restore()

    // Основное заполнение и фактура книжной бумаги
    ctx.save()
    traceClipping()
    ctx.clip()

    const bg = ctx.createLinearGradient(mX, mY, mX + pw, mY + ph)
    bg.addColorStop(0, clip.paperTop)
    bg.addColorStop(1, clip.paperBot)
    ctx.fillStyle = bg
    ctx.fillRect(mX, mY, pw, ph)

    // Тень от корешка книги с одной стороны
    const spineW = 105
    const sx0 = clip.spine === 'left' ? mX : mX + pw
    const sx1 = clip.spine === 'left' ? mX + spineW : mX + pw - spineW
    const spineGrad = ctx.createLinearGradient(sx0, 0, sx1, 0)
    spineGrad.addColorStop(0, 'rgba(66, 50, 32, 0.24)')
    spineGrad.addColorStop(0.45, 'rgba(66, 50, 32, 0.07)')
    spineGrad.addColorStop(1, 'rgba(66, 50, 32, 0)')
    ctx.fillStyle = spineGrad
    ctx.fillRect(clip.spine === 'left' ? mX : mX + pw - spineW, mY, spineW, ph)

    // Мелкие волокна бумаги
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(118, 96, 68, 0.045)' : 'rgba(255, 252, 244, 0.08)'
      ctx.fillRect(mX + rand() * pw, mY + rand() * ph, 2 + (i % 3), 2)
    }

    // Колонтитул и тонкая типографская линейка
    const padX = clip.spine === 'left' ? 104 : 84
    const rightPad = clip.spine === 'right' ? 104 : 84
    const textW = pw - padX - rightPad
    const textX = mX + padX

    ctx.fillStyle = '#6c5a45'
    ctx.font = '500 18px Georgia, "Times New Roman", serif'
    ctx.fillText(clip.header, textX, mY + 64)

    ctx.fillStyle = 'rgba(104, 86, 64, 0.3)'
    ctx.fillRect(textX, mY + 82, textW, 1.5)

    // Наборный художественный текст с красной строкой
    ctx.fillStyle = '#211b15'
    ctx.font = `400 ${clip.fontSize}px Georgia, "Times New Roman", serif`

    const indent = 44
    let curY = mY + 144

    clip.paragraphs.forEach((para) => {
      const words = para.split(' ')
      let line = ''
      let isFirst = true

      for (const word of words) {
        const test = line ? `${line} ${word}` : word
        const limit = isFirst ? textW - indent : textW
        if (ctx.measureText(test).width > limit && line) {
          ctx.fillText(line, textX + (isFirst ? indent : 0), curY)
          curY += clip.lineHeight
          line = word
          isFirst = false
        } else {
          line = test
        }
      }
      if (line) {
        ctx.fillText(line, textX + (isFirst ? indent : 0), curY)
        curY += clip.lineHeight + 18
      }
    })

    // Номер страницы снизу по центру
    ctx.save()
    ctx.textAlign = 'center'
    ctx.fillStyle = '#6a5844'
    ctx.font = '400 22px Georgia, "Times New Roman", serif'
    ctx.fillText(clip.page, mX + pw / 2, mY + ph - 38)
    ctx.restore()

    // Тонкая кромка бумаги по периметру
    traceClipping()
    ctx.strokeStyle = 'rgba(116, 94, 68, 0.28)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.restore()

    // Размытая копия для боковых слотов (с запасом 10% под свечение/блюр)
    const blur = document.createElement('canvas')
    blur.width = Math.round(w * 1.2)
    blur.height = Math.round(h * 1.2)
    const bctx = blur.getContext('2d')
    bctx.filter = 'blur(16px)'
    bctx.drawImage(sharp, w * 0.1, h * 0.1)

    return {
      sharpUrl: sharp.toDataURL('image/png'),
      blurUrl: blur.toDataURL('image/png')
    }
  }

  papers.forEach((el, i) => {
    const clip = BOOK_CLIPPINGS[i]
    if (!clip) return
    const { sharpUrl, blurUrl } = buildBookClipping(clip)
    const shImg = el.querySelector('.sh')
    const blImg = el.querySelector('.bl')
    if (shImg) {
      shImg.src = sharpUrl
      shImg.alt = clip.header
    }
    if (blImg) {
      blImg.src = blurUrl
      blImg.style.left = '-10%'
      blImg.style.top = '-10%'
      blImg.style.width = '120%'
      blImg.style.height = 'auto'
    }
  })

  const mirrors = papers.map((el, i) => {
    el.style.width = WC[i] + 'px'
    const m = document.createElement('div')
    m.className = 'paper'
    m.style.width = WC[i] + 'px'
    const im = document.createElement('img')
    im.alt = ''
    im.src = el.querySelector('.sh').src
    m.appendChild(im)
    zoomBox.appendChild(m)
    return m
  })

  const PS = papers.map((el, i) =>
    Object.assign(
      {
        el,
        sh: el.querySelector('.sh'),
        bl: el.querySelector('.bl'),
        z: slotOf[i] === 'C' ? 3 : 1
      },
      SLOT[slotOf[i]]
    )
  )

  function paperClasses() {
    papers.forEach((el, i) => {
      el.classList.toggle('side', slotOf[i] !== 'C')
      el.style.zIndex = mirrors[i].style.zIndex = PS[i].z
    })
  }
  paperClasses()

  papers.forEach((el, i) => {
    el.addEventListener('click', () => {
      if (slotOf[i] === 'C' || LR.p > 0.04) return
      const j = slotOf.indexOf('C')
      const from = slotOf[i]
      slotOf[j] = from
      slotOf[i] = 'C'
      PS.forEach((p) => (p.z = 1))
      PS[i].z = 3
      PS[j].z = 2
      paperClasses()
      window.SFX && window.SFX.play('turn', 0.55)
    })
  })

  const LW = 584,
    LH = 284,
    LK = 1.267,
    LCX = 960,
    LCY = 690
  const HOT = { x0: 560, x1: 1440, y0: 500, y1: 930 }

  let zoom = 1.12,
    zt = 1.12
  let active = false
  let realSec = 14 * 3600 + 59 * 60
  let bookSec = 17.78
  let mx = 0,
    my = 0,
    px = 0,
    py = 0
  let t = 0,
    slow = 1,
    last = performance.now()

  window.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect()
    const x = (e.clientX - r.left) / scale
    const y = (e.clientY - r.top) / scale
    active = x > HOT.x0 && x < HOT.x1 && y > HOT.y0 && y < HOT.y1
    mx = (x / 1920 - 0.5) * 2
    my = (y / 1080 - 0.5) * 2
  })

  document.addEventListener('pointerleave', () => {
    active = false
    mx = my = 0
  })

  lensEl.addEventListener(
    'wheel',
    (e) => {
      if (LR.p > 0.04) return
      e.preventDefault()
      zt = Math.min(2, Math.max(1, zt * Math.exp(-e.deltaY * 0.0015)))
    },
    { passive: false }
  )

  const t1 = $('t1')
  const t2 = $('t2')
  const rate = $('rate')
  const c2 = $('c2')
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const p2 = (n) => String(n).padStart(2, '0')

  function formatReal(sec) {
    const h = Math.floor(sec / 3600) % 24
    const m = Math.floor((sec % 3600) / 60)
    const s = Math.floor(sec % 60)
    const cs = Math.floor((sec * 100) % 100)
    return `${p2(h)}.${p2(m)}.${p2(s)}.${p2(cs)}`
  }

  function formatBook(sec) {
    const m = Math.floor(sec / 60) % 100
    const s = Math.floor(sec % 60)
    const cs = Math.floor((sec * 100) % 100)
    return `${p2(m)}.${p2(s)}.${p2(cs)}`
  }

  function frame(now) {
    requestAnimationFrame(frame)
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    if (LR.p > 0.985) return

    slow += ((active && LR.p < 0.04 ? 0.1 : 1) - slow) * Math.min(1, dt * 4)
    t += dt * slow

    const k = 1 - Math.pow(0.002, dt * slow)
    px += (mx - px) * k
    py += (my - py) * k
    const drift = still ? 0 : 1
    const kk = 1 - Math.exp(-dt * 4.2)
    const par = (d, i) => [
      -px * d * 40 + Math.sin(t * 0.6 + i * 2) * d * 12 * drift,
      -py * d * 28 + Math.cos(t * 0.45 + i * 2) * d * 9 * drift
    ]

    PS.forEach((p, i) => {
      const g = SLOT[slotOf[i]]
      for (const key of ['x', 'y', 'k', 'r', 'b', 'd'])
        p[key] += (g[key] - p[key]) * kk
      const moving = Math.abs(g.x - p.x) > 2
      const arc = moving
        ? -Math.sin(Math.PI * Math.min(1, Math.abs(g.x - p.x) / 1700)) * 60
        : 0
      const [ox, oy] = par(p.d, i)
      const w = WC[i],
        h = w * PA[i]
      const tr = `translate3d(${(p.x + ox - w / 2).toFixed(1)}px,${(p.y + oy + arc - h / 2).toFixed(1)}px,0) rotate(${p.r.toFixed(2)}deg) scale(${p.k.toFixed(4)})`
      p.el.style.transform = tr
      mirrors[i].style.transform = tr
      p.bl.style.opacity = p.b.toFixed(3)
      p.sh.style.opacity = (1 - p.b).toFixed(3)
      p.el.style.opacity = (1 - 0.18 * p.b).toFixed(3)
    })

    const [lx0, ly0] = par(0.32, 7)
    const lx = LCX + lx0,
      ly = LCY + ly0
    lensEl.style.transform = `translate3d(${(lx - (LW * LK) / 2).toFixed(1)}px,${(ly - (LH * LK) / 2).toFixed(1)}px,0) scale(${LK})`
    lensEl.style.opacity = 1 - lensFade

    const [sx, sy] = par(0.85, 5)
    stickerEl.style.transform = `translate3d(${(392 + sx).toFixed(1)}px,${(676 + sy).toFixed(1)}px,0) rotate(-3deg)`

    const sr = stage.getBoundingClientRect()
    LR.lens.cx = sr.left + lx * scale
    LR.lens.cy = sr.top + ly * scale
    LR.lens.w = 560 * LK * scale

    zoom += (zt - zoom) * Math.min(1, dt * 10)
    zoomBox.style.transform = `translate(${LW / 2}px,${LH / 2}px) scale(${(zoom / LK).toFixed(4)}) translate(${(-lx).toFixed(1)}px,${(-ly).toFixed(1)}px)`

    realSec += dt * slow
    if (active) bookSec += dt
    t1.textContent = formatReal(realSec)
    t2.textContent = formatBook(bookSec)
    rate.textContent = 'X' + slow.toFixed(2)
    c2.classList.toggle('off', !active)
  }
  requestAnimationFrame(frame)

  // ===== 5. Навигация, переходы и блик-меню (Пункт 6) =====
  const s2 = $('s2')
  const s3 = $('s3')
  const s4 = $('s4')
  const s5 = $('s5')
  const veil = $('veil')
  const menuOrb = $('menu-orb')
  const chapterMenu = $('chapter-menu')
  const menuItems = [...document.querySelectorAll('#chapter-menu .cm-item')]
  const heroParts = [
    ...document.querySelectorAll(
      '#papers, #ch0, #stage h1, #hero-sub, #hero-cta'
    )
  ]

  const sm = (a, b, x) => {
    x = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return x * x * (3 - 2 * x)
  }

  function currentChapterIndex() {
    if (LR.p < 0.5) return 0
    return Math.min(4, Math.max(1, Math.round(Q) + 1))
  }

  function updateGlobalMenuState() {
    const ch = currentChapterIndex()
    menuOrb.classList.toggle('is-shown', ch > 0)
    if (ch === 0) closeChapterMenu()
    menuItems.forEach((btn) => {
      btn.classList.toggle('is-current', Number(btn.dataset.go) === ch)
    })
  }

  function openChapterMenu() {
    chapterMenu.classList.add('open')
    chapterMenu.setAttribute('aria-hidden', 'false')
    menuOrb.setAttribute('aria-expanded', 'true')
  }

  function closeChapterMenu() {
    chapterMenu.classList.remove('open')
    chapterMenu.setAttribute('aria-hidden', 'true')
    menuOrb.setAttribute('aria-expanded', 'false')
  }

  menuOrb.addEventListener('click', (e) => {
    e.stopPropagation()
    if (chapterMenu.classList.contains('open')) closeChapterMenu()
    else openChapterMenu()
  })

  document.addEventListener('click', (e) => {
    if (!chapterMenu.contains(e.target) && !menuOrb.contains(e.target)) {
      closeChapterMenu()
    }
  })

  function apply(p) {
    LR.p = p
    const out = sm(0, 0.45, p)
    stickerEl.style.opacity = 1 - out
    heroParts.forEach((el) => {
      el.style.opacity = 1 - out
      if (el.id === 'hero-sub' || el.id === 'hero-cta') {
        el.style.transform = `translateX(-50%) translateY(${-70 * out}px)`
      } else {
        el.style.transform = `translateY(${-70 * out}px)`
      }
      el.style.pointerEvents = out > 0.5 ? 'none' : ''
    })

    const hv = 1 - sm(0.12, 0.4, p)
    hud.style.opacity = hv
    hud.style.visibility = hv < 0.01 ? 'hidden' : 'visible'

    lensFade = sm(0.02, 0.3, p)
    lensEl.style.opacity = 1 - lensFade

    LR.s2 = sm(0.04, 0.34, p) * (1 - sm(0, 0.5, Q))
    s2.style.opacity = LR.s2
    s2.style.visibility = LR.s2 > 0.01 ? 'visible' : 'hidden'

    LR.m = Math.min(1, Math.max(0, (p - 0.06) / 0.64))
    s2.style.setProperty('--ch', sm(0.58, 0.82, p))
    s2.style.setProperty('--ui', sm(0.72, 0.9, p))
    s2.classList.toggle('ui-on', p > 0.72 && Q < 0.2)

    if (p < 0.5) resetScan()
    updateGlobalMenuState()
  }

  function applyQ(q) {
    Q = q
    LR.q = q
    LR.s2 = sm(0.04, 0.34, LR.p) * (1 - sm(0, 0.5, q))
    s2.style.opacity = LR.s2
    s2.style.visibility = LR.s2 > 0.01 ? 'visible' : 'hidden'
    s2.classList.toggle('ui-on', LR.p > 0.72 && q < 0.2)

    const o3 = sm(0.4, 1, q) * (1 - sm(1, 1.5, q))
    s3.style.opacity = o3
    s3.style.visibility = o3 > 0.01 ? 'visible' : 'hidden'
    if (window.CH2 && window.CH2.setActive) window.CH2.setActive(o3 > 0.45)

    const o4 = sm(1.4, 2, q) * (1 - sm(2, 2.5, q))
    s4.style.opacity = o4
    s4.style.visibility = o4 > 0.01 ? 'visible' : 'hidden'
    if (window.CH3 && window.CH3.setActive) window.CH3.setActive(o4 > 0.45)

    const o5 = sm(2.4, 3, q)
    s5.style.opacity = o5
    s5.style.visibility = o5 > 0.01 ? 'visible' : 'hidden'

    // При уходе из Главы 1 всегда сбрасываем плашку отпечатка (Пункт 8)
    if (q > 0.25) resetScan()
    updateGlobalMenuState()
  }

  let tween = 0
  let tweenQ = 0

  function goTo(target) {
    const from = LR.p
    const t0 = performance.now()
    const dur = 2400 * Math.abs(target - from) + 200
    cancelAnimationFrame(tween)
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur)
      const ease = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
      apply(from + (target - from) * ease)
      if (k < 1) tween = requestAnimationFrame(step)
    }
    tween = requestAnimationFrame(step)
  }

  function jumpToChapter(ch) {
    closeChapterMenu()
    cancelAnimationFrame(tween)
    cancelAnimationFrame(tweenQ)
    veil.classList.add('on')
    setTimeout(() => {
      resetScan()
      if (ch === 0) {
        applyQ(0)
        apply(0)
      } else {
        if (LR.p < 1) apply(1)
        applyQ(ch - 1)
      }
      requestAnimationFrame(() => veil.classList.remove('on'))
    }, 360)
  }

  function goChapter(qTarget) {
    closeChapterMenu()
    if (Math.abs(qTarget - Q) > 1.05) {
      jumpToChapter(Math.round(qTarget) + 1)
      return
    }
    const from = Q
    const t0 = performance.now()
    const dur = 1600 * Math.abs(qTarget - from) + 200
    cancelAnimationFrame(tweenQ)
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur)
      const ease = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
      applyQ(from + (qTarget - from) * ease)
      if (k < 1) tweenQ = requestAnimationFrame(step)
    }
    tweenQ = requestAnimationFrame(step)
  }

  function navigateTo(ch) {
    closeChapterMenu()
    if (ch === 0) {
      if (Q > 0.05) jumpToChapter(0)
      else goTo(0)
      return
    }
    if (LR.p < 0.99) {
      if (ch === 1) goTo(1)
      else jumpToChapter(ch)
      return
    }
    goChapter(ch - 1)
  }
  LR.navigateTo = navigateTo

  document.querySelectorAll('[data-go]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault()
      navigateTo(Number(el.dataset.go))
    })
  })

  $('hero-cta').addEventListener('click', (e) => {
    e.preventDefault()
    navigateTo(1)
  })

  $('back-btn').addEventListener('click', () => navigateTo(0))

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    if (chapterMenu.classList.contains('open')) {
      closeChapterMenu()
      return
    }
    const ch = currentChapterIndex()
    if (ch > 0) navigateTo(ch - 1)
  })

  // ===== 6. Сканер отпечатка с полным сбросом (Пункт 8) =====
  const scanEl = $('scan')
  const scanPrg = $('scan-prg')
  const scanCap = $('scan-cap')
  const scanRes = $('scan-result')

  let scanHold = false
  let scanDone = false
  let scanRaf = 0
  let scanSnd = null

  function resetScan() {
    if (
      !scanDone &&
      LR.scan === 0 &&
      !scanHold &&
      !scanRes.classList.contains('show')
    )
      return
    scanHold = false
    scanDone = false
    LR.scan = 0
    cancelAnimationFrame(scanRaf)
    if (scanSnd && window.SFX) {
      window.SFX.stop(scanSnd, 0.08)
      scanSnd = null
    }
    scanPrg.style.strokeDashoffset = 1
    scanCap.textContent = 'УДЕРЖИВАЙ'
    scanRes.classList.remove('show')
    scanRes.setAttribute('aria-hidden', 'true')
  }

  function scanTick(lastTime) {
    const now = performance.now()
    const dt = (now - lastTime) / 1000
    LR.scan = Math.min(
      1,
      Math.max(0, LR.scan + (scanHold ? dt / 1.85 : -dt / 0.75))
    )
    scanPrg.style.strokeDashoffset = 1 - LR.scan
    scanCap.textContent = scanDone
      ? 'ЗАФИКСИРОВАНО'
      : LR.scan > 0
        ? `СЧИТЫВАЮ ${Math.round(LR.scan * 100)}%`
        : 'УДЕРЖИВАЙ'

    if (LR.scan >= 1 && !scanDone) {
      scanDone = true
      scanHold = false
      scanCap.textContent = 'ЗАФИКСИРОВАНО'
      scanRes.classList.add('show')
      scanRes.setAttribute('aria-hidden', 'false')
      if (window.SFX) {
        window.SFX.stop(scanSnd, 0.12)
        scanSnd = null
        window.SFX.play('click', 0.8)
      }
      return
    }
    if (LR.scan > 0 || scanHold) {
      scanRaf = requestAnimationFrame(() => scanTick(now))
    }
  }

  scanEl.addEventListener('pointerdown', (e) => {
    if (scanDone) return
    e.preventDefault()
    e.stopPropagation()
    try {
      scanEl.setPointerCapture(e.pointerId)
    } catch (_) {}
    scanHold = true
    cancelAnimationFrame(scanRaf)
    scanTick(performance.now())
    if (window.SFX) {
      window.SFX.stop(scanSnd, 0.05)
      scanSnd = window.SFX.play('scan', 0.72)
    }
  })
  ;['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) => {
    scanEl.addEventListener(ev, () => {
      scanHold = false
      if (!scanDone && window.SFX && scanSnd) {
        window.SFX.stop(scanSnd)
        scanSnd = null
      }
    })
  })

  $('to-ch2').addEventListener('click', () => {
    resetScan()
    navigateTo(2)
  })

  // ===== 7. Звук через fetch из ./assets/ui/ =====
  let ctx = null
  let soundOn = false
  const sndBtn = $('snd')

  const SND_FILES = {
    hover: './assets/ui/page-flip-sound.mp3',
    turn: './assets/ui/book-paperback-page-turn_zyk7bv4_.mp3',
    click: './assets/ui/ostanovka--metallicheskiy-schelchok.mp3',
    scan: './assets/ui/audio-fiksatsiya--protsess.mp3',
    open: './assets/ui/book-opening-and-closing_f1bskseo.mp3',
    close: './assets/ui/book-opening-and-closing_f1bskseo.mp3'
  }

  const SFX = (window.SFX = {
    buf: {},
    loading: false,
    load() {
      if (this.loading || !ctx) return
      this.loading = true
      for (const [key, url] of Object.entries(SND_FILES)) {
        fetch(url)
          .then((r) => (r.ok ? r.arrayBuffer() : null))
          .then((ab) => (ab ? ctx.decodeAudioData(ab) : null))
          .then((decoded) => {
            if (decoded) this.buf[key] = decoded
          })
          .catch(() => {})
      }
    },
    play(key, vol = 1, rateVal = 1) {
      if (!soundOn || !ctx || !this.buf[key]) return null
      const src = ctx.createBufferSource()
      const g = ctx.createGain()
      src.buffer = this.buf[key]
      src.playbackRate.value = rateVal
      g.gain.value = vol
      src.connect(g)
      g.connect(ctx.destination)
      src.start()
      return { src, g }
    },
    stop(h, fade = 0.22) {
      if (!h || !ctx) return
      try {
        const t0 = ctx.currentTime
        h.g.gain.cancelScheduledValues(t0)
        h.g.gain.setValueAtTime(h.g.gain.value, t0)
        h.g.gain.linearRampToValueAtTime(0, t0 + fade)
        h.src.stop(t0 + fade + 0.02)
      } catch (_) {}
    }
  })

  function setSound(on) {
    soundOn = on
    sndBtn.classList.toggle('on', on)
  }

  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)()
        SFX.load()
        if (!sndBtn.contains(e.target)) setSound(true)
      }
      if (ctx.state === 'suspended') ctx.resume()
    },
    true
  )

  sndBtn.addEventListener('click', () => setSound(!soundOn))

  let hoverEl = null
  let hoverT = 0
  document.addEventListener('pointerover', (e) => {
    const el =
      e.target.closest &&
      e.target.closest('button, a, [role="button"], .paper.side')
    if (!el || el === hoverEl) {
      if (!el) hoverEl = null
      return
    }
    hoverEl = el
    if (el.disabled || performance.now() - hoverT < 90) return
    hoverT = performance.now()
    SFX.play('hover', 0.28, 0.94 + Math.random() * 0.12)
    if (soundOn && el.closest('nav')) {
      sndBtn.classList.add('ping')
      setTimeout(() => sndBtn.classList.remove('ping'), 650)
    }
  })

  apply(0)
})()
