import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

const s4El = document.getElementById('s4')
const canvasHost = document.getElementById('ch3-hand-canvas')
const parallaxLayer = document.getElementById('ch3-parallax')
const floatPanelEl = document.getElementById('ch3-float-panel')
const noteBrText = document.getElementById('ch3-note-br-text')
const placeHintText = document.getElementById('ch3-place-hint-text')

const nextStepBtn = document.getElementById('ch3-next-step')
const nextStepLabel = document.getElementById('ch3-next-label')
const stepBtns = [...document.querySelectorAll('.ch3-step-btn')]

const ritualEl = document.getElementById('ch3-ritual')
const bufferTimerEl = document.getElementById('ch3-buffer-timer')
const viewToggleBtn = document.getElementById('ch3-view-toggle')
const lensToggleBtn = document.getElementById('ch3-lens-toggle')
const panelTouchEl = document.getElementById('ch3-panel-touch')
const swipeCanvas = document.getElementById('ch3-swipe-canvas')
const swipeFillEl = document.getElementById('ch3-swipe-fill')
const swipeCaptionEl = document.getElementById('ch3-swipe-caption')
const keepBtn = document.getElementById('ch3-keep-btn')
const restoreBtn = document.getElementById('ch3-restore-btn')

if (s4El && canvasHost) {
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
    pickedSymbol: SYMBOLS[5], // Бабочка
    tattooMode: 'buffer',
    othersView: false,
    lensInspect: false,
    bufferSec: 180,
    swipeProgress: 0,
    touchFlash: 0,
    hasPointer: false,
    pointerX: window.innerWidth * 0.5,
    pointerY: window.innerHeight * 0.48,
    lensX: window.innerWidth * 0.5,
    lensY: window.innerHeight * 0.48,
    lensTilt: 0,
    lensActiveBlend: 1,
    mx: 0,
    my: 0,
    px: 0,
    py: 0,
    isDraggingHand: false,
    overRitual: false
  }

  // Добавляем короткий статус на нижнюю грань стекла-закладки
  let lensTagEl = document.getElementById('ch3-lens-tag')
  if (floatPanelEl) {
    floatPanelEl.style.left = '0px'
    floatPanelEl.style.top = '0px'
    if (!lensTagEl) {
      lensTagEl = document.createElement('span')
      lensTagEl.id = 'ch3-lens-tag'
      lensTagEl.className = 'ch3-lens-tag'
      lensTagEl.textContent = 'наведи на руку'
      floatPanelEl.appendChild(lensTagEl)
    }
  }

  // ===== 1. Параллакс-символы на фоне =====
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
    window.LR = window.LR || {}
    window.LR.tattoo = { id: sym.id, name: sym.name, src: sym.src }
    state.pickedSymbol = sym
    symNodes.forEach(({ sym: s, el }) => {
      el.classList.toggle('is-picked', s.id === sym.id)
    })
    placeHintText.textContent = `Символ «${sym.name}» — кликни по любой части руки, чтобы нанести`
    if (window.SFX) window.SFX.play('click', 0.4)

    if (lastPlacement) {
      applyTattooFromPlacement(lastPlacement, sym)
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
    noteBrText.textContent = `Наведи стекло закладки на руку — сквозь грань проявится скрытый след эмоции (${state.emotion.name}).`

    if (cursorGlowLight) cursorGlowLight.color.set(state.emotion.color)
    if (tattooUniforms) tattooUniforms.uColor.value.set(state.emotion.color)

    if (lastPlacement && state.pickedSymbol) {
      applyTattooFromPlacement(lastPlacement, state.pickedSymbol)
    }
  }

  // ===== 3. Высококонтрастный естественный шейдер голографического тату =====
  const TATTOO_VERT = /* glsl */ `
    varying vec2 vUv;
    varying vec3 vWorldNormal;
    varying vec3 vViewDir;

    void main() {
      vUv = uv;
      // Микроподъём на 0.2 мм вдоль нормали полностью исключает проваливание декали в кожу
      vec3 lifted = position + normalize(normal) * 0.0028;
      vec4 worldPos = modelMatrix * vec4(lifted, 1.0);
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      vViewDir = normalize(cameraPosition - worldPos.xyz);
      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `

  const TATTOO_FRAG = /* glsl */ `
    uniform sampler2D uMap;
    uniform vec3 uColor;
    uniform float uOpacity;
    uniform float uLensActive;
    uniform vec2 uLensCenter;
    uniform vec2 uLensHalfSize;
    uniform float uLensAngle;
    uniform float uLensRadius;
    uniform float uTime;

    varying vec2 vUv;
    varying vec3 vWorldNormal;
    varying vec3 vViewDir;

    float sdRoundBox(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + vec2(r);
      return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
    }

    void main() {
      if (uOpacity <= 0.002) discard;

      // Берём чистую детализированную маску рисунка без искусственного размытого пятна
      float ink = texture2D(uMap, vUv).r;
      if (ink < 0.015) discard;

      // Совпадение с точным контуром panelEmotion.svg в координатах экрана
      vec2 rel = gl_FragCoord.xy - uLensCenter;
      float ca = cos(uLensAngle);
      float sa = sin(uLensAngle);
      vec2 p = vec2(rel.x * ca + rel.y * sa, -rel.x * sa + rel.y * ca);

      float sdf = sdRoundBox(p, uLensHalfSize, uLensRadius);
      float feather = max(10.0, uLensHalfSize.y * 0.14);
      float insideMask = 1.0 - smoothstep(-feather * 0.4, feather, sdf);

      vec3 N = normalize(vWorldNormal);
      vec3 V = normalize(vViewDir);
      vec3 keyDir = normalize(vec3(-0.35, 0.72, 0.65));
      float diffuse = clamp(dot(N, keyDir) * 0.36 + 0.68, 0.52, 1.04);
      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.2);

      // Естественный чернильный оттенок эмоции + тонкий голографический перламутр на штрихах
      float shimmer = 0.5 + 0.5 * sin(vUv.x * 11.0 - vUv.y * 8.0 + uTime * 2.0);
      vec3 pigment = mix(uColor * 0.48, vec3(0.11, 0.08, 0.16), 0.34);
      vec3 holoHighlight = mix(uColor, vec3(1.0, 0.96, 0.90), 0.52 + 0.20 * shimmer);

      float detail = smoothstep(0.02, 0.94, ink);
      float rimScan = exp(-pow(sdf / max(8.0, feather * 0.5), 2.0)) * uLensActive;

      vec3 col = mix(pigment, holoHighlight, 0.18 + 0.32 * fresnel + 0.24 * pow(detail, 2.2)) * diffuse;
      col += holoHighlight * (rimScan * 0.55 * detail);

      // Вне закладки на шаге 1 — еле уловимый шёпот; внутри стекла — чёткий рисунок
      float reveal = mix(1.0, mix(0.03, 1.0, insideMask), uLensActive);
      float alpha = detail * 0.88 * uOpacity * reveal;

      if (alpha < 0.008) discard;
      gl_FragColor = vec4(col, alpha);
    }
  `

  // ===== 4. Мягкая, спокойная бархатистая текстура кожи (без «жирного» блеска и пересвета) =====
  function createSkinTextures() {
    const size = 512
    const heights = new Float32Array(size * size)
    let seed = 1337
    const rand = () => {
      seed = (seed * 16807) % 2147483647
      return (seed - 1) / 2147483646
    }

    const coarse = new Float32Array(32 * 32)
    for (let i = 0; i < coarse.length; i++) coarse[i] = rand()

    const sampleCoarse = (x, y) => {
      const gx = (x / size) * 32
      const gy = (y / size) * 32
      const x0 = Math.floor(gx) & 31
      const y0 = Math.floor(gy) & 31
      const x1 = (x0 + 1) & 31
      const y1 = (y0 + 1) & 31
      const fx = gx - Math.floor(gx)
      const fy = gy - Math.floor(gy)
      const a = coarse[y0 * 32 + x0]
      const b = coarse[y0 * 32 + x1]
      const c = coarse[y1 * 32 + x0]
      const d = coarse[y1 * 32 + x1]
      return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy
    }

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = y * size + x
        const cVal = sampleCoarse(x, y)
        const pore = (rand() - 0.5) * 0.22
        heights[idx] = cVal * 0.72 + pore * 0.28
      }
    }

    const nCanvas = document.createElement('canvas')
    nCanvas.width = size
    nCanvas.height = size
    const nCtx = nCanvas.getContext('2d')
    const nImg = nCtx.createImageData(size, size)

    const aCanvas = document.createElement('canvas')
    aCanvas.width = size
    aCanvas.height = size
    const aCtx = aCanvas.getContext('2d')
    const aImg = aCtx.createImageData(size, size)

    const hAt = (x, y) =>
      heights[((y + size) % size) * size + ((x + size) % size)]

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const p = (y * size + x) * 4
        // Очень мягкий микрорельеф, чтобы кожа не «рябила» на бликах
        const dx = (hAt(x + 1, y) - hAt(x - 1, y)) * 0.55
        const dy = (hAt(x, y + 1) - hAt(x, y - 1)) * 0.55
        const inv = 1 / Math.hypot(dx, dy, 1)

        nImg.data[p] = Math.round((-dx * inv * 0.5 + 0.5) * 255)
        nImg.data[p + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255)
        nImg.data[p + 2] = Math.round((inv * 0.5 + 0.5) * 255)
        nImg.data[p + 3] = 255

        const cVal = sampleCoarse(x, y)
        aImg.data[p] = Math.round(212 + (cVal - 0.5) * 10)
        aImg.data[p + 1] = Math.round(166 + (cVal - 0.5) * 8)
        aImg.data[p + 2] = Math.round(145 + (cVal - 0.5) * 7)
        aImg.data[p + 3] = 255
      }
    }

    nCtx.putImageData(nImg, 0, 0)
    aCtx.putImageData(aImg, 0, 0)

    const prep = (c, repeat, srgb = false) => {
      const tex = new THREE.CanvasTexture(c)
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping
      tex.repeat.set(repeat, repeat)
      if (srgb) tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 4
      return tex
    }

    return {
      normalMap: prep(nCanvas, 6, false),
      albedoMap: prep(aCanvas, 2, true)
    }
  }

  // ===== 5. Three.js сцена 3D-руки (ровный мягкий студийный свет) =====
  let renderer, scene, camera, controls, handPivot, cursorGlowLight
  let handMeshes = []
  let tattooMesh = null
  let tattooUniforms = null
  let lastPlacement = null
  const svgCache = new Map()
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const tmpWorldPt = new THREE.Vector3()
  const tmpProjPt = new THREE.Vector3()

  function initThree() {
    scene = new THREE.Scene()

    camera = new THREE.PerspectiveCamera(
      34,
      Math.max(1, canvasHost.clientWidth) /
        Math.max(1, canvasHost.clientHeight),
      0.05,
      50
    )
    camera.position.set(0, 0.28, getHandCamZ())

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
    renderer.toneMappingExposure = 1.0
    renderer.outputColorSpace = THREE.SRGBColorSpace
    canvasHost.appendChild(renderer.domElement)

    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.06).texture
    scene.environmentIntensity = 0.24
    pmrem.dispose()

    // Спокойный мягкий рисующий свет — объём без жёсткого белого пересвета
    const keyLight = new THREE.DirectionalLight('#ffe6d2', 1.55)
    keyLight.position.set(-1.6, 3.0, 3.4)
    scene.add(keyLight)

    // Мягкое заполнение теней
    const fillLight = new THREE.DirectionalLight('#b9c6e8', 0.65)
    fillLight.position.set(2.8, 0.6, 2.6)
    scene.add(fillLight)

    // Деликатный тёплый контровой свет по силуэту пальцев
    const warmRim = new THREE.DirectionalLight('#ffab73', 0.92)
    warmRim.position.set(-2.4, 1.2, -3.0)
    scene.add(warmRim)

    // Лёгкий цветной отблеск от закладки (не перебивает татуировку)
    cursorGlowLight = new THREE.PointLight(state.emotion.color, 0.55, 3.8, 2.0)
    cursorGlowLight.position.set(0, 0.2, 1.55)
    scene.add(cursorGlowLight)

    const hemi = new THREE.HemisphereLight('#f0dcc8', '#221c18', 0.62)
    scene.add(hemi)

    controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.065
    controls.enablePan = false
    controls.minDistance = 2.6
    controls.maxDistance = 18
    controls.rotateSpeed = 0.72

    function getHandCamZ() {
      const aspect = camera
        ? camera.aspect
        : window.innerWidth / Math.max(1, window.innerHeight)
      return aspect < 1.05
        ? 5.15 * Math.min(2.65, 1.16 / Math.max(0.42, aspect))
        : 5.15
    }

    controls.addEventListener('start', () => {
      state.isDraggingHand = true
      s4El.classList.add('is-orbiting')
    })
    controls.addEventListener('end', () => {
      state.isDraggingHand = false
      s4El.classList.remove('is-orbiting')
    })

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

    const skinMaps = createSkinTextures()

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
              m.normalMap = m.normalMap || skinMaps.normalMap
              m.normalScale = new THREE.Vector2(0.06, 0.06)
              m.roughness = Math.max(0.74, m.roughness ?? 0.78)
              m.metalness = 0.0
              m.needsUpdate = true
              return m
            }

            const isNail = name.includes('nail') || name.includes('keratin')
            if (isNail) {
              return new THREE.MeshPhysicalMaterial({
                color: new THREE.Color('#d8ada0'),
                roughness: 0.36,
                metalness: 0.0,
                clearcoat: 0.25,
                clearcoatRoughness: 0.24
              })
            }

            // Матовая бархатистая кожа: никакого жирного блеска, татуировка читается идеально
            return new THREE.MeshPhysicalMaterial({
              map: skinMaps.albedoMap,
              normalMap: skinMaps.normalMap,
              normalScale: new THREE.Vector2(0.07, 0.07),
              roughness: 0.82,
              metalness: 0.0,
              sheen: 0.22,
              sheenRoughness: 0.78,
              sheenColor: new THREE.Color('#ffd9c4'),
              clearcoat: 0.0
            })
          })

          obj.material = Array.isArray(obj.material) ? upgraded : upgraded[0]
        })

        const box = new THREE.Box3().setFromObject(root)
        const size = box.getSize(new THREE.Vector3())
        const center = box.getCenter(new THREE.Vector3())
        root.position.sub(center)

        const wrapper = new THREE.Group()
        wrapper.add(root)

        if (size.z > size.x && size.z >= size.y) {
          wrapper.rotation.y = Math.PI / 2
        } else if (size.y > size.x && size.y > size.z) {
          wrapper.rotation.z = Math.PI / 2
        }

        wrapper.rotation.x = 0.28
        wrapper.rotation.z += 0.14

        const maxDim = Math.max(size.x, size.y, size.z) || 1
        const s = 3.55 / maxDim
        wrapper.scale.setScalar(s)

        handPivot.add(wrapper)
        handPivot.updateMatrixWorld(true)

        placeDefaultTattoo()
      },
      undefined,
      (err) => {
        console.warn('Не удалось загрузить ./assets/hand/right-hand.glb:', err)
      }
    )
  }

  function placeDefaultTattoo() {
    if (!handMeshes.length || !camera) return
    camera.updateMatrixWorld(true)
    handPivot.updateMatrixWorld(true)

    // Ставим стартовое тату ровно на тыльную сторону запястья/предплечья
    const probes = [
      new THREE.Vector2(0.05, 0.03),
      new THREE.Vector2(0.0, 0.02),
      new THREE.Vector2(-0.08, 0.02)
    ]
    for (const pt of probes) {
      raycaster.setFromCamera(pt, camera)
      const hits = raycaster.intersectObjects(handMeshes, false)
      if (hits.length) {
        const h = hits[0]
        lastPlacement = {
          mesh: h.object,
          localPoint: h.object.worldToLocal(h.point.clone()),
          localNormal: h.face.normal.clone().normalize()
        }
        applyTattooFromPlacement(lastPlacement, state.pickedSymbol)
        break
      }
    }
  }

  // Нативная векторная растеризация SVG в 1024×1024 с сохранением пропорций
  function loadCrispSvgImage(src) {
    if (svgCache.has(src)) return svgCache.get(src)
    const p = (async () => {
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
          return `<svg${nextAttrs} width="1024" height="1024" preserveAspectRatio="xMidYMid meet">`
        })
        const blob = new Blob([text], { type: 'image/svg+xml;charset=utf-8' })
        const url = URL.createObjectURL(blob)
        return await new Promise((resolve) => {
          const img = new Image()
          img.onload = () => {
            URL.revokeObjectURL(url)
            resolve(img)
          }
          img.onerror = () => {
            URL.revokeObjectURL(url)
            resolve(null)
          }
          img.src = url
        })
      } catch (_) {
        return await new Promise((resolve) => {
          const img = new Image()
          img.onload = () => resolve(img)
          img.onerror = () => resolve(null)
          img.src = src
        })
      }
    })()
    svgCache.set(src, p)
    return p
  }

  // Строим двухканальную маску высокого разрешения (R = чёткий усиленный силуэт, G = мягкий ореол)
  async function buildTattooTexture(src) {
    const img = await loadCrispSvgImage(src)
    if (!img) return null

    const size = 1024
    const c = document.createElement('canvas')
    c.width = size
    c.height = size
    const ctx = c.getContext('2d', { willReadFrequently: true })
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'

    const nw = img.naturalWidth || 1024
    const nh = img.naturalHeight || 1024
    const pad = 128
    const maxS = size - pad * 2
    const sc = Math.min(maxS / nw, maxS / nh)
    const dw = nw * sc
    const dh = nh * sc
    ctx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh)

    const imgData = ctx.getImageData(0, 0, size, size)
    const d = imgData.data
    const total = size * size

    // Определяем, светлый ли рисунок в SVG (как butterfly/tree/horse) или тёмный
    let lumSum = 0
    let lumCnt = 0
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 90) {
        lumSum += (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255
        lumCnt++
      }
    }
    const isLightArt = lumCnt === 0 || lumSum / lumCnt > 0.35

    // Вычисляем чистую интенсивность штриха (яркость × прозрачность) и строим гистограмму
    const raw = new Float32Array(total)
    const hist = new Uint32Array(256)
    let nonZero = 0

    for (let p = 0, i = 0; p < total; p++, i += 4) {
      const a = d[i + 3] / 255
      if (a <= 0.01) continue
      const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255
      const sig = isLightArt ? a * (0.15 + 0.85 * lum) : a
      raw[p] = sig
      const bin = Math.min(255, Math.floor(sig * 255))
      if (bin > 2) {
        hist[bin]++
        nonZero++
      }
    }

    if (nonZero < 16) return null

    // Берём 99-й перцентиль как пик штриха и мягко отрезаем слабый фоновый ореол SVG
    let acc = 0
    let hiBin = 255
    const target99 = nonZero * 0.99
    for (let b = 3; b < 256; b++) {
      acc += hist[b]
      if (acc >= target99) {
        hiBin = b
        break
      }
    }
    const hi = Math.max(0.18, hiBin / 255)
    const floor = 0.28 // Отсекает полупрозрачный glow вокруг SVG, оставляя сам рисунок чётким

    const outImg = ctx.createImageData(size, size)
    const o = outImg.data
    const borderMargin = size * 0.075

    for (let y = 0; y < size; y++) {
      const ey = Math.min(y, size - 1 - y) / borderMargin
      const fadeY = ey >= 1 ? 1 : ey * ey * (3 - 2 * ey)
      for (let x = 0; x < size; x++) {
        const p = y * size + x
        const n = Math.min(1, raw[p] / hi)
        let v = 0
        if (n > floor) {
          const t = (n - floor) / (1 - floor)
          const ex = Math.min(x, size - 1 - x) / borderMargin
          const fadeX = ex >= 1 ? 1 : ex * ex * (3 - 2 * ex)
          v = Math.pow(t, 0.95) * fadeX * fadeY
        }
        const byte = Math.round(Math.min(1, v) * 255)
        const idx = p * 4
        o[idx] = byte
        o[idx + 1] = byte
        o[idx + 2] = byte
        o[idx + 3] = 255
      }
    }
    ctx.putImageData(outImg, 0, 0)

    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.NoColorSpace
    tex.generateMipmaps = true
    tex.minFilter = THREE.LinearMipmapLinearFilter
    tex.magFilter = THREE.LinearFilter
    if (renderer) tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
    tex.needsUpdate = true
    return tex
  }

  function clearTattooMesh() {
    if (!tattooMesh) return
    if (tattooMesh.parent) tattooMesh.parent.remove(tattooMesh)
    if (tattooMesh.geometry) tattooMesh.geometry.dispose()
    if (tattooMesh.material) {
      if (tattooUniforms && tattooUniforms.uMap.value) {
        tattooUniforms.uMap.value.dispose()
      }
      tattooMesh.material.dispose()
    }
    tattooMesh = null
    tattooUniforms = null
  }

  async function applyTattooFromPlacement(placement, sym) {
    const tex = await buildTattooTexture(sym.src)
    if (!tex || !handPivot || !placement || !placement.mesh) return

    clearTattooMesh()
    handPivot.updateMatrixWorld(true)
    placement.mesh.updateMatrixWorld(true)

    const pointWorld = placement.localPoint
      .clone()
      .applyMatrix4(placement.mesh.matrixWorld)
    const normalWorld = placement.localNormal
      .clone()
      .transformDirection(placement.mesh.matrixWorld)
      .normalize()

    const dummy = new THREE.Object3D()
    dummy.position.copy(pointWorld)
    dummy.lookAt(pointWorld.clone().add(normalWorld))
    const size = new THREE.Vector3(0.54, 0.54, 0.28)

    let geo = null
    try {
      const projected = new DecalGeometry(
        placement.mesh,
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

    tattooUniforms = {
      uMap: { value: tex },
      uColor: { value: new THREE.Color(state.emotion.color) },
      uOpacity: { value: 1.0 },
      uLensActive: { value: state.lensActiveBlend },
      uLensCenter: { value: new THREE.Vector2(0, 0) },
      uLensHalfSize: { value: new THREE.Vector2(120, 60) },
      uLensAngle: { value: (4.5 * Math.PI) / 180 },
      uLensRadius: { value: 16 },
      uTime: { value: 0 }
    }

    const mat = new THREE.ShaderMaterial({
      uniforms: tattooUniforms,
      vertexShader: TATTOO_VERT,
      fragmentShader: TATTOO_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      polygonOffset: true,
      polygonOffsetFactor: -8,
      polygonOffsetUnits: -4,
      side: THREE.FrontSide
    })

    if (geo) {
      tattooMesh = new THREE.Mesh(geo, mat)
      handPivot.add(tattooMesh)
    } else {
      const fallbackGeo = new THREE.PlaneGeometry(0.42, 0.42)
      tattooMesh = new THREE.Mesh(fallbackGeo, mat)
      const invPivot = handPivot.matrixWorld.clone().invert()
      const localPos = pointWorld
        .clone()
        .addScaledVector(normalWorld, 0.014)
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
    tattooMesh.visible = true
  }

  // ===== 6. Клик по 3D-руке для нанесения тату (шаг 2) =====
  let downPos = null
  canvasHost.addEventListener('pointerdown', (e) => {
    downPos = { x: e.clientX, y: e.clientY }
  })

  canvasHost.addEventListener('pointerup', (e) => {
    if (!downPos || state.step !== 1 || !handMeshes.length) return
    const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y)
    downPos = null
    if (dist > 6) return

    const rect = renderer.domElement.getBoundingClientRect()
    ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(ndc, camera)

    const hits = raycaster.intersectObjects(handMeshes, false)
    if (!hits.length) return

    const h = hits[0]
    lastPlacement = {
      mesh: h.object,
      localPoint: h.object.worldToLocal(h.point.clone()),
      localNormal: h.face.normal.clone().normalize()
    }
    state.tattooMode = 'buffer'
    state.swipeProgress = 0
    if (swipeFillEl) swipeFillEl.style.width = '0%'

    applyTattooFromPlacement(lastPlacement, state.pickedSymbol)
    placeHintText.textContent = `«${state.pickedSymbol.name}» на коже — покрути руку или перейди к шагу 3`
    if (window.SFX) window.SFX.play('scan', 0.45)
  })

  // ===== 7. Одиночное голографическое касание (шаг 3) =====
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
      swipeCaptionEl.textContent = 'проведи по закладке, чтобы стереть след'
      keepBtn.hidden = false
      restoreBtn.hidden = true
    } else if (mode === 'erased') {
      swipeFillEl.style.width = '100%'
      swipeCaptionEl.textContent = 'заряд снят — след стёрт с кожи'
      keepBtn.hidden = true
      restoreBtn.hidden = false
      bufferTimerEl.textContent = 'стёрт'
    } else if (mode === 'anchored') {
      swipeFillEl.style.width = '0%'
      state.touchFlash = 1
      swipeCaptionEl.textContent =
        'след закреплён — коснись закладки, чтобы проявить'
      keepBtn.hidden = true
      restoreBtn.hidden = false
      bufferTimerEl.textContent = 'закреплён'
    }
    syncLensOpenClass()
  }

  if (ritualEl) {
    ritualEl.addEventListener('pointerenter', () => {
      state.overRitual = true
    })
    ritualEl.addEventListener('pointerleave', () => {
      state.overRitual = false
    })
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
        pulseRings = [{ x, y, r: 8, alpha: 0.95 }]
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
          state.swipeProgress + stepDist / (r.width * 1.25)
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

    for (let i = trailPoints.length - 1; i >= 0; i--) {
      trailPoints[i].life -= dt * 2.5
      if (trailPoints[i].life <= 0) trailPoints.splice(i, 1)
    }

    if (trailPoints.length >= 2) {
      sCtx.save()
      sCtx.lineCap = 'round'
      sCtx.lineJoin = 'round'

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
      sCtx.shadowBlur = 14
      sCtx.lineWidth = 9
      sCtx.stroke()

      sCtx.strokeStyle = '#fff9ee'
      sCtx.globalAlpha = tailAlpha * 0.92
      sCtx.shadowBlur = 5
      sCtx.lineWidth = 2.2
      sCtx.stroke()
      sCtx.restore()
    }

    for (let i = pulseRings.length - 1; i >= 0; i--) {
      const ring = pulseRings[i]
      ring.r += dt * 110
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
      sCtx.lineWidth = 1.8
      sCtx.shadowColor = state.emotion.color
      sCtx.shadowBlur = 10
      sCtx.stroke()
      sCtx.restore()
    }
  }

  // ===== 8. Состояние окна проявления и шаги =====
  function isLensWindowEnabled() {
    if (state.step === 0) return true
    if (
      state.step === 2 &&
      state.lensInspect &&
      !state.othersView &&
      state.tattooMode !== 'erased'
    ) {
      return !state.overRitual
    }
    return false
  }

  function syncLensOpenClass() {
    s4El.classList.toggle('is-lens-open', isLensWindowEnabled())
  }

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
    syncLensOpenClass()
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
    syncLensOpenClass()
  })

  if (lensToggleBtn) {
    lensToggleBtn.addEventListener('click', () => {
      state.lensInspect = !state.lensInspect
      lensToggleBtn.classList.toggle('is-on', state.lensInspect)
      if (state.lensInspect && state.othersView) {
        state.othersView = false
        viewToggleBtn.classList.remove('is-on')
        viewToggleBtn.textContent = 'взгляд других'
      }
      syncLensOpenClass()
      if (window.SFX) window.SFX.play('click', 0.4)
    })
  }

  keepBtn.addEventListener('click', () => {
    setTattooMode('anchored')
    if (window.SFX) window.SFX.play('click', 0.65)
  })

  restoreBtn.addEventListener('click', () => {
    setTattooMode('buffer')
    if (window.SFX) window.SFX.play('scan', 0.45)
  })

  // ===== 9. Курсор и главный цикл =====
  window.addEventListener('pointermove', (e) => {
    if (!state.active) return
    const firstMove = !state.hasPointer
    state.hasPointer = true
    state.pointerX = e.clientX
    state.pointerY = e.clientY
    if (firstMove) {
      state.lensX = e.clientX
      state.lensY = e.clientY
    }
    state.mx = (e.clientX / window.innerWidth - 0.5) * 2
    state.my = (e.clientY / window.innerHeight - 0.5) * 2
    if (state.step === 0) s4El.classList.add('is-sweeping')
  })
  window.addEventListener('pointerdown', (e) => {
    if (!state.active || e.pointerType !== 'touch' || state.step !== 0) return
    state.hasPointer = true
    state.pointerX = e.clientX
    state.pointerY = e.clientY
    s4El.classList.add('is-sweeping')
  })

  document.addEventListener('pointerleave', () => {
    state.hasPointer = false
    state.mx = 0
    state.my = 0
    s4El.classList.remove('is-sweeping')
  })

  function handleResize() {
    if (!renderer || !camera) return
    const w = Math.max(1, canvasHost.clientWidth)
    const h = Math.max(1, canvasHost.clientHeight)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
    if (!state.isDraggingHand) {
      camera.position.z =
        camera.aspect < 1.05
          ? 5.15 * Math.min(2.65, 1.16 / Math.max(0.42, camera.aspect))
          : 5.15
    }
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
    syncLensOpenClass()

    const followSpeed = state.isDraggingHand ? 1.8 : 4.8
    state.px += (state.mx - state.px) * Math.min(1, dt * followSpeed)
    state.py += (state.my - state.py) * Math.min(1, dt * followSpeed)
    const proximity = Math.max(0, 1 - Math.hypot(state.px, state.py) * 0.92)

    symNodes.forEach(({ sym, el }, i) => {
      const ox = -state.px * sym.depth * 26 + Math.sin(elapsed * 0.55 + i) * 6
      const oy =
        -state.py * sym.depth * 18 + Math.cos(elapsed * 0.45 + i * 1.3) * 5
      el.style.setProperty('--px', `${ox.toFixed(1)}px`)
      el.style.setProperty('--py', `${oy.toFixed(1)}px`)
    })

    const stepOffsetY = state.step === 2 ? 0.34 : 0.0

    if (handPivot) {
      const react = state.isDraggingHand ? 0.25 : 1.0
      const targetRotY = state.px * 0.2 * react
      const targetRotX = -state.py * 0.12 * react
      const targetRotZ =
        -state.px * 0.05 * react + Math.sin(elapsed * 0.72) * 0.014
      const targetPosX = state.px * 0.1 * react
      const targetPosY =
        stepOffsetY - state.py * 0.07 * react + Math.sin(elapsed * 0.9) * 0.024
      const targetPosZ = proximity * 0.18 * react

      const k = Math.min(1, dt * 5.0)
      handPivot.rotation.y += (targetRotY - handPivot.rotation.y) * k
      handPivot.rotation.x += (targetRotX - handPivot.rotation.x) * k
      handPivot.rotation.z += (targetRotZ - handPivot.rotation.z) * k
      handPivot.position.x += (targetPosX - handPivot.position.x) * k
      handPivot.position.y += (targetPosY - handPivot.position.y) * k
      handPivot.position.z += (targetPosZ - handPivot.position.z) * k
    }

    if (cursorGlowLight) {
      const lx = state.px * 2.1
      const ly = stepOffsetY - state.py * 1.2 + 0.15
      const lz = 1.65
      cursorGlowLight.position.lerp(
        new THREE.Vector3(lx, ly, lz),
        Math.min(1, dt * 8)
      )
      cursorGlowLight.intensity = 0.42 + proximity * 0.35
    }

    // Движение стекла-закладки строго за курсором
    const lensEnabled = isLensWindowEnabled()
    state.lensActiveBlend +=
      ((lensEnabled ? 1 : 0) - state.lensActiveBlend) * Math.min(1, dt * 7)

    const canvasRect = renderer.domElement.getBoundingClientRect()
    // По умолчанию до первого движения мыши стекло держится прямо над татуировкой, сразу показывая эффект
    let restX = canvasRect.left + canvasRect.width * 0.52
    let restY = canvasRect.top + canvasRect.height * 0.48

    let tattooScreenX = restX
    let tattooScreenY = restY
    if (lastPlacement && lastPlacement.mesh) {
      lastPlacement.mesh.updateMatrixWorld(true)
      tmpWorldPt
        .copy(lastPlacement.localPoint)
        .applyMatrix4(lastPlacement.mesh.matrixWorld)
      tmpProjPt.copy(tmpWorldPt).project(camera)
      tattooScreenX =
        canvasRect.left + (tmpProjPt.x * 0.5 + 0.5) * canvasRect.width
      tattooScreenY =
        canvasRect.top + (-tmpProjPt.y * 0.5 + 0.5) * canvasRect.height
      restX = tattooScreenX
      restY = tattooScreenY + Math.sin(elapsed * 1.1) * 4
    }

    if (floatPanelEl) {
      const tx = state.hasPointer && lensEnabled ? state.pointerX : restX
      const ty = state.hasPointer && lensEnabled ? state.pointerY : restY

      const prevLX = state.lensX
      const lk = Math.min(1, dt * 16)
      state.lensX += (tx - state.lensX) * lk
      state.lensY += (ty - state.lensY) * lk

      const velX = (state.lensX - prevLX) / Math.max(dt, 0.008)
      const targetTilt = Math.max(-5, Math.min(5, velX * 0.004))
      state.lensTilt += (targetTilt - state.lensTilt) * Math.min(1, dt * 9)

      floatPanelEl.style.transform = `translate3d(${state.lensX.toFixed(1)}px, ${state.lensY.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${state.lensTilt.toFixed(2)}deg)`

      // Подсвечиваем рамку стекла и меняем подпись, когда закладка накрывает татуировку
      const pw = floatPanelEl.offsetWidth || 260
      const ph = floatPanelEl.offsetHeight || 130
      const isOverTattoo =
        lensEnabled &&
        Math.abs(state.lensX - tattooScreenX) < pw * 0.52 &&
        Math.abs(state.lensY - tattooScreenY) < ph * 0.62
      floatPanelEl.classList.toggle('is-found', isOverTattoo)
      if (lensTagEl) {
        lensTagEl.textContent = isOverTattoo
          ? 'след проявлен'
          : 'наведи на руку'
      }
    }

    if (state.step === 2 && state.tattooMode === 'buffer') {
      state.bufferSec = Math.max(0, state.bufferSec - dt)
      const mm = String(Math.floor(state.bufferSec / 60)).padStart(2, '0')
      const ss = String(Math.floor(state.bufferSec % 60)).padStart(2, '0')
      bufferTimerEl.textContent = `${mm}:${ss}`
      if (state.bufferSec <= 0) setTattooMode('anchored')
    }

    if (state.touchFlash > 0) {
      state.touchFlash = Math.max(0, state.touchFlash - dt * 0.24)
    }

    if (tattooUniforms && floatPanelEl) {
      let targetOp = 0
      if (state.step === 0) {
        targetOp = 1.0
      } else if (state.step === 1) {
        targetOp = 1.0
      } else if (!state.othersView) {
        if (state.tattooMode === 'buffer') {
          const pulse = 0.94 + Math.sin(elapsed * 2.2) * 0.05
          targetOp = pulse * (1 - state.swipeProgress * 0.96)
        } else if (state.tattooMode === 'anchored') {
          targetOp = state.lensInspect ? 1.0 : 0.16 + state.touchFlash * 0.84
        } else {
          targetOp = 0
        }
      }

      tattooUniforms.uOpacity.value +=
        (targetOp - tattooUniforms.uOpacity.value) * Math.min(1, dt * 8)
      tattooUniforms.uLensActive.value = state.lensActiveBlend
      tattooUniforms.uTime.value = elapsed

      const dpr = renderer.getPixelRatio()
      const pw = floatPanelEl.offsetWidth || 260
      const ph = floatPanelEl.offsetHeight || 130

      tattooUniforms.uLensCenter.value.set(
        (state.lensX - canvasRect.left) * dpr,
        (canvasRect.bottom - state.lensY) * dpr
      )
      tattooUniforms.uLensHalfSize.value.set(pw * 0.46 * dpr, ph * 0.42 * dpr)
      tattooUniforms.uLensRadius.value = ph * 0.14 * dpr
      tattooUniforms.uLensAngle.value = ((5 - state.lensTilt) * Math.PI) / 180
    }

    if (state.step === 2) {
      renderTouchTrail(dt)
    }

    controls.update()
    renderer.render(scene, camera)
  }

  initThree()
  syncLensOpenClass()
  requestAnimationFrame(animate)

  window.CH3 = {
    setActive(on) {
      if (state.active === on) return
      state.active = on
      s4El.classList.toggle('is-active', on)
      if (on) {
        syncEmotion()
        handleResize()
        syncLensOpenClass()
        if (state.step === 2) resizeSwipeCanvas()
      }
    }
  }
}
