import React, { useEffect, useRef, useState, useCallback } from 'react'
import { Play, Pause, RotateCcw, Sliders } from 'lucide-react'
import { SliderControl, SegmentedControl, ToggleControl } from '../components/Controls'

type LorenzPreset = 'butterfly' | 'spiral' | 'hyper'

interface Vec3 {
  x: number
  y: number
  z: number
}

interface Trajectory {
  x: number
  y: number
  z: number
  color: string
  glow: string
  points: Vec3[]
}

interface LorenzSimProps {
  showControls: boolean
}

const TRAJ_COLORS = [
  { color: '#f97316', glow: 'rgba(249, 115, 22, 0.9)' },
  { color: '#00f0ff', glow: 'rgba(0, 240, 255, 0.9)' },
  { color: '#ec4899', glow: 'rgba(236, 72, 153, 0.9)' },
  { color: '#a855f7', glow: 'rgba(168, 85, 247, 0.9)' },
  { color: '#fbbf24', glow: 'rgba(251, 191, 36, 0.9)' },
]

function lorenzDerivs(
  x: number,
  y: number,
  z: number,
  sigma: number,
  rho: number,
  beta: number
): [number, number, number] {
  return [sigma * (y - x), x * (rho - z) - y, x * y - beta * z]
}

function stepLorenzRK4(
  t: Trajectory,
  dt: number,
  sigma: number,
  rho: number,
  beta: number
): void {
  const [dx1, dy1, dz1] = lorenzDerivs(t.x, t.y, t.z, sigma, rho, beta)
  const [dx2, dy2, dz2] = lorenzDerivs(
    t.x + 0.5 * dt * dx1,
    t.y + 0.5 * dt * dy1,
    t.z + 0.5 * dt * dz1,
    sigma,
    rho,
    beta
  )
  const [dx3, dy3, dz3] = lorenzDerivs(
    t.x + 0.5 * dt * dx2,
    t.y + 0.5 * dt * dy2,
    t.z + 0.5 * dt * dz2,
    sigma,
    rho,
    beta
  )
  const [dx4, dy4, dz4] = lorenzDerivs(
    t.x + dt * dx3,
    t.y + dt * dy3,
    t.z + dt * dz3,
    sigma,
    rho,
    beta
  )

  t.x += (dt / 6) * (dx1 + 2 * dx2 + 2 * dx3 + dx4)
  t.y += (dt / 6) * (dy1 + 2 * dy2 + 2 * dy3 + dy4)
  t.z += (dt / 6) * (dz1 + 2 * dz2 + 2 * dz3 + dz4)
}

function createTrajectories(
  count: number,
  sigma: number,
  rho: number,
  beta: number
): Trajectory[] {
  const list: Trajectory[] = []
  for (let i = 0; i < count; i++) {
    const pal = TRAJ_COLORS[i % TRAJ_COLORS.length]
    const traj: Trajectory = {
      x: 1.0 + i * 0.04,
      y: 1.0,
      z: 1.0,
      color: pal.color,
      glow: pal.glow,
      points: [],
    }
    // Pre-warm 320 points so the iconic butterfly wings appear immediately
    for (let s = 0; s < 320; s++) {
      stepLorenzRK4(traj, 0.006, sigma, rho, beta)
      traj.points.push({ x: traj.x, y: traj.y, z: traj.z })
    }
    list.push(traj)
  }
  return list
}

export const LorenzSim: React.FC<LorenzSimProps> = ({ showControls }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const [preset, setPreset] = useState<LorenzPreset>('butterfly')
  const [sigma, setSigma] = useState(10)
  const [rho, setRho] = useState(28)
  const [beta, setBeta] = useState(2.67)
  const [trajCount, setTrajCount] = useState(3)
  const [speed, setSpeed] = useState(1.0)
  const [autoRotate, setAutoRotate] = useState(true)
  const [showAxes, setShowAxes] = useState(true)
  const [paused, setPaused] = useState(false)

  const [telemetry, setTelemetry] = useState({
    x: 0,
    y: 0,
    z: 25,
    points: 320,
  })

  const paramsRef = useRef({
    sigma,
    rho,
    beta,
    trajCount,
    speed,
    autoRotate,
    showAxes,
    paused,
  })

  useEffect(() => {
    paramsRef.current = {
      sigma,
      rho,
      beta,
      trajCount,
      speed,
      autoRotate,
      showAxes,
      paused,
    }
  }, [sigma, rho, beta, trajCount, speed, autoRotate, showAxes, paused])

  const resetSeqRef = useRef(0)

  const applyPreset = useCallback((next: LorenzPreset) => {
    setPreset(next)
    if (next === 'butterfly') {
      setSigma(10)
      setRho(28)
      setBeta(2.67)
      paramsRef.current.sigma = 10
      paramsRef.current.rho = 28
      paramsRef.current.beta = 2.67
    } else if (next === 'spiral') {
      setSigma(10)
      setRho(15)
      setBeta(2.67)
      paramsRef.current.sigma = 10
      paramsRef.current.rho = 15
      paramsRef.current.beta = 2.67
    } else {
      setSigma(14)
      setRho(45)
      setBeta(3.2)
      paramsRef.current.sigma = 14
      paramsRef.current.rho = 45
      paramsRef.current.beta = 3.2
    }
    resetSeqRef.current += 1
  }, [])

  const handleReset = useCallback(() => {
    resetSeqRef.current += 1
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

    let trajectories = createTrajectories(
      paramsRef.current.trajCount,
      paramsRef.current.sigma,
      paramsRef.current.rho,
      paramsRef.current.beta
    )

    // 3D Orbit Camera state
    let yaw = 0.65
    let pitch = 0.28
    let zoom = 1.0
    let isDragging = false
    let prevPointerX = 0
    let prevPointerY = 0

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true
      prevPointerX = e.clientX
      prevPointerY = e.clientY
    }

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return
      const dx = e.clientX - prevPointerX
      const dy = e.clientY - prevPointerY
      prevPointerX = e.clientX
      prevPointerY = e.clientY
      yaw += dx * 0.0075
      pitch = Math.max(-1.45, Math.min(1.45, pitch + dy * 0.0075))
    }

    const onPointerUp = () => {
      isDragging = false
    }

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      zoom = Math.max(0.45, Math.min(2.6, zoom * (e.deltaY > 0 ? 0.92 : 1.08)))
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('wheel', onWheel, { passive: false })

    let lastSeq = resetSeqRef.current
    let lastCount = paramsRef.current.trajCount
    let lastTime = performance.now()
    let tick = 0
    let animId = 0

    const render = (now: number) => {
      const dtReal = Math.min(0.035, (now - lastTime) / 1000)
      lastTime = now
      const p = paramsRef.current
      tick++

      if (resetSeqRef.current !== lastSeq || lastCount !== p.trajCount) {
        lastSeq = resetSeqRef.current
        lastCount = p.trajCount
        trajectories = createTrajectories(p.trajCount, p.sigma, p.rho, p.beta)
      }

      if (p.autoRotate && !isDragging) {
        yaw += dtReal * 0.28
      }

      if (!p.paused) {
        const stepsPerFrame = Math.max(1, Math.round(4 * p.speed))
        const dtSim = 0.0055
        const maxPoints = p.trajCount > 3 ? 1100 : 1650

        for (let i = 0; i < trajectories.length; i++) {
          const t = trajectories[i]
          for (let s = 0; s < stepsPerFrame; s++) {
            stepLorenzRK4(t, dtSim, p.sigma, p.rho, p.beta)
            // Guard against numerical divergence on extreme parameters
            if (!Number.isFinite(t.x) || Math.abs(t.x) > 500) {
              t.x = 1.0 + i * 0.04
              t.y = 1.0
              t.z = 1.0
              t.points = []
            }
            t.points.push({ x: t.x, y: t.y, z: t.z })
            if (t.points.length > maxPoints) {
              t.points.shift()
            }
          }
        }
      }

      if (tick % 8 === 0 && trajectories.length > 0) {
        const lead = trajectories[0]
        setTelemetry({
          x: lead.x,
          y: lead.y,
          z: lead.z,
          points: lead.points.length,
        })
      }

      // --- 3D PROJECTION HELPER ---
      const cx = width * 0.5
      const cy = height * 0.5
      const cosY = Math.cos(yaw)
      const sinY = Math.sin(yaw)
      const cosP = Math.cos(pitch)
      const sinP = Math.sin(pitch)
      const camDist = 78
      const baseScale = Math.min(window.innerWidth, window.innerHeight) * 0.0155 * zoom
      const zCenter = p.rho * 0.88

      const project = (vx: number, vy: number, vz: number) => {
        // Center Lorenz attractor around (0, 0, zCenter)
        const px = vx
        const py = vz - zCenter
        const pz = vy

        // Rotate around Y (yaw)
        const x1 = px * cosY - pz * sinY
        const z1 = px * sinY + pz * cosY
        // Rotate around X (pitch)
        const y2 = py * cosP - z1 * sinP
        const z2 = py * sinP + z1 * cosP

        const persp = camDist / Math.max(10, camDist - z2)
        return {
          sx: cx + x1 * baseScale * persp,
          sy: cy - y2 * baseScale * persp,
          depth: persp,
        }
      }

      // --- DRAWING ---
      ctx.fillStyle = '#040710'
      ctx.fillRect(0, 0, width, height)

      // Subtle 3D Coordinate Axes
      if (p.showAxes) {
        const origin = project(0, 0, zCenter)
        const axisLen = 22
        const axes = [
          { end: project(axisLen, 0, zCenter), label: 'X', col: 'rgba(249, 115, 22, 0.35)' },
          { end: project(0, axisLen, zCenter), label: 'Y', col: 'rgba(56, 189, 248, 0.35)' },
          { end: project(0, 0, zCenter + axisLen), label: 'Z', col: 'rgba(168, 85, 247, 0.35)' },
        ]
        ctx.save()
        ctx.lineWidth = 1.2
        ctx.font = '600 11px "JetBrains Mono", monospace'
        for (const a of axes) {
          ctx.strokeStyle = a.col
          ctx.beginPath()
          ctx.moveTo(origin.sx, origin.sy)
          ctx.lineTo(a.end.sx, a.end.sy)
          ctx.stroke()
          ctx.fillStyle = a.col
          ctx.fillText(a.label, a.end.sx + 5, a.end.sy + 4)
        }
        ctx.restore()
      }

      // Draw 3D Lorenz Trajectories
      for (let i = 0; i < trajectories.length; i++) {
        const t = trajectories[i]
        const pts = t.points
        const len = pts.length
        if (len < 2) continue

        // Draw in segmented opacity bands for smooth neon ribbon fade
        const bands = 14
        const bandSize = Math.max(1, Math.floor(len / bands))

        ctx.save()
        ctx.strokeStyle = t.color
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'

        for (let b = 0; b < bands; b++) {
          const start = b * bandSize
          const end = b === bands - 1 ? len - 1 : Math.min(len - 1, (b + 1) * bandSize)
          if (end <= start) continue

          const frac = (b + 1) / bands
          ctx.globalAlpha = 0.08 + frac * frac * 0.82
          ctx.lineWidth = 0.8 + frac * 1.55

          ctx.beginPath()
          const p0 = project(pts[start].x, pts[start].y, pts[start].z)
          ctx.moveTo(p0.sx, p0.sy)
          for (let k = start + 1; k <= end; k++) {
            const pk = project(pts[k].x, pts[k].y, pts[k].z)
            ctx.lineTo(pk.sx, pk.sy)
          }
          ctx.stroke()
        }

        // Glowing leading particle head
        const head = project(t.x, t.y, t.z)
        ctx.globalAlpha = 1
        ctx.fillStyle = '#ffffff'
        ctx.shadowColor = t.glow
        ctx.shadowBlur = 18
        ctx.beginPath()
        ctx.arc(head.sx, head.sy, Math.max(2.5, 3.6 * head.depth), 0, Math.PI * 2)
        ctx.fill()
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
      canvas.removeEventListener('wheel', onWheel)
    }
  }, [])

  return (
    <>
      <canvas ref={canvasRef} className="sim-canvas" />

      <div className="telemetry-bar">
        <div className="telemetry-chip glass-panel">
          <span className="t-key">Estado (x, y, z)</span>
          <span className="t-val accent">
            ({telemetry.x.toFixed(1)}, {telemetry.y.toFixed(1)}, {telemetry.z.toFixed(1)})
          </span>
        </div>
        <div className="telemetry-chip glass-panel">
          <span className="t-key">Puntos</span>
          <span className="t-val">{telemetry.points}</span>
        </div>
      </div>

      <aside className={`control-panel glass-panel ${showControls ? '' : 'collapsed'}`}>
        <div className="panel-header">
          <div className="panel-title">
            <Sliders size={14} />
            <span>Parámetros de Lorenz</span>
          </div>
        </div>

        <div className="panel-body">
          <SegmentedControl<LorenzPreset>
            label="Regímenes"
            value={preset}
            columns={3}
            options={[
              { value: 'butterfly', label: 'Mariposa' },
              { value: 'spiral', label: 'Espiral' },
              { value: 'hyper', label: 'Hipercaos' },
            ]}
            onChange={applyPreset}
          />

          <div className="panel-divider" />

          <SliderControl
            label="Sigma (σ)"
            value={sigma}
            min={2}
            max={24}
            step={0.5}
            displayValue={sigma.toFixed(1)}
            onChange={setSigma}
          />

          <SliderControl
            label="Rho (ρ)"
            value={rho}
            min={5}
            max={55}
            step={0.5}
            displayValue={rho.toFixed(1)}
            onChange={setRho}
          />

          <SliderControl
            label="Beta (β)"
            value={beta}
            min={0.5}
            max={6}
            step={0.05}
            displayValue={beta.toFixed(2)}
            onChange={setBeta}
          />

          <SliderControl
            label="Trayectorias paralelas"
            value={trajCount}
            min={1}
            max={5}
            step={1}
            displayValue={`${trajCount}`}
            onChange={setTrajCount}
          />

          <SliderControl
            label="Velocidad"
            value={speed}
            min={0.25}
            max={2.5}
            step={0.25}
            displayValue={`${speed.toFixed(2)}×`}
            onChange={setSpeed}
          />

          <ToggleControl
            label="Auto-rotar cámara 3D"
            checked={autoRotate}
            onChange={setAutoRotate}
          />

          <ToggleControl
            label="Mostrar ejes 3D (X, Y, Z)"
            checked={showAxes}
            onChange={setShowAxes}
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
              title="Reiniciar trayectorias"
            >
              <RotateCcw size={14} />
              <span>Reiniciar</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
