;(() => {
  'use strict'

  const $ = (id) => document.getElementById(id)

  const BOOKS = {
    poetry: {
      id: 'poetry',
      title: 'Истории о жизни',
      backCover: true, // последний разворот — задняя обложка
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

  const VIDEO_SRC = './assets/ui/reading-loop.mp4' // H.264: исходник в HEVC не открывается в части браузеров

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
  const emoTrigger = $('ch2-scan-emo-btn')

  const prevBtn = $('ch2-prev')
  const nextBtn = $('ch2-next')
  const counterEl = $('ch2-counter')

  const sitModal = $('ch2-sit-modal')
  const sitVideo = $('ch2-sit-video')
  const sitOkBtn = $('ch2-sit-ok')

  const emoModal = $('ch2-emo-modal')
  const emoBookName = $('ch2-emo-book-name')
  const emoPages = [$('emo-page-dark'), $('emo-page-lit')]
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
    finished: {},
    dwell: { poetry: [], wolf: [] },
    selectedEmotion: null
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

    const maxW = Math.min(sw, 1180)
    const maxH = Math.min(sh - 12, 780)

    let w = maxW
    let h = w / ratio
    if (h > maxH) {
      h = maxH
      w = h * ratio
    }

    bookEl.style.width = `${Math.floor(w)}px`
    bookEl.style.height = `${Math.floor(h)}px`
    redrawInk()
  }

  spreadImg.addEventListener('load', fitBookBox)
  window.addEventListener('resize', fitBookBox)

  // ===== Свет: страницы загораются, когда их листают =====
  const roomEl = $('room-lit')
  const lampBtn = $('ch2-lamp')
  let lampOn = false

  // --page повторяет силуэт разворота, чтобы тень и маркер ложились только на бумагу
  function showPage(url) {
    bookEl.style.setProperty(
      '--page',
      `url("${new URL(url, document.baseURI).href}")`
    )
    const total = currentBook().spreads.length - 1
    s3El.style.setProperty('--read', (state.spreadIdx / total).toFixed(3))
    redrawInk()
  }

  function flashLamp() {
    s3El.classList.remove('is-flash')
    void s3El.offsetWidth
    s3El.classList.add('is-flash')
  }
  if (roomEl)
    roomEl.addEventListener('animationend', () =>
      s3El.classList.remove('is-flash')
    )

  if (lampBtn) {
    lampBtn.addEventListener('click', () => {
      lampOn = !lampOn
      s3El.classList.toggle('is-lamp', lampOn)
      lampBtn.setAttribute('aria-pressed', String(lampOn))
      if (window.SFX) window.SFX.play('click', 0.45)
    })
  }

  // В темноте свет держится под курсором
  s3El.addEventListener('pointermove', (e) => {
    const r = bookEl.getBoundingClientRect()
    s3El.style.setProperty('--lx', `${(e.clientX - r.left).toFixed(0)}px`)
    s3El.style.setProperty('--ly', `${(e.clientY - r.top).toFixed(0)}px`)
  })

  // ===== Маркер: проведи по строке, и она останется подчёркнутой до конца чтения =====
  const inkCanvas = $('ch2-ink')
  const loupeInk = $('ch2-loupe-ink')
  const penBtns = [...document.querySelectorAll('.ch2-pen')]
  const strokes = {}
  let pen = null
  let stroke = null
  const pageStrokes = () =>
    (strokes[`${state.bookKey}-${state.spreadIdx}`] ||= [])

  function redrawInk() {
    ;[
      [inkCanvas, 1],
      [loupeInk, 2]
    ].forEach(([c, k]) => {
      if (!c) return
      const w = Math.round((bookEl.clientWidth || 1) * k),
        h = Math.round((bookEl.clientHeight || 1) * k)
      if (c.width !== w || c.height !== h) {
        c.width = w
        c.height = h
      }
      const ctx = c.getContext('2d')
      ctx.clearRect(0, 0, w, h)
      ctx.lineCap = 'butt'
      ctx.lineJoin = 'round'
      pageStrokes().forEach((st) => {
        ctx.strokeStyle = st.color
        ctx.lineWidth = h * 0.03
        ctx.beginPath()
        st.points.forEach(([x, y], i) =>
          i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h)
        )
        ctx.stroke()
      })
    })
  }

  function setPen(color) {
    pen = color
    bookEl.classList.toggle('is-marking', Boolean(pen))
    penBtns.forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.pen === pen))
    )
    if (pen && state.readingMode) setReadingMode(false)
  }
  penBtns.forEach((b) => {
    b.style.setProperty('--pen', b.dataset.pen)
    b.addEventListener('click', () => {
      if (state.seated) setPen(pen === b.dataset.pen ? null : b.dataset.pen)
    })
  })

  const pagePoint = (e) => {
    const r = bookEl.getBoundingClientRect()
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]
  }
  bookEl.addEventListener('pointerdown', (e) => {
    if (!pen || !state.seated) return
    e.preventDefault()
    e.stopImmediatePropagation()
    try {
      bookEl.setPointerCapture(e.pointerId)
    } catch (_) {}
    stroke = { color: pen, points: [pagePoint(e)] }
    pageStrokes().push(stroke)
  })
  bookEl.addEventListener('pointermove', (e) => {
    if (!stroke) return
    const [x, y] = pagePoint(e),
      y0 = stroke.points[0][1]
    // Рука дрожит, а строка ровная: небольшие отклонения маркер прощает
    stroke.points.push([x, Math.abs(y - y0) < 0.035 ? y0 : y])
    redrawInk()
  })
  ;['pointerup', 'pointercancel'].forEach((ev) =>
    bookEl.addEventListener(ev, () => {
      if (stroke && stroke.points.length < 3) pageStrokes().pop()
      stroke = null
    })
  )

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
    if (counterEl) counterEl.textContent = `${num} из ${total}`
    if (prevBtn) prevBtn.disabled = state.spreadIdx === 0
    if (zonePrev) zonePrev.disabled = state.spreadIdx === 0
    const isLast = state.spreadIdx === total - 1
    if (emoTrigger) {
      if (isLast) state.finished[state.bookKey] = true
      emoTrigger.classList.toggle(
        'is-ready',
        Boolean(state.finished[state.bookKey])
      )
      emoTrigger.classList.toggle('is-active', isLast)
    }
  }

  function setSpreadInstant(idx) {
    const book = currentBook()
    state.spreadIdx = Math.max(0, Math.min(book.spreads.length - 1, idx))
    const url = book.spreads[state.spreadIdx]
    spreadImg.src = url
    if (loupeImg) loupeImg.src = url
    showPage(url)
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
    showPage(newUrl)
    flashLamp()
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
    state.selectedEmotion = null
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
    if (on) setPen(null)
    bookEl.classList.toggle('is-loupe-touch', on)
    state.readingMode = on
    if (bmBtn) {
      bmBtn.classList.toggle('is-lifted', on)
      bmBtn.setAttribute('aria-pressed', String(on))
    }
    if (timersBox) timersBox.classList.toggle('is-reading', on)
    if (rateRealEl) rateRealEl.textContent = on ? '×0.10' : '×1.00'
    if (rateBookEl) rateBookEl.textContent = on ? '×1.00' : 'ждёт'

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
    const offsetY = isTouchPtr ? -26 : 0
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
    if (loupeInk)
      ['width', 'height', 'transform'].forEach(
        (k) => (loupeInk.style[k] = loupeImg.style[k])
      )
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

  // ===== Финальное считывание эмоции (4 рисованных источника света) =====
  function applyEmotionPreview(emo) {
    state.selectedEmotion = emo
    if (emoModal) {
      emoModal.style.setProperty('--emo-color', emo.color)
      // Два одинаковых имени анимации чередуются, чтобы вспышка повторялась при каждом выборе
      if (emoModal.classList.contains('is-lit'))
        emoModal.classList.toggle('is-relit')
      emoModal.classList.add('is-lit')
    }
    if (toCh3Btn) toCh3Btn.disabled = false
    if (emoSvg) emoSvg.style.setProperty('--emo-filter', emo.filter)
    if (emoDesc) emoDesc.textContent = emo.desc
    if (emoOptions) {
      emoOptions.querySelectorAll('.emo-light').forEach((chip) => {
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
    if (window.LR.openGate) window.LR.openGate(2)
  }

  // Пока ничего не выбрано, на экране темно
  function dimEmotionStage() {
    emoModal.classList.remove('is-lit', 'is-relit')
    emoModal.style.removeProperty('--emo-color')
    if (emoSvg) emoSvg.style.removeProperty('--emo-filter')
    if (emoDesc)
      emoDesc.textContent = 'зажги тот, что остался с тобой после чтения'
    if (toCh3Btn) toCh3Btn.disabled = true
  }

  // Свет ложится на разворот, где читатель задержался дольше всего (обложки не в счёт)
  function longestReadSpread(book) {
    const last = book.spreads.length - (book.backCover ? 2 : 1)
    const dwell = state.dwell[book.id]
    let best = last
    for (let i = last; i >= 1; i--)
      if ((dwell[i] || 0) > (dwell[best] || 0)) best = i
    return best
  }

  function openEmotionModal() {
    if (!emoModal || !emoOptions) return
    if (state.readingMode) setReadingMode(false)
    const book = currentBook()
    if (emoBookName) emoBookName.textContent = book.title

    const page = book.spreads[longestReadSpread(book)]
    emoPages.forEach((img) => {
      if (img) img.src = page
    })
    emoModal.style.setProperty(
      '--page',
      `url("${new URL(page, document.baseURI).href}")`
    )
    if (window.LR && window.LR.hideGateNote) window.LR.hideGateNote()

    emoOptions.innerHTML = ''
    book.emotions.forEach((emo) => {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'emo-light'
      btn.dataset.emo = emo.id
      btn.setAttribute('aria-pressed', 'false')
      btn.style.setProperty('--dot-color', emo.color)
      btn.innerHTML = `
        <span class="emo-light-art">${window.ENG ? window.ENG.lights[emo.id] : ''}</span>
        <span class="wavy-word">${emo.name}</span>
      `
      btn.addEventListener('click', () => {
        applyEmotionPreview(emo)
        if (window.SFX) window.SFX.play('turn', 0.42, 1.12)
      })
      emoOptions.appendChild(btn)
    })

    dimEmotionStage()
    const chosen = book.emotions.find((e) => e.id === state.selectedEmotion?.id)
    if (chosen) applyEmotionPreview(chosen)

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
      if (!state.finished[state.bookKey]) {
        if (window.LR && window.LR.showGateNote) window.LR.showGateNote(2)
        return
      }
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
    if (state.seated && !emoModal.classList.contains('show')) {
      const dwell = state.dwell[state.bookKey]
      dwell[state.spreadIdx] = (dwell[state.spreadIdx] || 0) + dt
    }

    if (tRealEl) tRealEl.textContent = fmtReal(state.realSec)
    if (tBookEl) tBookEl.textContent = fmtBook(state.bookSec)
  }
  requestAnimationFrame(tick)

  // Чего не хватает, чтобы листать дальше (текст записки и то, что должно отозваться)
  const spreadsWord = (n) => {
    const d = n % 10,
      h = n % 100
    if (d === 1 && h !== 11) return 'разворот'
    return d >= 2 && d <= 4 && (h < 12 || h > 14) ? 'разворота' : 'разворотов'
  }
  if (window.LR && window.LR.gateTask) {
    window.LR.gateTask[2] = () => {
      if (!state.seated) return { text: 'сначала присядь', target: sitOkBtn }
      if (state.finished[state.bookKey])
        return {
          text: 'история дочитана, теперь считай эмоцию',
          target: emoTrigger
        }
      const left = currentBook().spreads.length - 1 - state.spreadIdx
      return {
        text: `дочитай историю: ещё ${left} ${spreadsWord(left)}`,
        target: nextBtn
      }
    }
  }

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
        setPen(null)
        closeEmotionModal()
      }
    }
  }

  selectBook('poetry')
})()
