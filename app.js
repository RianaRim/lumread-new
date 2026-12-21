;(() => {
  'use strict'

  const $ = (id) => document.getElementById(id)

  // ===== 1. Масштаб холста 1920×1080 (ПК) / 100dvh (телефон) =====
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

  const isMob = () => window.innerWidth <= 820

  function fit() {
    if (isMob()) {
      scale = 1
      stage.style.transform = 'none'
      hud.style.transform = 'none'
    } else {
      scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080)
      const tf = `translate(${-960 * scale}px, ${-540 * scale}px) scale(${scale})`
      stage.style.transform = tf
      hud.style.transform = tf
    }
  }
  window.addEventListener('resize', fit)
  fit()

  // ===== 2. Авторский курсор Люмрида (световой конус + рука + песочные часы + пылинки) =====
  const cursorEl = $('light-cursor')
  const dustCanvas = $('cursor-dust')
  const isTouch = window.matchMedia('(pointer: coarse)').matches
  if (!isTouch && cursorEl) {
    document.body.classList.add('custom-cursor')
    const dCtx = dustCanvas ? dustCanvas.getContext('2d') : null
    const motes = []

    function resizeDust() {
      if (!dustCanvas || !dCtx) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      dustCanvas.width = Math.floor(window.innerWidth * dpr)
      dustCanvas.height = Math.floor(window.innerHeight * dpr)
      dCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resizeDust()
    window.addEventListener('resize', resizeDust)

    let tx = -100,
      ty = -100,
      prevX = -100,
      prevY = -100
    let visible = false
    let dustAcc = 0

    const INTERACTIVE =
      'a, button, [role="button"], .paper.side, .hotspot-pin, .ch2-book-tab, .ch2-bookmark-dock, .ch2-emo-chip, .ch2-arrow-btn, .ch3-sym-btn, .ch3-step-btn, .ch3-stage-cta, .ch3-action-btn, .ch3-subtle-btn, .ch4-pack-btn, .ch4-moon-btn, .ch4-order-link, #ch4-stage'
    const TIME_ZONES = '#lens, #scan, #ch3-panel-touch'

    function spawnMote(x, y, burst = false) {
      if (motes.length > 42) motes.shift()
      const ang = burst
        ? Math.random() * Math.PI * 2
        : Math.PI * 0.25 + (Math.random() - 0.5) * 1.15
      const spd = burst ? 18 + Math.random() * 44 : 8 + Math.random() * 20
      motes.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: burst ? 1.1 + Math.random() * 1.3 : 0.7 + Math.random() * 1.1,
        life: 1,
        decay: burst ? 1.9 + Math.random() * 0.8 : 1.5 + Math.random() * 0.9,
        hue: Math.random() < 0.72 ? '#fae2b4' : '#ddd0ff'
      })
    }

    window.addEventListener('pointermove', (e) => {
      tx = e.clientX
      ty = e.clientY
      if (!visible) {
        prevX = tx
        prevY = ty
        visible = true
        cursorEl.classList.add('is-visible')
      }

      cursorEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`

      const dist = Math.hypot(tx - prevX, ty - prevY)
      dustAcc += dist
      if (dustAcc > 18) {
        dustAcc = 0
        spawnMote(tx + 8, ty + 8, false)
      }
      prevX = tx
      prevY = ty

      const t = e.target
      const inTime =
        t &&
        t.closest &&
        (t.closest(TIME_ZONES) ||
          (t.closest('#ch2-book') &&
            document.querySelector('#ch2-loupe.is-active')))
      const inInteractive = t && t.closest && t.closest(INTERACTIVE)

      cursorEl.classList.toggle('is-time', Boolean(inTime))
      cursorEl.classList.toggle('is-hover', !inTime && Boolean(inInteractive))
    })

    document.addEventListener('pointerleave', () => {
      visible = false
      cursorEl.classList.remove('is-visible')
    })

    window.addEventListener('pointerdown', () => {
      cursorEl.classList.add('is-down')
      for (let i = 0; i < 6; i++) spawnMote(tx, ty, true)
    })

    window.addEventListener('pointerup', () =>
      cursorEl.classList.remove('is-down')
    )

    let lastDustT = performance.now()
    const dustLoop = (now) => {
      requestAnimationFrame(dustLoop)
      const dt = Math.min((now - lastDustT) / 1000, 0.05)
      lastDustT = now
      if (!dCtx || !motes.length) return

      dCtx.clearRect(0, 0, window.innerWidth, window.innerHeight)
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i]
        m.life -= dt * m.decay
        if (m.life <= 0) {
          motes.splice(i, 1)
          continue
        }
        m.x += m.vx * dt
        m.y += m.vy * dt
        m.vx *= 0.96
        m.vy *= 0.96

        dCtx.save()
        dCtx.globalAlpha = m.life * 0.72
        dCtx.fillStyle = m.hue
        dCtx.shadowColor = m.hue
        dCtx.shadowBlur = 6
        dCtx.beginPath()
        dCtx.arc(m.x, m.y, m.r * (0.4 + 0.6 * m.life), 0, Math.PI * 2)
        dCtx.fill()
        dCtx.restore()
      }
    }
    requestAnimationFrame(dustLoop)
  }

  // ===== 3. Печатная машинка в Главе 0 =====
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

  // ===== 4. Книжные обрезки, линза-закладка и таймеры Главы 0 =====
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

    ctx.save()
    traceClipping()
    ctx.shadowColor = 'rgba(0, 0, 0, 0.48)'
    ctx.shadowBlur = 22
    ctx.shadowOffsetY = 9
    ctx.fillStyle = clip.paperTop
    ctx.fill()
    ctx.restore()

    ctx.save()
    traceClipping()
    ctx.clip()

    const bg = ctx.createLinearGradient(mX, mY, mX + pw, mY + ph)
    bg.addColorStop(0, clip.paperTop)
    bg.addColorStop(1, clip.paperBot)
    ctx.fillStyle = bg
    ctx.fillRect(mX, mY, pw, ph)

    const spineW = 105
    const sx0 = clip.spine === 'left' ? mX : mX + pw
    const sx1 = clip.spine === 'left' ? mX + spineW : mX + pw - spineW
    const spineGrad = ctx.createLinearGradient(sx0, 0, sx1, 0)
    spineGrad.addColorStop(0, 'rgba(66, 50, 32, 0.24)')
    spineGrad.addColorStop(0.45, 'rgba(66, 50, 32, 0.07)')
    spineGrad.addColorStop(1, 'rgba(66, 50, 32, 0)')
    ctx.fillStyle = spineGrad
    ctx.fillRect(clip.spine === 'left' ? mX : mX + pw - spineW, mY, spineW, ph)

    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(118, 96, 68, 0.045)' : 'rgba(255, 252, 244, 0.08)'
      ctx.fillRect(mX + rand() * pw, mY + rand() * ph, 2 + (i % 3), 2)
    }

    const padX = clip.spine === 'left' ? 104 : 84
    const rightPad = clip.spine === 'right' ? 104 : 84
    const textW = pw - padX - rightPad
    const textX = mX + padX

    ctx.fillStyle = '#6c5a45'
    ctx.font = '500 18px Georgia, "Times New Roman", serif'
    ctx.fillText(clip.header, textX, mY + 64)

    ctx.fillStyle = 'rgba(104, 86, 64, 0.3)'
    ctx.fillRect(textX, mY + 82, textW, 1.5)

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

    ctx.save()
    ctx.textAlign = 'center'
    ctx.fillStyle = '#6a5844'
    ctx.font = '400 22px Georgia, "Times New Roman", serif'
    ctx.fillText(clip.page, mX + pw / 2, mY + ph - 38)
    ctx.restore()

    traceClipping()
    ctx.strokeStyle = 'rgba(116, 94, 68, 0.28)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.restore()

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

  const PS = papers.map((el, i) => {
    const s = SLOT[slotOf[i]]
    return Object.assign(
      {
        el,
        sh: el.querySelector('.sh'),
        bl: el.querySelector('.bl'),
        z: slotOf[i] === 'C' ? 3 : 1,
        from: { ...s },
        animT: 1,
        animDur: 0.82,
        arcDir: 0
      },
      s
    )
  })

  function paperClasses() {
    papers.forEach((el, i) => {
      el.classList.toggle('side', slotOf[i] !== 'C')
      el.style.zIndex = mirrors[i].style.zIndex = PS[i].z
    })
  }
  paperClasses()

  // Нативный индикатор свайпа страниц для мобильной Главы 0
  const swipeCueEl = document.createElement('div')
  swipeCueEl.id = 'hero-swipe-cue'
  swipeCueEl.innerHTML = `
    <div class="hsc-dots" role="tablist" aria-label="Выбор страницы">
      <button type="button" class="hsc-dot is-active" data-clip="0" aria-label="Страница 1"></button>
      <button type="button" class="hsc-dot" data-clip="1" aria-label="Страница 2"></button>
      <button type="button" class="hsc-dot" data-clip="2" aria-label="Страница 3"></button>
    </div>
    <div class="hsc-label">
      <span class="hsc-chev is-left">‹</span>
      <span>проведи, чтобы сменить страницу</span>
      <span class="hsc-chev">›</span>
    </div>
  `
  stage.appendChild(swipeCueEl)
  const cueDots = [...swipeCueEl.querySelectorAll('.hsc-dot')]

  function syncCueDots() {
    const centerIdx = slotOf.indexOf('C')
    cueDots.forEach((d, idx) =>
      d.classList.toggle('is-active', idx === centerIdx)
    )
  }

  let heroSwipe = null
  let swipeDragTarget = 0
  let swipeDragSmooth = 0
  let suppressLensClick = false

  // Плавный запуск перелёта страниц (easeInOutCubic 0.82 с) из точной текущей точки
  function beginPaperGlide(incomingIdx, outgoingIdx) {
    const mob = isMob()
    if (mob && Math.abs(swipeDragSmooth) > 0.1) {
      PS.forEach((p, idx) => {
        const wasCenter = idx === outgoingIdx
        p.x += wasCenter ? swipeDragSmooth : swipeDragSmooth * 0.48
        if (wasCenter) p.r += swipeDragSmooth * 0.045
      })
      swipeDragSmooth = 0
      swipeDragTarget = 0
    }

    PS.forEach((p, idx) => {
      p.from = { x: p.x, y: p.y, k: p.k, r: p.r, b: p.b, d: p.d }
      p.animT = 0
      p.animDur = 0.82
      p.arcDir = idx === incomingIdx ? -1 : idx === outgoingIdx ? 1 : 0
    })

    paperClasses()
    syncCueDots()
    swipeCueEl.classList.add('is-swiped')
    window.SFX && window.SFX.play('turn', 0.55)
  }

  function focusPaper(i) {
    if (slotOf[i] === 'C' || LR.p > 0.04) return
    const j = slotOf.indexOf('C')
    const from = slotOf[i]
    slotOf[j] = from
    slotOf[i] = 'C'
    PS.forEach((p) => (p.z = 1))
    PS[i].z = 3
    PS[j].z = 2
    beginPaperGlide(i, j)
  }

  function cyclePaper(dir) {
    if (LR.p > 0.04) return
    const cIdx = slotOf.indexOf('C')
    const lIdx = slotOf.indexOf('L')
    const rIdx = slotOf.indexOf('R')
    let incomingIdx
    if (dir > 0) {
      slotOf[rIdx] = 'C'
      slotOf[cIdx] = 'L'
      slotOf[lIdx] = 'R'
      incomingIdx = rIdx
    } else {
      slotOf[lIdx] = 'C'
      slotOf[cIdx] = 'R'
      slotOf[rIdx] = 'L'
      incomingIdx = lIdx
    }
    PS.forEach((p) => (p.z = 1))
    PS[incomingIdx].z = 3
    PS[cIdx].z = 2
    beginPaperGlide(incomingIdx, cIdx)
  }

  cueDots.forEach((dot, i) => {
    dot.addEventListener('click', (e) => {
      e.stopPropagation()
      focusPaper(i)
    })
  })

  papers.forEach((el, i) => {
    el.addEventListener('click', () => focusPaper(i))
  })

  function startHeroSwipe(e) {
    if (!isMob() || LR.p > 0.04) return
    heroSwipe = {
      id: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      dx: 0,
      moved: false
    }
  }

  $('papers').addEventListener('pointerdown', startHeroSwipe)
  lensEl.addEventListener('pointerdown', startHeroSwipe)

  window.addEventListener('pointermove', (e) => {
    if (!heroSwipe || e.pointerId !== heroSwipe.id) return
    const dx = e.clientX - heroSwipe.x0
    const dy = e.clientY - heroSwipe.y0
    heroSwipe.dx = dx
    if (!heroSwipe.moved && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      heroSwipe.moved = true
    }
    if (heroSwipe.moved) {
      swipeDragTarget = Math.max(-135, Math.min(135, dx * 0.72))
    }
  })

  const endHeroSwipe = (e) => {
    if (!heroSwipe || e.pointerId !== heroSwipe.id) return
    const { dx, moved } = heroSwipe
    heroSwipe = null
    swipeDragTarget = 0
    if (moved) {
      suppressLensClick = true
      setTimeout(() => {
        suppressLensClick = false
      }, 120)
      if (Math.abs(dx) > 42) {
        cyclePaper(dx < 0 ? 1 : -1)
      }
    }
  }
  window.addEventListener('pointerup', endHeroSwipe)
  window.addEventListener('pointercancel', endHeroSwipe)

  function syncHeroSlots(snap = false) {
    const mob = isMob()
    const W = window.innerWidth
    const H = window.innerHeight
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
      PS.forEach((p, i) => {
        const s = SLOT[slotOf[i]]
        Object.assign(p, s)
        p.from = { ...s }
        p.animT = 1
      })
    }
  }
  syncHeroSlots(true)
  syncCueDots()
  window.addEventListener('resize', () => syncHeroSlots(false))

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
    if (isMob()) {
      const W = window.innerWidth
      const H = window.innerHeight
      mx = (x / W - 0.5) * 2
      my = (y / H - 0.5) * 2
      if (e.pointerType !== 'touch') {
        active = y > H * 0.36 && y < H * 0.82
      }
    } else {
      active = x > HOT.x0 && x < HOT.x1 && y > HOT.y0 && y < HOT.y1
      mx = (x / 1920 - 0.5) * 2
      my = (y / 1080 - 0.5) * 2
    }
  })

  lensEl.addEventListener('click', () => {
    if (!isMob() || LR.p > 0.04 || suppressLensClick) return
    active = !active
    zt = active ? 1.38 : 1.12
    if (window.SFX) window.SFX.play('click', 0.4)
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
  const easeInOutCubic = (x) =>
    x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2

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
    const kk = 1 - Math.exp(-dt * 4.5)
    const mob = isMob()
    const parAmp = mob ? 0.35 : 1
    const par = (d, i) => [
      (-px * d * 40 + Math.sin(t * 0.6 + i * 2) * d * 12 * drift) * parAmp,
      (-py * d * 28 + Math.cos(t * 0.45 + i * 2) * d * 9 * drift) * parAmp
    ]

    swipeDragSmooth +=
      (swipeDragTarget - swipeDragSmooth) * Math.min(1, dt * 14)

    PS.forEach((p, i) => {
      const g = SLOT[slotOf[i]]
      let arc = 0

      if (p.animT < 1) {
        p.animT = Math.min(1, p.animT + dt / p.animDur)
        const e = easeInOutCubic(p.animT)
        for (const key of ['x', 'y', 'k', 'r', 'b', 'd']) {
          p[key] = p.from[key] + (g[key] - p.from[key]) * e
        }
        const arcAmp = mob ? 34 : 74
        arc = Math.sin(Math.PI * p.animT) * arcAmp * p.arcDir
      } else {
        for (const key of ['x', 'y', 'k', 'r', 'b', 'd']) {
          p[key] += (g[key] - p[key]) * kk
        }
      }

      const [ox, oy] = par(p.d, i)
      const w = WC[i],
        h = w * PA[i]
      const dragX = mob
        ? slotOf[i] === 'C'
          ? swipeDragSmooth
          : swipeDragSmooth * 0.48
        : 0
      const dragRot = mob && slotOf[i] === 'C' ? swipeDragSmooth * 0.045 : 0
      const tr = `translate3d(${(p.x + ox + dragX - w / 2).toFixed(1)}px,${(p.y + oy + arc - h / 2).toFixed(1)}px,0) rotate(${(p.r + dragRot).toFixed(2)}deg) scale(${p.k.toFixed(4)})`
      p.el.style.transform = tr
      mirrors[i].style.transform = tr
      p.bl.style.opacity = p.b.toFixed(3)
      p.sh.style.opacity = (1 - p.b).toFixed(3)
      p.el.style.opacity = (1 - 0.18 * p.b).toFixed(3)
    })

    const lkNow = mob ? Math.min((window.innerWidth * 0.84) / LW, 0.62) : LK
    const lcxNow = mob ? window.innerWidth * 0.5 : LCX
    const lcyNow = mob ? window.innerHeight * 0.51 : LCY
    const [lx0, ly0] = par(0.32, 7)
    const lx = lcxNow + lx0,
      ly = lcyNow + ly0
    lensEl.style.transform = `translate3d(${(lx - (LW * lkNow) / 2).toFixed(1)}px,${(ly - (LH * lkNow) / 2).toFixed(1)}px,0) scale(${lkNow.toFixed(4)})`
    lensEl.style.opacity = 1 - lensFade

    const [sx, sy] = par(0.85, 5)
    if (mob) {
      const stX = lx - LW * lkNow * 0.44 + sx * 0.15
      const stY = ly + LH * lkNow * 0.31 + sy * 0.15
      stickerEl.style.transform = `translate3d(${stX.toFixed(1)}px,${stY.toFixed(1)}px,0) rotate(-4.5deg)`
    } else {
      stickerEl.style.transform = `translate3d(${(392 + sx).toFixed(1)}px,${(676 + sy).toFixed(1)}px,0) rotate(-3deg)`
    }

    const sr = stage.getBoundingClientRect()
    LR.lens.cx = sr.left + lx * scale
    LR.lens.cy = sr.top + ly * scale
    LR.lens.w = 560 * lkNow * scale

    zoom += (zt - zoom) * Math.min(1, dt * 10)
    zoomBox.style.transform = `translate(${LW / 2}px,${LH / 2}px) scale(${(zoom / lkNow).toFixed(4)}) translate(${(-lx).toFixed(1)}px,${(-ly).toFixed(1)}px)`

    realSec += dt * slow
    if (active) bookSec += dt
    t1.textContent = formatReal(realSec)
    t2.textContent = formatBook(bookSec)
    rate.textContent = 'X' + slow.toFixed(2)
    c2.classList.toggle('off', !active)
  }
  requestAnimationFrame(frame)

  // ===== 5. Навигация, переходы и блик-меню =====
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
      '#papers, #ch0, #stage h1, #hero-sub, #hero-cta, #hero-swipe-cue'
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
    try {
      if (window.CH2 && window.CH2.setActive) window.CH2.setActive(o3 > 0.45)
    } catch (e) {
      console.error(e)
    }

    const o4 = sm(1.4, 2, q) * (1 - sm(2, 2.5, q))
    s4.style.opacity = o4
    s4.style.visibility = o4 > 0.01 ? 'visible' : 'hidden'
    try {
      if (window.CH3 && window.CH3.setActive) window.CH3.setActive(o4 > 0.45)
    } catch (e) {
      console.error(e)
    }

    const o5 = sm(2.4, 3, q)
    s5.style.opacity = o5
    s5.style.visibility = o5 > 0.01 ? 'visible' : 'hidden'
    try {
      if (window.CH4 && window.CH4.setActive) window.CH4.setActive(o5 > 0.45)
    } catch (e) {
      console.error(e)
    }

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

  // ===== 6. Сканер отпечатка с полным сбросом =====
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
