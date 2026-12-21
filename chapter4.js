import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

const $ = (id) => document.getElementById(id)

const s5El = $('s5')
const canvasHost = $('ch4-canvas-stage')
const packBtns = [...document.querySelectorAll('.ch4-pack-btn')]
const moonBtns = [...document.querySelectorAll('.ch4-moon-btn')]
const inspectBtn = $('ch4-inspect-btn')

const descEl = $('ch4-prod-desc')
const specPackEl = $('ch4-spec-pack')
const specToneEl = $('ch4-spec-tone')
const specEmoRow = $('ch4-spec-emo-row')
const specEmoEl = $('ch4-spec-emo')
const orderBtn = $('ch4-order-btn')
const priceValEl = $('ch4-price-val')
const priceNoteEl = $('ch4-price-note')

const doneModal = $('ch4-done-modal')
const doneNumEl = $('ch4-done-num')
const doneSummaryEl = $('ch4-done-summary')
const doneCloseBtn = $('ch4-done-close')
const doneRestartBtn = $('ch4-done-restart')
const bgWordEl = $('ch4-bg-word')
const vfClockEl = $('ch4-vf-clock')
const tkSymbolEl = $('ch4-tk-symbol')
const tkTimeEl = $('ch4-tk-time')
const tkOrderEl = $('ch4-tk-order')
const tkPickupEl = $('ch4-tk-pickup')
const tkCaptionEl = $('ch4-tk-caption')
const doneTitleEl = $('ch4-done-title')
const tkPriceEl = $('ch4-tk-price')
const saveCardBtn = $('ch4-save-card')

if (s5El && canvasHost) {
  // ===== Константы геометрии (1 в 1 с 3D-закладкой из scene-bookmark.js) =====
  const PLATE_W = 4.2
  const PLATE_H = 1.95
  const PLATE_T = 0.12
  const PLATE_R = 0.24

  const ENV_W = 4.68
  const ENV_H = 2.42
  const ENV_WALL_T = 0.055
  // Увеличенный внутренний зазор кармана — закладка и золотой ползунок проходят свободно без касания стенок
  const ENV_SLOT_GAP = 0.3

  const BOX_W = 4.96
  const BOX_H = 2.66
  const BOX_DEPTH = 0.5

  const DEFAULT_TATTOO = {
    id: 'butterfly',
    name: 'Бабочка',
    src: './assets/hand/butterfly.svg'
  }

  const PACKS = {
    bare: {
      label: 'без упаковки',
      spec: 'только закладка',
      price: 12900,
      priceNote: '',
      bgWord: 'пластина', desc: 'чистое оптическое стекло с радужной фаской',
      actionClosed: '',
      actionOpen: ''
    },
    envelope: {
      label: 'конверт',
      spec: 'конверт и кисть',
      price: 13900,
      priceNote: '',
      bgWord: 'конверт', desc: 'льняной конверт со слепой строчкой и кистью',
      actionClosed: 'достать закладку',
      actionOpen: 'убрать в конверт'
    },
    box: {
      label: 'шкатулка',
      spec: 'футляр-книга',
      price: 15400,
      priceNote: '',
      bgWord: 'шкатулка', desc: 'переплётная шкатулка-книга с бархатным ложем',
      actionClosed: 'открыть шкатулку',
      actionOpen: 'закрыть шкатулку'
    }
  }

  const fmtPrice = (n) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ₽`

  const TONES = {
    amber: {
      label: 'янтарный вечер',
      paperLight: '#9e7d58',
      paperMid: '#76593b',
      paperDark: '#4a3520',
      patternInk: 'rgba(42, 27, 14, 0.24)',
      velvet: '#231a14',
      velvetSheen: '#7c5d40',
      ribbon: '#c6995d',
      foil: '#fae3aa',
      accentLight: '#ffdba8',
      bevelTint: '#e8d0a0',
      tasselTint: '#ffffff'
    },
    rose: {
      label: 'пыльная роза',
      paperLight: '#8e626a',
      paperMid: '#684149',
      paperDark: '#3f2329',
      patternInk: 'rgba(38, 16, 22, 0.26)',
      velvet: '#24151a',
      velvetSheen: '#864e5c',
      ribbon: '#c98897',
      foil: '#fce0d6',
      accentLight: '#ffc4cf',
      bevelTint: '#ebb5c4',
      tasselTint: '#f2d0d6'
    },
    twilight: {
      label: 'лунные сумерки',
      paperLight: '#5b6289',
      paperMid: '#3d4365',
      paperDark: '#22263f',
      patternInk: 'rgba(18, 22, 46, 0.30)',
      velvet: '#141729',
      velvetSheen: '#5965a8',
      ribbon: '#8f9ce6',
      foil: '#e8ecff',
      accentLight: '#b9c6ff',
      bevelTint: '#b8c4ff',
      tasselTint: '#ced5f5'
    }
  }

  const state = {
    active: false,
    pack: 'envelope',
    tone: 'amber',
    opened: false,
    openBlend: 0,
    realTimeSec: 14 * 3600 + 59 * 60 + 12.6,
    bookTimeSec: 17.78,
    camGoalPos: new THREE.Vector3(0.32, 0.22, 10.6),
    camAnimating: false,
    tasselAngle: 0,
    tasselVel: 0,
    prevAzimuth: 0,
    lastTattooSrc: '',
    inscription: '',
    lastOrderNum: '0418',
    lastOrderTime: '14:59:12',
    ptrX: 0,
    ptrY: 0
  }

  let renderer, scene, camera, controls
  let showcaseRoot,
    bookmarkGroup,
    envelopeGroup,
    boxGroup,
    boxLidPivot,
    tasselPivot
  let accentPointLight, causticMesh, dustPoints
  let displayCanvas, displayCtx, displayTex

  // 4 синхронизированные PBR-карты для конверта и крышки коробки (albedo + bump + roughness + clearcoat/metal)
  let envMaps = null
  let boxLidMaps = null
  let boxInnerCanvas, boxInnerTex

  let envBackMat,
    envFrontMat,
    boxOuterMat,
    boxLidMat,
    velvetMat,
    ribbonMat,
    tasselMat,
    edgeBevelMat
  let iconStampImg = null
  let patternMaskCanvas = null
  const patternCache = new Map()

  const edgeUniforms = {
    uTime: { value: 0 },
    uTint: { value: new THREE.Color(TONES.amber.bevelTint) }
  }

  // ===== Вспомогательные функции для геометрии, типографики и SVG-паттерна =====
  function getCurrentTattoo() {
    const t = window.LR && window.LR.tattoo
    return t && t.src ? t : DEFAULT_TATTOO
  }

  function drawTrackedText(ctx, text, cx, cy, trackingPx = 0) {
    const chars = [...text]
    const widths = chars.map((ch) => ctx.measureText(ch).width)
    const totalW =
      widths.reduce((a, b) => a + b, 0) +
      trackingPx * Math.max(0, chars.length - 1)
    let x = cx - totalW / 2
    ctx.save()
    ctx.textAlign = 'left'
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], x, cy)
      x += widths[i] + trackingPx
    }
    ctx.restore()
  }

  function createRoundedRectShape(width, height, radius) {
    const s = new THREE.Shape()
    const x = -width / 2
    const y = -height / 2
    const r = Math.min(radius, width / 2, height / 2)
    s.moveTo(x + r, y)
    s.lineTo(x + width - r, y)
    s.quadraticCurveTo(x + width, y, x + width, y + r)
    s.lineTo(x + width, y + height - r)
    s.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
    s.lineTo(x + r, y + height)
    s.quadraticCurveTo(x, y + height, x, y + height - r)
    s.lineTo(x, y + r)
    s.quadraticCurveTo(x, y, x + r, y)
    s.closePath()
    return s
  }

  function normalizePlanarUVs(geo, width, height) {
    const pos = geo.attributes.position
    const uv = geo.attributes.uv
    if (!pos || !uv) return
    for (let i = 0; i < pos.count; i++) {
      const u = (pos.getX(i) + width / 2) / width
      const v = (pos.getY(i) + height / 2) / height
      uv.setXY(i, u, v)
    }
    uv.needsUpdate = true
  }

  function splitBevelAndFlatFaces(extrudeGeo) {
    const nonIndexed = extrudeGeo.index ? extrudeGeo.toNonIndexed() : extrudeGeo
    const pos = nonIndexed.attributes.position
    const norm = nonIndexed.attributes.normal
    const uv = nonIndexed.attributes.uv

    const fp = [],
      fn = [],
      fu = []
    const bp = [],
      bn = [],
      bu = []
    const vA = new THREE.Vector3()
    const vB = new THREE.Vector3()
    const vC = new THREE.Vector3()
    const cb = new THREE.Vector3()
    const ab = new THREE.Vector3()

    for (let i = 0; i < pos.count; i += 3) {
      vA.fromBufferAttribute(pos, i)
      vB.fromBufferAttribute(pos, i + 1)
      vC.fromBufferAttribute(pos, i + 2)
      cb.subVectors(vC, vB)
      ab.subVectors(vA, vB)
      cb.cross(ab).normalize()

      const isFlat = Math.abs(cb.z) > 0.96
      const tp = isFlat ? fp : bp
      const tn = isFlat ? fn : bn
      const tu = isFlat ? fu : bu
      for (let k = 0; k < 3; k++) {
        const idx = i + k
        tp.push(pos.getX(idx), pos.getY(idx), pos.getZ(idx))
        if (norm) tn.push(norm.getX(idx), norm.getY(idx), norm.getZ(idx))
        else tn.push(cb.x, cb.y, cb.z)
        if (uv) tu.push(uv.getX(idx), uv.getY(idx))
        else tu.push(0, 0)
      }
    }

    const build = (p, n, u) => {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
      g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2))
      return g
    }

    return {
      flatFacesGeo: build(fp, fn, fu),
      bevelPerimeterGeo: build(bp, bn, bu)
    }
  }

  // Очищаем SVG татуировки из Главы 3 от фонового свечения в чёткий штамп для паттерна
  async function loadCleanTattooMask(src) {
    if (patternCache.has(src)) return patternCache.get(src)
    const p = (async () => {
      let img = null
      try {
        const res = await fetch(src)
        if (!res.ok) throw new Error('fetch failed')
        let text = await res.text()
        text = text.replace(/<svg\b([^>]*)>/i, (_, attrs) => {
          let nextAttrs = attrs
          if (!/viewBox\s*=/i.test(nextAttrs)) {
            const wM = nextAttrs.match(/\bwidth\s*=\s*["']([\d.]+)/i)
            const hM = nextAttrs.match(/\bheight\s*=\s*["']([\d.]+)/i)
            if (wM && hM) nextAttrs += ` viewBox="0 0 ${wM[1]} ${hM[1]}"`
          }
          nextAttrs = nextAttrs
            .replace(/\swidth\s*=\s*["'][^"']*["']/gi, '')
            .replace(/\sheight\s*=\s*["'][^"']*["']/gi, '')
            .replace(/\spreserveAspectRatio\s*=\s*["'][^"']*["']/gi, '')
          return `<svg${nextAttrs} width="768" height="768" preserveAspectRatio="xMidYMid meet">`
        })
        const blob = new Blob([text], { type: 'image/svg+xml;charset=utf-8' })
        const url = URL.createObjectURL(blob)
        img = await new Promise((resolve) => {
          const im = new Image()
          im.onload = () => {
            URL.revokeObjectURL(url)
            resolve(im)
          }
          im.onerror = () => {
            URL.revokeObjectURL(url)
            resolve(null)
          }
          im.src = url
        })
      } catch (_) {
        return null
      }
      if (!img) return null

      const size = 768
      const c = document.createElement('canvas')
      c.width = c.height = size
      const ctx = c.getContext('2d', { willReadFrequently: true })
      const nw = img.naturalWidth || size
      const nh = img.naturalHeight || size
      const pad = 42
      const sc = Math.min((size - pad * 2) / nw, (size - pad * 2) / nh)
      const dw = nw * sc
      const dh = nh * sc
      ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh)

      const imgData = ctx.getImageData(0, 0, size, size)
      const d = imgData.data
      let lumSum = 0
      let lumCnt = 0
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 90) {
          lumSum += (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255
          lumCnt++
        }
      }
      const isLightArt = lumCnt === 0 || lumSum / lumCnt > 0.35

      const raw = new Float32Array(size * size)
      let peak = 0
      for (let idx = 0, i = 0; idx < raw.length; idx++, i += 4) {
        const a = d[i + 3] / 255
        if (a <= 0.01) continue
        const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255
        const sig = isLightArt ? a * (0.15 + 0.85 * lum) : a
        raw[idx] = sig
        if (sig > peak) peak = sig
      }
      if (peak < 0.05) return null

      const floor = 0.28
      for (let idx = 0, i = 0; idx < raw.length; idx++, i += 4) {
        const n = raw[idx] / peak
        let v = 0
        if (n > floor) v = Math.min(1, (n - floor) / (1 - floor))
        d[i] = 255
        d[i + 1] = 255
        d[i + 2] = 255
        d[i + 3] = Math.round(v * 255)
      }
      ctx.putImageData(imgData, 0, 0)
      return c
    })()
    patternCache.set(src, p)
    return p
  }

  function makeTintedCanvas(maskCanvas, color) {
    const c = document.createElement('canvas')
    c.width = maskCanvas.width
    c.height = maskCanvas.height
    const ctx = c.getContext('2d')
    ctx.drawImage(maskCanvas, 0, 0)
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = color
    ctx.fillRect(0, 0, c.width, c.height)
    return c
  }

  // Рисует деликатный шахматный паттерн выбранной татуировки с «воздухом» вокруг главного заголовка
  function drawTattooPatternLayer(ctx, w, h, motifCanvas, opts) {
    if (!motifCanvas) return
    const {
      stepX = 152,
      stepY = 128,
      motifSize = 78,
      alpha = 0.55,
      safeZone = null
    } = opts

    ctx.save()
    let row = 0
    for (let y = -stepY * 0.25; y <= h + stepY * 0.3; y += stepY) {
      const offsetX = row % 2 === 0 ? 0 : stepX * 0.5
      let col = 0
      for (let x = -stepX * 0.25 + offsetX; x <= w + stepX * 0.3; x += stepX) {
        let localAlpha = alpha
        if (safeZone) {
          const nx = (x - safeZone.cx) / safeZone.rx
          const ny = (y - safeZone.cy) / safeZone.ry
          const dist = Math.hypot(nx, ny)
          if (dist < 0.72) {
            col++
            continue
          }
          if (dist < 1.18) {
            localAlpha *= (dist - 0.72) / 0.46
          }
        }
        const angle = (((row * 3 + col * 5) % 5) - 2) * 0.14
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(angle)
        ctx.globalAlpha = localAlpha
        ctx.drawImage(
          motifCanvas,
          -motifSize / 2,
          -motifSize / 2,
          motifSize,
          motifSize
        )
        ctx.restore()
        col++
      }
      row++
    }
    ctx.restore()
  }

  // ===== Процедурные PBR-карты =====
  function createGlassGrainMaps() {
    const size = 256
    const rC = document.createElement('canvas')
    const bC = document.createElement('canvas')
    rC.width = bC.width = size
    rC.height = bC.height = size
    const rCtx = rC.getContext('2d')
    const bCtx = bC.getContext('2d')
    const rImg = rCtx.createImageData(size, size)
    const bImg = bCtx.createImageData(size, size)

    for (let y = 0; y < size; y++) {
      const streak = Math.sin(y * 0.45) * 4 + Math.cos(y * 1.15) * 2.5
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4
        const n = (Math.random() - 0.5) * 18
        const rv = Math.min(255, Math.max(85, 134 + n + streak))
        const bv = Math.min(255, Math.max(0, 128 + n * 0.5 + streak * 0.4))
        rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv
        rImg.data[idx + 3] = 255
        bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bv
        bImg.data[idx + 3] = 255
      }
    }
    rCtx.putImageData(rImg, 0, 0)
    bCtx.putImageData(bImg, 0, 0)

    const prep = (c) => {
      const t = new THREE.CanvasTexture(c)
      t.wrapS = t.wrapT = THREE.RepeatWrapping
      t.repeat.set(4, 2)
      return t
    }
    return { roughnessMap: prep(rC), bumpMap: prep(bC) }
  }

  function createPaperFiberNormalMap() {
    const size = 512
    const heights = new Float32Array(size * size)
    let seed = 4219
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return (seed - 1) / 2147483646
    }

    for (let y = 0; y < size; y++) {
      const hThread = Math.sin(y * 0.85) * 0.2
      for (let x = 0; x < size; x++) {
        const vThread = Math.sin(x * 0.85 + (y % 2) * 1.2) * 0.2
        const grain = (rand() - 0.5) * 0.5
        heights[y * size + x] = 0.5 + hThread + vThread + grain
      }
    }

    const c = document.createElement('canvas')
    c.width = c.height = size
    const ctx = c.getContext('2d')
    const img = ctx.createImageData(size, size)
    const hAt = (x, y) =>
      heights[((y + size) % size) * size + ((x + size) % size)]

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const p = (y * size + x) * 4
        const dx = (hAt(x + 1, y) - hAt(x - 1, y)) * 1.6
        const dy = (hAt(x, y + 1) - hAt(x, y - 1)) * 1.6
        const inv = 1 / Math.hypot(dx, dy, 1)
        img.data[p] = Math.round((-dx * inv * 0.5 + 0.5) * 255)
        img.data[p + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255)
        img.data[p + 2] = Math.round((inv * 0.5 + 0.5) * 255)
        img.data[p + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    const tex = new THREE.CanvasTexture(c)
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(3, 2)
    tex.anisotropy = 4
    return tex
  }

  function createSurfaceMapBundle(w, h) {
    const mk = (srgb = false) => {
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const tex = new THREE.CanvasTexture(canvas)
      if (srgb) tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 4
      return { canvas, ctx: canvas.getContext('2d'), tex }
    }
    return {
      w,
      h,
      albedo: mk(true),
      bump: mk(false),
      rough: mk(false),
      metal: mk(false),
      coat: mk(false)
    }
  }

  function paintLinenBumpBase(ctx, w, h) {
    ctx.fillStyle = '#808080'
    ctx.fillRect(0, 0, w, h)

    // Тонкое льняное переплетение для тактильности бумаги
    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)'
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.5)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.045)'
    for (let x = 0; x < w; x += 5) ctx.fillRect(x, 0, 1.5, h)
  }

  function paintPaperBase(ctx, w, h, tone) {
    const grad = ctx.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, tone.paperLight)
    grad.addColorStop(0.52, tone.paperMid)
    grad.addColorStop(1, tone.paperDark)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)

    const vig = ctx.createRadialGradient(
      w * 0.45,
      h * 0.38,
      w * 0.1,
      w * 0.5,
      h * 0.5,
      w * 0.74
    )
    vig.addColorStop(0, 'rgba(255, 245, 224, 0.08)')
    vig.addColorStop(0.65, 'rgba(0, 0, 0, 0)')
    vig.addColorStop(1, 'rgba(10, 6, 4, 0.32)')
    ctx.fillStyle = vig
    ctx.fillRect(0, 0, w, h)

    let s = 9187
    const r = () => {
      s = (s * 16807) % 2147483647
      return (s - 1) / 2147483646
    }
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle =
        i % 3 === 0 ? 'rgba(255, 248, 232, 0.04)' : 'rgba(18, 11, 6, 0.05)'
      const x = r() * w
      const y = r() * h
      ctx.fillRect(x, y, 1 + r() * 3.2, 1 + r() * 1.4)
    }
  }

  function drawStampIcon(ctx, cx, cy, size, fillStyle) {
    if (!iconStampImg) return
    const off = document.createElement('canvas')
    off.width = off.height = Math.round(size * 2)
    const octx = off.getContext('2d')
    const nw = iconStampImg.naturalWidth || 64
    const nh = iconStampImg.naturalHeight || 64
    const sc = Math.min((off.width * 0.88) / nw, (off.height * 0.88) / nh)
    const dw = nw * sc
    const dh = nh * sc
    octx.drawImage(
      iconStampImg,
      (off.width - dw) / 2,
      (off.height - dh) / 2,
      dw,
      dh
    )
    octx.globalCompositeOperation = 'source-in'
    octx.fillStyle = fillStyle
    octx.fillRect(0, 0, off.width, off.height)
    ctx.drawImage(off, cx - size / 2, cy - size / 2, size, size)
  }

  function redrawEnvelopeTextures() {
    if (!envMaps) return
    const tone = TONES[state.tone]
    const { w, h, albedo, bump, rough, metal, coat } = envMaps

    // 1. Базы всех 5 карт (матовая льняная бумага)
    paintPaperBase(albedo.ctx, w, h, tone)
    paintLinenBumpBase(bump.ctx, w, h)

    rough.ctx.fillStyle = '#e0e0e0' // ~0.88 матовая бумага
    rough.ctx.fillRect(0, 0, w, h)

    metal.ctx.fillStyle = '#080808' // не металл
    metal.ctx.fillRect(0, 0, w, h)

    coat.ctx.fillStyle = '#000000' // без УФ-лака на бумаге
    coat.ctx.fillRect(0, 0, w, h)

    // 2. Паттерн выбранной в Главе 3 татуировки (слепое лаковое тиснение по бумаге)
    if (patternMaskCanvas) {
      const safe = { cx: w * 0.5, cy: h * 0.54, rx: w * 0.32, ry: h * 0.34 }
      const patOpts = { stepX: 148, stepY: 118, motifSize: 74, safeZone: safe }

      drawTattooPatternLayer(
        albedo.ctx,
        w,
        h,
        makeTintedCanvas(patternMaskCanvas, tone.patternInk),
        {
          ...patOpts,
          alpha: 0.72
        }
      )
      drawTattooPatternLayer(
        bump.ctx,
        w,
        h,
        makeTintedCanvas(patternMaskCanvas, '#a4a4a4'),
        {
          ...patOpts,
          alpha: 0.55
        }
      )
      drawTattooPatternLayer(
        rough.ctx,
        w,
        h,
        makeTintedCanvas(patternMaskCanvas, '#585858'),
        {
          ...patOpts,
          alpha: 0.72
        }
      )
      drawTattooPatternLayer(
        coat.ctx,
        w,
        h,
        makeTintedCanvas(patternMaskCanvas, '#989898'),
        {
          ...patOpts,
          alpha: 0.72
        }
      )
    }

    // 3. Слепая строчка по левому и нижнему краю (вдавлена в bump)
    const strokeStitch = (ctx, style, lw, off = 0) => {
      ctx.save()
      ctx.strokeStyle = style
      ctx.lineWidth = lw
      ctx.setLineDash([12, 14])
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(46 + off, 54 + off)
      ctx.lineTo(46 + off, h - 44 + off)
      ctx.lineTo(w - 50 + off, h - 44 + off)
      ctx.stroke()
      ctx.restore()
    }
    strokeStitch(albedo.ctx, 'rgba(20, 12, 8, 0.44)', 3, 0)
    strokeStitch(albedo.ctx, 'rgba(255, 240, 210, 0.14)', 1.5, 2)
    strokeStitch(bump.ctx, '#383838', 3.4, 0)

    // 4. Глянцевое фольгированное тиснение «БЕРЕГИ МГНОВЕНИЕ» + штамп icon.png
    const drawEnvFoil = (ctx, style, blur = 0, dy = 0) => {
      ctx.save()
      ctx.textBaseline = 'middle'
      if (blur > 0) {
        ctx.shadowColor = style
        ctx.shadowBlur = blur
      }
      ctx.fillStyle = style
      ctx.font = '700 54px "Monch Antiqua Bold", Georgia, serif'
      drawTrackedText(ctx, 'БЕРЕГИ МГНОВЕНИЕ', w * 0.5, h * 0.57 + dy, 3.5)

      ctx.font = '500 17px "Akzidenz-Grotesk Pro", sans-serif'
      drawTrackedText(
        ctx,
        'ЛЮМРИД · ОПТИЧЕСКИЙ ФУТЛЯР',
        w * 0.5,
        h * 0.735 + dy,
        5.5
      )

      drawStampIcon(ctx, w * 0.5, h * 0.34 + dy, 62, style)
      ctx.restore()
    }

    // Лёгкая микро-тень рельефа на альбедо + яркая металлическая фольга
    drawEnvFoil(albedo.ctx, 'rgba(16, 10, 6, 0.52)', 2, 2.5)
    drawEnvFoil(albedo.ctx, tone.foil, 0, 0)

    // Выпуклое тиснение в bumpMap (с мягкой фаской по контуру букв)
    drawEnvFoil(bump.ctx, '#f2f2f2', 3.5, 0)

    // Гладкий отражающий свет слой (как выборочный УФ-лак / горячее тиснение на книгах)
    drawEnvFoil(rough.ctx, '#161616', 0, 0)
    drawEnvFoil(metal.ctx, '#f0f0f0', 0, 0)
    drawEnvFoil(coat.ctx, '#ffffff', 0, 0)

    albedo.tex.needsUpdate = true
    bump.tex.needsUpdate = true
    rough.tex.needsUpdate = true
    metal.tex.needsUpdate = true
    coat.tex.needsUpdate = true
  }

  function redrawBoxTextures() {
    if (!boxLidMaps || !boxInnerCanvas) return
    const tone = TONES[state.tone]
    const { w, h, albedo, bump, rough, metal, coat } = boxLidMaps
    const cx = w * 0.525

    // 1. Базы всех 5 карт крышки
    paintPaperBase(albedo.ctx, w, h, tone)
    paintLinenBumpBase(bump.ctx, w, h)

    rough.ctx.fillStyle = '#e2e2e2'
    rough.ctx.fillRect(0, 0, w, h)

    metal.ctx.fillStyle = '#060606'
    metal.ctx.fillRect(0, 0, w, h)

    coat.ctx.fillStyle = '#000000'
    coat.ctx.fillRect(0, 0, w, h)

    // 2. Паттерн выбранной в Главе 3 татуировки по всей обложке шкатулки
    if (patternMaskCanvas) {
      const safe = { cx, cy: h * 0.52, rx: w * 0.28, ry: h * 0.34 }
      const patOpts = { stepX: 146, stepY: 124, motifSize: 76, safeZone: safe }

      drawTattooPatternLayer(
        albedo.ctx,
        w,
        h,
        makeTintedCanvas(patternMaskCanvas, tone.patternInk),
        {
          ...patOpts,
          alpha: 0.76
        }
      )
      drawTattooPatternLayer(
        bump.ctx,
        w,
        h,
        makeTintedCanvas(patternMaskCanvas, '#aaaaaa'),
        {
          ...patOpts,
          alpha: 0.62
        }
      )
      drawTattooPatternLayer(
        rough.ctx,
        w,
        h,
        makeTintedCanvas(patternMaskCanvas, '#484848'),
        {
          ...patOpts,
          alpha: 0.78
        }
      )
      drawTattooPatternLayer(
        coat.ctx,
        w,
        h,
        makeTintedCanvas(patternMaskCanvas, '#b8b8b8'),
        {
          ...patOpts,
          alpha: 0.82
        }
      )
    }

    // 3. Корешок-биговка слева и тонкая переплётная рамка
    albedo.ctx.save()
    albedo.ctx.fillStyle = 'rgba(12, 8, 6, 0.24)'
    albedo.ctx.fillRect(0, 0, 56, h)
    albedo.ctx.strokeStyle = 'rgba(255, 238, 204, 0.22)'
    albedo.ctx.lineWidth = 2
    albedo.ctx.beginPath()
    albedo.ctx.moveTo(56, 20)
    albedo.ctx.lineTo(56, h - 20)
    albedo.ctx.stroke()
    albedo.ctx.restore()

    bump.ctx.save()
    bump.ctx.strokeStyle = '#303030'
    bump.ctx.lineWidth = 5
    bump.ctx.beginPath()
    bump.ctx.moveTo(56, 0)
    bump.ctx.lineTo(56, h)
    bump.ctx.stroke()
    bump.ctx.restore()

    // 4. Плотные буквы «ЛЮМРИД», подзаголовок, штамп и тонкая рамка — с глянцевым рельефным тиснением
    const drawBoxFoil = (ctx, style, blur = 0, dy = 0, includeFrame = true) => {
      ctx.save()
      ctx.textBaseline = 'middle'
      if (blur > 0) {
        ctx.shadowColor = style
        ctx.shadowBlur = blur
      }
      if (includeFrame) {
        ctx.strokeStyle = style
        ctx.lineWidth = 2.4
        ctx.strokeRect(86, 46 + dy, w - 130, h - 92)
      }

      ctx.fillStyle = style
      drawStampIcon(ctx, cx, h * 0.29 + dy, 84, style)

      // Плотный благородный книжный кернинг — без разрывов между буквами
      ctx.font = '700 94px "Monch Antiqua Bold", Georgia, serif'
      drawTrackedText(ctx, 'ЛЮМРИД', cx, h * 0.56 + dy, 6)

      ctx.font = '500 22px "Akzidenz-Grotesk Pro", sans-serif'
      drawTrackedText(ctx, 'БЕРЕГИ МГНОВЕНИЕ', cx, h * 0.72 + dy, 6.5)
      ctx.restore()
    }

    // Рельефная тень + фольга на альбедо
    albedo.ctx.save()
    albedo.ctx.globalAlpha = 0.55
    drawBoxFoil(albedo.ctx, 'rgba(14, 9, 6, 0.85)', 3, 2.8, false)
    albedo.ctx.restore()

    albedo.ctx.save()
    albedo.ctx.strokeStyle = tone.foil
    albedo.ctx.globalAlpha = 0.48
    albedo.ctx.lineWidth = 2.4
    albedo.ctx.strokeRect(86, 46, w - 130, h - 92)
    albedo.ctx.restore()
    drawBoxFoil(albedo.ctx, tone.foil, 0, 0, false)

    // Выпуклое тиснение + гладкий отражающий УФ-глянец / фольга
    drawBoxFoil(bump.ctx, '#f8f8f8', 4, 0, true)
    drawBoxFoil(rough.ctx, '#121212', 0, 0, true)
    drawBoxFoil(metal.ctx, '#f5f5f5', 0, 0, true)
    drawBoxFoil(coat.ctx, '#ffffff', 0, 0, true)

    // Внутренняя сторона крышки (бархат + эпиграф)
    const ictx = boxInnerCanvas.getContext('2d')
    ictx.fillStyle = tone.velvet
    ictx.fillRect(0, 0, w, h)
    ictx.strokeStyle = 'rgba(242, 218, 174, 0.24)'
    ictx.lineWidth = 2
    ictx.strokeRect(64, 54, w - 128, h - 108)
    ictx.save()
    ictx.textAlign = 'center'
    ictx.textBaseline = 'middle'
    ictx.fillStyle = tone.foil
    ictx.globalAlpha = 0.86
    ictx.font = '700 32px "Monch Antiqua Bold", Georgia, serif'
    ictx.fillText('СЕКУНДА ДЛЯ МИРА', w * 0.5, h * 0.44)
    ictx.fillText('ЧАСЫ ДЛЯ ИСТОРИИ', w * 0.5, h * 0.55)
    ictx.globalAlpha = 0.52
    ictx.font = '500 17px "Akzidenz-Grotesk Pro", sans-serif'
    ictx.fillText('ИНДИВИДУАЛЬНЫЙ ЭКЗЕМПЛЯР · ЛЮМРИД', w * 0.5, h * 0.7)
    ictx.restore()

    albedo.tex.needsUpdate = true
    bump.tex.needsUpdate = true
    rough.tex.needsUpdate = true
    metal.tex.needsUpdate = true
    coat.tex.needsUpdate = true
    boxInnerTex.needsUpdate = true
  }

  async function syncTattooPattern(force = false) {
    const tat = getCurrentTattoo()
    if (!force && state.lastTattooSrc === tat.src && patternMaskCanvas) return
    state.lastTattooSrc = tat.src
    patternMaskCanvas = await loadCleanTattooMask(tat.src)
    redrawEnvelopeTextures()
    redrawBoxTextures()
  }

  // ===== 1. Построение родной 3D-закладки (из scene-bookmark.js) =====
  function injectEdgeHolographicShader(material) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = edgeUniforms.uTime
      shader.uniforms.uTint = edgeUniforms.uTint

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vHoloPos;'
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvHoloPos = position;'
        )

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uTime;
          uniform vec3 uTint;
          varying vec3 vHoloPos;
          vec3 spectralRainbow(float t) {
            vec3 a = vec3(0.54, 0.52, 0.56);
            vec3 b = vec3(0.46, 0.44, 0.44);
            vec3 c = vec3(1.0, 1.0, 1.0);
            vec3 d = vec3(0.08, 0.36, 0.68);
            return a + b * cos(6.28318 * (c * t + d));
          }`
        )
        .replace(
          '#include <dithering_fragment>',
          `
          vec3 viewDirW = normalize(vViewPosition);
          float edgeFresnel = pow(1.0 - abs(dot(normal, viewDirW)), 1.6);
          float phase = vHoloPos.x * 1.45 + vHoloPos.y * 2.1 + vHoloPos.z * 9.0 + edgeFresnel * 2.1 + uTime * 0.24;
          vec3 holo = mix(spectralRainbow(phase), uTint, 0.32);
          float str = 0.42 * (0.38 + 0.62 * edgeFresnel);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb + holo * 0.62, str);
          #include <dithering_fragment>`
        )
    }
  }

  function buildBookmark3D() {
    bookmarkGroup = new THREE.Group()

    const shape = createRoundedRectShape(PLATE_W, PLATE_H, PLATE_R)
    const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: PLATE_T,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.022,
      bevelSegments: 5,
      curveSegments: 26,
      steps: 1
    })
    extrudeGeo.center()

    const { flatFacesGeo, bevelPerimeterGeo } =
      splitBevelAndFlatFaces(extrudeGeo)
    const glassMaps = createGlassGrainMaps()

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xfbf8f1,
      transparent: true,
      opacity: 1.0,
      transmission: 0.94,
      ior: 1.52,
      thickness: 0.38,
      roughness: 0.11,
      roughnessMap: glassMaps.roughnessMap,
      bumpMap: glassMaps.bumpMap,
      bumpScale: 0.0007,
      metalness: 0.0,
      reflectivity: 0.68,
      clearcoat: 0.42,
      clearcoatRoughness: 0.12,
      attenuationColor: new THREE.Color(0xfaf4e6),
      attenuationDistance: 3.4,
      depthWrite: false
    })
    const bodyMesh = new THREE.Mesh(flatFacesGeo, bodyMat)
    bodyMesh.renderOrder = 4
    bookmarkGroup.add(bodyMesh)

    edgeBevelMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(TONES.amber.bevelTint),
      metalness: 0.44,
      roughness: 0.2,
      roughnessMap: glassMaps.roughnessMap,
      bumpMap: glassMaps.bumpMap,
      bumpScale: 0.0012,
      iridescence: 1.0,
      iridescenceIOR: 1.46,
      iridescenceThicknessRange: [160, 620],
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false
    })
    injectEdgeHolographicShader(edgeBevelMat)
    const bevelMesh = new THREE.Mesh(bevelPerimeterGeo, edgeBevelMat)
    bevelMesh.renderOrder = 6
    bookmarkGroup.add(bevelMesh)

    displayCanvas = document.createElement('canvas')
    displayCanvas.width = 2048
    displayCanvas.height = 951
    displayCtx = displayCanvas.getContext('2d')

    displayTex = new THREE.CanvasTexture(displayCanvas)
    displayTex.colorSpace = THREE.SRGBColorSpace
    displayTex.generateMipmaps = false
    displayTex.minFilter = THREE.LinearFilter
    displayTex.magFilter = THREE.LinearFilter
    displayTex.anisotropy = renderer.capabilities.getMaxAnisotropy()

    const innerMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(PLATE_W - 0.04, PLATE_H - 0.04),
      new THREE.MeshBasicMaterial({
        map: displayTex,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    )
    innerMesh.position.z = 0.004
    innerMesh.renderOrder = 5
    bookmarkGroup.add(innerMesh)

    // Фирменный золотой ползунок справа
    const slGroup = new THREE.Group()
    slGroup.position.set(1.93, 0, PLATE_T * 0.5 + 0.024)
    const track = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.88, 0.012),
      new THREE.MeshStandardMaterial({
        color: 0x3b3122,
        metalness: 0.65,
        roughness: 0.35
      })
    )
    track.position.y = 0.08
    slGroup.add(track)

    const fill = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.38, 0.014),
      new THREE.MeshStandardMaterial({
        color: 0xf0d59b,
        emissive: 0x6b5022,
        emissiveIntensity: 0.45,
        metalness: 0.78,
        roughness: 0.24
      })
    )
    fill.position.set(0, -0.15, 0.002)
    slGroup.add(fill)

    const knobGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.024, 28)
    knobGeo.rotateX(Math.PI / 2)
    const knob = new THREE.Mesh(
      knobGeo,
      new THREE.MeshStandardMaterial({
        color: 0xf4dfb3,
        emissive: 0x3b2c12,
        emissiveIntensity: 0.3,
        metalness: 0.88,
        roughness: 0.18
      })
    )
    knob.position.set(0, 0.04, 0.008)
    slGroup.add(knob)
    bookmarkGroup.add(slGroup)

    return bookmarkGroup
  }

  function formatHoursTimer(sec) {
    const h = Math.floor(sec / 3600) % 24
    const m = Math.floor((sec % 3600) / 60)
    const s = Math.floor(sec % 60)
    const cs = Math.floor((sec * 100) % 100)
    return `${String(h).padStart(2, '0')}.${String(m).padStart(2, '0')}.${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
  }

  function formatMinutesTimer(sec) {
    const m = Math.floor(sec / 60) % 100
    const s = Math.floor(sec % 60)
    const cs = Math.floor((sec * 100) % 100)
    return `${String(m).padStart(2, '0')}.${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
  }

  function updateBookmarkDisplay(elapsed) {
    if (!displayCtx || !displayTex) return
    const w = displayCanvas.width
    const h = displayCanvas.height
    const s = w / 2048

    displayCtx.clearRect(0, 0, w, h)
    displayCtx.save()
    displayCtx.beginPath()
    displayCtx.roundRect(10 * s, 10 * s, w - 20 * s, h - 20 * s, 112 * s)
    displayCtx.clip()

    const gradEndY = h * 0.34
    const bandGrad = displayCtx.createLinearGradient(0, 0, 0, gradEndY)
    bandGrad.addColorStop(0.0, 'rgba(247, 238, 222, 0.90)')
    bandGrad.addColorStop(0.55, 'rgba(246, 236, 218, 0.82)')
    bandGrad.addColorStop(0.84, 'rgba(244, 233, 212, 0.44)')
    bandGrad.addColorStop(1.0, 'rgba(240, 226, 200, 0.00)')
    displayCtx.fillStyle = bandGrad
    displayCtx.fillRect(0, 0, w, gradEndY)

    displayCtx.save()
    displayCtx.textAlign = 'center'
    displayCtx.fillStyle = '#20170c'
    displayCtx.font = `500 ${Math.round(38 * s)}px "Akzidenz-Grotesk Pro", sans-serif`
    displayCtx.fillText('Реальное время X1.00', w * 0.315, h * 0.13)
    displayCtx.fillText('Время в книге X1.00', w * 0.725, h * 0.13)

    displayCtx.font = `700 ${Math.round(104 * s)}px "Monch Antiqua Bold", Georgia, serif`
    displayCtx.fillText(
      formatHoursTimer(state.realTimeSec),
      w * 0.315,
      h * 0.27
    )
    displayCtx.fillText(
      formatMinutesTimer(state.bookTimeSec),
      w * 0.725,
      h * 0.27
    )
    displayCtx.restore()

    const cx = w * 0.892
    const cy = h * 0.715
    const fpSize = 116 * s
    displayCtx.save()
    displayCtx.translate(cx, cy)
    displayCtx.rotate(-0.14)
    const pulse = 0.55 + Math.sin(elapsed * 2.2) * 0.14
    displayCtx.strokeStyle = `rgba(246, 224, 176, ${pulse.toFixed(3)})`
    displayCtx.lineCap = 'round'
    displayCtx.lineWidth = 4 * s
    for (let i = 1; i <= 7; i++) {
      const rx = fpSize * 0.075 * i
      const ry = fpSize * 0.105 * i
      const gap = (i % 2 === 0 ? 0.55 : -0.75) + i * 0.28
      displayCtx.beginPath()
      displayCtx.ellipse(0, 0, rx, ry, 0, gap + 0.9, gap + Math.PI * 2)
      displayCtx.stroke()
    }
    displayCtx.restore()

    displayCtx.restore()

    displayCtx.save()
    displayCtx.beginPath()
    displayCtx.roundRect(12 * s, 12 * s, w - 24 * s, h - 24 * s, 112 * s)
    displayCtx.strokeStyle = 'rgba(242, 218, 170, 0.58)'
    displayCtx.lineWidth = 5 * s
    displayCtx.stroke()
    displayCtx.restore()

    displayTex.needsUpdate = true
  }

  // ===== 2. Построение 3D-конверта с латунным гвоздиком и кистью tale.svg =====
  function buildEnvelope3D(paperNormal) {
    envelopeGroup = new THREE.Group()
    const tone = TONES[state.tone]

    envMaps = createSurfaceMapBundle(1024, 512)
    redrawEnvelopeTextures()

    envBackMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(tone.paperDark),
      normalMap: paperNormal,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughness: 0.88,
      metalness: 0.04
    })

    // Физический материал с рельефом и глянцевым УФ-лаком / фольгой на буквах и паттерне
    envFrontMat = new THREE.MeshPhysicalMaterial({
      map: envMaps.albedo.tex,
      bumpMap: envMaps.bump.tex,
      bumpScale: 0.032,
      roughness: 1.0,
      roughnessMap: envMaps.rough.tex,
      metalness: 0.92,
      metalnessMap: envMaps.metal.tex,
      clearcoat: 1.0,
      clearcoatMap: envMaps.coat.tex,
      clearcoatRoughness: 0.07
    })

    // Задняя стенка конверта
    const backShape = createRoundedRectShape(ENV_W, ENV_H + 0.14, 0.12)
    const backGeo = new THREE.ExtrudeGeometry(backShape, {
      depth: ENV_WALL_T,
      bevelEnabled: true,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 2
    })
    backGeo.translate(0, 0.06, -(ENV_SLOT_GAP * 0.5 + ENV_WALL_T))
    envelopeGroup.add(new THREE.Mesh(backGeo, envBackMat))

    // Боковые и нижняя стенки кармана (широкий чистый слот без касания закладки)
    const rimT = 0.095
    const leftWall = new THREE.Mesh(
      new THREE.BoxGeometry(rimT, ENV_H - 0.12, ENV_SLOT_GAP + 0.02),
      envBackMat
    )
    leftWall.position.set(-ENV_W / 2 + rimT / 2, -0.02, 0)
    envelopeGroup.add(leftWall)

    const rightWall = new THREE.Mesh(
      new THREE.BoxGeometry(rimT, ENV_H - 0.12, ENV_SLOT_GAP + 0.02),
      envBackMat
    )
    rightWall.position.set(ENV_W / 2 - rimT / 2, -0.02, 0)
    envelopeGroup.add(rightWall)

    const botWall = new THREE.Mesh(
      new THREE.BoxGeometry(ENV_W - 0.08, rimT, ENV_SLOT_GAP + 0.02),
      envBackMat
    )
    botWall.position.set(0, -ENV_H / 2 + rimT / 2, 0)
    envelopeGroup.add(botWall)

    // Передняя стенка с фигурным вырезом под палец сверху
    const frontH = ENV_H - 0.22
    const hw = ENV_W / 2
    const hh = frontH / 2
    const r = 0.1
    const notchR = 0.36

    const frontShape = new THREE.Shape()
    frontShape.moveTo(-hw + r, -hh)
    frontShape.lineTo(hw - r, -hh)
    frontShape.quadraticCurveTo(hw, -hh, hw, -hh + r)
    frontShape.lineTo(hw, hh - r)
    frontShape.quadraticCurveTo(hw, hh, hw - r, hh)
    frontShape.lineTo(notchR + 0.08, hh)
    frontShape.quadraticCurveTo(notchR, hh, notchR, hh - 0.06)
    frontShape.absarc(0, hh - 0.06, notchR, 0, Math.PI, true)
    frontShape.quadraticCurveTo(-notchR, hh, -notchR - 0.08, hh)
    frontShape.lineTo(-hw + r, hh)
    frontShape.quadraticCurveTo(-hw, hh, -hw, hh - r)
    frontShape.lineTo(-hw, -hh + r)
    frontShape.quadraticCurveTo(-hw, -hh, -hw + r, -hh)
    frontShape.closePath()

    const frontGeo = new THREE.ExtrudeGeometry(frontShape, {
      depth: ENV_WALL_T,
      bevelEnabled: true,
      bevelSize: 0.014,
      bevelThickness: 0.014,
      bevelSegments: 3,
      curveSegments: 24
    })
    normalizePlanarUVs(frontGeo, ENV_W, frontH)
    const frontMesh = new THREE.Mesh(frontGeo, [envFrontMat, envBackMat])
    frontMesh.position.set(0, -0.11, ENV_SLOT_GAP * 0.5)
    envelopeGroup.add(frontMesh)

    // Объёмный латунный гвоздик-кнопка (шайба + ножка + выпуклая шляпка)
    const pinX = hw - 0.26
    const pinY = hh - 0.32
    const zFront = ENV_SLOT_GAP * 0.5 + ENV_WALL_T + 0.014

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe2bc78,
      metalness: 0.92,
      roughness: 0.18
    })
    const darkBrassMat = new THREE.MeshStandardMaterial({
      color: 0xa47d3d,
      metalness: 0.88,
      roughness: 0.34
    })

    // 1. Основание-шайба на поверхности бумаги
    const washerGeo = new THREE.CylinderGeometry(0.11, 0.125, 0.022, 32)
    washerGeo.rotateX(Math.PI / 2)
    const washer = new THREE.Mesh(washerGeo, darkBrassMat)
    washer.position.set(pinX, pinY, zFront + 0.008)
    envelopeGroup.add(washer)

    // 2. Ножка гвоздика, на которой физически висит петелька кисти
    const stemGeo = new THREE.CylinderGeometry(0.042, 0.046, 0.095, 24)
    stemGeo.rotateX(Math.PI / 2)
    const stem = new THREE.Mesh(stemGeo, darkBrassMat)
    stem.position.set(pinX, pinY, zFront + 0.052)
    envelopeGroup.add(stem)

    // 3. Полированная выпуклая шляпка гвоздика спереди (удерживает петельку)
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.102, 32, 20),
      brassMat
    )
    cap.scale.set(1, 1, 0.44)
    cap.position.set(pinX, pinY, zFront + 0.102)
    envelopeGroup.add(cap)

    const capRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.094, 0.013, 14, 32),
      brassMat
    )
    capRim.position.set(pinX, pinY, zFront + 0.096)
    envelopeGroup.add(capRim)

    // Живая 3D-кисточка из tale.svg — висит точно на ножке за шляпкой гвоздика
    tasselPivot = new THREE.Group()
    tasselPivot.position.set(pinX, pinY, zFront + 0.056)
    envelopeGroup.add(tasselPivot)

    tasselMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(tone.tasselTint),
      transparent: true,
      alphaTest: 0.12,
      roughness: 0.62,
      metalness: 0.06,
      side: THREE.DoubleSide
    })

    const tGeo = new THREE.PlaneGeometry(1.06, 2.38, 6, 16)
    const tPos = tGeo.attributes.position
    for (let i = 0; i < tPos.count; i++) {
      const y = tPos.getY(i)
      const x = tPos.getX(i)
      // Верхняя часть петельки остаётся плоской у гвоздика, нижние пряди мягко изогнуты
      const tNorm = Math.max(0, 1 - (y + 1.19) / 2.38)
      const bend =
        Math.sin(tNorm * Math.PI) * 0.055 * tNorm - Math.abs(x) * 0.03
      tPos.setZ(i, bend)
    }
    tGeo.computeVertexNormals()
    const tasselMesh = new THREE.Mesh(tGeo, tasselMat)
    // Внутренняя дуга верхней петельки tale.svg опирается точно на латунную ножку гвоздика
    tasselMesh.position.set(-0.02, -1.07, 0)
    tasselPivot.add(tasselMesh)

    loadTasselTexture()
    return envelopeGroup
  }

  function loadTasselTexture() {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      const cw = 512
      const ch = 1024
      const c = document.createElement('canvas')
      c.width = cw
      c.height = ch
      const ctx = c.getContext('2d', { willReadFrequently: true })
      const nw = img.naturalWidth || cw
      const nh = img.naturalHeight || ch
      const sc = Math.min(cw / nw, ch / nh)
      const dw = nw * sc
      const dh = nh * sc
      ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh)

      const data = ctx.getImageData(0, 0, cw, ch)
      const d = data.data
      const cornerOpaque = d[3] > 200 && d[0] + d[1] + d[2] < 36
      if (cornerOpaque) {
        for (let i = 0; i < d.length; i += 4) {
          const lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114
          if (lum < 22) d[i + 3] = Math.round((lum / 22) * 255)
        }
        ctx.putImageData(data, 0, 0)
      }

      const tex = new THREE.CanvasTexture(c)
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
      tasselMat.map = tex
      tasselMat.needsUpdate = true
    }
    img.src = './assets/ui/tale.svg'
  }

  // ===== 3. Построение 3D книжной шкатулки-футляра =====
  function buildBox3D(paperNormal) {
    boxGroup = new THREE.Group()
    const tone = TONES[state.tone]

    boxLidMaps = createSurfaceMapBundle(1024, 550)

    boxInnerCanvas = document.createElement('canvas')
    boxInnerCanvas.width = 1024
    boxInnerCanvas.height = 550
    boxInnerTex = new THREE.CanvasTexture(boxInnerCanvas)
    boxInnerTex.colorSpace = THREE.SRGBColorSpace

    redrawBoxTextures()

    boxOuterMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(tone.paperMid),
      normalMap: paperNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.86,
      metalness: 0.04
    })

    // Обложка книги-шкатулки: матовый переплёт + рельефное глянцевое тиснение ЛЮМРИД и паттерна
    boxLidMat = new THREE.MeshPhysicalMaterial({
      map: boxLidMaps.albedo.tex,
      bumpMap: boxLidMaps.bump.tex,
      bumpScale: 0.038,
      roughness: 1.0,
      roughnessMap: boxLidMaps.rough.tex,
      metalness: 0.94,
      metalnessMap: boxLidMaps.metal.tex,
      clearcoat: 1.0,
      clearcoatMap: boxLidMaps.coat.tex,
      clearcoatRoughness: 0.055
    })

    const boxInnerMat = new THREE.MeshPhysicalMaterial({
      map: boxInnerTex,
      roughness: 0.92,
      sheen: 0.85,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(tone.velvetSheen)
    })

    velvetMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(tone.velvet),
      roughness: 0.94,
      metalness: 0.0,
      sheen: 0.95,
      sheenRoughness: 0.68,
      sheenColor: new THREE.Color(tone.velvetSheen)
    })

    ribbonMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(tone.ribbon),
      roughness: 0.34,
      metalness: 0.25
    })

    // Нижний корпус с бархатным ложем
    const wall = 0.14
    const baseBack = new THREE.Mesh(
      new THREE.BoxGeometry(BOX_W, BOX_H, 0.12),
      boxOuterMat
    )
    baseBack.position.z = -BOX_DEPTH / 2 + 0.06
    boxGroup.add(baseBack)

    const topWall = new THREE.Mesh(
      new THREE.BoxGeometry(BOX_W, wall, BOX_DEPTH),
      boxOuterMat
    )
    topWall.position.set(0, BOX_H / 2 - wall / 2, 0)
    boxGroup.add(topWall)

    const botWall = new THREE.Mesh(
      new THREE.BoxGeometry(BOX_W, wall, BOX_DEPTH),
      boxOuterMat
    )
    botWall.position.set(0, -BOX_H / 2 + wall / 2, 0)
    boxGroup.add(botWall)

    const leftWall = new THREE.Mesh(
      new THREE.BoxGeometry(wall, BOX_H, BOX_DEPTH),
      boxOuterMat
    )
    leftWall.position.set(-BOX_W / 2 + wall / 2, 0, 0)
    boxGroup.add(leftWall)

    const rightWall = new THREE.Mesh(
      new THREE.BoxGeometry(wall, BOX_H, BOX_DEPTH),
      boxOuterMat
    )
    rightWall.position.set(BOX_W / 2 - wall / 2, 0, 0)
    boxGroup.add(rightWall)

    const bedBack = new THREE.Mesh(
      new THREE.PlaneGeometry(BOX_W - wall * 2, BOX_H - wall * 2),
      velvetMat
    )
    bedBack.position.z = -BOX_DEPTH / 2 + 0.13
    boxGroup.add(bedBack)

    const cradleShape = createRoundedRectShape(
      BOX_W - wall * 2,
      BOX_H - wall * 2,
      0.06
    )
    const hole = createRoundedRectShape(
      PLATE_W + 0.18,
      PLATE_H + 0.16,
      PLATE_R + 0.04
    )
    cradleShape.holes.push(hole)
    const cradleGeo = new THREE.ExtrudeGeometry(cradleShape, {
      depth: 0.25,
      bevelEnabled: true,
      bevelSize: 0.02,
      bevelThickness: 0.02,
      bevelSegments: 3
    })
    const cradleMesh = new THREE.Mesh(cradleGeo, velvetMat)
    cradleMesh.position.z = -BOX_DEPTH / 2 + 0.12
    boxGroup.add(cradleMesh)

    // Откидная 3D-крышка на левом корешке
    boxLidPivot = new THREE.Group()
    boxLidPivot.position.set(-BOX_W / 2, 0, BOX_DEPTH / 2)
    boxGroup.add(boxLidPivot)

    const lidThick = 0.085
    const lidGeo = new THREE.BoxGeometry(BOX_W, BOX_H, lidThick)
    const lidMats = [
      boxOuterMat,
      boxOuterMat,
      boxOuterMat,
      boxOuterMat,
      boxLidMat,
      boxInnerMat
    ]
    const lidMesh = new THREE.Mesh(lidGeo, lidMats)
    lidMesh.position.set(BOX_W / 2, 0, lidThick / 2)
    boxLidPivot.add(lidMesh)

    return boxGroup
  }

  // ===== 4. Каустический блик и частицы света =====
  function createCausticAndDust() {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const ctx = c.getContext('2d')
    const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 120)
    g.addColorStop(0, 'rgba(255, 232, 184, 0.42)')
    g.addColorStop(0.45, 'rgba(232, 194, 134, 0.12)')
    g.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 256, 256)

    const tex = new THREE.CanvasTexture(c)
    causticMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 2.5),
      new THREE.MeshBasicMaterial({
        map: tex,
        color: new THREE.Color(TONES.amber.accentLight),
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    )
    causticMesh.rotation.x = -Math.PI / 2
    causticMesh.position.set(0, -1.95, 0)
    scene.add(causticMesh)

    const count = 44
    const positions = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 12.0
      positions[i * 3 + 1] = (Math.random() - 0.5) * 6.2
      positions[i * 3 + 2] = (Math.random() - 0.5) * 5.0 - 0.8
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    dustPoints = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0xf7dfae,
        size: 0.04,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    )
    dustPoints.visible = false
  }

  // ===== 5. Комфортное кадрирование камеры (3D-объект не залезает на боковой текст) =====
  function getTargetCamPos() {
    const aspect = Math.max(0.45, camera ? camera.aspect : 1.6)
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(17))
    const reqW = state.pack === 'bare' ? 5.6 : state.pack === 'envelope' ? 6.6 : 7.4
    const reqH = state.pack === 'bare' ? 3.5 : state.pack === 'envelope' ? 4.4 : 4.5
    const zFit = Math.max(reqW / (2 * tanHalf * aspect), reqH / (2 * tanHalf))
    const zClamped = THREE.MathUtils.clamp(zFit, 7.4, 22)
    if (state.pack === 'bare') return new THREE.Vector3(0.22, 0.12, zClamped)
    if (state.pack === 'envelope') return new THREE.Vector3(0.18, 0.08, zClamped)
    return new THREE.Vector3(0.56, 0.24, zClamped)
  }

  function initThree() {
    scene = new THREE.Scene()

    const w = Math.max(1, canvasHost.clientWidth)
    const h = Math.max(1, canvasHost.clientHeight)
    camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 80)
    state.camGoalPos.copy(getTargetCamPos())
    camera.position.copy(state.camGoalPos)

    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(w, h)
    renderer.transmissionResolutionScale = 0.75
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.06
    renderer.outputColorSpace = THREE.SRGBColorSpace
    canvasHost.appendChild(renderer.domElement)

    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environmentIntensity = 0.82
    pmrem.dispose()

    // Выразительный свет, чтобы глянцевое тиснение ЛЮМРИД и гвоздик красиво ловили блики
    const keyLight = new THREE.DirectionalLight(0xfff3de, 2.35)
    keyLight.position.set(-4.2, 5.2, 6.0)
    scene.add(keyLight)

    const glintLight = new THREE.DirectionalLight(0xfff7ea, 1.45)
    glintLight.position.set(3.2, 3.0, 5.5)
    scene.add(glintLight)

    const coolRim = new THREE.DirectionalLight(0xcbd9ff, 1.3)
    coolRim.position.set(5.4, -1.8, -4.4)
    scene.add(coolRim)

    accentPointLight = new THREE.PointLight(
      new THREE.Color(TONES.amber.accentLight),
      2.1,
      18
    )
    accentPointLight.position.set(1.8, -2.0, 4.2)
    scene.add(accentPointLight)

    const hemi = new THREE.HemisphereLight(0xf3e2cc, 0x1b1410, 0.44)
    scene.add(hemi)

    controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.065
    controls.enableZoom = false
    controls.enablePan = false
    controls.minDistance = 6.2
    controls.maxDistance = 34
    controls.rotateSpeed = 0.72
    renderer.domElement.style.touchAction = 'pan-y'
    controls.addEventListener('start', () => {
      state.camAnimating = false
    })

    showcaseRoot = new THREE.Group()
    scene.add(showcaseRoot)

    const paperNormal = createPaperFiberNormalMap()
    showcaseRoot.add(buildBookmark3D())
    showcaseRoot.add(buildEnvelope3D(paperNormal))
    showcaseRoot.add(buildBox3D(paperNormal))
    createCausticAndDust()

    const stamp = new Image()
    stamp.onload = () => {
      iconStampImg = stamp
      redrawEnvelopeTextures()
      redrawBoxTextures()
    }
    stamp.src = './assets/ui/icon.png'

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        redrawEnvelopeTextures()
        redrawBoxTextures()
        updateBookmarkDisplay(0)
      })
    }

    syncTattooPattern(true)
    updateBookmarkDisplay(0)
    applyPackVisibility()
  }

  // ===== 6. Интерактив UI =====
  function syncUI() {
    const p = PACKS[state.pack]
    const t = TONES[state.tone]
    const tat = getCurrentTattoo()

    if (descEl) descEl.textContent = p.desc
    if (specPackEl) specPackEl.textContent = p.spec
    if (specToneEl) specToneEl.textContent = t.label
    if (priceValEl) priceValEl.textContent = fmtPrice(p.price)
    if (priceNoteEl) priceNoteEl.textContent = p.priceNote

    if (bgWordEl && p.bgWord) bgWordEl.textContent = p.bgWord
    const emo = window.LR && window.LR.emotion
    if (specEmoEl) {
      const parts = []
      if (tat && tat.name) parts.push(`узор «${tat.name.toLowerCase()}»`)
      if (emo && emo.name) parts.push(emo.name.toLowerCase())
      specEmoEl.textContent = parts.join(' · ')
    }

    if (inspectBtn) {
      if (state.pack === 'bare') {
        inspectBtn.hidden = true
      } else {
        inspectBtn.hidden = false
        const w = inspectBtn.querySelector('.wavy-word') || inspectBtn; w.textContent = state.opened ? p.actionOpen : p.actionClosed
      }
    }
  }

  function applyPackVisibility() {
    if (!envelopeGroup || !boxGroup) return
    envelopeGroup.visible = state.pack === 'envelope'
    boxGroup.visible = state.pack === 'box'
    state.camGoalPos.copy(getTargetCamPos())
    state.camAnimating = true
  }

  function setPack(packKey) {
    if (!PACKS[packKey]) return
    state.pack = packKey
    state.opened = false
    state.openBlend = 0
    s5El.dataset.pack = packKey

    packBtns.forEach((b) => {
      const on = b.dataset.pack === packKey
      b.classList.toggle('active', on)
      b.setAttribute('aria-checked', String(on))
    })

    applyPackVisibility()
    syncUI()
  }

  function setTone(toneKey) {
    if (!TONES[toneKey]) return
    state.tone = toneKey
    s5El.dataset.tone = toneKey

    moonBtns.forEach((b) => {
      const on = b.dataset.tone === toneKey
      b.classList.toggle('active', on)
      b.setAttribute('aria-checked', String(on))
    })

    const tone = TONES[toneKey]
    if (envBackMat) envBackMat.color.set(tone.paperDark)
    if (boxOuterMat) boxOuterMat.color.set(tone.paperMid)
    if (velvetMat) {
      velvetMat.color.set(tone.velvet)
      velvetMat.sheenColor.set(tone.velvetSheen)
    }
    if (ribbonMat) ribbonMat.color.set(tone.ribbon)
    if (tasselMat) tasselMat.color.set(tone.tasselTint)
    if (edgeBevelMat) edgeBevelMat.color.set(tone.bevelTint)
    edgeUniforms.uTint.value.set(tone.bevelTint)
    if (accentPointLight) accentPointLight.color.set(tone.accentLight)
    if (causticMesh && causticMesh.material)
      causticMesh.material.color.set(tone.accentLight)

    redrawEnvelopeTextures()
    redrawBoxTextures()
    syncUI()
  }

  function toggleOpen() {
    if (state.pack === 'bare') return
    state.opened = !state.opened
    syncUI()
  }

  packBtns.forEach((b) =>
    b.addEventListener('click', () => setPack(b.dataset.pack))
  )
  moonBtns.forEach((b) =>
    b.addEventListener('click', () => setTone(b.dataset.tone))
  )
  if (inspectBtn) inspectBtn.addEventListener('click', toggleOpen)

  let downPt = null
  canvasHost.addEventListener('pointerdown', (e) => {
    downPt = { x: e.clientX, y: e.clientY }
  })
  canvasHost.addEventListener('pointerup', (e) => {
    if (!downPt || state.pack === 'bare') return
    const dist = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y)
    downPt = null
    if (dist < 6) toggleOpen()
  })

  // Лёгкий параллакс фонового слова за 3D-объектом
  window.addEventListener('pointermove', (e) => {
    if (!state.active || !bgWordEl) return
    const nx = (e.clientX / window.innerWidth - 0.5) * 2
    const ny = (e.clientY / window.innerHeight - 0.5) * 2
    bgWordEl.style.setProperty('--bg-px', `${(-nx * 24).toFixed(1)}px`)
    bgWordEl.style.setProperty('--bg-py', `${(-ny * 14).toFixed(1)}px`)
  })

  function formatShortClock(sec) {
    const h = Math.floor(sec / 3600) % 24
    const m = Math.floor((sec % 3600) / 60)
    const s = Math.floor(sec % 60)
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  function formatRussianDate() {
    const months = [
      'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
      'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'
    ]
    const d = new Date()
    return `${d.getDate()} ${months[d.getMonth()]}`
  }

  // Генерируем идеально чёткую 768px графику символа для гигантского постера-билета
  const ticketEl = $('ch4-ticket')

  async function syncTicketSymbolGraphic() {
    const tat = getCurrentTattoo()
    if (!patternMaskCanvas || state.lastTattooSrc !== tat.src) {
      await syncTattooPattern(true)
    }
    if (tkSymbolEl && patternMaskCanvas) {
      const crisp = makeTintedCanvas(patternMaskCanvas, '#f6ebd4')
      tkSymbolEl.src = crisp.toDataURL('image/png')
    } else if (tkSymbolEl && tat && tat.src) {
      tkSymbolEl.src = tat.src
    }
  }

  // Лёгкий 3D-наклон билета за курсором
  if (doneModal && ticketEl) {
    doneModal.addEventListener('pointermove', (e) => {
      if (!doneModal.classList.contains('show')) return
      const nx = (e.clientX / window.innerWidth - 0.5) * 2
      const ny = (e.clientY / window.innerHeight - 0.5) * 2
      ticketEl.style.setProperty('--tk-ry', `${(nx * 6).toFixed(2)}deg`)
      ticketEl.style.setProperty('--tk-rx', `${(-ny * 5).toFixed(2)}deg`)
    })
  }

  async function openDoneModal() {
    const num = String(Math.floor(310 + Math.random() * 680)).padStart(4, '0')
    state.lastOrderNum = num

    const p = PACKS[state.pack]
    const t = TONES[state.tone]
    const tat = getCurrentTattoo()
    const emo = window.LR && window.LR.emotion

    if (ticketEl) {
      ticketEl.style.setProperty('--tk-emo', (emo && emo.color) || t.accentLight || '#e5be80')
    }

    if (doneNumEl) doneNumEl.textContent = `№ ${num}`
    if (tkPickupEl) tkPickupEl.textContent = 'ежедневно · 11:00–21:00'
    if (tkOrderEl) tkOrderEl.textContent = `${p.label} · ${t.label}`
    if (tkPriceEl) tkPriceEl.textContent = fmtPrice(p.price)
    if (tkCaptionEl) tkCaptionEl.textContent = (tat && tat.name ? tat.name : 'бабочка').toLowerCase()

    await syncTicketSymbolGraphic()

    doneModal.classList.add('show')
    doneModal.setAttribute('aria-hidden', 'false')
  }

  function closeDoneModal() {
    doneModal.classList.remove('show')
    doneModal.setAttribute('aria-hidden', 'true')
  }

  // Экспорт точного галерейного постер-билета (тёмная основа + гигантский символ навылет + кремовый корешок с вырезами)
  function downloadExLibrisCard() {
    const p = PACKS[state.pack]
    const t = TONES[state.tone]
    const tat = getCurrentTattoo()
    const emo = window.LR && window.LR.emotion
    const glowHex = (emo && emo.color) || t.accentLight || '#e5be80'

    const W = 1560, H = 680, stubX = 1316, notchR = 28
    const c = document.createElement('canvas')
    c.width = W; c.height = H
    const ctx = c.getContext('2d')

    ctx.save()
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(stubX - notchR, 0)
    ctx.arc(stubX, 0, notchR, Math.PI, 0, true)
    ctx.lineTo(W, 0)
    ctx.lineTo(W, H)
    ctx.lineTo(stubX + notchR, H)
    ctx.arc(stubX, H, notchR, 0, Math.PI, true)
    ctx.lineTo(0, H)
    ctx.closePath()
    ctx.clip()

    // 1. Тёмная бархатная основа основного поля
    const mainBg = ctx.createRadialGradient(stubX * 0.74, H * 0.5, 40, stubX * 0.74, H * 0.5, 860)
    mainBg.addColorStop(0, '#272019')
    mainBg.addColorStop(0.58, '#161310')
    mainBg.addColorStop(1, '#110f0d')
    ctx.fillStyle = mainBg
    ctx.fillRect(0, 0, stubX, H)

    // Мягкий цветной ореол за гигантским символом
    ctx.save()
    ctx.globalAlpha = 0.28
    const aura = ctx.createRadialGradient(stubX - 240, H * 0.5, 10, stubX - 240, H * 0.5, 340)
    aura.addColorStop(0, glowHex)
    aura.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = aura
    ctx.fillRect(0, 0, stubX, H)
    ctx.restore()

    // Тонкое орбитальное кольцо
    ctx.strokeStyle = 'rgba(244, 224, 186, 0.18)'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.arc(stubX - 280, H * 0.5, 250, 0, Math.PI * 2)
    ctx.stroke()

    // ГИГАНТСКИЙ символ навылет на правую половину билета
    if (patternMaskCanvas) {
      const crisp = makeTintedCanvas(patternMaskCanvas, '#f6ebd4')
      ctx.save()
      ctx.translate(stubX - 245, H * 0.5)
      ctx.rotate(-0.085)
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)'
      ctx.shadowBlur = 42
      const artSize = 710
      ctx.drawImage(crisp, -artSize / 2, -artSize / 2, artSize, artSize)
      ctx.restore()
    }

    // Бесшовное мягкое затемнение слева на всю площадь билета
    const scrim = ctx.createLinearGradient(0, 0, stubX, 0)
    scrim.addColorStop(0, 'rgba(15, 13, 11, 0.88)')
    scrim.addColorStop(0.42, 'rgba(15, 13, 11, 0.54)')
    scrim.addColorStop(0.68, 'rgba(15, 13, 11, 0.1)')
    scrim.addColorStop(1, 'rgba(15, 13, 11, 0)')
    ctx.fillStyle = scrim
    ctx.fillRect(0, 0, stubX, H)

    // Тонкая внутренняя рамка
    ctx.strokeStyle = 'rgba(242, 224, 188, 0.16)'
    ctx.lineWidth = 1.6
    ctx.strokeRect(20, 20, stubX - 38, H - 40)

    // Светлая типографика слева — приглашение в лавку Люмрид
    ctx.fillStyle = 'rgba(232, 206, 158, 0.8)'
    ctx.font = '500 18px "Akzidenz-Grotesk Pro", sans-serif'
    ctx.fillText('ЛАВКА ЛЮМРИД · ПОЛУЧЕНИЕ ЗАКЛАДКИ', 68, 74)

    ctx.fillStyle = '#fcf7ee'
    ctx.font = '700 72px "Monch Antiqua Bold", Georgia, serif'
    ctx.fillText('Ваш билет в лавку', 68, 166)

    ctx.fillStyle = 'rgba(242, 232, 214, 0.8)'
    ctx.font = '400 23px "Akzidenz-Grotesk Pro", sans-serif'
    ctx.fillText('Экземпляр забронирован онлайн. Покажите этот билет', 68, 214)
    ctx.fillText('в лавке Люмрид, чтобы забрать вашу закладку.', 68, 246)

    // Волнистая линия в светло-золотом тоне
    ctx.strokeStyle = 'rgba(238, 214, 168, 0.78)'
    ctx.lineWidth = 2.6
    ctx.beginPath()
    ctx.moveTo(68, 292)
    ctx.bezierCurveTo(124, 274, 166, 310, 222, 292)
    ctx.bezierCurveTo(266, 278, 298, 302, 336, 290)
    ctx.stroke()

    const rows = [
      ['выдача', 'ежедневно · 11:00–21:00', false],
      ['заказ', `${p.label} · ${t.label}`, false],
      ['узор', (tat && tat.name ? tat.name : 'бабочка').toLowerCase(), true],
      ['оплачено', fmtPrice(p.price), 'price']
    ]
    rows.forEach(([k, v, style], idx) => {
      const y = 390 + idx * 62
      ctx.fillStyle = 'rgba(235, 224, 206, 0.56)'
      ctx.font = '400 22px "Akzidenz-Grotesk Pro", sans-serif'
      ctx.textAlign = 'left'
      ctx.fillText(k, 68, y)

      ctx.textAlign = 'right'
      if (style === 'price') {
        ctx.fillStyle = '#fffdf7'
        ctx.font = '700 36px "Monch Antiqua Bold", Georgia, serif'
      } else if (style === true) {
        ctx.fillStyle = '#f3dfba'
        ctx.font = 'italic 30px "Cormorant Garamond", Georgia, serif'
      } else {
        ctx.fillStyle = '#faf4e8'
        ctx.font = '500 24px "Akzidenz-Grotesk Pro", sans-serif'
      }
      ctx.fillText(v, 640, y)

      if (style !== 'price') {
        ctx.strokeStyle = 'rgba(242, 224, 188, 0.16)'
        ctx.lineWidth = 1.4
        ctx.beginPath(); ctx.moveTo(68, y + 18); ctx.lineTo(640, y + 18); ctx.stroke()
      }
    })
    ctx.textAlign = 'left'

    // 2. Контрастный кремовый отрывной корешок справа
    const stubBg = ctx.createLinearGradient(stubX, 0, W, H)
    stubBg.addColorStop(0, '#f7f0e2')
    stubBg.addColorStop(1, '#eae0ca')
    ctx.fillStyle = stubBg
    ctx.fillRect(stubX, 0, W - stubX, H)

    ctx.save()
    ctx.setLineDash([10, 10])
    ctx.strokeStyle = 'rgba(20, 16, 12, 0.42)'
    ctx.lineWidth = 2.5
    ctx.beginPath(); ctx.moveTo(stubX, notchR + 8); ctx.lineTo(stubX, H - notchR - 8); ctx.stroke()
    ctx.restore()

    if (iconStampImg) drawStampIcon(ctx, stubX + (W - stubX) / 2, 76, 48, '#1a140e')

    ctx.save()
    ctx.translate(stubX + 46, H - 56)
    ctx.rotate(-Math.PI / 2)
    ctx.fillStyle = 'rgba(40, 30, 20, 0.76)'
    ctx.font = '500 18px "Akzidenz-Grotesk Pro", sans-serif'
    ctx.fillText(`ВХОД В ЛАВКУ    № ${state.lastOrderNum}`, 0, 0)
    ctx.restore()

    const bars = [6, 3, 9, 3, 4, 10, 3, 6, 3, 8, 4, 3, 10, 4, 3, 7, 4, 10, 3, 6, 3, 9, 4, 3, 8, 4, 10, 3, 7, 4]
    let by = 140
    ctx.fillStyle = '#16120e'
    for (let i = 0; i < bars.length && by < H - 46; i++) {
      ctx.fillRect(stubX + 98, by, 92, bars[i])
      by += bars[i] + (i % 3 === 0 ? 7 : 5)
    }

    ctx.restore()

    const a = document.createElement('a')
    a.download = `lumread-ticket-${state.lastOrderNum}.png`
    a.href = c.toDataURL('image/png')
    a.click()
  }

  if (orderBtn) orderBtn.addEventListener('click', openDoneModal)
  if (doneCloseBtn) doneCloseBtn.addEventListener('click', closeDoneModal)
  if (doneRestartBtn) doneRestartBtn.addEventListener('click', closeDoneModal)
  if (saveCardBtn) saveCardBtn.addEventListener('click', downloadExLibrisCard)

  function handleResize() {
    if (!renderer || !camera) return
    const w = Math.max(1, canvasHost.clientWidth)
    const h = Math.max(1, canvasHost.clientHeight)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
    state.camGoalPos.copy(getTargetCamPos())
  }
  window.addEventListener('resize', handleResize)

  // ===== 7. Цикл рендеринга =====
  let lastT = performance.now()
  let elapsed = 0
  let lastDisplayT = -1
  const localVec = new THREE.Vector3()

  function animate(now) {
    requestAnimationFrame(animate)
    const dt = Math.min((now - lastT) / 1000, 0.05)
    lastT = now
    if (!state.active || !renderer) return

    elapsed += dt
    state.realTimeSec += dt
    edgeUniforms.uTime.value = elapsed

    if (elapsed - lastDisplayT > 0.05) {
      lastDisplayT = elapsed
      updateBookmarkDisplay(elapsed)
      if (vfClockEl) vfClockEl.textContent = formatShortClock(state.realTimeSec)
    }

    const targetOpen = state.opened ? 1 : 0
    state.openBlend += (targetOpen - state.openBlend) * Math.min(1, dt * 5.2)
    const eOpen = state.openBlend * state.openBlend * (3 - 2 * state.openBlend)

    const stageLift = state.pack === 'envelope' ? 0.22 : 0.1
    showcaseRoot.position.y = stageLift + Math.sin(elapsed * 0.95) * 0.03
    showcaseRoot.rotation.z =
      (state.pack === 'envelope'
        ? -0.05
        : state.pack === 'bare'
          ? -0.04
          : -0.015) +
      Math.sin(elapsed * 0.6) * 0.01

    if (state.pack === 'bare') {
      bookmarkGroup.position.set(0, 0.08, 0)
      bookmarkGroup.rotation.set(
        Math.cos(elapsed * 0.7) * 0.03,
        Math.sin(elapsed * 0.55) * 0.06,
        0
      )
    } else if (state.pack === 'envelope') {
      // Конверт и закладка строго параллельны и двигаются строго вдоль канала слота (z = 0) — ноль пересечений!
      const envY = -0.28 - eOpen * 0.62
      envelopeGroup.position.set(0, envY, 0)
      envelopeGroup.rotation.set(0, 0, 0)

      bookmarkGroup.position.set(0, envY + 0.56 + eOpen * 1.56, 0)
      bookmarkGroup.rotation.set(0, 0, 0)

      // Маятниковая физика кисточки на латунном гвоздике
      const az = controls.getAzimuthalAngle()
      const azDelta = az - state.prevAzimuth
      state.prevAzimuth = az
      const wind = Math.sin(elapsed * 1.45) * 0.042
      state.tasselVel += (wind - state.tasselAngle) * 14 * dt + azDelta * 4.5
      state.tasselVel *= Math.exp(-3.4 * dt)
      state.tasselAngle = THREE.MathUtils.clamp(
        state.tasselAngle + state.tasselVel * dt,
        -0.42,
        0.42
      )
      if (tasselPivot) {
        tasselPivot.rotation.z = state.tasselAngle
        tasselPivot.rotation.x = Math.abs(state.tasselAngle) * 0.2
      }
    } else if (state.pack === 'box') {
      boxGroup.position.set(eOpen * 0.52, 0.04, 0)
      boxGroup.rotation.set(0.14 - eOpen * 0.05, -0.1 + eOpen * 0.14, 0)

      if (boxLidPivot) {
        boxLidPivot.rotation.y = -eOpen * 1.98
      }

      // Закладка мягко всплывает строго перпендикулярно плоскости бархатного ложемента
      const localZ = -BOX_DEPTH * 0.08 + eOpen * 0.44
      localVec.set(0, 0, localZ).applyEuler(boxGroup.rotation)
      bookmarkGroup.position.copy(boxGroup.position).add(localVec)
      bookmarkGroup.rotation.copy(boxGroup.rotation)
    }

    if (dustPoints) {
      dustPoints.rotation.y = elapsed * 0.035
    }

    if (state.camAnimating) {
      camera.position.lerp(state.camGoalPos, Math.min(1, dt * 4.5))
      controls.target.lerp(new THREE.Vector3(0, 0, 0), Math.min(1, dt * 5))
      if (camera.position.distanceTo(state.camGoalPos) < 0.02) {
        state.camAnimating = false
      }
    }

    controls.update()
    renderer.render(scene, camera)
  }

  initThree()
  syncUI()
  requestAnimationFrame(animate)

  window.CH4 = {
    setActive(on) {
      if (state.active === on) return
      state.active = on
      s5El.classList.toggle('is-active', on)
      if (on) {
        handleResize()
        syncTattooPattern(false)
        syncUI()
        applyPackVisibility()
      } else {
        closeDoneModal()
      }
    }
  }
}
