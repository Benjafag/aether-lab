import React, { useEffect, useRef, useState, useCallback } from 'react'
import { Play, Pause, RotateCcw, Trash2, Sliders } from 'lucide-react'
import { SliderControl, SegmentedControl, ToggleControl } from '../components/Controls'

type GravityPreset = 'solar' | 'figure8' | 'binary' | 'chaos'

interface Body {
  x: number
  y: number
  vx: number
  vy: number
  ax: number
  ay: number
  mass: number
  radius: number
  color: string
  glow: string
  trail: { x: number; y: number }[]
}

interface FlashRing {
  x: number
  y: number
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

function createPresetBodies(
  preset: GravityPreset,
  cx: number,
  cy: number,
  G: number
): Body[] {
  const makeBody = (
    x: number,
    y: number,
    vx: number,
    vy: number,
    mass: number,
    color: string,
    glow: string
  ): Body => ({
    x,
    y,
    vx,
    vy,
    ax: 0,
    ay: 0,
    mass,
    radius: massToRadius(mass),
    color,
    glow,
    trail: [],
  })

  if (preset === 'solar') {
    const sunMass = 1400
    const bodies: Body[] = [
      makeBody(cx, cy, 0, 0, sunMass, '#fbbf24', 'rgba(251, 191, 36, 0.85)'),
    ]
    const orbits = [
      { r: 95, m: 14, color: '#38bdf8', glow: 'rgba(56, 189, 248, 0.75)', angle: 0.4 },
      { r: 160, m: 28, color: '#34d399', glow: 'rgba(52, 211, 153, 0.75)', angle: 2.3 },
      { r: 235, m: 42, color: '#c084fc', glow: 'rgba(192, 132, 252, 0.75)', angle: 4.1 },
      { r: 315, m: 20, color: '#fb7185', glow: 'rgba(251, 113, 133, 0.75)', angle: 5.4 },
    ]
    for (const o of orbits) {
      const v = Math.sqrt((G * sunMass) / o.r)
      const x = cx + Math.cos(o.angle) * o.r
      const y = cy + Math.sin(o.angle) * o.r
      const vx = -Math.sin(o.angle) * v
      const vy = Math.cos(o.angle) * v
      bodies.push(makeBody(x, y, vx, vy, o.m, o.color, o.glow))
    }
    return bodies
  }

  if (preset === 'figure8') {
    // Classic Chenciner & Montgomery Figure-8 3-body solution scaled to screen
    const L = Math.min(window.innerWidth, window.innerHeight) * 0.24
    const m = 320
    const vScale = Math.sqrt((G * m) / L)

    const x1 = 0.97000436 * L
    const y1 = -0.24308753 * L
    const vx3 = -0.93240737 * vScale
    const vy3 = -0.86473146 * vScale

    return [
      makeBody(
        cx + x1,
        cy + y1,
        -vx3 * 0.5,
        -vy3 * 0.5,
        m,
        '#00f0ff',
        'rgba(0, 240, 255, 0.8)'
      ),
      makeBody(
        cx - x1,
        cy - y1,
        -vx3 * 0.5,
        -vy3 * 0.5,
        m,
        '#d946ef',
        'rgba(217, 70, 239, 0.8)'
      ),
      makeBody(cx, cy, vx3, vy3, m, '#fbbf24', 'rgba(251, 191, 36, 0.85)'),
    ]
  }

  if (preset === 'binary') {
    const mStar = 750
    const sep = 82
    const vStar = Math.sqrt((G * mStar) / (4 * sep))
    const outerR1 = 235
    const outerR2 = 310
    const vOut1 = Math.sqrt((G * (2 * mStar)) / outerR1)
    const vOut2 = Math.sqrt((G * (2 * mStar)) / outerR2)

    return [
      makeBody(cx - sep, cy, 0, -vStar, mStar, '#fbbf24', 'rgba(251, 191, 36, 0.85)'),
      makeBody(cx + sep, cy, 0, vStar, mStar, '#38bdf8', 'rgba(56, 189, 248, 0.85)'),
      makeBody(cx, cy - outerR1, vOut1, 0, 22, '#34d399', 'rgba(52, 211, 153, 0.75)'),
      makeBody(cx, cy + outerR2, -vOut2, 0, 18, '#f472b6', 'rgba(244, 114, 182, 0.75)'),
    ]
  }

  // Chaos: two small clusters approaching each other
  const bodies: Body[] = [
    makeBody(cx - 170, cy - 35, 38, 12, 620, '#fbbf24', 'rgba(251, 191, 36, 0.85)'),
    makeBody(cx + 170, cy + 35, -38, -12, 620, '#c084fc', 'rgba(192, 132, 252, 0.85)'),
  ]
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1
    const idx = i % 3
    const angle = idx * 2.1 + (side > 0 ? 0.8 : 0)
    const r = 55 + idx * 28
    const bx = cx + side * 170 + Math.cos(angle) * r
    const by = cy + side * 35 + Math.sin(angle) * r
    const vOrb = Math.sqrt((G * 620) / r)
    const palette = BODY_COLORS[i % BODY_COLORS.length]
    bodies.push(
      makeBody(
        bx,
        by,
        side * -38 - Math.sin(angle) * vOrb,
        side * -12 + Math.cos(angle) * vOrb,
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

  const [preset, setPreset] = useState<GravityPreset>('solar')
  const [gravityG, setGravityG] = useState(1400)
  const [timeScale, setTimeScale] = useState(1.0)
  const [spawnMass, setSpawnMass] = useState(40)
  const [showMesh, setShowMesh] = useState(true)
  const [showTrails, setShowTrails] = useState(true)
  const [allowMerge, setAllowMerge] = useState(true)
  const [paused, setPaused] = useState(false)
  const [stats, setStats] = useState({ count: 5, totalMass: 1504 })

  const paramsRef = useRef({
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
      preset,
      gravityG,
      timeScale,
      spawnMass,
      showMesh,
      showTrails,
      allowMerge,
      paused,
    }
  }, [preset, gravityG, timeScale, spawnMass, showMesh, showTrails, allowMerge, paused])

  const actionRef = useRef<{ type: 'none' | 'preset' | 'clear'; seq: number }>({
    type: 'none',
    seq: 0,
  })

  const triggerPreset = useCallback((next: GravityPreset) => {
    setPreset(next)
    paramsRef.current.preset = next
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
      width * 0.5,
      height * 0.5,
      paramsRef.current.gravityG
    )
    const flashes: FlashRing[] = []

    const SOFTENING2 = 144 // 12^2 px softening to avoid singularity blow-ups

    const computeAccelerations = (list: Body[], G: number) => {
      const n = list.length
      for (let i = 0; i < n; i++) {
        list[i].ax = 0
        list[i].ay = 0
      }
      for (let i = 0; i < n; i++) {
        const bi = list[i]
        for (let j = i + 1; j < n; j++) {
          const bj = list[j]
          const dx = bj.x - bi.x
          const dy = bj.y - bi.y
          const dist2 = dx * dx + dy * dy + SOFTENING2
          const invDist = 1 / Math.sqrt(dist2)
          const invDist3 = invDist * invDist * invDist
          const f = G * invDist3
          bi.ax += dx * f * bj.mass
          bi.ay += dy * f * bj.mass
          bj.ax -= dx * f * bi.mass
          bj.ay -= dy * f * bi.mass
        }
      }
    }

    computeAccelerations(bodies, paramsRef.current.gravityG)

    // Interactive launch drag state
    let dragStart: { x: number; y: number } | null = null
    let dragCurr: { x: number; y: number } | null = null
    let colorIdx = 0

    const toCanvasCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect()
      return {
        x: ((clientX - rect.left) * width) / rect.width,
        y: ((clientY - rect.top) * height) / rect.height,
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      const { x, y } = toCanvasCoords(e.clientX, e.clientY)
      dragStart = { x, y }
      dragCurr = { x, y }
    }

    const onPointerMove = (e: PointerEvent) => {
      if (!dragStart) return
      dragCurr = toCanvasCoords(e.clientX, e.clientY)
    }

    const onPointerUp = () => {
      if (!dragStart || !dragCurr) return
      const vx = (dragStart.x - dragCurr.x) * 1.9
      const vy = (dragStart.y - dragCurr.y) * 1.9
      const pal = BODY_COLORS[colorIdx % BODY_COLORS.length]
      colorIdx++
      const m = paramsRef.current.spawnMass
      bodies.push({
        x: dragStart.x,
        y: dragStart.y,
        vx,
        vy,
        ax: 0,
        ay: 0,
        mass: m,
        radius: massToRadius(m),
        color: m >= 500 ? '#fbbf24' : pal.color,
        glow: m >= 500 ? 'rgba(251, 191, 36, 0.85)' : pal.glow,
        trail: [],
      })
      computeAccelerations(bodies, paramsRef.current.gravityG)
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
          bodies = createPresetBodies(p.preset, width * 0.5, height * 0.5, p.gravityG)
          computeAccelerations(bodies, p.gravityG)
        }
      }

      // Physics substeps (Velocity Verlet)
      if (!p.paused && bodies.length > 0) {
        const substeps = 4
        const dt = (rawDt * p.timeScale) / substeps

        for (let s = 0; s < substeps; s++) {
          for (let i = 0; i < bodies.length; i++) {
            const b = bodies[i]
            b.vx += 0.5 * b.ax * dt
            b.vy += 0.5 * b.ay * dt
            b.x += b.vx * dt
            b.y += b.vy * dt
          }

          computeAccelerations(bodies, p.gravityG)

          for (let i = 0; i < bodies.length; i++) {
            const b = bodies[i]
            b.vx += 0.5 * b.ax * dt
            b.vy += 0.5 * b.ay * dt
          }

          // Optional inelastic merging on collision
          if (p.allowMerge && bodies.length > 1) {
            for (let i = 0; i < bodies.length; i++) {
              for (let j = i + 1; j < bodies.length; j++) {
                const a = bodies[i]
                const b = bodies[j]
                const dist = Math.hypot(b.x - a.x, b.y - a.y)
                if (dist < (a.radius + b.radius) * 0.78) {
                  const totalMass = a.mass + b.mass
                  const heavier = a.mass >= b.mass ? a : b
                  const merged: Body = {
                    x: (a.x * a.mass + b.x * b.mass) / totalMass,
                    y: (a.y * a.mass + b.y * b.mass) / totalMass,
                    vx: (a.vx * a.mass + b.vx * b.mass) / totalMass,
                    vy: (a.vy * a.mass + b.vy * b.mass) / totalMass,
                    ax: 0,
                    ay: 0,
                    mass: totalMass,
                    radius: massToRadius(totalMass),
                    color: heavier.color,
                    glow: heavier.glow,
                    trail: heavier.trail.slice(-60),
                  }
                  flashes.push({
                    x: merged.x,
                    y: merged.y,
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
            b.trail.push({ x: b.x, y: b.y })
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

      // Deformable Spacetime Mesh
      if (p.showMesh) {
        const spacing = 52
        const cols = Math.ceil(width / spacing) + 2
        const rows = Math.ceil(height / spacing) + 2
        const gridX = new Float32Array(cols * rows)
        const gridY = new Float32Array(cols * rows)

        for (let r = 0; r < rows; r++) {
          const gy = (r - 0.5) * spacing
          for (let c = 0; c < cols; c++) {
            const gx = (c - 0.5) * spacing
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
            gridX[idx] = gx + dxTotal
            gridY[idx] = gy + dyTotal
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
            const alpha = (t / len) * 0.65
            ctx.strokeStyle = b.color
            ctx.globalAlpha = alpha
            ctx.lineWidth = Math.max(1, (t / len) * Math.min(3, b.radius * 0.4))
            ctx.beginPath()
            ctx.moveTo(b.trail[t - 1].x, b.trail[t - 1].y)
            ctx.lineTo(b.trail[t].x, b.trail[t].y)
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
        ctx.save()
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2)
        ctx.strokeStyle = f.color
        ctx.globalAlpha = f.alpha
        ctx.lineWidth = 2.5
        ctx.stroke()
        ctx.restore()
      }

      // Draw bodies
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i]
        ctx.save()
        ctx.shadowColor = b.glow
        ctx.shadowBlur = Math.min(34, b.radius * 2.4)
        ctx.beginPath()
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2)
        ctx.fillStyle = b.color
        ctx.fill()

        // Bright core highlight
        ctx.shadowBlur = 0
        ctx.beginPath()
        ctx.arc(b.x, b.y, b.radius * 0.45, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
        ctx.fill()
        ctx.restore()
      }

      // Draw launch vector & predicted orbital path when dragging
      if (dragStart && dragCurr) {
        const vx0 = (dragStart.x - dragCurr.x) * 1.9
        const vy0 = (dragStart.y - dragCurr.y) * 1.9

        // Predict trajectory of new body against current static/moving field
        ctx.save()
        let px = dragStart.x
        let py = dragStart.y
        let pvx = vx0
        let pvy = vy0
        const simDt = 0.025

        ctx.beginPath()
        ctx.moveTo(px, py)
        for (let step = 0; step < 75; step++) {
          let ax = 0
          let ay = 0
          for (let k = 0; k < bodies.length; k++) {
            const b = bodies[k]
            const dx = b.x - px
            const dy = b.y - py
            const d2 = dx * dx + dy * dy + SOFTENING2
            const inv = 1 / Math.sqrt(d2)
            const f = p.gravityG * b.mass * inv * inv * inv
            ax += dx * f
            ay += dy * f
          }
          pvx += ax * simDt
          pvy += ay * simDt
          px += pvx * simDt
          py += pvy * simDt
          ctx.lineTo(px, py)
        }
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)'
        ctx.lineWidth = 1.6
        ctx.setLineDash([5, 6])
        ctx.stroke()

        // Launch slingshot line
        ctx.setLineDash([])
        ctx.beginPath()
        ctx.moveTo(dragStart.x, dragStart.y)
        ctx.lineTo(dragCurr.x, dragCurr.y)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)'
        ctx.lineWidth = 1.5
        ctx.stroke()

        // Preview body circle
        const rPrev = massToRadius(p.spawnMass)
        ctx.beginPath()
        ctx.arc(dragStart.x, dragStart.y, rPrev, 0, Math.PI * 2)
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
          <span className="t-key">Cuerpos</span>
          <span className="t-val accent">{stats.count}</span>
        </div>
        <div className="telemetry-chip glass-panel">
          <span className="t-key">Masa total</span>
          <span className="t-val">{stats.totalMass} M☉</span>
        </div>
      </div>

      <aside className={`control-panel glass-panel ${showControls ? '' : 'collapsed'}`}>
        <div className="panel-header">
          <div className="panel-title">
            <Sliders size={14} />
            <span>Parámetros Orbitales</span>
          </div>
        </div>

        <div className="panel-body">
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
