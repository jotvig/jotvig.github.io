/**
 * Ported from the original Echo Panel (same scene, same phases), with the portfolio's
 * fictional personas in place of the real panel.
 *
 * The 3D audience: one person-icon per persona, standing on a softly lit sphere
 * that turns slowly, animated through the phases of asking a question.
 *
 * Ported from the Internal Portal's persona scene (plain three.js, no
 * react-three-fiber) and kept deliberately quiet: no grids, rings, lines or
 * glow. The sphere is a matte, slightly translucent surface with a soft
 * contact shadow, so the people are what you look at.
 *
 * Node count is persona count, always: no figure stands for a crowd.
 *
 * Phases:
 * 1. idle: people turn slowly with the sphere.
 * 2. thinking: a gentle wave of emphasis passes over the people being asked.
 * 3. discussing: opinions take their colour one at a time.
 * 4. settled: people step off into answer groups; the sphere shrinks back.
 */
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'

import { SCENE, STANCE_HEX } from './palette'
import type { Theme } from '../theme'
import type { Persona as PersonaNode, Stance } from '../sim/panel'

export type ScenePhase = 'idle' | 'thinking' | 'discussing' | 'settled'

export interface SceneProps {
  readonly personas: readonly PersonaNode[]
  readonly stances: ReadonlyMap<string, Stance> | null
  /** Persona ids in focus (the current thread, or the area being previewed);
   *  empty means nobody is dimmed. */
  readonly cohortIds: ReadonlySet<string>
  readonly changedMinds: ReadonlySet<string>
  readonly phase: ScenePhase
  readonly theme: Theme
  readonly reducedMotion: boolean
  readonly onHover?: (persona: PersonaNode | null) => void
  readonly onSelect?: (persona: PersonaNode) => void
}

/** The theme's colours as ready-made THREE.Color values, so the frame loop
 *  never parses a string. */
interface LivePalette {
  readonly stance: Record<Stance, THREE.Color>
  readonly neutral: THREE.Color
  readonly sphere: THREE.Color
  readonly sphereOpacity: number
  readonly shadow: THREE.Color
  readonly shadowOpacity: number
  readonly fog: THREE.Color
  readonly bystanderOpacity: number
}

function livePalette(theme: Theme): LivePalette {
  const s = SCENE[theme]
  const c = (hex: string) => new THREE.Color(hex)
  return {
    stance: Object.fromEntries(Object.entries(STANCE_HEX[theme]).map(([k, hex]) => [k, c(hex)])) as Record<Stance, THREE.Color>,
    neutral: c(s.neutral),
    sphere: c(s.sphere),
    sphereOpacity: s.sphereOpacity,
    shadow: c(s.shadow),
    shadowOpacity: s.shadowOpacity,
    fog: c(s.fog),
    bystanderOpacity: s.bystanderOpacity,
  }
}

const PALETTES: Record<Theme, LivePalette> = { light: livePalette('light'), dark: livePalette('dark') }

/** Where each answer group settles around the shrunken sphere, for an audience
 *  radius of 16; scaled to the real radius. Positive right, negative left. */
const CLUSTER_CENTRES: Record<Stance, THREE.Vector3> = {
  would_act: new THREE.Vector3(16, 4, 0),
  already_customer: new THREE.Vector3(12, -8, 2),
  try_later: new THREE.Vector3(9, 13, -1),
  maybe: new THREE.Vector3(0, 15, 2),
  not_relevant: new THREE.Vector3(0, -13, -2),
  would_not: new THREE.Vector3(-15, 3, 0),
  put_off: new THREE.Vector3(-11, -8, 2),
}

/** Sphere size as a fraction of the audience radius: just under the people at
 *  rest, smaller once they step off into their groups. */
const RESTING_SPHERE = 0.96
const SETTLED_SPHERE = 0.45

/** How long the staggered opinion reveal takes, matched to the parent's timing. */
const REVEAL_SECONDS = 5.5
/** How long people take to fade in when the audience first loads. */
const INTRO_SECONDS = 1.4

/** Camera distance for an audience radius: the original's framing, pulled back when the view is narrower than it is tall. */
const frameDistance = (radius: number, aspect: number) => radius * 4.1 * Math.max(1, 0.8 / Math.max(0.3, aspect))

const easeOut = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3)

/**
 * A person glyph drawn onto a canvas: white, so the sprite tints it. Only the
 * outline communicates, so the two silhouettes differ by shape (an A-line and
 * hair against a straight frame), and the neck gap keeps it reading as a person
 * rather than a chess pawn at ~40px.
 */
function personTexture(female: boolean): THREE.CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D canvas unavailable')
  ctx.fillStyle = '#ffffff'
  const cx = size / 2

  if (female) {
    ctx.beginPath()
    ctx.moveTo(cx - 24, 56)
    ctx.bezierCurveTo(cx - 29, 22, cx - 13, 11, cx, 11)
    ctx.bezierCurveTo(cx + 13, 11, cx + 29, 22, cx + 24, 56)
    ctx.bezierCurveTo(cx + 21, 63, cx + 17, 65, cx + 14, 63)
    ctx.bezierCurveTo(cx + 16, 47, cx + 15, 36, cx, 36)
    ctx.bezierCurveTo(cx - 15, 36, cx - 16, 47, cx - 14, 63)
    ctx.bezierCurveTo(cx - 17, 65, cx - 21, 63, cx - 24, 56)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.arc(cx, 36, 16, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(cx - 19, 66)
    ctx.bezierCurveTo(cx - 10, 60, cx + 10, 60, cx + 19, 66)
    ctx.bezierCurveTo(cx + 24, 86, cx + 30, 104, cx + 33, size - 10)
    ctx.quadraticCurveTo(cx, size - 4, cx - 33, size - 10)
    ctx.bezierCurveTo(cx - 30, 104, cx - 24, 86, cx - 19, 66)
    ctx.closePath()
    ctx.fill()
  } else {
    ctx.beginPath()
    ctx.arc(cx, 38, 19, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(cx - 28, size - 10)
    ctx.bezierCurveTo(cx - 29, 76, cx - 15, 68, cx, 68)
    ctx.bezierCurveTo(cx + 15, 68, cx + 29, 76, cx + 28, size - 10)
    ctx.quadraticCurveTo(cx, size - 5, cx - 28, size - 10)
    ctx.closePath()
    ctx.fill()
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

/** A soft radial falloff, for the contact shadow under the sphere. */
function shadowTexture(): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.55, 'rgba(255,255,255,0.45)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

function fibonacciSphere(count: number, radius: number): THREE.Vector3[] {
  const points: THREE.Vector3[] = []
  const golden = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < count; i += 1) {
    const y = count === 1 ? 0 : 1 - (i / (count - 1)) * 2
    const r = Math.sqrt(Math.max(0, 1 - y * y))
    const theta = golden * i
    points.push(new THREE.Vector3(Math.cos(theta) * r * radius, y * radius, Math.sin(theta) * r * radius))
  }
  return points
}

interface NodeRecord {
  readonly sprite: THREE.Sprite
  readonly persona: PersonaNode
  readonly home: THREE.Vector3
  readonly target: THREE.Vector3
  readonly jitter: THREE.Vector3
  readonly phaseOffset: number
  readonly baseScale: number
  readonly revealAt: number
  readonly current: THREE.Color
}

interface Rig {
  readonly sphere: THREE.Mesh
  readonly shadow: THREE.Sprite
  radius: number
}

export function AudienceScene({
  personas,
  stances,
  cohortIds,
  changedMinds,
  phase,
  theme,
  reducedMotion,
  onHover,
  onSelect,
}: SceneProps): React.ReactElement {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const nodesRef = useRef<NodeRecord[]>([])
  const stancesRef = useRef(stances)
  const changedRef = useRef(changedMinds)
  const cohortRef = useRef(cohortIds)
  const phaseRef = useRef<ScenePhase>('idle')
  const phaseStartRef = useRef(0)
  const introStartRef = useRef(0)
  const reducedRef = useRef(reducedMotion)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const rigRef = useRef<Rig | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const texturesRef = useRef<{ male: THREE.Texture; female: THREE.Texture; shadow: THREE.Texture } | null>(null)
  const callbacksRef = useRef({ onHover, onSelect })
  // Read by the frame loop every frame, so a theme switch re-tints the running
  // scene without rebuilding it: the rotation and camera angle carry on.
  const paletteRef = useRef<LivePalette>(PALETTES[theme])
  paletteRef.current = PALETTES[theme]
  // THREE.Timer only advances on update(), so every read in one frame agrees.
  const timerRef = useRef<THREE.Timer | null>(null)
  if (timerRef.current === null) timerRef.current = new THREE.Timer()
  const timer = timerRef.current

  stancesRef.current = stances
  changedRef.current = changedMinds
  cohortRef.current = cohortIds
  reducedRef.current = reducedMotion
  callbacksRef.current = { onHover, onSelect }

  if (phaseRef.current !== phase) {
    phaseRef.current = phase
    phaseStartRef.current = timer.getElapsed()
  }

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return

    const scene = new THREE.Scene()
    sceneRef.current = scene
    scene.fog = new THREE.FogExp2(paletteRef.current.fog.getHex(), 0.0042)
    texturesRef.current = { male: personTexture(false), female: personTexture(true), shadow: shadowTexture() }

    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 600)
    camera.position.set(0, 6, 60)
    cameraRef.current = camera

    // Transparent clear: the page's background shows through.
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor(0x000000, 0)
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    mount.appendChild(renderer.domElement)

    // Soft studio light: a broad key from above-left over a gentle ambient.
    scene.add(new THREE.HemisphereLight(0xffffff, 0xd5dde9, 2.1))
    const key = new THREE.DirectionalLight(0xffffff, 0.7)
    key.position.set(-20, 30, 25)
    scene.add(key)

    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 96, 96),
      new THREE.MeshStandardMaterial({
        color: paletteRef.current.sphere,
        // A little self-light keeps it pearl rather than grey; the key light still shapes it.
        emissive: paletteRef.current.sphere,
        emissiveIntensity: 0.45,
        roughness: 0.92,
        metalness: 0,
        transparent: true,
        opacity: paletteRef.current.sphereOpacity,
        depthWrite: false,
      }),
    )
    scene.add(sphere)

    const shadow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: texturesRef.current.shadow, transparent: true, depthWrite: false, fog: false }),
    )
    scene.add(shadow)
    rigRef.current = { sphere, shadow, radius: 1 }

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(0, -1.5, 0)
    controls.enableDamping = true
    controls.dampingFactor = 0.06
    controls.enablePan = false
    controls.minDistance = 22
    controls.maxDistance = 220
    controls.autoRotateSpeed = 0.35

    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2(999, 999)
    let hovered: THREE.Sprite | null = null

    function resize() {
      const w = mount!.clientWidth
      const h = mount!.clientHeight
      if (!w || !h) return
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      // Portfolio addition: on tall, narrow screens step back so the whole sphere fits the width.
      camera.position.setLength(frameDistance(rigRef.current?.radius ?? 16, camera.aspect))
      // Leave updateStyle on: without the CSS size a retina canvas lays out at
      // twice the container and the audience renders off-centre.
      renderer.setSize(w, h)
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(mount)

    function onPointerMove(event: PointerEvent) {
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
    }
    function onPointerLeave() {
      pointer.set(999, 999)
    }
    // Raycast at the click itself rather than trusting last frame's hover: a
    // click can land before the next frame has updated it.
    function onClick(event: MouseEvent) {
      onPointerMove(event as PointerEvent)
      raycaster.setFromCamera(pointer, camera)
      const hit = raycaster.intersectObjects(nodesRef.current.map((r) => r.sprite), false)[0]
      const record = hit && nodesRef.current.find((n) => n.sprite === hit.object)
      if (record) callbacksRef.current.onSelect?.(record.persona)
    }
    renderer.domElement.addEventListener('pointermove', onPointerMove)
    renderer.domElement.addEventListener('pointerleave', onPointerLeave)
    renderer.domElement.addEventListener('click', onClick)

    const targetColour = new THREE.Color()
    let sphereFade = 1
    let frame = 0

    function animate() {
      frame = requestAnimationFrame(animate)
      timer.update()
      const t = timer.getElapsed()
      const calm = reducedRef.current
      const sincePhase = t - phaseStartRef.current
      const sinceIntro = t - introStartRef.current
      const currentPhase = phaseRef.current
      const settled = currentPhase === 'settled'
      const thinking = currentPhase === 'thinking'
      const records = nodesRef.current
      const rig = rigRef.current
      const pal = paletteRef.current

      const revealed = settled ? 1 : currentPhase === 'discussing' ? Math.min(1, sincePhase / REVEAL_SECONDS) : 0

      if (rig) {
        // The sphere steps back once people leave it: it fades and shrinks so
        // the groups sit clear of it.
        const k = calm ? 1 : 0.04
        sphereFade += ((settled ? 0.55 : 1) - sphereFade) * k
        const target = rig.radius * (settled ? SETTLED_SPHERE : RESTING_SPHERE)
        const scale = rig.sphere.scale.x + (target - rig.sphere.scale.x) * k
        rig.sphere.scale.setScalar(scale)
        const material = rig.sphere.material as THREE.MeshStandardMaterial
        material.color.copy(pal.sphere)
        material.emissive.copy(pal.sphere)
        material.opacity = pal.sphereOpacity * sphereFade

        // A soft contact shadow under the sphere grounds it.
        rig.shadow.position.set(0, -scale * 1.18, 0)
        rig.shadow.scale.set(scale * 2.6, scale * 0.55, 1)
        const shadowMaterial = rig.shadow.material as THREE.SpriteMaterial
        shadowMaterial.color.copy(pal.shadow)
        shadowMaterial.opacity = pal.shadowOpacity * sphereFade
      }

      for (const record of records) {
        const { sprite, persona, home, target, jitter, phaseOffset, baseScale } = record
        const stance = stancesRef.current?.get(persona.id) ?? null
        const isRevealed = stance !== null && revealed >= record.revealAt
        const cohort = cohortRef.current
        const bystander = cohort.size > 0 && !cohort.has(persona.id)
        const intro = calm ? 1 : easeOut((sinceIntro - record.revealAt * INTRO_SECONDS) / 0.6)

        if (settled && stance) {
          const centre = CLUSTER_CENTRES[stance]
          const spread = (rig?.radius ?? 16) / 16
          target.set(centre.x * spread + jitter.x, centre.y * spread + jitter.y, centre.z * spread + jitter.z)
        } else if (settled && bystander) {
          target.copy(home).multiplyScalar(SETTLED_SPHERE / RESTING_SPHERE)
        } else {
          target.copy(home)
        }
        sprite.position.lerp(target, calm ? 0.2 : 0.035)

        const material = sprite.material as THREE.SpriteMaterial
        targetColour.copy(isRevealed && stance ? pal.stance[stance] : pal.neutral)
        record.current.lerp(targetColour, calm ? 0.3 : 0.05)
        material.color.copy(record.current)

        let scale = 1
        let opacity = 0.95
        if (bystander) {
          opacity = pal.bystanderOpacity
          scale = 0.85
        } else if (thinking && !calm) {
          // A slow, gentle wave of emphasis while answers are being gathered.
          const wave = Math.max(0, Math.sin(t * 1.8 - phaseOffset * 2))
          scale = 1 + wave * 0.18
          opacity = 0.7 + wave * 0.3
        } else if (currentPhase === 'discussing' && !isRevealed) {
          opacity = 0.65
        } else if (isRevealed && changedRef.current.has(persona.id) && !calm) {
          // Someone who changed their mind stands out slightly, without blinking.
          scale = 1.15
        }
        // Once answers settle, the people who answered are the subject: show
        // them larger than the crowd they stepped out of.
        if (settled && stance) scale *= 1.6
        if (sprite === hovered) {
          scale *= 1.35
          opacity = 1
        }
        material.opacity = opacity * intro
        sprite.scale.setScalar(scale * baseScale * intro)
      }

      raycaster.setFromCamera(pointer, camera)
      const hits = raycaster.intersectObjects(records.map((r) => r.sprite), false)
      const hit = (hits[0]?.object as THREE.Sprite | undefined) ?? null
      if (hit !== hovered) {
        hovered = hit
        renderer.domElement.style.cursor = hit ? 'pointer' : 'grab'
        const record = hit ? records.find((r) => r.sprite === hit) : undefined
        callbacksRef.current.onHover?.(record?.persona ?? null)
      }

      controls.autoRotate = !settled && !calm
      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      renderer.domElement.removeEventListener('pointermove', onPointerMove)
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave)
      renderer.domElement.removeEventListener('click', onClick)
      controls.dispose()
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh
        mesh.geometry?.dispose()
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined
        if (Array.isArray(material)) material.forEach((m) => m.dispose())
        else material?.dispose()
      })
      const textures = texturesRef.current
      if (textures) Object.values(textures).forEach((tex) => tex.dispose())
      renderer.dispose()
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement)
      sceneRef.current = null
      rigRef.current = null
    }
    // The scene is built once; props reach the loop through refs.
  }, [timer])

  // Fog is scene state, not a per-frame value.
  useEffect(() => {
    const scene = sceneRef.current
    if (scene?.fog instanceof THREE.FogExp2) scene.fog.color.copy(PALETTES[theme].fog)
  }, [theme])

  // Place the audience on the sphere whenever the persona list changes.
  useEffect(() => {
    const scene = sceneRef.current
    const textures = texturesRef.current
    if (!scene || !textures) return

    for (const record of nodesRef.current) {
      scene.remove(record.sprite)
      ;(record.sprite.material as THREE.Material).dispose()
    }
    nodesRef.current = []

    const radius = Math.max(8, Math.min(19, 6 + personas.length * 0.045))
    // Smaller people on a crowded sphere, so 700 of them still read as individuals.
    const crowd = Math.min(1, Math.max(0.62, Math.sqrt(260 / Math.max(1, personas.length))))
    const rig = rigRef.current
    if (rig) {
      rig.radius = radius
      rig.sphere.scale.setScalar(radius * RESTING_SPHERE)
    }
    // Frame the sphere: keep the camera's angle, set its distance to the radius.
    const camera = cameraRef.current
    if (camera) camera.position.setLength(frameDistance(radius, camera.aspect))
    introStartRef.current = timer.getElapsed()
    const homes = fibonacciSphere(personas.length, radius)

    personas.forEach((persona, index) => {
      const female = persona.gender === 'female'
      const material = new THREE.SpriteMaterial({
        map: female ? textures.female : textures.male,
        color: paletteRef.current.neutral,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
      const sprite = new THREE.Sprite(material)
      sprite.position.copy(homes[index])
      sprite.scale.setScalar(0.001)
      scene.add(sprite)
      nodesRef.current.push({
        sprite,
        persona,
        home: homes[index].clone(),
        target: homes[index].clone(),
        jitter: new THREE.Vector3(Math.sin(index * 12.9898) * 3.4, Math.cos(index * 78.233) * 2.8, Math.sin(index * 37.719) * 3.4),
        phaseOffset: (index / Math.max(1, personas.length)) * Math.PI * 2,
        baseScale: (female ? 1.15 : 1.2) * crowd,
        // Deterministic order, reused for the fade-in and the opinion reveal.
        revealAt: ((index * 37) % Math.max(1, personas.length)) / Math.max(1, personas.length),
        current: paletteRef.current.neutral.clone(),
      })
    })
  }, [personas, timer])

  return <div ref={mountRef} className="scene" aria-label="Audience visualisation" />
}
