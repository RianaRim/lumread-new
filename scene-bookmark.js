import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

const PLATE_WIDTH = 4.2
const PLATE_HEIGHT = 1.95
const PLATE_THICKNESS = 0.12
const PLATE_RADIUS = 0.24

const SLIDER_X = 1.93
const SLIDER_MIN_Y = -0.34
const SLIDER_MAX_Y = 0.5
const ZOOM_MIN = 1.0
const ZOOM_MAX = 2.5

const DEFAULT_NOTE_HTML =
  'Замедляет время и увеличивает строки под стеклом'

const HOTSPOT_ZONES = [
  {
    id: '01',
    title: 'Два хода времени',
    description: 'Пока ты читаешь, минута снаружи длится десять',
    localPoint: new THREE.Vector3(-1.84, 0.62, 0.064),
    camOffset: new THREE.Vector3(-0.38, 0.52, 3.45),
    lookOffset: new THREE.Vector3(-0.35, 0.24, 0.0)
  },
  {
    id: '02',
    title: 'Линза',
    description: 'Ползунок справа увеличивает строки до двух с половиной раз',
    localPoint: new THREE.Vector3(-1.84, -0.42, 0.064),
    camOffset: new THREE.Vector3(-0.18, -0.14, 3.55),
    lookOffset: new THREE.Vector3(-0.12, -0.18, 0.0)
  },
  {
    id: '03',
    title: 'Грань',
    description: 'Потом она окрасится в цвет того, что ты почувствуешь',
    localPoint: new THREE.Vector3(1.94, 0.8, 0.02),
    camOffset: new THREE.Vector3(2.35, 0.46, 3.15),
    lookOffset: new THREE.Vector3(1.25, 0.1, 0.0)
  },
  {
    id: '04',
    title: 'Отпечаток',
    description: 'Удержи палец справа внизу, и закладка узнает тебя',
    localPoint: new THREE.Vector3(1.58, -0.58, 0.064),
    camOffset: new THREE.Vector3(1.65, -0.45, 3.25),
    lookOffset: new THREE.Vector3(1.05, -0.35, 0.0)
  }
]

const DEFAULT_CAM_POS = new THREE.Vector3(0.34, 0.16, 5.8)
function getCamDistanceScale() {
  const aspect = camera
    ? camera.aspect
    : window.innerWidth / Math.max(1, window.innerHeight)
  return aspect < 1.05 ? Math.min(2.95, 1.24 / Math.max(0.42, aspect)) : 1.0
}

function getResponsiveDefaultCamPos() {
  const sc = getCamDistanceScale()
  return new THREE.Vector3(
    DEFAULT_CAM_POS.x * (sc > 1 ? 0.45 : 1),
    DEFAULT_CAM_POS.y,
    DEFAULT_CAM_POS.z * sc
  )
}
const DEFAULT_CAM_TARGET = new THREE.Vector3(0, 0, 0)

// Листок под закладкой: текст на нём короткий, одну строку подчёркивает маркер
const SLIP_W = 2.3
const SLIP_H = 2.78
const SLIP_PX = { w: 1024, h: 1238, x: 104, top: 214, step: 98 }
const SLIP_LINES = [
  'Чай ещё тёплый. За окном',
  'стоит тот же свет, и дождь',
  'висит над крышей, не решаясь',
  'упасть. Минута в книге',
  'длиннее минуты снаружи:',
  'ты уже в чужой осени,',
  'а стрелка на кухонных часах',
  'не сдвинулась с места.'
]
const SLIP_MARKED = 4
const slipLineY = (n) => (0.5 - (SLIP_PX.top + n * SLIP_PX.step - 18) / SLIP_PX.h) * SLIP_H
// Сначала подчёркнутая строка выглядывает из-под стекла, потом листок задвигают под линзу
const SLIP_BELOW = new THREE.Vector3(-0.3, -1.3 - slipLineY(SLIP_MARKED), -0.42)
const PAGE_ACTIVE_POS = new THREE.Vector3(-0.3, -0.24 - slipLineY(SLIP_MARKED), -0.42)
const MARKER_COLOR = '#f6e64b'

const state = {
  realTimeSec: 14 * 3600 + 59 * 60 + 12.61,
  bookTimeSec: 24.45,
  simulatingReading: true,
  dilationBlend: 1.0,
  magnification: 1.55,
  isDraggingSlider: false,
  pageCurrentPos: SLIP_BELOW.clone(),
  pageGoalPos: SLIP_BELOW.clone(),
  isDraggingPage: false,
  isDraggingMarker: false,
  introTime: -1,
  samples: 1.0,
  maxSamples: 128,
  activeZoneIndex: -1,
  cameraAnimating: false,
  camGoalPos: DEFAULT_CAM_POS.clone(),
  camGoalTarget: DEFAULT_CAM_TARGET.clone()
}

let scene, camera, renderer, controls
let plateRootGroup,
  plateBodyMesh,
  surfaceGrainSheenMesh,
  edgeBevelMesh,
  innerLayerMesh
let sliderKnobMesh, sliderActiveFillMesh, sliderHitBoxMesh
let pageFragmentMesh
let displayCanvas, displayCtx, displayTexture

const lensUniforms = {
  uMagnification: { value: state.magnification },
  uPageMap: { value: null },
  uPageInvMatrix: { value: new THREE.Matrix4() },
  uLensCenterWorld: { value: new THREE.Vector3(-0.12, -0.26, 0.0) },
  uPageHasMap: { value: 0.0 },
  uPageSize: { value: new THREE.Vector2(SLIP_W, SLIP_H) }
}

const edgeUniforms = {
  uTime: { value: 0 },
  uDilation: { value: 1 }
}

const raycaster = new THREE.Raycaster()
const pointerNDC = new THREE.Vector2()
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0.2)
const sliderPlane = new THREE.Plane()
const sliderPlaneNormal = new THREE.Vector3()
const sliderPlanePoint = new THREE.Vector3()
const dragOffset = new THREE.Vector3()
const dragIntersectPoint = new THREE.Vector3()

let hotspotButtons = []
let noiseTileCanvases = []
const clock = new THREE.Clock()
let noteFadeTimer = 0
let lastGrainFrame = -1
let lastDisplayDraw = -1

// DOM
const s2El = document.getElementById('s2')
const container = document.getElementById('canvas-container')
const grainCanvas = document.getElementById('cycles-grain-canvas')
const grainCtx = grainCanvas ? grainCanvas.getContext('2d') : null
const hotspotsLayer = document.getElementById('hotspots-layer')
const zoneNoteEl =
  document.getElementById('s2-info') || document.getElementById('zone-note')
const zoneNoteTitle =
  (zoneNoteEl && zoneNoteEl.querySelector('.info-kicker')) ||
  document.getElementById('zone-note-title')
const zoneNoteText =
  (zoneNoteEl && zoneNoteEl.querySelector('.info-body')) ||
  document.getElementById('zone-note-text')
const zoneNextBtn = zoneNoteEl ? zoneNoteEl.querySelector('.info-next') : null
const resetCamBtn = document.getElementById('reset-cam-btn')
const zoneDockButtons = Array.from(document.querySelectorAll('[data-zone]'))
const scanEl = document.getElementById('scan')
const scanLocal = new THREE.Vector3(1.631, -0.411, 0.012)

function init() {
  if (!container) return

  window.LR = window.LR || {
    p: 1,
    m: 1,
    s2: 1,
    q: 0,
    scan: 0,
    lens: { cx: 960, cy: 540, w: 560, tilt: -4.7 }
  }

  const w = container.clientWidth || window.innerWidth
  const h = container.clientHeight || window.innerHeight

  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 100)
  camera.position.copy(DEFAULT_CAM_POS)

  renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  })
  renderer.setSize(w, h)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.transmissionResolutionScale = 0.75
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06
  renderer.outputColorSpace = THREE.SRGBColorSpace
  container.appendChild(renderer.domElement)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.065
  controls.rotateSpeed = 0.82
  controls.enableZoom = false
  controls.enablePan = false
  controls.minDistance = 1.45
  controls.maxDistance = 20
  controls.target.copy(DEFAULT_CAM_TARGET)
  renderer.domElement.style.touchAction = 'pan-y'

  controls.addEventListener('start', () => {
    state.cameraAnimating = false
    state.samples = 1.0
  })

  setupLights()
  createPlate()
  createSlider()
  createBookPage()
  createMarker()
  loadPainting()
  setupInteractions()
  setupHotspotPins()
  setupFineGrainBuffers()
  setupUIEvents()
  setMagnification(state.magnification)
  onWindowResize()

  window.addEventListener('resize', onWindowResize)
  window.LR.ready = true

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => updateInternalDisplayCanvas(0.1, 1.0, 0))
  }

  updateInternalDisplayCanvas(0.1, 1.0, 0)
  try {
    renderer.compile(scene, camera)
    renderer.render(scene, camera)
  } catch (e) {
    console.warn(e)
  }
  animate()
}

function setupLights() {
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04)
  scene.environment = envRT.texture
  scene.environmentIntensity = 0.85
  pmrem.dispose()

  const keyLight = new THREE.DirectionalLight(0xfff6e5, 2.0)
  keyLight.position.set(-4.5, 5.2, 4.8)
  scene.add(keyLight)

  const rimLight = new THREE.DirectionalLight(0xdbeafe, 1.65)
  rimLight.position.set(5.2, -2.4, -3.6)
  scene.add(rimLight)

  const fillLight = new THREE.PointLight(0xf3d9a4, 1.35, 16)
  fillLight.position.set(2.4, -3.2, 3.4)
  scene.add(fillLight)
}

function createPlate() {
  plateRootGroup = new THREE.Group()
  scene.add(plateRootGroup)

  const shape = createRoundedRectShape(PLATE_WIDTH, PLATE_HEIGHT, PLATE_RADIUS)
  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: PLATE_THICKNESS,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.022,
    bevelSegments: 5,
    curveSegments: 28,
    steps: 1
  })
  extrudeGeo.center()

  const { flatFacesGeo, bevelPerimeterGeo } = splitBevelAndFlatFaces(extrudeGeo)
  const grainMaps = createMicroGrainTextures()

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbf8f1,
    transparent: true,
    opacity: 1.0,
    transmission: 0.96,
    ior: 1.52,
    thickness: 0.36,
    roughness: 0.1,
    roughnessMap: grainMaps.roughnessMap,
    bumpMap: grainMaps.bumpMap,
    bumpScale: 0.0007,
    metalness: 0.0,
    reflectivity: 0.65,
    clearcoat: 0.35,
    clearcoatRoughness: 0.12,
    attenuationColor: new THREE.Color(0xfaf4e6),
    attenuationDistance: 3.6,
    depthWrite: false
  })
  injectOpticalLensShader(bodyMat)

  plateBodyMesh = new THREE.Mesh(flatFacesGeo, bodyMat)
  plateBodyMesh.renderOrder = 3
  plateRootGroup.add(plateBodyMesh)

  const sheenMat = new THREE.MeshStandardMaterial({
    color: 0xfff8ea,
    roughness: 0.28,
    roughnessMap: grainMaps.roughnessMap,
    bumpMap: grainMaps.bumpMap,
    bumpScale: 0.001,
    metalness: 0.06,
    transparent: true,
    opacity: 0.02,
    depthWrite: false
  })
  surfaceGrainSheenMesh = new THREE.Mesh(flatFacesGeo, sheenMat)
  surfaceGrainSheenMesh.scale.set(1.001, 1.001, 1.008)
  surfaceGrainSheenMesh.renderOrder = 4
  plateRootGroup.add(surfaceGrainSheenMesh)

  const edgeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8d0a0,
    metalness: 0.42,
    roughness: 0.2,
    roughnessMap: grainMaps.roughnessMap,
    bumpMap: grainMaps.bumpMap,
    bumpScale: 0.0012,
    iridescence: 1.0,
    iridescenceIOR: 1.45,
    iridescenceThicknessRange: [160, 620],
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false
  })
  injectEdgeHolographicShader(edgeMat)

  edgeBevelMesh = new THREE.Mesh(bevelPerimeterGeo, edgeMat)
  edgeBevelMesh.renderOrder = 5
  plateRootGroup.add(edgeBevelMesh)

  displayCanvas = document.createElement('canvas')
  displayCanvas.width = 2048
  displayCanvas.height = 951
  displayCtx = displayCanvas.getContext('2d')

  displayTexture = new THREE.CanvasTexture(displayCanvas)
  displayTexture.colorSpace = THREE.SRGBColorSpace
  displayTexture.generateMipmaps = false
  displayTexture.minFilter = THREE.LinearFilter
  displayTexture.magFilter = THREE.LinearFilter
  displayTexture.anisotropy = renderer.capabilities.getMaxAnisotropy()

  const innerGeo = new THREE.PlaneGeometry(
    PLATE_WIDTH - 0.04,
    PLATE_HEIGHT - 0.04
  )
  const innerMat = new THREE.MeshBasicMaterial({
    map: displayTexture,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false
  })

  innerLayerMesh = new THREE.Mesh(innerGeo, innerMat)
  innerLayerMesh.position.z = 0.004
  innerLayerMesh.renderOrder = 4
  plateRootGroup.add(innerLayerMesh)
}

function createSlider() {
  const group = new THREE.Group()
  group.position.set(SLIDER_X, 0, PLATE_THICKNESS * 0.5 + 0.024)
  plateRootGroup.add(group)

  const railH = SLIDER_MAX_Y - SLIDER_MIN_Y
  const railMid = (SLIDER_MIN_Y + SLIDER_MAX_Y) * 0.5

  const track = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, railH + 0.04, 0.012),
    new THREE.MeshStandardMaterial({
      color: 0x3b3122,
      metalness: 0.65,
      roughness: 0.35,
      transparent: true,
      opacity: 0.85
    })
  )
  track.position.set(0, railMid, 0)
  track.renderOrder = 6
  group.add(track)

  sliderActiveFillMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 1.0, 0.014),
    new THREE.MeshStandardMaterial({
      color: 0xf0d59b,
      emissive: 0x6b5022,
      emissiveIntensity: 0.45,
      metalness: 0.78,
      roughness: 0.24
    })
  )
  sliderActiveFillMesh.renderOrder = 7
  group.add(sliderActiveFillMesh)

  const knobGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.026, 28)
  knobGeo.rotateX(Math.PI / 2)
  sliderKnobMesh = new THREE.Mesh(
    knobGeo,
    new THREE.MeshStandardMaterial({
      color: 0xf4dfb3,
      emissive: 0x3b2c12,
      emissiveIntensity: 0.3,
      metalness: 0.88,
      roughness: 0.18
    })
  )
  sliderKnobMesh.position.set(0, SLIDER_MIN_Y, 0.008)
  sliderKnobMesh.renderOrder = 8
  group.add(sliderKnobMesh)

  sliderHitBoxMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, railH + 0.22, 0.14),
    new THREE.MeshBasicMaterial({ visible: false })
  )
  sliderHitBoxMesh.position.set(0, railMid, 0.01)
  group.add(sliderHitBoxMesh)
}

function setMagnification(rawZoom) {
  const clamped = THREE.MathUtils.clamp(rawZoom, ZOOM_MIN, ZOOM_MAX)
  state.magnification = clamped
  const t = (clamped - ZOOM_MIN) / (ZOOM_MAX - ZOOM_MIN)
  lensUniforms.uMagnification.value = clamped

  if (plateBodyMesh && plateBodyMesh.material) {
    plateBodyMesh.material.thickness = THREE.MathUtils.lerp(0.36, 1.55, t)
  }
  const knobY = THREE.MathUtils.lerp(SLIDER_MIN_Y, SLIDER_MAX_Y, t)
  if (sliderKnobMesh) sliderKnobMesh.position.y = knobY
  if (sliderActiveFillMesh) {
    const fillH = Math.max(0.01, knobY - SLIDER_MIN_Y)
    sliderActiveFillMesh.scale.y = fillH
    sliderActiveFillMesh.position.set(0, SLIDER_MIN_Y + fillH * 0.5, 0.002)
  }
}

// ===== Картина за закладкой. Она лежит внутри сцены, поэтому стекло её по-настоящему преломляет =====
function loadPainting() {
  const small = window.innerWidth <= 860
  new THREE.TextureLoader().load(`./assets/paint/mist${small ? '-m' : ''}.webp`, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace
    scene.background = tex
    fitPainting()
  })
}

// То же, что background-size: cover у слоя #sky, чтобы картина не дёрнулась при смене
function fitPainting() {
  const tex = scene && scene.background
  if (!tex || !tex.image) return
  const box = camera.aspect, img = tex.image.width / tex.image.height
  const rx = Math.min(1, box / img), ry = Math.min(1, img / box)
  tex.repeat.set(rx, ry)
  tex.offset.set((1 - rx) / 2, (1 - ry) / 2)
}

// ===== Листок бумаги под закладкой =====
let slipBase, slipCanvas, slipTex
const slipStrokes = []

function drawSlipPaper() {
  const { w, h, x, top, step } = SLIP_PX
  const ctx = slipBase.getContext('2d')
  ctx.clearRect(0, 0, w, h)

  // Верх обрезан, низ оторван от руки
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
  ctx.beginPath()
  ctx.moveTo(14, 16)
  ctx.lineTo(w - 16, 10)
  ctx.lineTo(w - 12, h - 70)
  for (let i = 0; i <= 64; i++) {
    const t = i / 64
    ctx.lineTo(w - 12 - (w - 26) * t, h - 58 + Math.sin(t * 9) * 16 + (rnd() - 0.5) * 17)
  }
  ctx.closePath()
  ctx.fillStyle = '#fbf9f2'
  ctx.fill()
  ctx.save()
  ctx.clip()
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(120, 124, 110, 0.035)' : 'rgba(255, 255, 255, 0.25)'
    ctx.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 7, 1.4)
  }
  ctx.fillStyle = '#22292c'
  ctx.font = '400 62px "Monch Antiqua", Georgia, serif'
  SLIP_LINES.forEach((line, i) => ctx.fillText(line, x, top + i * step))
  ctx.restore()
}

function drawSlip() {
  const ctx = slipCanvas.getContext('2d')
  ctx.clearRect(0, 0, slipCanvas.width, slipCanvas.height)
  ctx.drawImage(slipBase, 0, 0)
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.strokeStyle = MARKER_COLOR
  ctx.lineWidth = 66
  ctx.lineJoin = 'round'
  slipStrokes.forEach((pts) => {
    ctx.beginPath()
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
    ctx.stroke()
  })
  ctx.restore()
  slipTex.needsUpdate = true
}

function createBookPage() {
  slipBase = document.createElement('canvas')
  slipCanvas = document.createElement('canvas')
  slipBase.width = slipCanvas.width = SLIP_PX.w
  slipBase.height = slipCanvas.height = SLIP_PX.h
  slipTex = new THREE.CanvasTexture(slipCanvas)
  slipTex.colorSpace = THREE.SRGBColorSpace
  slipTex.generateMipmaps = false
  slipTex.minFilter = slipTex.magFilter = THREE.LinearFilter
  slipTex.anisotropy = renderer.capabilities.getMaxAnisotropy()
  drawSlipPaper()
  drawSlip()
  if (document.fonts) {
    document.fonts.load('62px "Monch Antiqua"', SLIP_LINES[0]).then(() => { drawSlipPaper(); drawSlip() }).catch(() => {})
  }

  pageFragmentMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(SLIP_W, SLIP_H),
    new THREE.MeshBasicMaterial({ map: slipTex, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false })
  )
  pageFragmentMesh.position.copy(state.pageCurrentPos)
  pageFragmentMesh.rotation.z = -0.045
  pageFragmentMesh.renderOrder = 1

  // Мягкая тень листка на картине
  const c = document.createElement('canvas')
  c.width = 128; c.height = 152
  const sctx = c.getContext('2d')
  sctx.fillStyle = '#fff'
  sctx.fillRect(0, 0, 128, 152)
  sctx.filter = 'blur(9px)'
  sctx.fillStyle = '#a3b0a8'
  sctx.fillRect(22, 24, 84, 104)
  const shadowTex = new THREE.CanvasTexture(c)
  shadowTex.colorSpace = THREE.SRGBColorSpace
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(SLIP_W * 1.5, SLIP_H * 1.42),
    // Умножение в непрозрачной очереди: тень ложится на картину раньше стекла
    new THREE.MeshBasicMaterial({ map: shadowTex, blending: THREE.MultiplyBlending, depthWrite: false, toneMapped: false })
  )
  shadow.position.set(0.09, -0.12, -0.05)
  pageFragmentMesh.add(shadow)
  scene.add(pageFragmentMesh)

  lensUniforms.uPageMap.value = slipTex
  lensUniforms.uPageHasMap.value = 1.0
}

// ===== Маркер: настоящий предмет, его можно взять и провести по листку =====
let markerGroup, markerHit, markerStroke = null
const markerTip = new THREE.Vector3()
const markerDir = new THREE.Vector3(1, 0, 0)
const markerGoalTip = new THREE.Vector3()
const markerGoalDir = new THREE.Vector3(1, 0, 0)
const MARKER_WRITE_DIR = new THREE.Vector3(0.74, -0.42, 0.52).normalize()
const UP = new THREE.Vector3(0, 1, 0)

function createMarker() {
  markerGroup = new THREE.Group()
  const plastic = new THREE.MeshPhysicalMaterial({ color: 0xeccb00, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25, toneMapped: false })
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf6f5ef, roughness: 0.4, clearcoat: 0.4 })
  const felt = new THREE.MeshStandardMaterial({ color: 0xe0bd00, roughness: 0.95 })
  const part = (geo, mat, y) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.y = y
    markerGroup.add(m)
    return m
  }
  // Скошенный фетровый кончик, конус, корпус, белый хвостик
  part(new THREE.CylinderGeometry(0.034, 0.02, 0.1, 4, 1), felt, 0.05).scale.z = 0.55
  part(new THREE.CylinderGeometry(0.088, 0.042, 0.13, 32), white, 0.16)
  part(new THREE.CylinderGeometry(0.1, 0.1, 0.86, 40), plastic, 0.655)
  part(new THREE.CylinderGeometry(0.094, 0.1, 0.2, 40), white, 1.185)
  part(new THREE.SphereGeometry(0.094, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), white, 1.285).scale.y = 0.35
  markerHit = part(new THREE.CylinderGeometry(0.2, 0.2, 1.5, 8), new THREE.MeshBasicMaterial({ visible: false }), 0.66)
  markerHit.material.visible = false
  scene.add(markerGroup)
  restMarker()
  markerTip.copy(markerGoalTip)
  markerDir.copy(markerGoalDir)
}

function restMarker() {
  const tall = camera.aspect < 1.05
  markerGoalTip.set(tall ? 0.1 : 1.05, tall ? -2.0 : -1.42, -0.1)
  markerGoalDir.set(0.97, tall ? 0.1 : 0.16, 0.12).normalize()
}

const slipPoint = (world) => {
  const p = pageFragmentMesh.worldToLocal(world.clone())
  return [(p.x / SLIP_W + 0.5) * SLIP_PX.w, (0.5 - p.y / SLIP_H) * SLIP_PX.h]
}
const slipWorld = (x, y) =>
  pageFragmentMesh.localToWorld(new THREE.Vector3((x / SLIP_PX.w - 0.5) * SLIP_W, (0.5 - y / SLIP_PX.h) * SLIP_H, 0.01))

const smooth01 = (v) => { const u = THREE.MathUtils.clamp(v, 0, 1); return u * u * (3 - 2 * u) }

// Один раз за чтение: маркер проводит по строке, и листок уходит под стекло
function playIntro(dt) {
  if (state.introTime < 0) {
    if (!(window.LR.m >= 1 && window.LR.p > 0.97 && window.LR.q < 0.05)) return
    state.introTime = 0
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) state.introTime = 99
  }
  if (state.introTime > 100) return
  const y = SLIP_PX.top + SLIP_MARKED * SLIP_PX.step - 18
  const x0 = SLIP_PX.x - 14, x1 = SLIP_PX.x + 742
  const before = state.introTime
  state.introTime += dt
  const t = state.introTime
  if (t < 1.9 || before < 1.9 || before === 99) {
    const k = smooth01((t - 0.8) / 1.05)
    const x = x0 + (x1 - x0) * k
    markerGoalTip.copy(slipWorld(x, y + 8))
    markerGoalDir.copy(MARKER_WRITE_DIR)
    if (k > 0) {
      slipStrokes[0] = [[x0, y], [x, y - 3 * k]]
      drawSlip()
    }
  }
  if (t >= 1.9) {
    restMarker()
    state.pageGoalPos.copy(PAGE_ACTIVE_POS)
    state.introTime = 101
  }
}

function updateMarker(dt) {
  if (!markerGroup) return
  const k = state.isDraggingMarker ? 1 - Math.exp(-26 * dt) : 1 - Math.exp(-8.5 * dt)
  markerTip.lerp(markerGoalTip, k)
  markerDir.lerp(markerGoalDir, k).normalize()
  markerGroup.position.copy(markerTip)
  markerGroup.quaternion.setFromUnitVectors(UP, markerDir)
}

function setupInteractions() {
  const dom = renderer.domElement

  const updatePointer = (e) => {
    const rect = dom.getBoundingClientRect()
    pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
  }

  container.addEventListener(
    'pointerdown',
    (e) => {
      updatePointer(e)
      raycaster.setFromCamera(pointerNDC, camera)

      if (markerHit && state.introTime > 100 && raycaster.intersectObject(markerHit, false).length > 0) {
        state.isDraggingMarker = true
        state.pageGoalPos.copy(state.pageCurrentPos)
        controls.enabled = false
        e.stopPropagation()
        try { dom.setPointerCapture(e.pointerId) } catch (_) {}
        return
      }

      if (sliderHitBoxMesh && sliderKnobMesh) {
        if (
          raycaster.intersectObjects([sliderHitBoxMesh, sliderKnobMesh], false)
            .length > 0
        ) {
          state.isDraggingSlider = true
          controls.enabled = false
          e.stopPropagation()
          try {
            dom.setPointerCapture(e.pointerId)
          } catch (_) {}

          sliderPlaneNormal
            .set(0, 0, 1)
            .applyQuaternion(plateRootGroup.quaternion)
            .normalize()
          sliderKnobMesh.getWorldPosition(sliderPlanePoint)
          sliderPlane.setFromNormalAndCoplanarPoint(
            sliderPlaneNormal,
            sliderPlanePoint
          )

          if (raycaster.ray.intersectPlane(sliderPlane, dragIntersectPoint)) {
            const localPt = plateRootGroup.worldToLocal(
              dragIntersectPoint.clone()
            )
            const t = THREE.MathUtils.clamp(
              (localPt.y - SLIDER_MIN_Y) / (SLIDER_MAX_Y - SLIDER_MIN_Y),
              0,
              1
            )
            setMagnification(THREE.MathUtils.lerp(ZOOM_MIN, ZOOM_MAX, t))
          }
          return
        }
      }

      if (
        pageFragmentMesh &&
        raycaster.intersectObject(pageFragmentMesh, false).length > 0
      ) {
        state.isDraggingPage = true
        controls.enabled = false
        e.stopPropagation()
        try {
          dom.setPointerCapture(e.pointerId)
        } catch (_) {}

        dragPlane.setFromNormalAndCoplanarPoint(
          new THREE.Vector3(0, 0, 1),
          pageFragmentMesh.position
        )
        if (raycaster.ray.intersectPlane(dragPlane, dragIntersectPoint)) {
          dragOffset.copy(pageFragmentMesh.position).sub(dragIntersectPoint)
        }
      }
    },
    true
  )

  dom.addEventListener('pointermove', (e) => {
    updatePointer(e)
    raycaster.setFromCamera(pointerNDC, camera)

    if (state.isDraggingMarker) {
      dragPlane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1), pageFragmentMesh.position)
      if (!raycaster.ray.intersectPlane(dragPlane, dragIntersectPoint)) return
      markerGoalTip.copy(dragIntersectPoint)
      markerGoalDir.copy(MARKER_WRITE_DIR)
      const [x, y] = slipPoint(dragIntersectPoint)
      const onPaper = x > 14 && x < SLIP_PX.w - 14 && y > 16 && y < SLIP_PX.h - 60
      if (!onPaper) { markerStroke = null; return }
      if (!markerStroke) slipStrokes.push((markerStroke = [[x, y]]))
      markerStroke.push([x, Math.abs(y - markerStroke[0][1]) < 34 ? markerStroke[0][1] : y])
      drawSlip()
      return
    }

    if (!e.buttons) {
      const over = markerHit && raycaster.intersectObjects([markerHit, pageFragmentMesh], false).length > 0
      dom.style.cursor = over ? 'grab' : ''
    }

    if (state.isDraggingSlider) {
      if (raycaster.ray.intersectPlane(sliderPlane, dragIntersectPoint)) {
        const localPt = plateRootGroup.worldToLocal(dragIntersectPoint.clone())
        const t = THREE.MathUtils.clamp(
          (localPt.y - SLIDER_MIN_Y) / (SLIDER_MAX_Y - SLIDER_MIN_Y),
          0,
          1
        )
        setMagnification(THREE.MathUtils.lerp(ZOOM_MIN, ZOOM_MAX, t))
      }
      return
    }

    if (state.isDraggingPage && pageFragmentMesh) {
      if (raycaster.ray.intersectPlane(dragPlane, dragIntersectPoint)) {
        const targetPos = dragIntersectPoint.clone().add(dragOffset)
        targetPos.x = THREE.MathUtils.clamp(targetPos.x, -4.4, 4.4)
        targetPos.y = THREE.MathUtils.clamp(targetPos.y, -2.6, 2.2)
        state.pageCurrentPos.copy(targetPos)
        state.pageGoalPos.copy(targetPos)
      }
    }
  })

  const endDrag = () => {
    if (state.isDraggingMarker) {
      state.isDraggingMarker = false
      markerStroke = null
      controls.enabled = true
      restMarker()
    }
    if (state.isDraggingSlider || state.isDraggingPage) {
      state.isDraggingSlider = false
      state.isDraggingPage = false
      controls.enabled = true
    }
  }
  window.addEventListener('pointerup', endDrag)
  window.addEventListener('pointercancel', endDrag)
}

function createRoundedRectShape(width, height, radius) {
  const shape = new THREE.Shape()
  const x = -width / 2,
    y = -height / 2
  const r = Math.min(radius, width / 2, height / 2)

  shape.moveTo(x + r, y)
  shape.lineTo(x + width - r, y)
  shape.quadraticCurveTo(x + width, y, x + width, y + r)
  shape.lineTo(x + width, y + height - r)
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  shape.lineTo(x + r, y + height)
  shape.quadraticCurveTo(x, y + height, x, y + height - r)
  shape.lineTo(x, y + r)
  shape.quadraticCurveTo(x, y, x + r, y)
  shape.closePath()
  return shape
}

function splitBevelAndFlatFaces(extrudeGeo) {
  const nonIndexed = extrudeGeo.index ? extrudeGeo.toNonIndexed() : extrudeGeo
  const pos = nonIndexed.attributes.position
  const norm = nonIndexed.attributes.normal
  const uv = nonIndexed.attributes.uv

  const flatPos = [],
    flatNorm = [],
    flatUv = []
  const bevelPos = [],
    bevelNorm = [],
    bevelUv = []
  const vA = new THREE.Vector3(),
    vB = new THREE.Vector3(),
    vC = new THREE.Vector3()
  const cb = new THREE.Vector3(),
    ab = new THREE.Vector3()

  for (let i = 0; i < pos.count; i += 3) {
    vA.fromBufferAttribute(pos, i)
    vB.fromBufferAttribute(pos, i + 1)
    vC.fromBufferAttribute(pos, i + 2)
    cb.subVectors(vC, vB)
    ab.subVectors(vA, vB)
    cb.cross(ab).normalize()

    const isFlat = Math.abs(cb.z) > 0.96
    const tp = isFlat ? flatPos : bevelPos
    const tn = isFlat ? flatNorm : bevelNorm
    const tu = isFlat ? flatUv : bevelUv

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
    flatFacesGeo: build(flatPos, flatNorm, flatUv),
    bevelPerimeterGeo: build(bevelPos, bevelNorm, bevelUv)
  }
}

function injectOpticalLensShader(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMagnification = lensUniforms.uMagnification
    shader.uniforms.uPageMap = lensUniforms.uPageMap
    shader.uniforms.uPageInvMatrix = lensUniforms.uPageInvMatrix
    shader.uniforms.uLensCenterWorld = lensUniforms.uLensCenterWorld
    shader.uniforms.uPageHasMap = lensUniforms.uPageHasMap
    shader.uniforms.uPageSize = lensUniforms.uPageSize

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vLocalPlatePos;
        varying vec3 vLensWorldPos;
        varying vec3 vWorldLensOffset;
        varying vec3 vSmoothWorldNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLocalPlatePos = position;
        vLensWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        vWorldLensOffset = mat3(modelMatrix) * vec3(position.xy - vec2(-0.12, -0.26), 0.0);
        vSmoothWorldNormal = normalize(mat3(modelMatrix) * normal);`
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uMagnification;
        uniform sampler2D uPageMap;
        uniform mat4 uPageInvMatrix;
        uniform vec3 uLensCenterWorld;
        uniform float uPageHasMap;
        uniform vec2 uPageSize;
        varying vec3 vLocalPlatePos;
        varying vec3 vLensWorldPos;
        varying vec3 vWorldLensOffset;
        varying vec3 vSmoothWorldNormal;`
      )
      .replace(
        '#include <transmission_fragment>',
        `
        #ifdef USE_TRANSMISSION
          float zoomNorm = clamp((uMagnification - 1.0) / 1.5, 0.0, 1.0);
          vec2 lensBoxT = abs(vLocalPlatePos.xy) - vec2(2.04, 0.915);
          float lensSdfT = length(max(lensBoxT, 0.0)) + min(max(lensBoxT.x, lensBoxT.y), 0.0);
          float lensMaskT = 1.0 - smoothstep(-0.03, 0.03, lensSdfT);
          float activeLoupe = zoomNorm * lensMaskT;

          vec3 smoothViewNormal = normalize(mat3(viewMatrix) * normalize(vSmoothWorldNormal));
          if (!gl_FrontFacing) smoothViewNormal = -smoothViewNormal;
          normal = normalize(mix(normal, smoothViewNormal, lensMaskT * 0.99));
          roughnessFactor = mix(roughnessFactor, 0.0, lensMaskT);

          vec3 viewLensOffset = mat3(viewMatrix) * vWorldLensOffset;
          normal = normalize(normal + viewLensOffset * (0.2 * activeLoupe));
        #endif
        #include <transmission_fragment>`
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
        if (uPageHasMap > 0.5) {
          vec2 lensBox = abs(vLocalPlatePos.xy) - vec2(2.04, 0.915);
          float lensSdf = length(max(lensBox, 0.0)) + min(max(lensBox.x, lensBox.y), 0.0);
          float lensMask = 1.0 - smoothstep(-0.02, 0.02, lensSdf);

          vec3 rayDirW = normalize(vLensWorldPos - cameraPosition);
          vec3 localRo = (uPageInvMatrix * vec4(vLensWorldPos, 1.0)).xyz;
          vec3 localRd = normalize((uPageInvMatrix * vec4(rayDirW, 0.0)).xyz);

          if (abs(localRd.z) > 1e-4) {
            float tHit = -localRo.z / localRd.z;
            if (tHit > 0.0) {
              vec2 hitXY = localRo.xy + localRd.xy * tHit;
              vec3 localLensCenter = (uPageInvMatrix * vec4(uLensCenterWorld, 1.0)).xyz;
              vec3 axisDirW = normalize(uLensCenterWorld - cameraPosition);
              vec3 localAxisRd = normalize((uPageInvMatrix * vec4(axisDirW, 0.0)).xyz);
              float tAxis = abs(localAxisRd.z) > 1e-4 ? (-localLensCenter.z / localAxisRd.z) : tHit;
              vec2 axisHitXY = localLensCenter.xy + localAxisRd.xy * tAxis;

              float effMag = uMagnification;
              vec2 magHitXY = axisHitXY + (hitXY - axisHitXY) / effMag;
              vec2 pageUV = magHitXY / uPageSize + 0.5;

              if (pageUV.x >= 0.002 && pageUV.x <= 0.998 && pageUV.y >= 0.002 && pageUV.y <= 0.998) {
                vec4 pageTexel = texture2D(uPageMap, pageUV);
                if (pageTexel.a > 0.5) {
                  vec3 litPage = max(mix(vec3(dot(pageTexel.rgb, vec3(0.3, 0.6, 0.1))), pageTexel.rgb, 1.35), 0.0) * 1.9;
                  vec3 viewV = normalize(cameraPosition - vLensWorldPos);
                  vec3 worldN = normalize(vSmoothWorldNormal);
                  if (!gl_FrontFacing) worldN = -worldN;
                  float fresnel = pow(1.0 - max(dot(worldN, viewV), 0.0), 3.4);
                  vec3 glassSheen = vec3(0.98, 0.95, 0.89) * (0.025 + 0.15 * fresnel);
                  gl_FragColor.rgb = litPage + glassSheen;
                  gl_FragColor.a = 1.0;
                }
              }
            }
          }
        }`
      )
  }
}

function injectEdgeHolographicShader(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = edgeUniforms.uTime
    shader.uniforms.uDilation = edgeUniforms.uDilation

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vHoloEdgeUv;'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvHoloEdgeUv = position;'
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uDilation;
        varying vec3 vHoloEdgeUv;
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
        float edgeFresnel = pow(1.0 - abs(dot(normal, viewDirW)), 1.65);
        float phase = vHoloEdgeUv.x * 1.45 + vHoloEdgeUv.y * 2.1 + vHoloEdgeUv.z * 9.0 + edgeFresnel * 2.2 + uTime * 0.22;
        vec3 holoShift = spectralRainbow(phase);
        float holoStrength = (0.34 + 0.24 * uDilation) * (0.35 + 0.65 * edgeFresnel);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb + holoShift * 0.56, holoStrength);
        #include <dithering_fragment>`
      )
  }
}

function createMicroGrainTextures() {
  const size = 512
  const rCanvas = document.createElement('canvas')
  rCanvas.width = size
  rCanvas.height = size
  const rCtx = rCanvas.getContext('2d')
  const rImg = rCtx.createImageData(size, size)

  const bCanvas = document.createElement('canvas')
  bCanvas.width = size
  bCanvas.height = size
  const bCtx = bCanvas.getContext('2d')
  const bImg = bCtx.createImageData(size, size)

  for (let y = 0; y < size; y++) {
    const streak = Math.sin(y * 0.42) * 4 + Math.cos(y * 1.15) * 3
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4
      const noise = (Math.random() - 0.5) * 20
      const rVal = Math.min(255, Math.max(80, 138 + noise + streak))
      const bVal = Math.min(
        255,
        Math.max(0, 128 + noise * 0.55 + streak * 0.45)
      )
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rVal
      rImg.data[idx + 3] = 255
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bVal
      bImg.data[idx + 3] = 255
    }
  }
  rCtx.putImageData(rImg, 0, 0)
  bCtx.putImageData(bImg, 0, 0)

  const roughnessMap = new THREE.CanvasTexture(rCanvas)
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping
  roughnessMap.repeat.set(4, 2)

  const bumpMap = new THREE.CanvasTexture(bCanvas)
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.repeat.set(4, 2)

  return { roughnessMap, bumpMap }
}

function updateInternalDisplayCanvas(
  realMultiplier,
  bookMultiplier,
  elapsed = 0
) {
  const w = displayCanvas.width
  const h = displayCanvas.height
  const s = w / 2048
  const dilation = state.dilationBlend

  displayCtx.clearRect(0, 0, w, h)
  displayCtx.save()
  displayCtx.beginPath()
  displayCtx.roundRect(10 * s, 10 * s, w - 20 * s, h - 20 * s, 112 * s)
  displayCtx.clip()

  const gradEndY = h * 0.35
  const bandGrad = displayCtx.createLinearGradient(0, 0, 0, gradEndY)
  bandGrad.addColorStop(0.0, 'rgba(250, 250, 244, 0.97)')
  bandGrad.addColorStop(0.78, 'rgba(250, 250, 244, 0.95)')
  bandGrad.addColorStop(1.0, 'rgba(250, 250, 244, 0)')
  displayCtx.fillStyle = bandGrad
  displayCtx.fillRect(0, 0, w, gradEndY)

  if (dilation > 0.05) {
    const rx = 128 * s,
      ry = h * 0.36,
      rw = w * 0.72,
      rh = h * 0.54
    const scanY =
      ry + (Math.sin(elapsed * 1.7) * 0.5 + 0.5) * (rh - 24 * s) + 12 * s
    const scanGrad = displayCtx.createLinearGradient(
      rx,
      scanY - 14 * s,
      rx,
      scanY + 14 * s
    )
    scanGrad.addColorStop(0, 'rgba(248, 224, 170, 0)')
    scanGrad.addColorStop(
      0.5,
      `rgba(248, 224, 170, ${(0.12 * dilation).toFixed(3)})`
    )
    scanGrad.addColorStop(1, 'rgba(248, 224, 170, 0)')
    displayCtx.fillStyle = scanGrad
    displayCtx.fillRect(rx + 12 * s, scanY - 14 * s, rw - 24 * s, 28 * s)
  }

  displayCtx.save()
  displayCtx.textAlign = 'center'
  displayCtx.fontKerning = 'none' // иначе точки между цифрами слипаются
  displayCtx.fillStyle = '#1d2a33'

  displayCtx.font = `400 ${Math.round(50 * s)}px "Monch Antiqua", Georgia, serif`
  displayCtx.fillText(
    `мир ×${realMultiplier.toFixed(2)}`,
    w * 0.315,
    h * 0.13
  )
  displayCtx.fillText(
    `книга ×${bookMultiplier.toFixed(2)}`,
    w * 0.725,
    h * 0.13
  )

  displayCtx.font = `400 ${Math.round(112 * s)}px "Monch Antiqua", Georgia, serif`
  displayCtx.fillText(formatHoursTimer(state.realTimeSec), w * 0.315, h * 0.27)
  displayCtx.fillText(
    formatMinutesTimer(state.bookTimeSec),
    w * 0.725,
    h * 0.27
  )
  displayCtx.restore()

  drawFingerprintIcon(
    displayCtx,
    w * 0.892,
    h * 0.715,
    118 * s,
    s,
    Math.max(dilation, (window.LR && window.LR.scan) || 0)
  )

  displayCtx.restore()

  displayCtx.save()
  displayCtx.beginPath()
  displayCtx.roundRect(12 * s, 12 * s, w - 24 * s, h - 24 * s, 112 * s)
  displayCtx.strokeStyle = `rgba(242, 218, 170, ${(0.52 + dilation * 0.2).toFixed(3)})`
  displayCtx.lineWidth = 5 * s
  displayCtx.stroke()
  displayCtx.restore()

  displayTexture.needsUpdate = true
}

function drawFingerprintIcon(ctx, cx, cy, size, s, glow) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(-0.14)
  const alpha = 0.44 + glow * 0.4
  ctx.strokeStyle = `rgba(38, 44, 40, ${alpha.toFixed(3)})`
  ctx.lineCap = 'round'
  ctx.lineWidth = 4 * s
  if (glow > 0.05) {
    ctx.shadowColor = 'rgba(255, 246, 190, 0.9)'
    ctx.shadowBlur = 12 * s * glow
  }
  for (let i = 1; i <= 7; i++) {
    const rx = size * 0.075 * i
    const ry = size * 0.105 * i
    const gapAngle = (i % 2 === 0 ? 0.55 : -0.75) + i * 0.28
    const gapSpan = 0.85 + (i % 3) * 0.25
    ctx.beginPath()
    ctx.ellipse(0, 0, rx, ry, 0, gapAngle + gapSpan, gapAngle + Math.PI * 2)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.moveTo(0, -size * 0.06)
  ctx.bezierCurveTo(
    size * 0.05,
    -size * 0.06,
    size * 0.05,
    size * 0.08,
    -size * 0.02,
    size * 0.11
  )
  ctx.stroke()
  ctx.restore()
}

function formatHoursTimer(totalSec) {
  const h = Math.floor(totalSec / 3600) % 24
  const m = Math.floor((totalSec % 3600) / 60)
  const s = Math.floor(totalSec % 60)
  const cs = Math.floor((totalSec * 100) % 100)
  return `${String(h).padStart(2, '0')}.${String(m).padStart(2, '0')}.${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}

function formatMinutesTimer(totalSec) {
  const m = Math.floor(totalSec / 60) % 100
  const s = Math.floor(totalSec % 60)
  const cs = Math.floor((totalSec * 100) % 100)
  return `${String(m).padStart(2, '0')}.${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}

function showZoneNote(title, textHtml, illuminate = true) {
  if (!zoneNoteEl) return
  clearTimeout(noteFadeTimer)
  if (zoneNoteTitle) zoneNoteTitle.textContent = title || ''
  if (zoneNoteText) zoneNoteText.innerHTML = textHtml
  zoneNoteEl.classList.toggle('has-zone', Boolean(title))
  zoneNoteEl.classList.remove(
    'is-idle',
    'is-dimmed',
    'is-faded',
    'is-lit',
    'is-flash'
  )

  if (illuminate) {
    void zoneNoteEl.offsetWidth
    zoneNoteEl.classList.add('is-lit', 'is-flash')
    noteFadeTimer = setTimeout(() => {
      zoneNoteEl.classList.remove('is-lit', 'is-flash')
      zoneNoteEl.classList.add('is-dimmed', 'is-faded')
    }, 5500)
  } else {
    zoneNoteEl.classList.add('is-idle')
  }
}

function setupHotspotPins() {
  if (!hotspotsLayer) return
  hotspotsLayer.innerHTML = ''
  hotspotButtons = HOTSPOT_ZONES.map((zone, idx) => {
    const btn = document.createElement('button')
    btn.className = 'hotspot-pin'
    btn.type = 'button'
    btn.title = zone.title
    btn.setAttribute('aria-label', zone.title)
    btn.addEventListener('click', (e) => {
      e.stopPropagation()
      focusZone(idx)
    })
    hotspotsLayer.appendChild(btn)
    return btn
  })
}

function focusZone(index) {
  const zone = HOTSPOT_ZONES[index]
  if (!zone) return

  state.activeZoneIndex = index
  state.cameraAnimating = true
  state.samples = 1.0
  const sc = Math.max(1, getCamDistanceScale() * 0.84)
  state.camGoalPos
    .copy(zone.lookOffset)
    .add(zone.camOffset.clone().sub(zone.lookOffset).multiplyScalar(sc))
  state.camGoalTarget.copy(zone.lookOffset)

  showZoneNote(zone.title, zone.description, true)

  hotspotButtons.forEach((b, i) => b.classList.toggle('active', i === index))
  if (resetCamBtn) resetCamBtn.classList.remove('active')
  zoneDockButtons.forEach((b, i) => b.classList.toggle('active', i === index))
}

function resetCameraView() {
  state.activeZoneIndex = -1
  state.cameraAnimating = true
  state.samples = 1.0
  state.camGoalPos.copy(getResponsiveDefaultCamPos())
  state.camGoalTarget.copy(DEFAULT_CAM_TARGET)

  showZoneNote('', DEFAULT_NOTE_HTML, true)

  hotspotButtons.forEach((b) => b.classList.remove('active'))
  zoneDockButtons.forEach((b) => b.classList.remove('active'))
  if (resetCamBtn) resetCamBtn.classList.add('active')
}

function setupUIEvents() {
  if (resetCamBtn) resetCamBtn.addEventListener('click', resetCameraView)
  zoneDockButtons.forEach((btn) => {
    btn.addEventListener('click', () => focusZone(Number(btn.dataset.zone)))
  })

  if (zoneNoteEl) {
    zoneNoteEl.addEventListener('click', () => {
      if (state.activeZoneIndex >= 0) {
        const z = HOTSPOT_ZONES[state.activeZoneIndex]
        showZoneNote(z.title, z.description, true)
      } else {
        showZoneNote('', DEFAULT_NOTE_HTML, true)
      }
    })
  }
}

function updateScanOverlay() {
  if (!scanEl || !plateRootGroup) return
  const wp = scanLocal.clone()
  plateRootGroup.localToWorld(wp)
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(
    plateRootGroup.quaternion
  )
  const toCam = camera.position.clone().sub(wp)
  const dist = toCam.length()
  toCam.normalize()
  const pp = wp.clone().project(camera)
  const cw = container.clientWidth || window.innerWidth
  const ch = container.clientHeight || window.innerHeight
  const pxPerUnit =
    ch / (2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
  const size = Math.min(164, Math.max(64, 0.42 * pxPerUnit))

  scanEl.style.left = `${((pp.x * 0.5 + 0.5) * cw).toFixed(1)}px`
  scanEl.style.top = `${((-pp.y * 0.5 + 0.5) * ch).toFixed(1)}px`
  scanEl.style.width = scanEl.style.height = `${size.toFixed(0)}px`
  scanEl.classList.toggle('is-back', fwd.dot(toCam) < 0.25 || pp.z > 1)
}

function updateHotspotProjections() {
  if (!plateRootGroup || hotspotButtons.length === 0) return
  const worldPt = new THREE.Vector3()
  const projPt = new THREE.Vector3()
  const plateForward = new THREE.Vector3(0, 0, 1).applyQuaternion(
    plateRootGroup.quaternion
  )
  const camDir = new THREE.Vector3()
  const cw = container.clientWidth || window.innerWidth
  const ch = container.clientHeight || window.innerHeight

  HOTSPOT_ZONES.forEach((zone, idx) => {
    const btn = hotspotButtons[idx]
    worldPt.copy(zone.localPoint)
    plateRootGroup.localToWorld(worldPt)
    camDir.copy(camera.position).sub(worldPt).normalize()
    const isBackface = plateForward.dot(camDir) < -0.15
    projPt.copy(worldPt).project(camera)

    if (projPt.z > 1.0 || idx === 3) {
      btn.style.display = 'none'
      return
    }

    btn.style.display = 'flex'
    btn.style.left = `${((projPt.x * 0.5 + 0.5) * cw).toFixed(1)}px`
    btn.style.top = `${((-projPt.y * 0.5 + 0.5) * ch).toFixed(1)}px`
    btn.classList.toggle('is-backface', isBackface)
  })
}

function setupFineGrainBuffers() {
  const tileSize = 256
  noiseTileCanvases = []
  for (let f = 0; f < 3; f++) {
    const c = document.createElement('canvas')
    c.width = tileSize
    c.height = tileSize
    const ctx = c.getContext('2d')
    const img = ctx.createImageData(tileSize, tileSize)
    for (let i = 0; i < img.data.length; i += 4) {
      const n = 128 + (Math.random() - 0.5) * 24
      img.data[i] = img.data[i + 1] = img.data[i + 2] = n
      img.data[i + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
    noiseTileCanvases.push(c)
  }
}

function renderFineGrain() {
  if (!grainCanvas || !grainCtx || !s2El) return
  const on = s2El.classList.contains('ui-on')
  grainCanvas.style.visibility = on ? '' : 'hidden'
  if (!on || !noiseTileCanvases.length) return

  const progress = Math.min(1, state.samples / state.maxSamples)
  grainCanvas.style.opacity = THREE.MathUtils.lerp(
    0.12,
    0.05,
    progress
  ).toFixed(3)

  const idx = Math.floor(performance.now() / 110) % noiseTileCanvases.length
  if (idx === lastGrainFrame && progress >= 1) return
  lastGrainFrame = idx

  const pattern = grainCtx.createPattern(noiseTileCanvases[idx], 'repeat')
  if (pattern) {
    grainCtx.clearRect(0, 0, grainCanvas.width, grainCanvas.height)
    grainCtx.fillStyle = pattern
    grainCtx.fillRect(0, 0, grainCanvas.width, grainCanvas.height)
  }
}

function updateFrame(dt, elapsed) {
  plateRootGroup.position.y = Math.sin(elapsed * 1.1) * 0.04
  plateRootGroup.rotation.y = Math.sin(elapsed * 0.6) * 0.032
  plateRootGroup.rotation.x = Math.cos(elapsed * 0.8) * 0.018

  if (pageFragmentMesh) {
    if (!state.isDraggingPage) {
      state.pageCurrentPos.lerp(state.pageGoalPos, 1 - Math.exp(-5.5 * dt))
    }
    const floatY = Math.sin(elapsed * 1.25 + 0.8) * 0.02
    pageFragmentMesh.position.set(
      state.pageCurrentPos.x,
      state.pageCurrentPos.y + floatY,
      state.pageCurrentPos.z
    )
    pageFragmentMesh.rotation.z = -0.045 + Math.sin(elapsed * 0.65) * 0.012
    pageFragmentMesh.updateMatrixWorld()
    lensUniforms.uPageInvMatrix.value
      .copy(pageFragmentMesh.matrixWorld)
      .invert()

    const dx = Math.abs(pageFragmentMesh.position.x - plateRootGroup.position.x)
    const dy = Math.abs(pageFragmentMesh.position.y - plateRootGroup.position.y)
    state.simulatingReading = dx < 2.6 && dy < 1.9
    playIntro(dt)
    updateMarker(dt)
  }

  plateRootGroup.updateMatrixWorld()
  lensUniforms.uLensCenterWorld.value.set(-0.12, -0.26, 0.0)
  plateRootGroup.localToWorld(lensUniforms.uLensCenterWorld.value)

  const targetDil = state.simulatingReading ? 1.0 : 0.0
  state.dilationBlend = THREE.MathUtils.lerp(
    state.dilationBlend,
    targetDil,
    1 - Math.exp(-6 * dt)
  )

  const realMult = THREE.MathUtils.lerp(1.0, 0.1, state.dilationBlend)
  const bookMult = THREE.MathUtils.lerp(0.0, 1.0, state.dilationBlend)
  state.realTimeSec += dt * realMult
  state.bookTimeSec += dt * bookMult

  edgeUniforms.uTime.value = elapsed
  edgeUniforms.uDilation.value = state.dilationBlend

  const fps = window.LR.m < 1 || window.LR.q > 0.02 ? 12 : 28
  if (elapsed - lastDisplayDraw > 1 / fps) {
    lastDisplayDraw = elapsed
    updateInternalDisplayCanvas(realMult, bookMult, elapsed)
  }

  if (state.cameraAnimating) {
    const a = 1 - Math.exp(-5.0 * dt)
    camera.position.lerp(state.camGoalPos, a)
    controls.target.lerp(state.camGoalTarget, a)
    if (
      camera.position.distanceTo(state.camGoalPos) < 0.006 &&
      controls.target.distanceTo(state.camGoalTarget) < 0.006
    ) {
      camera.position.copy(state.camGoalPos)
      controls.target.copy(state.camGoalTarget)
      state.cameraAnimating = false
    }
  }

  let rollNow = 0
  const LR = window.LR
  const cw = container.clientWidth || window.innerWidth
  const ch = container.clientHeight || window.innerHeight
  // На широком экране вещь стоит правее середины, слева остаётся место заголовку
  const midX = cw <= 860 ? 0.5 : 0.56
  let cxv = cw * midX
  let cyv = cw <= 860 ? ch * 0.42 : ch * 0.43

  if (LR && LR.m < 1) {
    const e = LR.m * LR.m * (3 - 2 * LR.m)
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const D0 = (PLATE_WIDTH * ch) / (2 * tanH * Math.max(LR.lens.w, 50))
    controls.enabled = false
    state.cameraAnimating = false
    camera.position.lerpVectors(
      new THREE.Vector3(0, 0, D0),
      getResponsiveDefaultCamPos(),
      e
    )
    camera.lookAt(0, 0, 0)
    controls.target.lerpVectors(
      new THREE.Vector3(0, 0, 0),
      DEFAULT_CAM_TARGET,
      e
    )
    rollNow = THREE.MathUtils.degToRad(LR.lens.tilt) * (1 - e)
    cxv = THREE.MathUtils.lerp(LR.lens.cx, cw * midX, e)
    cyv = THREE.MathUtils.lerp(LR.lens.cy, ch * 0.43, e)
  } else if (!state.isDraggingPage && !state.isDraggingSlider && !state.isDraggingMarker) {
    controls.enabled = true
  }

  camera.setViewOffset(cw, ch, cw / 2 - cxv, ch / 2 - cyv, cw, ch)
  controls.update()
  if (rollNow) camera.rotateZ(rollNow)

  if (state.samples < state.maxSamples) {
    state.samples = Math.min(state.maxSamples, state.samples + dt * 52)
  }

  if (s2El && s2El.classList.contains('ui-on')) {
    updateHotspotProjections()
    updateScanOverlay()
  }
  renderFineGrain()
}

function onWindowResize() {
  const w = container.clientWidth || window.innerWidth
  const h = container.clientHeight || window.innerHeight
  if (camera && renderer) {
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    fitPainting()
    if (markerGroup && state.introTime > 100) restMarker()
  }
  if (grainCanvas) {
    grainCanvas.width = w
    grainCanvas.height = h
    lastGrainFrame = -1
  }
  if (camera && state.activeZoneIndex < 0 && !state.cameraAnimating) {
    camera.position.copy(getResponsiveDefaultCamPos())
  }
  state.samples = 1.0
}

function animate() {
  requestAnimationFrame(animate)
  const dt = Math.min(clock.getDelta(), 0.05)
  const elapsed = clock.getElapsedTime()
  if (!(window.LR && window.LR.s2 > 0.01)) return
  updateFrame(dt, elapsed)
  renderer.render(scene, camera)
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', init)
} else {
  init()
}
