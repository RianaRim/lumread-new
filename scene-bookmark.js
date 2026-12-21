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
  'закладка, которая запускает<br>второй отсчёт. Для историй,<br>что оставят след в твоей.'

const HOTSPOT_ZONES = [
  {
    id: '01',
    title: 'Два хода времени',
    description:
      'Пока страница под стеклом, время в книге идёт в обычном ритме, а реальное замедляется в десять раз — до X0.10.',
    localPoint: new THREE.Vector3(-0.78, 0.56, 0.064),
    camOffset: new THREE.Vector3(-0.38, 0.52, 3.25),
    lookOffset: new THREE.Vector3(-0.35, 0.24, 0.0)
  },
  {
    id: '02',
    title: 'Оптическая матрица',
    description:
      'Прозрачное стекло работает как лупа и увеличивает шрифт от 1× до 2.5×. Кратность меняется золотым ползунком на правом краю.',
    localPoint: new THREE.Vector3(-0.22, -0.26, 0.064),
    camOffset: new THREE.Vector3(-0.18, -0.14, 3.35),
    lookOffset: new THREE.Vector3(-0.12, -0.18, 0.0)
  },
  {
    id: '03',
    title: 'Голографическая фаска',
    description:
      'Скошенный край преломляет свет, а после прочтения окрашивается в оттенок эмоции, которую закладка считала с читателя.',
    localPoint: new THREE.Vector3(1.94, 0.8, 0.02),
    camOffset: new THREE.Vector3(2.35, 0.46, 2.95),
    lookOffset: new THREE.Vector3(1.25, 0.1, 0.0)
  },
  {
    id: '04',
    title: 'Биометрический сенсор',
    description:
      'Отпечаток привязывает закладку к владельцу. Зажми сенсор внизу справа, чтобы зафиксировать личность и перейти к чтению.',
    localPoint: new THREE.Vector3(1.58, -0.58, 0.064),
    camOffset: new THREE.Vector3(1.65, -0.45, 3.05),
    lookOffset: new THREE.Vector3(1.05, -0.35, 0.0)
  }
]

const DEFAULT_CAM_POS = new THREE.Vector3(0.45, 0.22, 5.15)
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
const PAGE_ACTIVE_POS = new THREE.Vector3(-0.12, -0.34, -0.2)

const state = {
  realTimeSec: 14 * 3600 + 59 * 60 + 12.61,
  bookTimeSec: 24.45,
  simulatingReading: true,
  dilationBlend: 1.0,
  magnification: 1.55,
  isDraggingSlider: false,
  pageCurrentPos: PAGE_ACTIVE_POS.clone(),
  pageGoalPos: PAGE_ACTIVE_POS.clone(),
  isDraggingPage: false,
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
  uPageHasMap: { value: 0.0 }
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
  controls.zoomSpeed = 0.85
  controls.panSpeed = 0.7
  controls.minDistance = 1.45
  controls.maxDistance = 20
  controls.target.copy(DEFAULT_CAM_TARGET)
  renderer.domElement.style.touchAction = 'none'

  controls.addEventListener('start', () => {
    state.cameraAnimating = false
    state.samples = 1.0
  })

  setupLights()
  createPlate()
  createSlider()
  createBookPage()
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

function createBookPage() {
  const pSize = 2048
  const pCanvas = document.createElement('canvas')
  pCanvas.width = pSize
  pCanvas.height = pSize
  const ctx = pCanvas.getContext('2d')

  ctx.clearRect(0, 0, pSize, pSize)
  ctx.save()

  // Ровный книжный лист с еле заметным скруглением уголков
  const leftX = 180
  const rightX = 1868
  const topBase = 96
  const botBase = 1952
  const pageW = rightX - leftX
  const pageH = botBase - topBase

  ctx.beginPath()
  ctx.roundRect(leftX, topBase, pageW, pageH, 6)
  ctx.closePath()
  ctx.clip()

  // Светлая книжная бумага
  const paperGrad = ctx.createLinearGradient(leftX, topBase, rightX, botBase)
  paperGrad.addColorStop(0.0, '#f7f1e5')
  paperGrad.addColorStop(0.55, '#f2e9d9')
  paperGrad.addColorStop(1.0, '#eae0cc')
  ctx.fillStyle = paperGrad
  ctx.fillRect(leftX, topBase, pageW, pageH)

  // Мягкая тень у левого края — ощущение корешка книги
  const spineGrad = ctx.createLinearGradient(leftX, 0, leftX + 130, 0)
  spineGrad.addColorStop(0.0, 'rgba(72, 56, 38, 0.22)')
  spineGrad.addColorStop(0.45, 'rgba(72, 56, 38, 0.07)')
  spineGrad.addColorStop(1.0, 'rgba(72, 56, 38, 0)')
  ctx.fillStyle = spineGrad
  ctx.fillRect(leftX, topBase, 130, pageH)

  // Деликатная фактура волокон бумаги
  for (let i = 0; i < 2800; i++) {
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(130, 110, 82, 0.03)' : 'rgba(255, 252, 245, 0.06)'
    ctx.fillRect(
      leftX + Math.random() * pageW,
      topBase + Math.random() * pageH,
      3 + (i % 4),
      2
    )
  }

  // Тонкий аккуратный обрез страницы
  ctx.strokeStyle = 'rgba(125, 104, 76, 0.28)'
  ctx.lineWidth = 4
  ctx.stroke()

  // Колонтитул и линейка
  ctx.fillStyle = '#473a2b'
  ctx.font = '500 40px "Akzidenz-Grotesk Pro", sans-serif'
  ctx.fillText('ГЛАВА IV · АРХИВ ТИШИНЫ', 300, 310)

  ctx.fillStyle = 'rgba(92, 78, 60, 0.3)'
  ctx.fillRect(300, 344, 1448, 3)

  // Наборный книжный текст
  const lines = [
    'Когда взгляд задерживается на строках,',
    'внешний мир теряет привычную спешку.',
    'Каждая минута, прожитая внутри книги,',
    'растягивает секунды снаружи в десять раз,',
    'превращая чтение в тихий остров вне',
    'суеты часов и календарных стрелок.',
    '',
    'Оптическая линза фиксирует ритм строк,',
    'увеличивая мелкий типографский шрифт',
    'и замедляя бег реального времени до 0.10x,',
    'пока страница остаётся под стеклом.'
  ]

  ctx.fillStyle = '#14100b'
  ctx.font = '500 62px Georgia, "Times New Roman", serif'
  lines.forEach((line, idx) => ctx.fillText(line, 300, 476 + idx * 106))

  // Номер страницы ровно по центру
  ctx.save()
  ctx.textAlign = 'center'
  ctx.fillStyle = '#574836'
  ctx.font = '500 42px Georgia, serif'
  ctx.fillText('— 148 —', leftX + pageW / 2, 1816)
  ctx.restore()

  ctx.restore()

  const pageTex = new THREE.CanvasTexture(pCanvas)
  pageTex.colorSpace = THREE.SRGBColorSpace
  pageTex.generateMipmaps = false
  pageTex.minFilter = THREE.LinearFilter
  pageTex.magFilter = THREE.LinearFilter
  pageTex.anisotropy = renderer.capabilities.getMaxAnisotropy()
  pageTex.needsUpdate = true

  pageFragmentMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.55, 2.55),
    new THREE.MeshStandardMaterial({
      map: pageTex,
      alphaTest: 0.5,
      transparent: false,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide
    })
  )
  pageFragmentMesh.position.copy(state.pageCurrentPos)
  pageFragmentMesh.rotation.z = -0.045
  pageFragmentMesh.renderOrder = 1
  scene.add(pageFragmentMesh)

  lensUniforms.uPageMap.value = pageTex
  lensUniforms.uPageHasMap.value = 1.0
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
          vec2 lensBoxT = abs(vLocalPlatePos.xy - vec2(-0.12, -0.26)) - vec2(1.56, 0.52);
          float lensSdfT = length(max(lensBoxT, 0.0)) + min(max(lensBoxT.x, lensBoxT.y), 0.0);
          float lensMaskT = 1.0 - smoothstep(-0.10, 0.08, lensSdfT);
          float activeLoupe = zoomNorm * lensMaskT;

          vec3 smoothViewNormal = normalize(mat3(viewMatrix) * normalize(vSmoothWorldNormal));
          if (!gl_FrontFacing) smoothViewNormal = -smoothViewNormal;
          normal = normalize(mix(normal, smoothViewNormal, lensMaskT * 0.99));
          roughnessFactor = mix(roughnessFactor, 0.0, lensMaskT);

          vec3 viewLensOffset = mat3(viewMatrix) * vWorldLensOffset;
          normal = normalize(normal + viewLensOffset * (0.42 * activeLoupe));
        #endif
        #include <transmission_fragment>`
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
        if (uPageHasMap > 0.5) {
          vec2 lensBox = abs(vLocalPlatePos.xy - vec2(-0.12, -0.26)) - vec2(1.56, 0.52);
          float lensSdf = length(max(lensBox, 0.0)) + min(max(lensBox.x, lensBox.y), 0.0);
          float lensMask = 1.0 - smoothstep(-0.10, 0.08, lensSdf);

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

              float effMag = mix(1.0, uMagnification, lensMask);
              vec2 magHitXY = axisHitXY + (hitXY - axisHitXY) / effMag;
              vec2 pageUV = magHitXY / 2.55 + 0.5;

              if (pageUV.x >= 0.002 && pageUV.x <= 0.998 && pageUV.y >= 0.002 && pageUV.y <= 0.998) {
                vec4 pageTexel = texture2D(uPageMap, pageUV);
                if (pageTexel.a > 0.5) {
                  vec3 litPage = pageTexel.rgb * vec3(0.95, 0.94, 0.92);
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

  const gradEndY = h * 0.315
  const bandGrad = displayCtx.createLinearGradient(0, 0, 0, gradEndY)
  bandGrad.addColorStop(0.0, 'rgba(247, 238, 222, 0.88)')
  bandGrad.addColorStop(0.5, 'rgba(246, 236, 218, 0.82)')
  bandGrad.addColorStop(0.8, 'rgba(244, 233, 212, 0.48)')
  bandGrad.addColorStop(1.0, 'rgba(240, 226, 200, 0.00)')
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
  displayCtx.fillStyle = '#20170c'

  displayCtx.font = `500 ${Math.round(38 * s)}px "Akzidenz-Grotesk Pro", sans-serif`
  displayCtx.fillText(
    `Реальное время X${realMultiplier.toFixed(2)}`,
    w * 0.315,
    h * 0.13
  )
  displayCtx.fillText(
    `Время в книге X${bookMultiplier.toFixed(2)}`,
    w * 0.725,
    h * 0.13
  )

  displayCtx.font = `700 ${Math.round(104 * s)}px "Monch Antiqua Bold", Georgia, serif`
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
  ctx.strokeStyle = `rgba(246, 224, 176, ${alpha.toFixed(3)})`
  ctx.lineCap = 'round'
  ctx.lineWidth = 4 * s
  if (glow > 0.05) {
    ctx.shadowColor = 'rgba(248, 222, 162, 0.6)'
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
    btn.textContent = zone.id
    btn.title = `${zone.id} · ${zone.title}`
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
    const dy = pageFragmentMesh.position.y - plateRootGroup.position.y
    state.simulatingReading = dx < 2.15 && dy > -1.25 && dy < 0.36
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
  let cxv = cw / 2
  let cyv = cw <= 820 ? ch * 0.44 : ch * 0.54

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
    cxv = THREE.MathUtils.lerp(LR.lens.cx, cw / 2, e)
    cyv = THREE.MathUtils.lerp(LR.lens.cy, ch * 0.54, e)
  } else if (!state.isDraggingPage && !state.isDraggingSlider) {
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
