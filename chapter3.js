import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

const s4El = document.getElementById('s4')
const canvasHost = document.getElementById('ch3-hand-canvas')
const parallaxLayer = document.getElementById('ch3-parallax')
const noteTlText = document.getElementById('ch3-note-tl-text')
const noteBrText = document.getElementById('ch3-note-br-text')
const placeHintText = document.getElementById('ch3-place-hint-text')

const nextStepBtn = document.getElementById('ch3-next-step')
const nextStepLabel = document.getElementById('ch3-next-label')
const stepBtns = [...document.querySelectorAll('.ch3-step-btn')]

const ritualEl = document.getElementById('ch3-ritual')
const bufferTimerEl = document.getElementById('ch3-buffer-timer')
const viewToggleBtn = document.getElementById('ch3-view-toggle')
const panelTouchEl = document.getElementById('ch3-panel-touch')
const swipeCanvas = document.getElementById('ch3-swipe-canvas')
const swipeFillEl = document.getElementById('ch3-swipe-fill')
const swipeCaptionEl = document.getElementById('ch3-swipe-caption')
const keepBtn = document.getElementById('ch3-keep-btn')
const restoreBtn = document.getElementById('ch3-restore-btn')
const toCh4Btn = document.getElementById('ch3-to-ch4')

if (s4El && canvasHost) {
  // 9 голографических символов за рукой — расставлены по композиции Desktop - экран 4
  const SYMBOLS = [
    {
      id: 'cloud',
      name: 'Облако',
      src: './assets/hand/cloud.svg',
      x: 30,
      y: 22,
      size: 155,
      depth: 0.9,
      rot: -6
    },
    {
      id: 'ornament',
      name: 'Орнамент',
      src: './assets/hand/ornament.svg',
      x: 56,
      y: 34,
      size: 118,
      depth: 0.55,
      rot: 8
    },
    {
      id: 'mountain1',
      name: 'Вершина',
      src: './assets/hand/mountain1.svg',
      x: 69,
      y: 19,
      size: 132,
      depth: 0.7,
      rot: -4
    },
    {
      id: 'mountain2',
      name: 'Хребет',
      src: './assets/hand/mountain2.svg',
      x: 86,
      y: 27,
      size: 190,
      depth: 1.05,
      rot: 3
    },
    {
      id: 'tree',
      name: 'Древо',
      src: './assets/hand/tree.svg',
      x: 86,
      y: 46,
      size: 150,
      depth: 0.85,
      rot: -2
    },
    {
      id: 'butterfly',
      name: 'Бабочка',
      src: './assets/hand/butterfly.svg',
      x: 60,
      y: 71,
      size: 156,
      depth: 1.0,
      rot: 4
    },
    {
      id: 'moon',
      name: 'Полумесяц',
      src: './assets/hand/moon.svg',
      x: 49,
      y: 70,
      size: 96,
      depth: 0.65,
      rot: -10
    },
    {
      id: 'horse',
      name: 'Конь',
      src: './assets/hand/horse.svg',
      x: 14,
      y: 69,
      size: 220,
      depth: 1.15,
      rot: 2
    },
    {
      id: 'leaf',
      name: 'Ветвь',
      src: './assets/hand/leaf.svg',
      x: 9,
      y: 55,
      size: 86,
      depth: 0.75,
      rot: -12
    }
  ]

  const STEP_META = [
    { cta: 'ВО ВРЕМЯ ЧТЕНИЯ', next: 1 },
    { cta: 'НАНЕСТИ И ПЕРЕЙТИ ДАЛЬШЕ', next: 2 },
    { cta: 'ПЕРЕЙТИ В ГЛАВУ 4', next: 'ch4' }
  ]

  const state = {
    active: false,
    step: 0,
    emotion: {
      name: 'голубовато-фиолетовая меланхолия',
      color: '#8fa4ff',
      filter: 'hue-rotate(0deg) saturate(1.08)'
    },
    pickedSymbol: SYMBOLS[5], // Бабочка по умолчанию
    placedCount: 0,
    tattooMode: 'buffer', // 'buffer' | 'erased' | 'anchored'
    othersView: false,
    bufferSec: 180,
    swipeProgress: 0,
    touchFlash: 0,
    mx: 0,
    my: 0,
    px: 0,
    py: 0
  }

  // ===== 1. Построение параллакс-символов =====
  const symNodes = SYMBOLS.map((sym) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'ch3-sym-btn'
    btn.dataset.sym = sym.id
    btn.style.setProperty('--x', `${sym.x}%`)
    btn.style.setProperty('--y', `${sym.y}%`)
    btn.style.setProperty('--size', `${sym.size}px`)
    btn.style.setProperty('--rot', `${sym.rot}deg`)
    btn.innerHTML = `<img src="${sym.src}" alt="${sym.name}" draggable="false" /><span class="ch3-sym-name">${sym.name}</span>`

    btn.addEventListener('click', (e) => {
      e.stopPropagation()
      if (state.step !== 1) return
      selectSymbol(sym)
    })

    parallaxLayer.appendChild(btn)
    return { sym, el: btn }
  })

  function selectSymbol(sym) {
    state.pickedSymbol = sym
    symNodes.forEach(({ sym: s, el }) => {
      el.classList.toggle('is-picked', s.id === sym.id)
    })
    placeHintText.textContent = `Выбран символ «${sym.name}» — кликни по любому месту на 3D-руке, чтобы нанести (или покрути руку)`
    if (window.SFX) window.SFX.play('click', 0.4)

    // Если тату уже размещено на руке — обновляем его узор сразу
    if (lastPlacement) {
      applyTattooAt(
        lastPlacement.mesh,
        lastPlacement.pointWorld,
        lastPlacement.normalWorld,
        sym
      )
    }
  }

  // ===== 2. Синхронизация эмоции из Главы 2 =====
  function syncEmotion() {
    const emo = window.LR && window.LR.emotion
    if (emo && emo.color) {
      state.emotion = {
        name: emo.name.toLowerCase(),
        color: emo.color,
        filter: emo.filter || 'hue-rotate(0deg) saturate(1.08)'
      }
    }
    s4El.style.setProperty('--ch3-emo', state.emotion.color)
    s4El.style.setProperty('--ch3-emo-filter', state.emotion.filter)
    noteBrText.textContent = `Цвет этой эмоции — у нас это ${state.emotion.name} — станет цветом будущего символа.`

    if (rimAccentLight) {
      rimAccentLight.color.set(state.emotion.color)
    }
    if (lastPlacement && state.pickedSymbol) {
      applyTattooAt(
        lastPlacement.mesh,
        lastPlacement.pointWorld,
        lastPlacement.normalWorld,
        state.pickedSymbol
      )
    }
  }

  // ===== 3. Three.js сцена для 3D-руки (right-hand.glb) =====
  let renderer, scene, camera, controls, handPivot, rimAccentLight
  let handMeshes = []
  let tattooMesh = null
  let lastPlacement = null
  const svgCache = new Map()
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()

  function createSkinMicroMaps() {
    const size = 256
    const c = document.createElement('canvas')
    c.width = size
    c.height = size
    const ctx = c.getContext('2d')
    const img = ctx.createImageData(size, size)
    for (let i = 0; i < img.data.length; i += 4) {
      const n = 120 + Math.floor((Math.random() - 0.5) * 44)
      img.data[i] = n
      img.data[i + 1] = n
      img.data[i + 2] = n
      img.data[i + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
    const tex = new THREE.CanvasTexture(c)
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(9, 9)
    return tex
  }

  function initThree() {
    scene = new THREE.Scene()

    camera = new THREE.PerspectiveCamera(
      34,
      Math.max(1, canvasHost.clientWidth) /
        Math.max(1, canvasHost.clientHeight),
      0.05,
      50
    )
    camera.position.set(0, 0.35, 5.1)

    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(
      Math.max(1, canvasHost.clientWidth),
      Math.max(1, canvasHost.clientHeight)
    )
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.08
    renderer.outputColorSpace = THREE.SRGBColorSpace
    canvasHost.appendChild(renderer.domElement)

    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environmentIntensity = 0.42
    pmrem.dispose()

    // Кинематографичное трёхточечное освещение (тёплый ключ + сумеречное заполнение + акцент эмоции)
    const keyLight = new THREE.DirectionalLight('#ffd5b0', 2.65)
    keyLight.position.set(-2.4, 3.2, 3.4)
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight('#7f98d8', 0.95)
    fillLight.position.set(3.2, 1.4, 2.2)
    scene.add(fillLight)

    const warmRim = new THREE.DirectionalLight('#ff9b5c', 1.65)
    warmRim.position.set(-2.8, 1.2, -3.2)
    scene.add(warmRim)

    rimAccentLight = new THREE.PointLight(state.emotion.color, 1.4, 9)
    rimAccentLight.position.set(0.4, 1.5, 1.6)
    scene.add(rimAccentLight)

    const hemi = new THREE.HemisphereLight('#f2dec8', '#1b1614', 0.48)
    scene.add(hemi)

    controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.065
    controls.enablePan = false
    controls.minDistance = 2.6
    controls.maxDistance = 7.4
    controls.rotateSpeed = 0.72

    handPivot = new THREE.Group()
    scene.add(handPivot)

    loadHandModel()
  }

  function loadHandModel() {
    const loader = new GLTFLoader()
    const draco = new DRACOLoader()
    draco.setDecoderPath(
      'https://www.gstatic.com/draco/versioned/decoders/1.5.7/'
    )
    loader.setDRACOLoader(draco)

    const poreTex = createSkinMicroMaps()

    loader.load(
      './assets/hand/right-hand.glb',
      (gltf) => {
        const root = gltf.scene
        handMeshes = []

        root.traverse((obj) => {
          if (!obj.isMesh) return
          handMeshes.push(obj)

          const mats = Array.isArray(obj.material)
            ? obj.material
            : [obj.material]
          const upgraded = mats.map((m) => {
            const name = ((m && m.name) || obj.name || '').toLowerCase()
            const hasTex = Boolean(m && m.map)

            if (hasTex) {
              m.roughness = Math.max(0.36, m.roughness ?? 0.46)
              m.needsUpdate = true
              return m
            }

            const isNail = name.includes('nail') || name.includes('keratin')
            if (isNail) {
              return new THREE.MeshPhysicalMaterial({
                color: new THREE.Color('#dfa99b'),
                roughness: 0.24,
                metalness: 0.0,
                clearcoat: 0.4,
                clearcoatRoughness: 0.18
              })
            }

            return new THREE.MeshPhysicalMaterial({
              color: new THREE.Color('#d29f87'),
              roughness: 0.48,
              metalness: 0.0,
              bumpMap: poreTex,
              bumpScale: 0.0028,
              sheen: 0.28,
              sheenRoughness: 0.65,
              sheenColor: new THREE.Color('#ffd3bc'),
              clearcoat: 0.04,
              clearcoatRoughness: 0.45
            })
          })

          obj.material = Array.isArray(obj.material) ? upgraded : upgraded[0]
        })

        // Автовыравнивание горизонтально (как на макете Desktop - экран 4)
        const box = new THREE.Box3().setFromObject(root)
        const size = box.getSize(new THREE.Vector3())
        const center = box.getCenter(new THREE.Vector3())
        root.position.sub(center)

        const wrapper = new THREE.Group()
        wrapper.add(root)

        // Если длинная ось руки оказалась по Z или Y — разворачиваем её по горизонтали X
        if (size.z > size.x && size.z >= size.y) {
          wrapper.rotation.y = Math.PI / 2
        } else if (size.y > size.x && size.y > size.z) {
          wrapper.rotation.z = Math.PI / 2
        }

        // Лёгкий естественный наклон навстречу камере
        wrapper.rotation.x = 0.28
        wrapper.rotation.z += 0.14

        const maxDim = Math.max(size.x, size.y, size.z) || 1
        const s = 3.55 / maxDim
        wrapper.scale.setScalar(s)

        handPivot.add(wrapper)
        handPivot.updateMatrixWorld(true)

        // Ставим начальное тату на тыльную часть запястья (скрыто на шаге 1, проявится на шаге 2)
        placeDefaultTattoo()
      },
      undefined,
      (err) => {
        console.warn('Не удалось загрузить ./assets/hand/right-hand.glb:', err)
      }
    )
  }

  function placeDefaultTattoo() {
    if (!handMeshes.length) return
    raycaster.setFromCamera(new THREE.Vector2(0.06, 0.02), camera)
    const hits = raycaster.intersectObjects(handMeshes, false)
    if (hits.length) {
      const h = hits[0]
      const nWorld = h.face.normal
        .clone()
        .transformDirection(h.object.matrixWorld)
        .normalize()
      lastPlacement = {
        mesh: h.object,
        pointWorld: h.point.clone(),
        normalWorld: nWorld
      }
      applyTattooAt(h.object, h.point, nWorld, state.pickedSymbol)
    }
  }

  function loadSvgImage(src) {
    if (svgCache.has(src)) return svgCache.get(src)
    const p = new Promise((resolve) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => resolve(null)
      img.src = src
    })
    svgCache.set(src, p)
    return p
  }

  async function buildTattooTexture(src, hexColor) {
    const img = await loadSvgImage(src)
    const size = 512
    const c = document.createElement('canvas')
    c.width = size
    c.height = size
    const ctx = c.getContext('2d')

    if (!img) return null

    // Рисуем и перекрашиваем символ в голографический градиент выбранной эмоции
    const tmp = document.createElement('canvas')
    tmp.width = size
    tmp.height = size
    const tctx = tmp.getContext('2d')

    const nw = img.naturalWidth || 512
    const nh = img.naturalHeight || 512
    const pad = 76
    const maxS = size - pad * 2
    const scale = Math.min(maxS / nw, maxS / nh)
    const dw = nw * scale
    const dh = nh * scale

    tctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh)
    tctx.globalCompositeOperation = 'source-in'
    const grad = tctx.createLinearGradient(pad, pad, size - pad, size - pad)
    grad.addColorStop(0, hexColor)
    grad.addColorStop(0.52, '#fff8ec')
    grad.addColorStop(1, hexColor)
    tctx.fillStyle = grad
    tctx.fillRect(0, 0, size, size)

    // Мягкий голографический ореол + чёткое свечение поверх
    ctx.save()
    ctx.shadowColor = hexColor
    ctx.shadowBlur = 28
    ctx.globalAlpha = 0.85
    ctx.drawImage(tmp, 0, 0)
    ctx.shadowBlur = 10
    ctx.globalAlpha = 0.96
    ctx.drawImage(tmp, 0, 0)
    ctx.restore()

    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.needsUpdate = true
    return tex
  }

  function clearTattooMesh() {
    if (!tattooMesh) return
    if (tattooMesh.parent) tattooMesh.parent.remove(tattooMesh)
    if (tattooMesh.geometry) tattooMesh.geometry.dispose()
    if (tattooMesh.material) {
      if (tattooMesh.material.map) tattooMesh.material.map.dispose()
      tattooMesh.material.dispose()
    }
    tattooMesh = null
  }

  async function applyTattooAt(targetMesh, pointWorld, normalWorld, sym) {
    const tex = await buildTattooTexture(sym.src, state.emotion.color)
    if (!tex || !handPivot) return

    clearTattooMesh()
    handPivot.updateMatrixWorld(true)
    targetMesh.updateMatrixWorld(true)

    const dummy = new THREE.Object3D()
    dummy.position.copy(pointWorld)
    dummy.lookAt(pointWorld.clone().add(normalWorld))
    const size = new THREE.Vector3(0.56, 0.56, 0.56)

    let geo = null
    try {
      const projected = new DecalGeometry(
        targetMesh,
        pointWorld,
        dummy.rotation,
        size
      )
      if (
        projected.attributes.position &&
        projected.attributes.position.count > 0
      ) {
        const invPivot = handPivot.matrixWorld.clone().invert()
        projected.applyMatrix4(invPivot)
        geo = projected
      } else {
        projected.dispose()
      }
    } catch (_) {
      geo = null
    }

    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      side: THREE.DoubleSide
    })

    if (geo) {
      tattooMesh = new THREE.Mesh(geo, mat)
      handPivot.add(tattooMesh)
    } else {
      // Резервная проекция на тонкие участки пальцев
      const fallbackGeo = new THREE.PlaneGeometry(0.36, 0.36)
      tattooMesh = new THREE.Mesh(fallbackGeo, mat)
      const invPivot = handPivot.matrixWorld.clone().invert()
      const localPos = pointWorld
        .clone()
        .addScaledVector(normalWorld, 0.015)
        .applyMatrix4(invPivot)
      const localLook = pointWorld
        .clone()
        .addScaledVector(normalWorld, 0.2)
        .applyMatrix4(invPivot)
      tattooMesh.position.copy(localPos)
      tattooMesh.lookAt(localLook)
      handPivot.add(tattooMesh)
    }

    tattooMesh.renderOrder = 8
    updateTattooVisibility()
  }

  function updateTattooVisibility() {
    if (!tattooMesh) return
    if (state.step === 0) {
      tattooMesh.visible = false
      return
    }
    tattooMesh.visible = true
  }

  // ===== 4. Клик по 3D-руке для нанесения тату (не мешает вращению) =====
  let downPos = null
  canvasHost.addEventListener('pointerdown', (e) => {
    downPos = { x: e.clientX, y: e.clientY }
  })

  canvasHost.addEventListener('pointerup', (e) => {
    if (!downPos || state.step !== 1 || !handMeshes.length) return
    const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y)
    downPos = null
    if (dist > 6) return // Пользователь вращал руку, не ставим тату

    const rect = renderer.domElement.getBoundingClientRect()
    ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(ndc, camera)

    const hits = raycaster.intersectObjects(handMeshes, false)
    if (!hits.length) return

    const h = hits[0]
    const nWorld = h.face.normal
      .clone()
      .transformDirection(h.object.matrixWorld)
      .normalize()
    lastPlacement = {
      mesh: h.object,
      pointWorld: h.point.clone(),
      normalWorld: nWorld
    }
    state.placedCount++
    state.tattooMode = 'buffer'
    state.swipeProgress = 0
    if (swipeFillEl) swipeFillEl.style.width = '0%'

    applyTattooAt(h.object, h.point, nWorld, state.pickedSymbol)
    placeHintText.textContent = `Символ «${state.pickedSymbol.name}» нанесён на руку — можешь покрутить кисть, выбрать другое место или перейти к шагу 3`
    if (window.SFX) window.SFX.play('scan', 0.45)
  })

  // ===== 5. Одиночное аккуратное голографическое касание (Шаг 3) =====
  const sCtx = swipeCanvas ? swipeCanvas.getContext('2d') : null
  let activePointerId = null
  let lastSwipePt = null
  let trailPoints = []
  let pulseRings = []

  function resizeSwipeCanvas() {
    if (!swipeCanvas || !panelTouchEl) return
    const r = panelTouchEl.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    swipeCanvas.width = Math.max(1, Math.floor(r.width * dpr))
    swipeCanvas.height = Math.max(1, Math.floor(r.height * dpr))
    if (sCtx) sCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  function setTattooMode(mode) {
    state.tattooMode = mode
    if (mode === 'buffer') {
      state.swipeProgress = 0
      state.bufferSec = 180
      swipeFillEl.style.width = '0%'
      swipeCaptionEl.textContent =
        'проведи пальцем поперёк закладки, чтобы стереть след'
      keepBtn.hidden = false
      restoreBtn.hidden = true
    } else if (mode === 'erased') {
      swipeFillEl.style.width = '100%'
      swipeCaptionEl.textContent =
        'заряд снят — голографический след стёрт с кожи'
      keepBtn.hidden = true
      restoreBtn.hidden = false
      bufferTimerEl.textContent = 'След стёрт'
    } else if (mode === 'anchored') {
      swipeFillEl.style.width = '0%'
      state.touchFlash = 1
      swipeCaptionEl.textContent =
        'след закреплён — коснись закладки, чтобы проявить тату'
      keepBtn.hidden = true
      restoreBtn.hidden = false
      bufferTimerEl.textContent = 'Закреплено в биометрии'
    }
  }

  if (panelTouchEl) {
    panelTouchEl.addEventListener('pointerdown', (e) => {
      if (state.step !== 2 || activePointerId !== null) return
      e.preventDefault()
      activePointerId = e.pointerId
      try {
        panelTouchEl.setPointerCapture(e.pointerId)
      } catch (_) {}
      resizeSwipeCanvas()

      const r = panelTouchEl.getBoundingClientRect()
      const x = e.clientX - r.left
      const y = e.clientY - r.top
      lastSwipePt = { x, y }
      trailPoints = [{ x, y, life: 1 }]

      if (state.tattooMode === 'anchored') {
        state.touchFlash = 1
        pulseRings = [{ x, y, r: 8, alpha: 0.95 }] // Строго одно касание-волна
        if (window.SFX) window.SFX.play('click', 0.5)
      }
    })

    panelTouchEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activePointerId || !lastSwipePt) return
      const r = panelTouchEl.getBoundingClientRect()
      const x = Math.max(0, Math.min(r.width, e.clientX - r.left))
      const y = Math.max(0, Math.min(r.height, e.clientY - r.top))
      const dx = x - lastSwipePt.x
      const dy = y - lastSwipePt.y
      const stepDist = Math.hypot(dx, dy)
      if (stepDist < 2) return

      lastSwipePt = { x, y }
      trailPoints.push({ x, y, life: 1 })
      if (trailPoints.length > 20) trailPoints.shift()

      if (state.tattooMode === 'buffer') {
        state.swipeProgress = Math.min(
          1,
          state.swipeProgress + stepDist / (r.width * 1.35)
        )
        swipeFillEl.style.width = `${Math.round(state.swipeProgress * 100)}%`
        if (state.swipeProgress >= 1) {
          setTattooMode('erased')
          if (window.SFX) window.SFX.play('hover', 0.6, 0.72)
        }
      }
    })

    const endTouch = (e) => {
      if (e.pointerId !== activePointerId) return
      activePointerId = null
      lastSwipePt = null
    }
    panelTouchEl.addEventListener('pointerup', endTouch)
    panelTouchEl.addEventListener('pointercancel', endTouch)
  }

  function renderTouchTrail(dt) {
    if (!sCtx || !swipeCanvas) return
    const w = swipeCanvas.clientWidth
    const h = swipeCanvas.clientHeight
    sCtx.clearRect(0, 0, w, h)

    // Угасание точек единственной плавной ленты касания
    for (let i = trailPoints.length - 1; i >= 0; i--) {
      trailPoints[i].life -= dt * 2.4
      if (trailPoints[i].life <= 0) trailPoints.splice(i, 1)
    }

    if (trailPoints.length >= 2) {
      sCtx.save()
      sCtx.lineCap = 'round'
      sCtx.lineJoin = 'round'

      // Внешнее мягкое свечение (одна непрерывная кривая)
      sCtx.beginPath()
      sCtx.moveTo(trailPoints[0].x, trailPoints[0].y)
      for (let i = 1; i < trailPoints.length - 1; i++) {
        const mx = (trailPoints[i].x + trailPoints[i + 1].x) * 0.5
        const my = (trailPoints[i].y + trailPoints[i + 1].y) * 0.5
        sCtx.quadraticCurveTo(trailPoints[i].x, trailPoints[i].y, mx, my)
      }
      const last = trailPoints[trailPoints.length - 1]
      sCtx.lineTo(last.x, last.y)

      const tailAlpha = Math.max(0, last.life)
      sCtx.strokeStyle = state.emotion.color
      sCtx.globalAlpha = tailAlpha * 0.55
      sCtx.shadowColor = state.emotion.color
      sCtx.shadowBlur = 16
      sCtx.lineWidth = 10
      sCtx.stroke()

      // Тонкое жемчужное ядро касания
      sCtx.strokeStyle = '#fff9ee'
      sCtx.globalAlpha = tailAlpha * 0.92
      sCtx.shadowBlur = 6
      sCtx.lineWidth = 2.4
      sCtx.stroke()
      sCtx.restore()
    }

    // Одиночный круговой отклик при касании закреплённой закладки
    for (let i = pulseRings.length - 1; i >= 0; i--) {
      const ring = pulseRings[i]
      ring.r += dt * 115
      ring.alpha -= dt * 1.45
      if (ring.alpha <= 0) {
        pulseRings.splice(i, 1)
        continue
      }
      sCtx.save()
      sCtx.beginPath()
      sCtx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2)
      sCtx.strokeStyle = state.emotion.color
      sCtx.globalAlpha = ring.alpha * 0.8
      sCtx.lineWidth = 2
      sCtx.shadowColor = state.emotion.color
      sCtx.shadowBlur = 12
      sCtx.stroke()
      sCtx.restore()
    }
  }

  // ===== 6. Переключение шагов Главы 3 =====
  function setStep(idx) {
    state.step = Math.max(0, Math.min(2, idx))
    s4El.dataset.step = String(state.step)
    nextStepLabel.textContent = STEP_META[state.step].cta

    stepBtns.forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.ch3Step) === state.step)
    })

    if (ritualEl) {
      ritualEl.setAttribute('aria-hidden', String(state.step !== 2))
    }

    if (state.step === 1) {
      selectSymbol(state.pickedSymbol)
      if (!lastPlacement) placeDefaultTattoo()
    }
    if (state.step === 2) {
      if (!lastPlacement) placeDefaultTattoo()
      resizeSwipeCanvas()
    }
    updateTattooVisibility()
    if (window.SFX) window.SFX.play('hover', 0.35)
  }

  nextStepBtn.addEventListener('click', () => {
    const nxt = STEP_META[state.step].next
    if (nxt === 'ch4') {
      if (window.LR && window.LR.navigateTo) window.LR.navigateTo(4)
    } else {
      setStep(nxt)
    }
  })

  stepBtns.forEach((b) => {
    b.addEventListener('click', () => setStep(Number(b.dataset.ch3Step)))
  })

  viewToggleBtn.addEventListener('click', () => {
    state.othersView = !state.othersView
    viewToggleBtn.classList.toggle('is-on', state.othersView)
    viewToggleBtn.textContent = state.othersView
      ? 'мой взгляд'
      : 'взгляд других'
  })

  keepBtn.addEventListener('click', () => {
    setTattooMode('anchored')
    if (window.SFX) window.SFX.play('click', 0.65)
  })

  restoreBtn.addEventListener('click', () => {
    setTattooMode('buffer')
    if (window.SFX) window.SFX.play('scan', 0.45)
  })

  toCh4Btn.addEventListener('click', () => {
    if (window.LR && window.LR.navigateTo) window.LR.navigateTo(4)
  })

  // ===== 7. Параллакс мыши и главный цикл анимации =====
  window.addEventListener('pointermove', (e) => {
    if (!state.active) return
    state.mx = (e.clientX / window.innerWidth - 0.5) * 2
    state.my = (e.clientY / window.innerHeight - 0.5) * 2
  })

  function handleResize() {
    if (!renderer || !camera) return
    const w = Math.max(1, canvasHost.clientWidth)
    const h = Math.max(1, canvasHost.clientHeight)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
    if (state.step === 2) resizeSwipeCanvas()
  }
  window.addEventListener('resize', handleResize)

  let lastTime = performance.now()
  let elapsed = 0

  function animate(now) {
    requestAnimationFrame(animate)
    const dt = Math.min((now - lastTime) / 1000, 0.05)
    lastTime = now
    if (!state.active || !renderer) return

    elapsed += dt

    // Параллакс фоновых голографических татуировок
    state.px += (state.mx - state.px) * Math.min(1, dt * 4.5)
    state.py += (state.my - state.py) * Math.min(1, dt * 4.5)
    symNodes.forEach(({ sym, el }, i) => {
      const ox = -state.px * sym.depth * 26 + Math.sin(elapsed * 0.55 + i) * 6
      const oy =
        -state.py * sym.depth * 18 + Math.cos(elapsed * 0.45 + i * 1.3) * 5
      el.style.setProperty('--px', `${ox.toFixed(1)}px`)
      el.style.setProperty('--py', `${oy.toFixed(1)}px`)
    })

    // Лёгкое дыхание 3D-руки
    if (handPivot) {
      handPivot.position.y = Math.sin(elapsed * 0.9) * 0.035
    }

    // Обратный отсчёт 3-минутного буфера и прозрачность татуировки
    if (state.step === 2 && state.tattooMode === 'buffer') {
      state.bufferSec = Math.max(0, state.bufferSec - dt)
      const mm = String(Math.floor(state.bufferSec / 60)).padStart(2, '0')
      const ss = String(Math.floor(state.bufferSec % 60)).padStart(2, '0')
      bufferTimerEl.textContent = `Буфер закрепления · ${mm}:${ss}`
      if (state.bufferSec <= 0) setTattooMode('anchored')
    }

    if (state.touchFlash > 0) {
      state.touchFlash = Math.max(0, state.touchFlash - dt * 0.24)
    }

    if (tattooMesh && tattooMesh.material) {
      let targetOp = 0
      if (state.step > 0 && !state.othersView) {
        if (state.tattooMode === 'buffer') {
          const pulse = 0.86 + Math.sin(elapsed * 2.6) * 0.1
          targetOp = pulse * (1 - state.swipeProgress * 0.95)
        } else if (state.tattooMode === 'anchored') {
          targetOp = 0.16 + state.touchFlash * 0.82
        } else {
          targetOp = 0
        }
      }
      tattooMesh.material.opacity +=
        (targetOp - tattooMesh.material.opacity) * Math.min(1, dt * 8)
    }

    if (state.step === 2) {
      renderTouchTrail(dt)
    }

    controls.update()
    renderer.render(scene, camera)
  }

  initThree()
  requestAnimationFrame(animate)

  // Хук для app.js
  window.CH3 = {
    setActive(on) {
      if (state.active === on) return
      state.active = on
      s4El.classList.toggle('is-active', on)
      if (on) {
        syncEmotion()
        handleResize()
        if (state.step === 2) resizeSwipeCanvas()
      }
    }
  }
}
