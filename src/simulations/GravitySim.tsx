import React, { useEffect, useRef, useState, useCallback } from 'react'
import { Play, Pause, RotateCcw, Trash2, Sliders } from 'lucide-react'
import { SliderControl, SegmentedControl, ToggleControl } from '../components/Controls'

type GravityPreset = 'solar' | 'figure8' | 'binary' | 'chaos'

interface Vec3 {
  x: number
  y: number
  z: number
}

interface Body {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  ax: number
  ay: number
  az: number
  mass: number
  radius: number
  color: string
  glow: string
  trail: Vec3[]
}

interface FlashRing {
  x: number
  y: number
  z: number
  radius: number
  alpha: number
  color: string
}

interface GravitySimProps {
  showControls: boolean
}

const BODY_COLORS = [
  { color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.7)' },
  { color: '#c084fc', glow: 'rgba(192, 132, 252, 0.7)' },
  { color: '#34d399', glow: 'rgba(52, 211, 153, 0.7)' },
  { color: '#fb7185', glow: 'rgba(251, 113, 133, 0.7)' },
  { color: '#fbbf24', glow: 'rgba(251, 191, 36, 0.75)' },
]

function massToRadius(mass: number): number {
  return Math.max(3.5, Math.min(24, Math.cbrt(mass) * 1.45))
}

const SOFTENING2 = 144

// All presets use world coordinates centered at (0, 0, 0)
function createPresetBodies(
  preset: GravityPreset,
  G: number,
  is3D: boolean
): Body[] {
  const makeBody = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    mass: number,
    color: string,
    glow: string,
    radiusOverride?: number
  ): Body => ({
    x,
    y,
    z,
    vx,
    vy,
    vz,
    ax: 0,
    ay: 0,
    az: 0,
    mass,
    radius: radiusOverride ?? massToRadius(mass),
    color,
    glow,
    trail: [],
  })

  if (preset === 'solar') {
    const sunMass = 1600
    const sun = makeBody(0, 0, 0, 0, 0, 0, sunMass, '#fbbf24', 'rgba(251, 191, 36, 0.85)')
    const bodies: Body[] = [sun]
    const orbits = [
      { r: 95, m: 0.6, rad: 4.8, color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.75)', angle: 0.4, inc: 0.14 },
      { r: 165, m: 1.2, rad: 6.2, color: '#34d399', glow: 'rgba(52, 211, 153, 0.75)', angle: 2.3, inc: -0.18 },
      { r: 245, m: 1.8, rad: 7.4, color: '#c084fc', glow: 'rgba(192, 132, 252, 0.75)', angle: 4.1, inc: 0.24 },
      { r: 330, m: 0.9, rad: 5.4, color: '#fb7185', glow: 'rgba(251, 113, 133, 0.75)', angle: 5.4, inc: -0.28 },
    ]
    let pxSum = 0
    let pySum = 0
    let pzSum = 0
    for (const o of orbits) {
      // Exact circular orbital speed for softened gravity
      const dist3 = Math.pow(o.r * o.r + SOFTENING2, 1.5)
      const v = o.r * Math.sqrt((G * sunMass) / dist3)
      const x = Math.cos(o.angle) * o.r
      const y = Math.sin(o.angle) * o.r
      const tilt = is3D ? o.inc : 0
      const vx = -Math.sin(o.angle) * v * Math.cos(tilt)
      const vy = Math.cos(o.angle) * v * Math.cos(tilt)
      const vz = v * Math.sin(tilt)
      pxSum += o.m * vx
      pySum += o.m * vy
      pzSum += o.m * vz
      bodies.push(makeBody(x, y, 0, vx, vy, vz, o.m, o.color, o.glow, o.rad))
    }
    // Zero total momentum so the solar system stays centered
    sun.vx = -pxSum / sunMass
    sun.vy = -pySum / sunMass
    sun.vz = -pzSum / sunMass
    return bodies
  }

  if (preset === 'figure8') {
    const L = Math.min(window.innerWidth, window.innerHeight) * 0.24
    const m = 320
    const vScale = Math.sqrt((G * m) / L)

    const x1 = 0.97000436 * L
    const y1 = -0.24308753 * L
    const vx3 = -0.93240737 * vScale
    const vy3 = -0.86473146 * vScale

    return [
      makeBody(
        x1,
        y1,
        0,
        -vx3 * 0.5,
        -vy3 * 0.5,
        0,
        m,
        '#00f0ff',
        'rgba(0, 240, 255, 0.8)'
      ),
      makeBody(
        -x1,
        -y1,
        0,
        -vx3 * 0.5,
        -vy3 * 0.5,
        0,
        m,
        '#d946ef',
        'rgba(217, 70, 239, 0.8)'
      ),
      makeBody(0, 0, 0, vx3, vy3, 0, m, '#fbbf24', 'rgba(251, 191, 36, 0.85)'),
    ]
  }

  if (preset === 'binary') {
    const mStar = 750
    const sep = 58
    const pairDist = 2 * sep
    const pairDist3 = Math.pow(pairDist * pairDist + SOFTENING2, 1.5)
    const vStar = Math.sqrt((G * mStar * sep * pairDist) / pairDist3)
    const outerR1 = 285
    const outerR2 = 385
    const vOut1 = outerR1 * Math.sqrt((G * (2 * mStar)) / Math.pow(outerR1 * outerR1 + SOFTENING2, 1.5))
    const vOut2 = outerR2 * Math.sqrt((G * (2 * mStar)) / Math.pow(outerR2 * outerR2 + SOFTENING2, 1.5))
    const t1 = is3D ? 0.24 : 0
    const t2 = is3D ? -0.3 : 0

    return [
      makeBody(-sep, 0, 0, 0, -vStar, 0, mStar, '#fbbf24', 'rgba(251, 191, 36, 0.85)'),
      makeBody(sep, 0, 0, 0, vStar, 0, mStar, '#38bdf8', 'rgba(56, 189, 248, 0.85)'),
      makeBody(
        0,
        -outerR1,
        0,
        vOut1 * Math.cos(t1),
        0,
        vOut1 * Math.sin(t1),
        0.8,
        '#34d399',
        'rgba(52, 211, 153, 0.75)',
        5.8
      ),
      makeBody(
        0,
        outerR2,
        0,
        -vOut2 * Math.cos(t2),
        0,
        vOut2 * Math.sin(t2),
        0.6,
        '#f472b6',
        'rgba(244, 114, 182, 0.75)',
        5.2
      ),
    ]
  }

  // Chaos: two small clusters approaching each other
  const zOff = is3D ? 38 : 0
  const bodies: Body[] = [
    makeBody(-170, -35, zOff, 38, 12, is3D ? -6 : 0, 620, '#fbbf24', 'rgba(251, 191, 36, 0.85)'),
    makeBody(170, 35, -zOff, -38, -12, is3D ? 6 : 0, 620, '#c084fc', 'rgba(192, 132, 252, 0.85)'),
  ]
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1
    const idx = i % 3
    const angle = idx * 2.1 + (side > 0 ? 0.8 : 0)
    const r = 55 + idx * 28
    const bx = side * 170 + Math.cos(angle) * r
    const by = side * 35 + Math.sin(angle) * r
    const bz = side * -zOff + (is3D ? (idx - 1) * 18 : 0)
    const vOrb = Math.sqrt((G * 620) / r)
    const palette = BODY_COLORS[i % BODY_COLORS.length]
    bodies.push(
      makeBody(
        bx,
        by,
        bz,
        side * -38 - Math.sin(angle) * vOrb,
        side * -12 + Math.cos(angle) * vOrb,
        is3D ? (idx % 2 === 0 ? 18 : -18) : 0,
        18 + idx * 6,
        palette.color,
        palette.glow
      )
    )
  }
  return bodies
}

export const GravitySim: React.FC<GravitySimProps> = ({ showControls }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const [is3D, setIs3D] = useState(false)
  const [autoRotate3D, setAutoRotate3D] = useState(false)
  const [preset, setPreset] = useState<GravityPreset>('solar')
  const [gravityG, setGravityG] = useState(1400)
  const [timeScale, setTimeScale] = useState(1.0)
  const [spawnMass, setSpawnMass] = useState(40)
  const [showMesh, setShowMesh] = useState(true)
  const [showTrails, setShowTrails] = useState(true)
  const [allowMerge, setAllowMerge] = useState(false)
  const [paused, setPaused] = useState(false)
  const [stats, setStats] = useState({ count: 5, totalMass: 1504 })

  const paramsRef = useRef({
    is3D,
    autoRotate3D,
    preset,
    gravityG,
    timeScale,
    spawnMass,
    showMesh,
    showTrails,
    allowMerge,
    paused,
  })

  useEffect(() => {
    paramsRef.current = {
      is3D,
      autoRotate3D,
      preset,
      gravityG,
      timeScale,
      spawnMass,
      showMesh,
      showTrails,
      allowMerge,
      paused,
    }
  }, [
    is3D,
    autoRotate3D,
    preset,
    gravityG,
    timeScale,
    spawnMass,
    showMesh,
    showTrails,
    allowMerge,
    paused,
  ])

  const actionRef = useRef<{ type: 'none' | 'preset' | 'clear'; seq: number }>({
    type: 'none',
    seq: 0,
  })

  const triggerPreset = useCallback((next: GravityPreset) => {
    setPreset(next)
    paramsRef.current.preset = next
    const shouldMerge = next !== 'solar' && next !== 'binary'
    setAllowMerge(shouldMerge)
    paramsRef.current.allowMerge = shouldMerge
    actionRef.current = { type: 'preset', seq: actionRef.current.seq + 1 }
  }, [])

  const handleReset = useCallback(() => {
    actionRef.current = { type: 'preset', seq: actionRef.current.seq + 1 }
  }, [])

  const handleClear = useCallback(() => {
    actionRef.current = { type: 'clear', seq: actionRef.current.seq + 1 }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = canvas.clientWidth || window.innerWidth * 2
    let height = canvas.clientHeight || window.innerHeight * 2
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5)

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      width = canvas.clientWidth || window.innerWidth * 2
      height = canvas.clientHeight || window.innerHeight * 2
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    // Subtle background starfield
    const stars = Array.from({ length: 340 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() * 1.2 + 0.3,
      a: Math.random() * 0.45 + 0.12,
    }))

    let bodies: Body[] = createPresetBodies(
      paramsRef.current.preset,
      paramsRef.current.gravityG,
      paramsRef.current.is3D
    )
    const flashes: FlashRing[] = []

    const computeAccelerations = (list: Body[], G: number) => {
      const n = list.length
      for (let i = 0; i < n; i++) {
        list[i].ax = 0
        list[i].ay = 0
        list[i].az = 0
      }
      for (let i = 0; i < n; i++) {
        const bi = list[i]
        for (let j = i + 1; j < n; j++) {
          const bj = list[j]
          const dx = bj.x - bi.x
          const dy = bj.y - bi.y
          const dz = bj.z - bi.z
          const dist2 = dx * dx + dy * dy + dz * dz + SOFTENING2
          const invDist = 1 / Math.sqrt(dist2)
          const invDist3 = invDist * invDist * invDist
          const f = G * invDist3
          bi.ax += dx * f * bj.mass
          bi.ay += dy * f * bj.mass
          bi.az += dz * f * bj.mass
          bj.ax -= dx * f * bi.mass
          bj.ay -= dy * f * bi.mass
          bj.az -= dz * f * bi.mass
        }
      }
    }

    computeAccelerations(bodies, paramsRef.current.gravityG)

    // 3D Orbit Camera state
    let yaw = 0.55
    let pitch = 0.58 // ~33 deg looking down onto the orbital plane
    const CAM_DIST = 920

    const project3D = (wx: number, wy: number, wz: number) => {
      const cx = width * 0.5
      const cy = height * 0.5
      const cosY = Math.cos(yaw)
      const sinY = Math.sin(yaw)
      const cosP = Math.cos(pitch)
      const sinP = Math.sin(pitch)

      // Rotate around vertical Z axis (yaw) in orbital plane (wx, wy)
      const x1 = wx * cosY - wy * sinY
      const y1 = wx * sinY + wy * cosY

      // Tilt pitch so we look down onto the (x, y) plane; wz is height (up = +wz)
      const zCam = y1 * cosP - wz * sinP
      const yScreen = y1 * sinP + wz * cosP

      const persp = CAM_DIST / Math.max(120, CAM_DIST - zCam)
      return {
        sx: cx + x1 * persp,
        sy: cy - yScreen * persp,
        persp,
        zCam,
      }
    }

    // Raycast screen pixel onto the z = 0 orbital plane (for Shift+drag launching in 3D)
    const screenToOrbitalPlane = (sx: number, sy: number): { x: number; y: number } => {
      const cx = width * 0.5
      const cy = height * 0.5
      if (!paramsRef.current.is3D) {
        return { x: sx - cx, y: sy - cy }
      }
      // Invert project3D for wz = 0:
      // yScreen = y1 * sinP, zCam = y1 * cosP, persp = CAM_DIST / (CAM_DIST - y1 * cosP)
      // sy_rel = cy - sy = yScreen * persp = y1 * sinP * CAM_DIST / (CAM_DIST - y1 * cosP)
      const syRel = cy - sy
      const sxRel = sx - cx
      const cosP = Math.cos(pitch)
      const sinP = Math.sin(pitch)
      const denom = sinP * CAM_DIST + syRel * cosP
      const y1 = Math.abs(denom) > 1e-3 ? (syRel * CAM_DIST) / denom : 0
      const zCam = y1 * cosP
      const persp = CAM_DIST / Math.max(120, CAM_DIST - zCam)
      const x1 = sxRel / persp

      const cosY = Math.cos(yaw)
      const sinY = Math.sin(yaw)
      return {
        x: x1 * cosY + y1 * sinY,
        y: -x1 * sinY + y1 * cosY,
      }
    }

    // Pointer interaction state
    let modeDrag: 'none' | 'launch' | 'orbit' = 'none'
    let dragStart: { x: number; y: number } | null = null
    let dragCurr: { x: number; y: number } | null = null
    let prevClientX = 0
    let prevClientY = 0
    let colorIdx = 0

    const toCanvasCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect()
      return {
        sx: ((clientX - rect.left) * width) / rect.width,
        sy: ((clientY - rect.top) * height) / rect.height,
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      const { sx, sy } = toCanvasCoords(e.clientX, e.clientY)
      if (paramsRef.current.is3D && !e.shiftKey) {
        modeDrag = 'orbit'
        prevClientX = e.clientX
        prevClientY = e.clientY
      } else {
        modeDrag = 'launch'
        const pt = screenToOrbitalPlane(sx, sy)
        dragStart = pt
        dragCurr = pt
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      if (modeDrag === 'orbit') {
        const dx = e.clientX - prevClientX
        const dy = e.clientY - prevClientY
        prevClientX = e.clientX
        prevClientY = e.clientY
        yaw += dx * 0.007
        pitch = Math.max(-1.45, Math.min(1.45, pitch + dy * 0.007))
      } else if (modeDrag === 'launch' && dragStart) {
        const { sx, sy } = toCanvasCoords(e.clientX, e.clientY)
        dragCurr = screenToOrbitalPlane(sx, sy)
      }
    }

    const onPointerUp = () => {
      if (modeDrag === 'launch' && dragStart && dragCurr) {
        const vx = (dragStart.x - dragCurr.x) * 1.9
        const vy = (dragStart.y - dragCurr.y) * 1.9
        const pal = BODY_COLORS[colorIdx % BODY_COLORS.length]
        colorIdx++
        const m = paramsRef.current.spawnMass
        bodies.push({
          x: dragStart.x,
          y: dragStart.y,
          z: 0,
          vx,
          vy,
          vz: paramsRef.current.is3D ? (Math.random() - 0.5) * 35 : 0,
          ax: 0,
          ay: 0,
          az: 0,
          mass: m,
          radius: massToRadius(m),
          color: m >= 500 ? '#fbbf24' : pal.color,
          glow: m >= 500 ? 'rgba(251, 191, 36, 0.85)' : pal.glow,
          trail: [],
        })
        computeAccelerations(bodies, paramsRef.current.gravityG)
      }
      modeDrag = 'none'
      dragStart = null
      dragCurr = null
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)

    let lastActionSeq = actionRef.current.seq
    let lastTime = performance.now()
    let frameTick = 0
    let animId = 0

    const render = (now: number) => {
      const rawDt = Math.min(0.033, (now - lastTime) / 1000)
      lastTime = now
      const p = paramsRef.current
      frameTick++

      if (actionRef.current.seq !== lastActionSeq) {
        lastActionSeq = actionRef.current.seq
        flashes.length = 0
        if (actionRef.current.type === 'clear') {
          bodies = []
        } else {
          bodies = createPresetBodies(p.preset, p.gravityG, p.is3D)
          computeAccelerations(bodies, p.gravityG)
        }
      }

      if (p.is3D && p.autoRotate3D && modeDrag !== 'orbit') {
        yaw += rawDt * 0.24
      }

      // Physics substeps (Velocity Verlet in 3D)
      if (!p.paused && bodies.length > 0) {
        const substeps = 4
        const dt = (rawDt * p.timeScale) / substeps

        for (let s = 0; s < substeps; s++) {
          for (let i = 0; i < bodies.length; i++) {
            const b = bodies[i]
            b.vx += 0.5 * b.ax * dt
            b.vy += 0.5 * b.ay * dt
            b.vz += 0.5 * b.az * dt
            b.x += b.vx * dt
            b.y += b.vy * dt
            b.z += b.vz * dt
            if (!p.is3D) {
              b.z *= 0.96
              b.vz *= 0.96
            }
          }

          computeAccelerations(bodies, p.gravityG)

          for (let i = 0; i < bodies.length; i++) {
            const b = bodies[i]
            b.vx += 0.5 * b.ax * dt
            b.vy += 0.5 * b.ay * dt
            b.vz += 0.5 * b.az * dt
          }

          // Optional inelastic merging on collision
          if (p.allowMerge && bodies.length > 1) {
            for (let i = 0; i < bodies.length; i++) {
              for (let j = i + 1; j < bodies.length; j++) {
                const a = bodies[i]
                const b = bodies[j]
                const dist = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
                if (dist < (a.radius + b.radius) * 0.78) {
                  const totalMass = a.mass + b.mass
                  const heavier = a.mass >= b.mass ? a : b
                  const merged: Body = {
                    x: (a.x * a.mass + b.x * b.mass) / totalMass,
                    y: (a.y * a.mass + b.y * b.mass) / totalMass,
                    z: (a.z * a.mass + b.z * b.mass) / totalMass,
                    vx: (a.vx * a.mass + b.vx * b.mass) / totalMass,
                    vy: (a.vy * a.mass + b.vy * b.mass) / totalMass,
                    vz: (a.vz * a.mass + b.vz * b.mass) / totalMass,
                    ax: 0,
                    ay: 0,
                    az: 0,
                    mass: totalMass,
                    radius: massToRadius(totalMass),
                    color: heavier.color,
                    glow: heavier.glow,
                    trail: heavier.trail.slice(-60),
                  }
                  flashes.push({
                    x: merged.x,
                    y: merged.y,
                    z: merged.z,
                    radius: merged.radius + 4,
                    alpha: 1,
                    color: merged.color,
                  })
                  bodies.splice(j, 1)
                  bodies[i] = merged
                  computeAccelerations(bodies, p.gravityG)
                  break
                }
              }
            }
          }
        }

        // Record trails
        if (frameTick % 2 === 0) {
          for (let i = 0; i < bodies.length; i++) {
            const b = bodies[i]
            b.trail.push({ x: b.x, y: b.y, z: b.z })
            if (b.trail.length > 150) {
              b.trail.shift()
            }
          }
        }
      }

      if (frameTick % 12 === 0) {
        let totalMass = 0
        for (let i = 0; i < bodies.length; i++) totalMass += bodies[i].mass
        setStats({ count: bodies.length, totalMass: Math.round(totalMass) })
      }

      const cx = width * 0.5
      const cy = height * 0.5

      const toScreen = (wx: number, wy: number, wz: number) => {
        if (!p.is3D) {
          return { sx: cx + wx, sy: cy + wy, persp: 1, zCam: 0 }
        }
        return project3D(wx, wy, wz)
      }

      // --- DRAWING ---
      ctx.fillStyle = '#040710'
      ctx.fillRect(0, 0, width, height)

      // Background stars
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i]
        ctx.fillStyle = `rgba(226, 232, 240, ${s.a})`
        ctx.beginPath()
        ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2)
        ctx.fill()
      }

      // Deformable Spacetime Mesh (2D in-plane pinch OR 3D relativistic gravity-well funnels)
      if (p.showMesh) {
        if (!p.is3D) {
          const spacing = 52
          const cols = Math.ceil(width / spacing) + 2
          const rows = Math.ceil(height / spacing) + 2
          const gridX = new Float32Array(cols * rows)
          const gridY = new Float32Array(cols * rows)

          for (let r = 0; r < rows; r++) {
            const gy = (r - 0.5) * spacing - cy
            for (let c = 0; c < cols; c++) {
              const gx = (c - 0.5) * spacing - cx
              let dxTotal = 0
              let dyTotal = 0

              for (let k = 0; k < bodies.length; k++) {
                const b = bodies[k]
                const dx = b.x - gx
                const dy = b.y - gy
                const d2 = dx * dx + dy * dy + 1600
                const dist = Math.sqrt(d2)
                const pull = Math.min(dist * 0.72, (b.mass * 1.15) / dist)
                dxTotal += (dx / dist) * pull
                dyTotal += (dy / dist) * pull
              }

              const idx = c + r * cols
              gridX[idx] = cx + gx + dxTotal
              gridY[idx] = cy + gy + dyTotal
            }
          }

          ctx.save()
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.14)'
          ctx.lineWidth = 1
          ctx.beginPath()
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols - 1; c++) {
              const i0 = c + r * cols
              const i1 = i0 + 1
              ctx.moveTo(gridX[i0], gridY[i0])
              ctx.lineTo(gridX[i1], gridY[i1])
            }
          }
          for (let c = 0; c < cols; c++) {
            for (let r = 0; r < rows - 1; r++) {
              const i0 = c + r * cols
              const i1 = i0 + cols
              ctx.moveTo(gridX[i0], gridY[i0])
              ctx.lineTo(gridX[i1], gridY[i1])
            }
          }
          ctx.stroke()
          ctx.restore()
        } else {
          // 3D Relativistic Gravity Well Rubber-Sheet Mesh (wide & smooth funnel)
          const extent = 820
          const steps = 34
          const stepSize = (extent * 2) / steps
          const count = steps + 1
          const projX = new Float32Array(count * count)
          const projY = new Float32Array(count * count)
          const depthVal = new Float32Array(count * count)

          for (let r = 0; r < count; r++) {
            const wy = -extent + r * stepSize
            for (let c = 0; c < count; c++) {
              const wx = -extent + c * stepSize
              let well = 0
              for (let k = 0; k < bodies.length; k++) {
                const b = bodies[k]
                const dx = wx - b.x
                const dy = wy - b.y
                const dist = Math.sqrt(dx * dx + dy * dy + 5200)
                well -= (b.mass * 22) / dist
              }
              well = Math.max(-320, well)
              const pt = project3D(wx, wy, well - 18)
              const idx = c + r * count
              projX[idx] = pt.sx
              projY[idx] = pt.sy
              depthVal[idx] = -well
            }
          }

          ctx.save()
          ctx.lineWidth = 1
          for (let r = 0; r < count; r++) {
            for (let c = 0; c < count; c++) {
              const i0 = c + r * count
              const glowFactor = Math.min(1, depthVal[i0] / 165)
              const strokeCol = `rgba(251, ${Math.round(191 - glowFactor * 45)}, ${Math.round(
                36 + glowFactor * 95
              )}, ${(0.11 + glowFactor * 0.34).toFixed(3)})`

              if (c < count - 1) {
                const i1 = i0 + 1
                ctx.strokeStyle = strokeCol
                ctx.beginPath()
                ctx.moveTo(projX[i0], projY[i0])
                ctx.lineTo(projX[i1], projY[i1])
                ctx.stroke()
              }
              if (r < count - 1) {
                const i2 = i0 + count
                ctx.strokeStyle = strokeCol
                ctx.beginPath()
                ctx.moveTo(projX[i0], projY[i0])
                ctx.lineTo(projX[i2], projY[i2])
                ctx.stroke()
              }
            }
          }
          ctx.restore()
        }
      }

      // Draw orbital trails
      if (p.showTrails) {
        for (let i = 0; i < bodies.length; i++) {
          const b = bodies[i]
          const len = b.trail.length
          if (len < 2) continue
          ctx.save()
          ctx.lineCap = 'round'
          for (let t = 1; t < len; t++) {
            const p0 = toScreen(b.trail[t - 1].x, b.trail[t - 1].y, b.trail[t - 1].z)
            const p1 = toScreen(b.trail[t].x, b.trail[t].y, b.trail[t].z)
            const alpha = (t / len) * 0.65
            ctx.strokeStyle = b.color
            ctx.globalAlpha = alpha
            ctx.lineWidth = Math.max(
              1,
              (t / len) * Math.min(3, b.radius * 0.4) * p1.persp
            )
            ctx.beginPath()
            ctx.moveTo(p0.sx, p0.sy)
            ctx.lineTo(p1.sx, p1.sy)
            ctx.stroke()
          }
          ctx.restore()
        }
      }

      // Draw collision flash rings
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i]
        f.radius += 110 * rawDt
        f.alpha -= 2.2 * rawDt
        if (f.alpha <= 0) {
          flashes.splice(i, 1)
          continue
        }
        const pt = toScreen(f.x, f.y, f.z)
        ctx.save()
        ctx.beginPath()
        ctx.arc(pt.sx, pt.sy, f.radius * pt.persp, 0, Math.PI * 2)
        ctx.strokeStyle = f.color
        ctx.globalAlpha = f.alpha
        ctx.lineWidth = 2.5
        ctx.stroke()
        ctx.restore()
      }

      // Project & depth-sort bodies for accurate 3D occlusion
      const projectedBodies = bodies.map((b) => ({
        b,
        pt: toScreen(b.x, b.y, b.z),
      }))
      if (p.is3D) {
        projectedBodies.sort((a, c) => a.pt.zCam - c.pt.zCam)
      }

      for (let i = 0; i < projectedBodies.length; i++) {
        const { b, pt } = projectedBodies[i]
        const drawR = Math.max(2.2, b.radius * pt.persp)
        ctx.save()
        ctx.shadowColor = b.glow
        ctx.shadowBlur = Math.min(34, drawR * 2.4)
        ctx.beginPath()
        ctx.arc(pt.sx, pt.sy, drawR, 0, Math.PI * 2)
        ctx.fillStyle = b.color
        ctx.fill()

        ctx.shadowBlur = 0
        ctx.beginPath()
        ctx.arc(pt.sx, pt.sy, drawR * 0.45, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
        ctx.fill()
        ctx.restore()
      }

      // Draw launch vector & predicted orbital path when dragging
      if (modeDrag === 'launch' && dragStart && dragCurr) {
        const vx0 = (dragStart.x - dragCurr.x) * 1.9
        const vy0 = (dragStart.y - dragCurr.y) * 1.9

        ctx.save()
        let px = dragStart.x
        let py = dragStart.y
        let pz = 0
        let pvx = vx0
        let pvy = vy0
        let pvz = 0
        const simDt = 0.025

        const startPt = toScreen(px, py, pz)
        ctx.beginPath()
        ctx.moveTo(startPt.sx, startPt.sy)
        for (let step = 0; step < 75; step++) {
          let ax = 0
          let ay = 0
          let az = 0
          for (let k = 0; k < bodies.length; k++) {
            const b = bodies[k]
            const dx = b.x - px
            const dy = b.y - py
            const dz = b.z - pz
            const d2 = dx * dx + dy * dy + dz * dz + SOFTENING2
            const inv = 1 / Math.sqrt(d2)
            const f = p.gravityG * b.mass * inv * inv * inv
            ax += dx * f
            ay += dy * f
            az += dz * f
          }
          pvx += ax * simDt
          pvy += ay * simDt
          pvz += az * simDt
          px += pvx * simDt
          py += pvy * simDt
          pz += pvz * simDt
          const nextPt = toScreen(px, py, pz)
          ctx.lineTo(nextPt.sx, nextPt.sy)
        }
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)'
        ctx.lineWidth = 1.6
        ctx.setLineDash([5, 6])
        ctx.stroke()

        const currPt = toScreen(dragCurr.x, dragCurr.y, 0)
        ctx.setLineDash([])
        ctx.beginPath()
        ctx.moveTo(startPt.sx, startPt.sy)
        ctx.lineTo(currPt.sx, currPt.sy)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)'
        ctx.lineWidth = 1.5
        ctx.stroke()

        const rPrev = massToRadius(p.spawnMass) * startPt.persp
        ctx.beginPath()
        ctx.arc(startPt.sx, startPt.sy, rPrev, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(251, 191, 36, 0.35)'
        ctx.fill()
        ctx.strokeStyle = '#fbbf24'
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.restore()
      }

      animId = requestAnimationFrame(render)
    }

    animId = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', resize)
      canvas.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
    }
  }, [])

  return (
    <>
      <canvas ref={canvasRef} className="sim-canvas" />

      <div className="telemetry-bar">
        <div className="telemetry-chip glass-panel">
          <span className="t-key">Vista</span>
          <span className="t-val accent">{is3D ? '3D' : '2D'}</span>
        </div>
        <div className="telemetry-chip glass-panel">
          <span className="t-key">Cuerpos</span>
          <span className="t-val accent">{stats.count}</span>
        </div>
        <div className="telemetry-chip glass-panel">
          <span className="t-key">Masa total</span>
          <span className="t-val">{stats.totalMass} M☉</span>
        </div>
        {is3D && (
          <div className="telemetry-chip glass-panel">
            <span className="t-key">3D</span>
            <span className="t-val">Arrastrá: rotar • Shift+arrastrar: lanzar</span>
          </div>
        )}
      </div>

      <aside className={`control-panel glass-panel ${showControls ? '' : 'collapsed'}`}>
        <div className="panel-header">
          <div className="panel-title">
            <Sliders size={14} />
            <span>Parámetros Orbitales</span>
          </div>
        </div>

        <div className="panel-body">
          <ToggleControl
            label="Modo 3D (Pozo gravitacional)"
            checked={is3D}
            onChange={setIs3D}
          />

          {is3D && (
            <ToggleControl
              label="Auto-rotar cámara 3D"
              checked={autoRotate3D}
              onChange={setAutoRotate3D}
            />
          )}

          <div className="panel-divider" />

          <SegmentedControl<GravityPreset>
            label="Escenarios clásicos"
            value={preset}
            columns={2}
            options={[
              { value: 'solar', label: 'Sistema Solar' },
              { value: 'figure8', label: '3 Cuerpos (∞)' },
              { value: 'binary', label: 'Estrella Binaria' },
              { value: 'chaos', label: 'Colisión' },
            ]}
            onChange={triggerPreset}
          />

          <div className="panel-divider" />

          <SliderControl
            label="Masa al lanzar"
            value={spawnMass}
            min={10}
            max={900}
            step={10}
            displayValue={`${spawnMass} M`}
            onChange={setSpawnMass}
          />

          <SliderControl
            label="Constante gravitacional (G)"
            value={gravityG}
            min={400}
            max={3000}
            step={50}
            displayValue={gravityG.toFixed(0)}
            onChange={setGravityG}
          />

          <SliderControl
            label="Velocidad del tiempo"
            value={timeScale}
            min={0.2}
            max={2.5}
            step={0.1}
            displayValue={`${timeScale.toFixed(1)}×`}
            onChange={setTimeScale}
          />

          <ToggleControl
            label="Malla de espacio-tiempo"
            checked={showMesh}
            onChange={setShowMesh}
          />

          <ToggleControl
            label="Estelas orbitales"
            checked={showTrails}
            onChange={setShowTrails}
          />

          <ToggleControl
            label="Fusiones al colisionar"
            checked={allowMerge}
            onChange={setAllowMerge}
          />

          <div className="action-row">
            <button
              type="button"
              className="action-btn primary"
              onClick={() => setPaused((prev) => !prev)}
            >
              {paused ? <Play size={14} /> : <Pause size={14} />}
              <span>{paused ? 'Seguir' : 'Pausa'}</span>
            </button>
            <button
              type="button"
              className="action-btn"
              onClick={handleReset}
              title="Reiniciar escenario"
            >
              <RotateCcw size={14} />
              <span>Reset</span>
            </button>
            <button
              type="button"
              className="action-btn"
              onClick={handleClear}
              title="Vaciar espacio"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
