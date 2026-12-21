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

  const EMO_VISUALS = {
    'soft-sadness': {
      shape: 'arch',
      tilt: '-3deg',
      shiftY: '6px',
      num: '01',
      crest:
        '<path d="M14 3v3M9 12a5 5 0 0 1 10 0c0 4-2.4 6.5-5 8.5-2.6-2-5-4.5-5-8.5Z" stroke="currentColor" stroke-width="1.35" fill="none"/><path d="M11 10h6M10.5 14h7" stroke="currentColor" stroke-width="1" opacity="0.65"/>',
      blobA:
        'M60 16 C76 18 90 36 86 58 C82 78 72 98 56 96 C40 94 34 74 38 56 C42 38 44 14 60 16 Z',
      blobB: 'M62 28 C82 32 96 52 84 72 C72 90 48 84 42 66 C36 48 44 24 62 28 Z'
    },
    nostalgia: {
      shape: 'panes',
      tilt: '1.4deg',
      shiftY: '-6px',
      num: '02',
      crest:
        '<path d="M7 14h11v4a4 4 0 0 1-4 4h-3a4 4 0 0 1-4-4v-4Z" stroke="currentColor" stroke-width="1.35" fill="none"/><path d="M18 15h2.2a2 2 0 0 1 0 4H18" stroke="currentColor" stroke-width="1.3" fill="none"/><path d="M11 11c0-2 2-2.2 2-4.2M14.5 11c0-1.6 1.5-2 1.5-3.6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" fill="none"/>',
      blobA:
        'M60 22 C74 22 76 44 96 46 C106 48 102 68 84 74 C68 80 72 100 54 96 C38 92 48 72 30 62 C18 54 24 38 42 42 C52 44 48 22 60 22 Z',
      blobB: 'M64 30 C84 36 94 56 80 74 C66 90 44 86 38 68 C32 50 46 24 64 30 Z'
    },
    tenderness: {
      shape: 'round',
      tilt: '-1.6deg',
      shiftY: '-4px',
      num: '03',
      crest:
        '<path d="M18.5 15.8A7 7 0 1 1 12.2 6.5a5.6 5.6 0 0 0 6.3 9.3Z" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" fill="none"/><circle cx="19.5" cy="8.5" r="1.1" fill="currentColor"/>',
      blobA:
        'M60 24 C86 24 100 44 96 66 C92 86 72 94 52 90 C30 86 20 68 26 48 C32 30 42 24 60 24 Z',
      blobB: 'M58 34 C76 30 92 48 86 68 C80 86 56 94 42 80 C28 66 40 38 58 34 Z'
    },
    calm: {
      shape: 'portal',
      tilt: '2.8deg',
      shiftY: '7px',
      num: '04',
      crest:
        '<path d="M7 20C10 14 15 10 21 7" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" fill="none"/><path d="M12 15c-2.5-2-2.5-4.5-1-6M16 12c2.5 1 4.5 0 6-1.5M14 17c2.4.5 4.2 2 5 3.8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" fill="none"/>',
      blobA:
        'M46 24 C66 18 92 32 94 54 C96 74 78 96 58 94 C42 92 38 74 28 60 C18 46 28 30 46 24 Z',
      blobB: 'M62 26 C80 30 90 50 82 70 C74 88 50 92 38 76 C26 60 44 22 62 26 Z'
    },
    mystery: {
      shape: 'arch',
      tilt: '-3deg',
      shiftY: '6px',
      num: '01',
      crest:
        '<path d="M14 4l1.8 6.2L22 12l-6.2 1.8L14 20l-1.8-6.2L6 12l6.2-1.8L14 4Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" fill="none"/>',
      blobA:
        'M60 16 C76 18 90 36 86 58 C82 78 72 98 56 96 C40 94 34 74 38 56 C42 38 44 14 60 16 Z',
      blobB: 'M62 28 C82 32 96 52 84 72 C72 90 48 84 42 66 C36 48 44 24 62 28 Z'
    },
    'wild-freedom': {
      shape: 'panes',
      tilt: '1.4deg',
      shiftY: '-6px',
      num: '02',
      crest:
        '<path d="M4 16c4-5 8-5 10-1 2-4 6-4 10 1M14 15v4" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
      blobA:
        'M60 22 C74 22 76 44 96 46 C106 48 102 68 84 74 C68 80 72 100 54 96 C38 92 48 72 30 62 C18 54 24 38 42 42 C52 44 48 22 60 22 Z',
      blobB: 'M64 30 C84 36 94 56 80 74 C66 90 44 86 38 68 C32 50 46 24 64 30 Z'
    },
    'dark-charm': {
      shape: 'round',
      tilt: '-1.6deg',
      shiftY: '-4px',
      num: '03',
      crest:
        '<path d="M18.5 15.8A7 7 0 1 1 12.2 6.5a5.6 5.6 0 0 0 6.3 9.3Z" stroke="currentColor" stroke-width="1.35" fill="none"/><path d="M6 21c4-2 8-2 12 0" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" opacity="0.7" fill="none"/>',
      blobA:
        'M60 24 C86 24 100 44 96 66 C92 86 72 94 52 90 C30 86 20 68 26 48 C32 30 42 24 60 24 Z',
      blobB: 'M58 34 C76 30 92 48 86 68 C80 86 56 94 42 80 C28 66 40 38 58 34 Z'
    },
    devotion: {
      shape: 'portal',
      tilt: '2.8deg',
      shiftY: '7px',
      num: '04',
      crest:
        '<path d="M14 21V7M14 11l-5 4M14 11l5 4M14 15l-4 3.5M14 15l4 3.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" fill="none"/>',
      blobA:
        'M46 24 C66 18 92 32 94 54 C96 74 78 96 58 94 C42 92 38 74 28 60 C18 46 28 30 46 24 Z',
      blobB: 'M62 26 C80 30 90 50 82 70 C74 88 50 92 38 76 C26 60 44 22 62 26 Z'
    }
  }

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

  if (!s3El || !bookEl || !spreadImg) return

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

  function preloadAround(idx) {
    const spreads = currentBook().spreads
    ;[idx - 1, idx + 1, idx + 2].forEach((n) => {
      if (n >= 0 && n < spreads.length) {
        const im = new Image()
        im.src = spreads[n]
      }
    })
  }

  function updatePagerUI() {
    const total = currentBook().spreads.length
    const num = state.spreadIdx + 1
    if (counterEl) counterEl.textContent = `Разворот ${num} из ${total}`
    if (prevBtn) prevBtn.disabled = state.spreadIdx === 0
    if (zonePrev) zonePrev.disabled = state.spreadIdx === 0
    const isLast = state.spreadIdx === total - 1
    if (emoTrigger) {
      emoTrigger.classList.toggle('is-ready', isLast || state.spreadIdx >= 1)
      emoTrigger.classList.toggle('is-active', isLast)
    }
  }

  function setSpreadInstant(idx) {
    const book = currentBook()
    state.spreadIdx = Math.max(0, Math.min(book.spreads.length - 1, idx))
    const url = book.spreads[state.spreadIdx]
    spreadImg.src = url
    if (loupeImg) loupeImg.src = url
    if (flipLayer) flipLayer.innerHTML = ''
    state.flipping = false
    updatePagerUI()
    preloadAround(state.spreadIdx)
  }

  function flipTo(nextIdx) {
    if (state.flipping || !state.seated) return
    const book = currentBook()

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
    if (loupeImg) loupeImg.src = newUrl
    updatePagerUI()
    preloadAround(nextIdx)

    if (window.SFX) window.SFX.play('turn', 0.72)

    const staticSide = dir === 'next' ? 'is-left' : 'is-right'
    const frontCrop = dir === 'next' ? 'is-right-crop' : 'is-left-crop'
    const backCrop = dir === 'next' ? 'is-left-crop' : 'is-right-crop'

    if (flipLayer) {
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
    }

    setTimeout(() => {
      if (flipLayer) flipLayer.innerHTML = ''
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
    bookEl.classList.toggle('is-loupe-touch', on)
    state.readingMode = on
    if (bmBtn) {
      bmBtn.classList.toggle('is-lifted', on)
      bmBtn.setAttribute('aria-pressed', String(on))
    }
    if (bmHint) bmHint.textContent = on ? 'вернуть закладку' : 'взять закладку'
    if (timersBox) timersBox.classList.toggle('is-reading', on)
    if (rateRealEl) rateRealEl.textContent = on ? 'x0.10' : 'x1.00'
    if (rateBookEl) rateBookEl.textContent = on ? 'x1.00' : '(не идёт)'

    if (loupeEl) {
      if (!on) {
        loupeEl.classList.remove('is-active')
      } else if (state.pointerInsideBook) {
        loupeEl.classList.add('is-active')
      }
    }
    if (window.SFX) window.SFX.play('click', 0.45)
  }

  function positionLoupe(clientX, clientY, isTouchPtr = false) {
    if (!loupeEl || !loupeImg) return
    const rect = bookEl.getBoundingClientRect()
    const offsetY = isTouchPtr ? -44 : 0
    const rx = Math.max(0, Math.min(rect.width, clientX - rect.left))
    const ry = Math.max(0, Math.min(rect.height, clientY - rect.top + offsetY))

    loupeEl.style.left = `${rx.toFixed(1)}px`
    loupeEl.style.top = `${ry.toFixed(1)}px`

    const lw = loupeEl.offsetWidth || 240
    const lh = loupeEl.offsetHeight || 116
    const z = state.loupeZoom

    loupeImg.style.width = `${(rect.width * z).toFixed(1)}px`
    loupeImg.style.height = `${(rect.height * z).toFixed(1)}px`
    const tx = lw / 2 - rx * z
    const ty = lh / 2 - ry * z
    loupeImg.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`
    if (loupeZoomEl) loupeZoomEl.textContent = `${z.toFixed(1)}×`
  }

  let bookSwipeStart = null

  bookEl.addEventListener('pointerdown', (e) => {
    if (!state.seated) return
    if (state.readingMode) {
      state.pointerInsideBook = true
      if (loupeEl) loupeEl.classList.add('is-active')
      positionLoupe(e.clientX, e.clientY, e.pointerType === 'touch')
      return
    }
    bookSwipeStart = { x: e.clientX, y: e.clientY }
  })

  bookEl.addEventListener('pointerenter', (e) => {
    state.pointerInsideBook = true
    if (state.readingMode && state.seated && loupeEl) {
      loupeEl.classList.add('is-active')
      positionLoupe(e.clientX, e.clientY, e.pointerType === 'touch')
    }
  })

  bookEl.addEventListener('pointermove', (e) => {
    if (!state.readingMode || !state.seated || !loupeEl) return
    state.pointerInsideBook = true
    if (!loupeEl.classList.contains('is-active')) {
      loupeEl.classList.add('is-active')
    }
    positionLoupe(e.clientX, e.clientY, e.pointerType === 'touch')
  })

  bookEl.addEventListener('pointerup', (e) => {
    if (state.readingMode && e.pointerType === 'touch') {
      if (loupeEl) loupeEl.classList.remove('is-active')
      return
    }
    if (!bookSwipeStart || state.readingMode) return
    const dx = e.clientX - bookSwipeStart.x
    const dy = e.clientY - bookSwipeStart.y
    bookSwipeStart = null
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      flipTo(dx < 0 ? state.spreadIdx + 1 : state.spreadIdx - 1)
    }
  })

  bookEl.addEventListener('pointerleave', () => {
    state.pointerInsideBook = false
    if (loupeEl) loupeEl.classList.remove('is-active')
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

  if (bmBtn) {
    bmBtn.addEventListener('click', () => {
      if (!state.seated) return
      setReadingMode(!state.readingMode)
    })
  }

  // ===== Модалка «Внимание: Необходимо сесть!» =====
  if (sitOkBtn && sitModal) {
    sitOkBtn.addEventListener('click', () => {
      state.seated = true
      sitModal.classList.remove('show')
      sitModal.setAttribute('aria-hidden', 'true')
      if (sitVideo) sitVideo.pause()
      if (window.SFX) window.SFX.play('open', 0.65)
    })
  }

  // ===== Финальное считывание эмоции (4 окна-портала + слепок ауры) =====
  function mullionSvgFor(shape) {
    if (shape === 'round') {
      return '<svg class="ew-mullions" viewBox="0 0 120 120" preserveAspectRatio="none"><line x1="60" y1="0" x2="60" y2="120" stroke="#f0dec0" stroke-width="0.9"/><line x1="12" y1="30" x2="108" y2="90" stroke="#f0dec0" stroke-width="0.9"/><line x1="108" y1="30" x2="12" y2="90" stroke="#f0dec0" stroke-width="0.9"/></svg>'
    }
    if (shape === 'panes') {
      return '<svg class="ew-mullions" viewBox="0 0 100 130" preserveAspectRatio="none"><line x1="50" y1="0" x2="50" y2="130" stroke="#f0dec0" stroke-width="0.9"/><line x1="0" y1="46" x2="100" y2="46" stroke="#f0dec0" stroke-width="0.9"/><line x1="0" y1="88" x2="100" y2="88" stroke="#f0dec0" stroke-width="0.9"/></svg>'
    }
    if (shape === 'portal') {
      return '<svg class="ew-mullions" viewBox="0 0 100 130" preserveAspectRatio="none"><line x1="50" y1="42" x2="50" y2="130" stroke="#f0dec0" stroke-width="0.9"/><line x1="0" y1="42" x2="100" y2="42" stroke="#f0dec0" stroke-width="0.9"/><line x1="50" y1="42" x2="18" y2="14" stroke="#f0dec0" stroke-width="0.75"/><line x1="50" y1="42" x2="82" y2="14" stroke="#f0dec0" stroke-width="0.75"/></svg>'
    }
    return '<svg class="ew-mullions" viewBox="0 0 100 130" preserveAspectRatio="none"><line x1="50" y1="12" x2="50" y2="130" stroke="#f0dec0" stroke-width="0.9"/><line x1="0" y1="52" x2="100" y2="52" stroke="#f0dec0" stroke-width="0.9"/><line x1="0" y1="92" x2="100" y2="92" stroke="#f0dec0" stroke-width="0.9"/></svg>'
  }

  function applyEmotionPreview(emo) {
    state.selectedEmotion = emo
    if (emoModal) emoModal.style.setProperty('--emo-color', emo.color)
    if (emoHalo) emoHalo.style.setProperty('--emo-color', emo.color)
    if (emoSvg) emoSvg.style.setProperty('--emo-filter', emo.filter)
    if (emoDesc) emoDesc.textContent = emo.desc
    if (emoOptions) {
      emoOptions.querySelectorAll('.ch2-emo-chip').forEach((chip) => {
        const selected = chip.dataset.emo === emo.id
        chip.classList.toggle('is-selected', selected)
        chip.setAttribute('aria-pressed', String(selected))
      })
    }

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
    if (!emoModal || !emoOptions) return
    if (state.readingMode) setReadingMode(false)
    const book = currentBook()
    if (emoBookName) emoBookName.textContent = book.title

    const mins = Math.floor(state.bookSec / 60)
    const secs = Math.floor(state.bookSec % 60)
    const spent =
      state.bookSec > 2
        ? `Внутри книги прошло ${mins > 0 ? `${mins} мин ` : ''}${secs} сек — распахни окно с ощущением, которое закладка перенесёт в Главу 3.`
        : 'Распахни окно с ощущением от истории — закладка окрасится в этот свет и перенесёт его в Главу 3.'
    if (emoSummary) emoSummary.textContent = spent

    const fallbackShapes = ['arch', 'panes', 'round', 'portal']
    emoOptions.innerHTML = ''
    book.emotions.forEach((emo, idx) => {
      const vis = EMO_VISUALS[emo.id] || {
        shape: fallbackShapes[idx % 4],
        tilt: `${(idx - 1.5) * 1.8}deg`,
        shiftY: `${idx % 2 === 0 ? 5 : -5}px`,
        num: `0${idx + 1}`,
        crest:
          '<circle cx="14" cy="14" r="5" stroke="currentColor" stroke-width="1.3" fill="none"/>',
        blobA:
          'M60 22 C82 24 96 44 92 66 C88 86 68 96 50 90 C30 84 22 64 28 44 C34 26 44 20 60 22 Z',
        blobB:
          'M58 32 C76 30 90 48 84 68 C78 84 54 90 42 76 C30 62 40 34 58 32 Z'
      }

      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'ch2-emo-chip ch2-emo-win'
      btn.dataset.emo = emo.id
      btn.dataset.shape = vis.shape
      btn.style.setProperty('--dot-color', emo.color)
      btn.style.setProperty('--wtilt', vis.tilt)
      btn.style.setProperty('--wy', vis.shiftY)

      btn.innerHTML = `
        <span class="ew-crest" aria-hidden="true">
          <svg viewBox="0 0 28 28">${vis.crest}</svg>
        </span>
        <span class="ew-frame">
          <span class="ew-aperture">
            <span class="ew-inside">
              <svg class="ew-aura-svg" viewBox="0 0 120 120" aria-hidden="true">
                <circle cx="60" cy="60" r="46" fill="none" stroke="rgba(246, 232, 206, 0.24)" stroke-width="0.75" />
                <circle cx="60" cy="60" r="32" fill="none" stroke="rgba(246, 232, 206, 0.2)" stroke-width="0.7" />
                <circle cx="60" cy="60" r="18" fill="none" stroke="rgba(246, 232, 206, 0.26)" stroke-width="0.7" />
                <path class="ew-blob ew-blob-a" d="${vis.blobA}" fill="${emo.color}" fill-opacity="0.38" />
                <path class="ew-blob ew-blob-b" d="${vis.blobB}" fill="${emo.color}" fill-opacity="0.62" />
                <circle cx="60" cy="60" r="2.2" fill="#fffbf0" fill-opacity="0.92" />
              </svg>
              ${mullionSvgFor(vis.shape)}
            </span>
            <span class="ew-door" aria-hidden="true">
              <span class="ew-door-face ew-door-front">
                <span class="ew-door-num">${vis.num}</span>
                <span class="ew-door-ring"></span>
                <span class="ew-door-knob"></span>
              </span>
              <span class="ew-door-face ew-door-back"></span>
            </span>
          </span>
        </span>
        <span class="ew-title">${emo.name}</span>
      `

      btn.addEventListener('click', () => {
        applyEmotionPreview(emo)
        if (window.SFX) window.SFX.play('turn', 0.42, 1.12)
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
    if (!emoModal) return
    emoModal.classList.remove('show')
    emoModal.setAttribute('aria-hidden', 'true')
  }

  if (emoTrigger) {
    emoTrigger.addEventListener('click', () => {
      if (!state.seated) return
      openEmotionModal()
    })
  }

  if (emoBackBtn) emoBackBtn.addEventListener('click', closeEmotionModal)

  if (toCh3Btn) {
    toCh3Btn.addEventListener('click', () => {
      closeEmotionModal()
      if (window.LR && window.LR.navigateTo) window.LR.navigateTo(3)
    })
  }

  // ===== Кнопки и клавиатура =====
  bookTabs.forEach((btn) => {
    btn.addEventListener('click', () => selectBook(btn.dataset.book))
  })

  if (prevBtn)
    prevBtn.addEventListener('click', () => flipTo(state.spreadIdx - 1))
  if (nextBtn)
    nextBtn.addEventListener('click', () => flipTo(state.spreadIdx + 1))
  if (zonePrev)
    zonePrev.addEventListener('click', () => flipTo(state.spreadIdx - 1))
  if (zoneNext)
    zoneNext.addEventListener('click', () => flipTo(state.spreadIdx + 1))

  window.addEventListener('keydown', (e) => {
    if (!state.active || !state.seated) return
    if (emoModal && emoModal.classList.contains('show')) return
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

    if (tRealEl) tRealEl.textContent = fmtReal(state.realSec)
    if (tBookEl) tBookEl.textContent = fmtBook(state.bookSec)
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
        if (!state.seated && sitModal) {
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
