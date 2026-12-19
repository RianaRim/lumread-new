;(() => {
  'use strict'

  const $ = (id) => document.getElementById(id)

  const BOOKS = {
    poetry: {
      id: 'poetry',
      title: 'Истории о жизни',
      spreads: Array.from({ length: 16 }, (_, i) =>
        encodeURI(`./assets/book1/книга ${i + 1}.svg`)
      ),
      emotions: [
        {
          id: 'soft-sadness',
          name: 'Светлая грусть',
          color: '#8fa4ff',
          filter: 'hue-rotate(0deg) saturate(1.08)',
          desc: 'Тихое эхо строк, в которых хочется задержаться подольше.'
        },
        {
          id: 'nostalgia',
          name: 'Тёплая ностальгия',
          color: '#f2c58a',
          filter: 'hue-rotate(166deg) saturate(1.18) brightness(1.05)',
          desc: 'Память, сложенная между страниц, как засушенный лист.'
        },
        {
          id: 'tenderness',
          name: 'Тихая нежность',
          color: '#e5a6c6',
          filter: 'hue-rotate(102deg) saturate(1.06)',
          desc: 'Хрупкое тепло, которое остаётся в руках после прочтения.'
        },
        {
          id: 'calm',
          name: 'Умиротворение',
          color: '#8ecab5',
          filter: 'hue-rotate(-68deg) saturate(0.95)',
          desc: 'Ровное дыхание, когда шум внешнего мира наконец замирает.'
        }
      ]
    },
    wolf: {
      id: 'wolf',
      title: 'Легенда о мальчике-волке',
      spreads: Array.from(
        { length: 12 },
        (_, i) => `./assets/book2/page-${i + 1}.png`
      ),
      emotions: [
        {
          id: 'mystery',
          name: 'Трепет тайны',
          color: '#8c9eff',
          filter: 'hue-rotate(4deg) saturate(1.14)',
          desc: 'Ощущение, что лес за окном хранит ещё не рассказанную легенду.'
        },
        {
          id: 'wild-freedom',
          name: 'Дикая свобода',
          color: '#e8a87c',
          filter: 'hue-rotate(154deg) saturate(1.25)',
          desc: 'Ветер, след на тропе и желание бежать быстрее времени.'
        },
        {
          id: 'dark-charm',
          name: 'Лунное очарование',
          color: '#b892e6',
          filter: 'hue-rotate(38deg) saturate(1.16)',
          desc: 'Сказка на границе света и тени, от которой не отвести взгляд.'
        },
        {
          id: 'devotion',
          name: 'Щемящая преданность',
          color: '#7ec2b4',
          filter: 'hue-rotate(-60deg) saturate(0.96)',
          desc: 'Связь, которая сильнее страха, холода и расстояния.'
        }
      ]
    }
  }

  const VIDEO_SRC = encodeURI('./assets/ui/видео для лонгрида Пащенко.mp4')

  // DOM
  const s3El = $('s3')
  const bookTabs = [...document.querySelectorAll('.ch2-book-tab')]
  const timersBox = document.querySelector('#s3 .ch2-timers')
  const tRealEl = $('ch2-t-real')
  const tBookEl = $('ch2-t-book')
  const rateRealEl = $('ch2-rate-real')
  const rateBookEl = $('ch2-rate-book')

  const bookEl = $('ch2-book')
  const spreadImg = $('ch2-spread-img')
  const flipLayer = $('ch2-flip-layer')
  const zonePrev = $('ch2-zone-prev')
  const zoneNext = $('ch2-zone-next')

  const loupeEl = $('ch2-loupe')
  const loupeImg = $('ch2-loupe-img')
  const loupeZoomEl = $('ch2-loupe-zoom')

  const bmBtn = $('ch2-bookmark-btn')
  const bmHint = $('ch2-bm-hint')
  const emoTrigger = $('ch2-scan-emo-btn')

  const prevBtn = $('ch2-prev')
  const nextBtn = $('ch2-next')
  const counterEl = $('ch2-counter')

  const sitModal = $('ch2-sit-modal')
  const sitVideo = $('ch2-sit-video')
  const sitOkBtn = $('ch2-sit-ok')

  const emoModal = $('ch2-emo-modal')
  const emoBookName = $('ch2-emo-book-name')
  const emoSummary = $('ch2-emo-summary')
  const emoHalo = $('ch2-emo-halo')
  const emoSvg = $('ch2-emo-svg')
  const emoOptions = $('ch2-emo-options')
  const emoDesc = $('ch2-emo-desc')
  const emoBackBtn = $('ch2-emo-back')
  const toCh3Btn = $('ch2-to-ch3')

  if (!s3El || !bookEl) return

  // Состояние Главы 2
  const state = {
    active: false,
    seated: false,
    bookKey: 'poetry',
    spreadIdx: 0,
    flipping: false,
    readingMode: false,
    pointerInsideBook: false,
    loupeZoom: 1.5,
    realSec: 12 * 3600 + 45 * 60,
    bookSec: 0,
    selectedEmotion: BOOKS.poetry.emotions[0]
  }

  if (sitVideo) {
    sitVideo.src = VIDEO_SRC
  }

  const p2 = (n) => String(n).padStart(2, '0')

  function fmtReal(sec) {
    const h = Math.floor(sec / 3600) % 24
    const m = Math.floor((sec % 3600) / 60)
    const s = Math.floor(sec % 60)
    const cs = Math.floor((sec * 100) % 100)
    return `${p2(h)}:${p2(m)}:${p2(s)}:${p2(cs)}`
  }

  function fmtBook(sec) {
    const m = Math.floor(sec / 60) % 100
    const s = Math.floor(sec % 60)
    const cs = Math.floor((sec * 100) % 100)
    return `${p2(m)}:${p2(s)}:${p2(cs)}`
  }

  function currentBook() {
    return BOOKS[state.bookKey]
  }

  function preloadAround(idx) {
    const spreads = currentBook().spreads
    ;[idx - 1, idx + 1, idx + 2].forEach((n) => {
      if (n >= 0 && n < spreads.length) {
        const im = new Image()
        im.src = spreads[n]
      }
    })
  }

  function fitBookBox() {
    const stage = bookEl.parentElement
    if (!stage) return
    const sw = stage.clientWidth
    const sh = stage.clientHeight
    if (!sw || !sh) return

    const nw = spreadImg.naturalWidth || 1420
    const nh = spreadImg.naturalHeight || 1000
    const ratio = nw / nh

    const maxW = Math.min(sw, 960)
    const maxH = Math.min(sh - 24, 620)

    let w = maxW
    let h = w / ratio
    if (h > maxH) {
      h = maxH
      w = h * ratio
    }

    bookEl.style.width = `${Math.floor(w)}px`
    bookEl.style.height = `${Math.floor(h)}px`
  }

  spreadImg.addEventListener('load', fitBookBox)
  window.addEventListener('resize', fitBookBox)
  function updatePagerUI() {
    const total = currentBook().spreads.length
    const num = state.spreadIdx + 1
    counterEl.textContent = `Разворот ${num} из ${total}`
    prevBtn.disabled = state.spreadIdx === 0
    zonePrev.disabled = state.spreadIdx === 0
    const isLast = state.spreadIdx === total - 1
    emoTrigger.classList.toggle('is-ready', isLast || state.spreadIdx >= 1)
    if (isLast) {
      emoTrigger.classList.add('is-active')
    } else {
      emoTrigger.classList.remove('is-active')
    }
  }

  function setSpreadInstant(idx) {
    const book = currentBook()
    state.spreadIdx = Math.max(0, Math.min(book.spreads.length - 1, idx))
    const url = book.spreads[state.spreadIdx]
    spreadImg.src = url
    loupeImg.src = url
    flipLayer.innerHTML = ''
    state.flipping = false
    updatePagerUI()
    preloadAround(state.spreadIdx)
  }

  function flipTo(nextIdx) {
    if (state.flipping || !state.seated) return
    const book = currentBook()

    // На последнем развороте шаг вперёд открывает считывание эмоции
    if (nextIdx >= book.spreads.length) {
      openEmotionModal()
      return
    }
    if (nextIdx < 0 || nextIdx === state.spreadIdx) return

    const dir = nextIdx > state.spreadIdx ? 'next' : 'prev'
    const oldUrl = book.spreads[state.spreadIdx]
    const newUrl = book.spreads[nextIdx]

    state.flipping = true
    state.spreadIdx = nextIdx
    spreadImg.src = newUrl
    loupeImg.src = newUrl
    updatePagerUI()
    preloadAround(nextIdx)

    if (window.SFX) window.SFX.play('turn', 0.72)

    const staticSide = dir === 'next' ? 'is-left' : 'is-right'
    const frontCrop = dir === 'next' ? 'is-right-crop' : 'is-left-crop'
    const backCrop = dir === 'next' ? 'is-left-crop' : 'is-right-crop'

    flipLayer.innerHTML = `
      <div class="ch2-static-half ${staticSide}">
        <img src="${oldUrl}" alt="" />
      </div>
      <div class="ch2-leaf dir-${dir}">
        <div class="ch2-leaf-face ch2-leaf-front ${frontCrop}">
          <img src="${oldUrl}" alt="" />
        </div>
        <div class="ch2-leaf-face ch2-leaf-back ${backCrop}">
          <img src="${newUrl}" alt="" />
        </div>
      </div>
    `

    const leaf = flipLayer.querySelector('.ch2-leaf')
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (leaf) leaf.classList.add('is-flipped')
      })
    })

    setTimeout(() => {
      flipLayer.innerHTML = ''
      state.flipping = false
    }, 640)
  }

  function selectBook(key) {
    if (!BOOKS[key]) return
    state.bookKey = key
    state.selectedEmotion = BOOKS[key].emotions[0]
    bookTabs.forEach((btn) => {
      const active = btn.dataset.book === key
      btn.classList.toggle('active', active)
      btn.setAttribute('aria-selected', String(active))
    })
    setSpreadInstant(0)
    if (state.seated && window.SFX) window.SFX.play('open', 0.55)
  }

  // ===== Закладка-лупа и режим чтения =====
  function setReadingMode(on) {
    state.readingMode = on
    bmBtn.classList.toggle('is-lifted', on)
    bmBtn.setAttribute('aria-pressed', String(on))
    bmHint.textContent = on ? 'вернуть закладку' : 'взять закладку'
    timersBox.classList.toggle('is-reading', on)
    rateRealEl.textContent = on ? 'x0.10' : 'x1.00'
    rateBookEl.textContent = on ? 'x1.00' : '(не идёт)'

    if (!on) {
      loupeEl.classList.remove('is-active')
    } else if (state.pointerInsideBook) {
      loupeEl.classList.add('is-active')
    }
    if (window.SFX) window.SFX.play('click', 0.45)
  }

  function positionLoupe(clientX, clientY) {
    const rect = bookEl.getBoundingClientRect()
    const rx = Math.max(0, Math.min(rect.width, clientX - rect.left))
    const ry = Math.max(0, Math.min(rect.height, clientY - rect.top))

    loupeEl.style.left = `${rx.toFixed(1)}px`
    loupeEl.style.top = `${ry.toFixed(1)}px`

    const lw = loupeEl.offsetWidth || 280
    const lh = loupeEl.offsetHeight || 136
    const z = state.loupeZoom

    loupeImg.style.width = `${(rect.width * z).toFixed(1)}px`
    loupeImg.style.height = `${(rect.height * z).toFixed(1)}px`
    const tx = lw / 2 - rx * z
    const ty = lh / 2 - ry * z
    loupeImg.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`
    loupeZoomEl.textContent = `${z.toFixed(1)}×`
  }

  bookEl.addEventListener('pointerenter', (e) => {
    state.pointerInsideBook = true
    if (state.readingMode && state.seated) {
      loupeEl.classList.add('is-active')
      positionLoupe(e.clientX, e.clientY)
    }
  })

  bookEl.addEventListener('pointermove', (e) => {
    if (!state.readingMode || !state.seated) return
    state.pointerInsideBook = true
    if (!loupeEl.classList.contains('is-active')) {
      loupeEl.classList.add('is-active')
    }
    positionLoupe(e.clientX, e.clientY)
  })

  bookEl.addEventListener('pointerleave', () => {
    state.pointerInsideBook = false
    loupeEl.classList.remove('is-active')
  })

  bookEl.addEventListener(
    'wheel',
    (e) => {
      if (!state.readingMode || !state.active) return
      e.preventDefault()
      state.loupeZoom = Math.max(
        1.15,
        Math.min(2.3, state.loupeZoom * Math.exp(-e.deltaY * 0.0014))
      )
      positionLoupe(e.clientX, e.clientY)
    },
    { passive: false }
  )

  bmBtn.addEventListener('click', () => {
    if (!state.seated) return
    setReadingMode(!state.readingMode)
  })

  // ===== Модалка «Внимание: Необходимо сесть!» =====
  sitOkBtn.addEventListener('click', () => {
    state.seated = true
    sitModal.classList.remove('show')
    sitModal.setAttribute('aria-hidden', 'true')
    if (sitVideo) sitVideo.pause()
    if (window.SFX) window.SFX.play('open', 0.65)
  })

  // ===== Финальное считывание эмоции (panelEmotion.svg) =====
  function applyEmotionPreview(emo) {
    state.selectedEmotion = emo
    emoHalo.style.setProperty('--emo-color', emo.color)
    emoSvg.style.setProperty('--emo-filter', emo.filter)
    emoDesc.textContent = emo.desc
    emoOptions.querySelectorAll('.ch2-emo-chip').forEach((chip) => {
      chip.classList.toggle('is-selected', chip.dataset.emo === emo.id)
    })

    // Сохраняем выбранную эмоцию для Главы 3 (3D-рука)
    window.LR = window.LR || {}
    window.LR.emotion = {
      bookId: state.bookKey,
      bookTitle: currentBook().title,
      id: emo.id,
      name: emo.name,
      color: emo.color,
      filter: emo.filter,
      desc: emo.desc,
      bookTimeSec: state.bookSec
    }
  }

  function openEmotionModal() {
    if (state.readingMode) setReadingMode(false)
    const book = currentBook()
    emoBookName.textContent = book.title

    const mins = Math.floor(state.bookSec / 60)
    const secs = Math.floor(state.bookSec % 60)
    const spent =
      state.bookSec > 2
        ? `Внутри книги прошло ${mins > 0 ? `${mins} мин ` : ''}${secs} сек — выбери ощущение, которое закладка сохранит для Главы 3.`
        : 'Выбери ощущение от истории — закладка окрасится в этот цвет и перенесёт его в Главу 3.'
    emoSummary.textContent = spent

    emoOptions.innerHTML = ''
    book.emotions.forEach((emo) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'ch2-emo-chip'
      btn.dataset.emo = emo.id
      btn.style.setProperty('--dot-color', emo.color)
      btn.innerHTML = `<span class="ch2-emo-dot"></span><span>${emo.name}</span>`
      btn.addEventListener('click', () => {
        applyEmotionPreview(emo)
        if (window.SFX) window.SFX.play('scan', 0.4)
      })
      emoOptions.appendChild(btn)
    })

    const initial =
      book.emotions.find((e) => e.id === state.selectedEmotion?.id) ||
      book.emotions[0]
    applyEmotionPreview(initial)

    emoModal.classList.add('show')
    emoModal.setAttribute('aria-hidden', 'false')
    if (window.SFX) window.SFX.play('click', 0.65)
  }

  function closeEmotionModal() {
    emoModal.classList.remove('show')
    emoModal.setAttribute('aria-hidden', 'true')
  }

  emoTrigger.addEventListener('click', () => {
    if (!state.seated) return
    openEmotionModal()
  })

  emoBackBtn.addEventListener('click', closeEmotionModal)

  toCh3Btn.addEventListener('click', () => {
    closeEmotionModal()
    if (window.LR && window.LR.navigateTo) window.LR.navigateTo(3)
  })

  // ===== Кнопки и клавиатура =====
  bookTabs.forEach((btn) => {
    btn.addEventListener('click', () => selectBook(btn.dataset.book))
  })

  prevBtn.addEventListener('click', () => flipTo(state.spreadIdx - 1))
  nextBtn.addEventListener('click', () => flipTo(state.spreadIdx + 1))
  zonePrev.addEventListener('click', () => flipTo(state.spreadIdx - 1))
  zoneNext.addEventListener('click', () => flipTo(state.spreadIdx + 1))

  window.addEventListener('keydown', (e) => {
    if (!state.active || !state.seated) return
    if (emoModal.classList.contains('show')) return
    if (e.key === 'ArrowRight') flipTo(state.spreadIdx + 1)
    else if (e.key === 'ArrowLeft') flipTo(state.spreadIdx - 1)
  })

  // ===== Цикл таймеров Главы 2 =====
  let lastT = performance.now()
  function tick(now) {
    requestAnimationFrame(tick)
    const dt = Math.min((now - lastT) / 1000, 0.05)
    lastT = now
    if (!state.active) return

    const realMult = state.readingMode ? 0.1 : 1.0
    state.realSec += dt * realMult
    if (state.readingMode) state.bookSec += dt

    tRealEl.textContent = fmtReal(state.realSec)
    tBookEl.textContent = fmtBook(state.bookSec)
  }
  requestAnimationFrame(tick)

  // Внешний хук для app.js
  window.CH2 = {
    setActive(on) {
      if (state.active === on) return
      state.active = on
      s3El.classList.toggle('is-active', on)
      if (on) {
        requestAnimationFrame(fitBookBox)
        if (!state.seated) {
          sitModal.classList.add('show')
          sitModal.setAttribute('aria-hidden', 'false')
          if (sitVideo) sitVideo.play().catch(() => {})
        }
      } else {
        if (sitVideo) sitVideo.pause()
        if (state.readingMode) setReadingMode(false)
        closeEmotionModal()
      }
    }
  }

  selectBook('poetry')
})()
