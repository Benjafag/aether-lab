import React, { useEffect, useRef, useState, useCallback } from 'react'
import { Play, Pause, RotateCcw, Sparkles, Sliders } from 'lucide-react'
import { SliderControl, SegmentedControl, ToggleControl } from '../components/Controls'

type FluidMode = 'free' | 'tunnel' | 'jets'
type ColorPalette = 'cyber' | 'plasma' | 'aurora'

interface NavierStokesSimProps {
  showControls: boolean
}

const PALETTES: Record<ColorPalette, [number, number, number][]> = {
  cyber: [
    [0, 240, 255],
    [168, 85, 247],
    [255, 46, 147],
    [56, 189, 248],
  ],
  plasma: [
    [255, 190, 11],
    [251, 86, 7],
    [255, 0, 110],
    [131, 56, 236],
  ],
  aurora: [
    [16, 245, 160],
    [0, 212, 255],
    [99, 102, 241],
    [45, 212, 191],
  ],
}

class FluidSolver {
  readonly nx: number
  readonly ny: number
  readonly size: number

  u: Float32Array
  v: Float32Array
  uPrev: Float32Array
  vPrev: Float32Array

  r: Float32Array
  g: Float32Array
  b: Float32Array
  rPrev: Float32Array
  gPrev: Float32Array
  bPrev: Float32Array

  p: Float32Array
  div: Float32Array
  curl: Float32Array
  obstacle: Uint8Array

  constructor(nx: number, ny: number) {
    this.nx = nx
    this.ny = ny
    this.size = nx * ny

    this.u = new Float32Array(this.size)
    this.v = new Float32Array(this.size)
    this.uPrev = new Float32Array(this.size)
    this.vPrev = new Float32Array(this.size)

    this.r = new Float32Array(this.size)
    this.g = new Float32Array(this.size)
    this.b = new Float32Array(this.size)
    this.rPrev = new Float32Array(this.size)
    this.gPrev = new Float32Array(this.size)
    this.bPrev = new Float32Array(this.size)

    this.p = new Float32Array(this.size)
    this.div = new Float32Array(this.size)
    this.curl = new Float32Array(this.size)
    this.obstacle = new Uint8Array(this.size)
  }

  idx(x: number, y: number): number {
    return x + y * this.nx
  }

  clear(): void {
    this.u.fill(0)
    this.v.fill(0)
    this.uPrev.fill(0)
    this.vPrev.fill(0)
    this.r.fill(0)
    this.g.fill(0)
    this.b.fill(0)
    this.p.fill(0)
    this.div.fill(0)
    this.curl.fill(0)
  }

  setObstacleCircle(cx: number, cy: number, radius: number, enabled: boolean): void {
    this.obstacle.fill(0)
    if (!enabled) return
    const r2 = radius * radius
    for (let y = 1; y < this.ny - 1; y++) {
      for (let x = 1; x < this.nx - 1; x++) {
        const dx = x - cx
        const dy = y - cy
        if (dx * dx + dy * dy <= r2) {
          const i = this.idx(x, y)
          this.obstacle[i] = 1
          this.u[i] = 0
          this.v[i] = 0
          this.r[i] = 0
          this.g[i] = 0
          this.b[i] = 0
        }
      }
    }
  }

  addSplat(
    gx: number,
    gy: number,
    fx: number,
    fy: number,
    color: [number, number, number],
    radius: number
  ): void {
    const rad = Math.max(0.9, radius)
    const r2 = rad * rad
    const minX = Math.max(1, Math.floor(gx - rad * 1.6))
    const maxX = Math.min(this.nx - 2, Math.ceil(gx + rad * 1.6))
    const minY = Math.max(1, Math.floor(gy - rad * 1.6))
    const maxY = Math.min(this.ny - 2, Math.ceil(gy + rad * 1.6))

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const i = this.idx(x, y)
        if (this.obstacle[i]) continue
        const dx = x - gx
        const dy = y - gy
        const d2 = dx * dx + dy * dy
        const falloff = Math.exp(-d2 / r2)
        if (falloff < 0.01) continue

        this.u[i] += fx * falloff
        this.v[i] += fy * falloff
        this.r[i] = Math.min(2.2, this.r[i] + (color[0] / 255) * falloff * 0.95)
        this.g[i] = Math.min(2.2, this.g[i] + (color[1] / 255) * falloff * 0.95)
        this.b[i] = Math.min(2.2, this.b[i] + (color[2] / 255) * falloff * 0.95)
      }
    }
  }

  private setBounds(b: number, x: Float32Array, openRight: boolean): void {
    const nx = this.nx
    const ny = this.ny

    for (let i = 1; i < nx - 1; i++) {
      x[i] = b === 2 ? -x[i + nx] : x[i + nx]
      x[i + (ny - 1) * nx] = b === 2 ? -x[i + (ny - 2) * nx] : x[i + (ny - 2) * nx]
    }
    for (let j = 1; j < ny - 1; j++) {
      x[j * nx] = b === 1 ? -x[1 + j * nx] : x[1 + j * nx]
      if (openRight) {
        x[nx - 1 + j * nx] = x[nx - 2 + j * nx]
      } else {
        x[nx - 1 + j * nx] = b === 1 ? -x[nx - 2 + j * nx] : x[nx - 2 + j * nx]
      }
    }

    // Zero velocity inside obstacle
    if (b === 1 || b === 2) {
      for (let idx = 0; idx < this.size; idx++) {
        if (this.obstacle[idx]) x[idx] = 0
      }
    }
  }

  private applyVorticity(dt: number, vorticity: number): void {
    if (vorticity <= 0.01) return
    const nx = this.nx
    const ny = this.ny
    const u = this.u
    const v = this.v
    const curl = this.curl

    for (let y = 1; y < ny - 1; y++) {
      const row = y * nx
      for (let x = 1; x < nx - 1; x++) {
        const i = row + x
        if (this.obstacle[i]) {
          curl[i] = 0
          continue
        }
        const dvdx = (v[i + 1] - v[i - 1]) * 0.5
        const dudy = (u[i + nx] - u[i - nx]) * 0.5
        curl[i] = dvdx - dudy
      }
    }

    for (let y = 2; y < ny - 2; y++) {
      const row = y * nx
      for (let x = 2; x < nx - 2; x++) {
        const i = row + x
        if (this.obstacle[i]) continue
        const dx = Math.abs(curl[i + 1]) - Math.abs(curl[i - 1])
        const dy = Math.abs(curl[i + nx]) - Math.abs(curl[i - nx])
        const len = Math.hypot(dx, dy) + 1e-5
        const nxGrad = dx / len
        const nyGrad = dy / len
        const c = curl[i]
        u[i] += nyGrad * -c * vorticity * dt
        v[i] += nxGrad * c * vorticity * dt
      }
    }
  }

  private diffuse(
    b: number,
    x: Float32Array,
    x0: Float32Array,
    diff: number,
    dt: number,
    openRight: boolean
  ): void {
    if (diff <= 0.00001) {
      x.set(x0)
      return
    }
    const nx = this.nx
    const ny = this.ny
    const a = dt * diff * 20
    const inv = 1 / (1 + 4 * a)
    x.set(x0)
    for (let k = 0; k < 6; k++) {
      for (let y = 1; y < ny - 1; y++) {
        const row = y * nx
        for (let xPos = 1; xPos < nx - 1; xPos++) {
          const i = row + xPos
          if (this.obstacle[i]) continue
          x[i] =
            (x0[i] + a * (x[i - 1] + x[i + 1] + x[i - nx] + x[i + nx])) * inv
        }
      }
      this.setBounds(b, x, openRight)
    }
  }

  private project(openRight: boolean): void {
    const nx = this.nx
    const ny = this.ny
    const u = this.u
    const v = this.v
    const p = this.p
    const div = this.div

    for (let y = 1; y < ny - 1; y++) {
      const row = y * nx
      for (let x = 1; x < nx - 1; x++) {
        const i = row + x
        if (this.obstacle[i]) {
          div[i] = 0
          p[i] = 0
          continue
        }
        div[i] = -0.5 * (u[i + 1] - u[i - 1] + v[i + nx] - v[i - nx])
        p[i] = 0
      }
    }
    this.setBounds(0, div, openRight)
    this.setBounds(0, p, openRight)

    for (let k = 0; k < 10; k++) {
      for (let y = 1; y < ny - 1; y++) {
        const row = y * nx
        for (let x = 1; x < nx - 1; x++) {
          const i = row + x
          if (this.obstacle[i]) continue
          p[i] = (div[i] + p[i - 1] + p[i + 1] + p[i - nx] + p[i + nx]) * 0.25
        }
      }
      this.setBounds(0, p, openRight)
    }

    for (let y = 1; y < ny - 1; y++) {
      const row = y * nx
      for (let x = 1; x < nx - 1; x++) {
        const i = row + x
        if (this.obstacle[i]) {
          u[i] = 0
          v[i] = 0
          continue
        }
        u[i] -= 0.5 * (p[i + 1] - p[i - 1])
        v[i] -= 0.5 * (p[i + nx] - p[i - nx])
      }
    }
    this.setBounds(1, u, openRight)
    this.setBounds(2, v, openRight)
  }

  private advect(
    b: number,
    d: Float32Array,
    d0: Float32Array,
    u: Float32Array,
    v: Float32Array,
    dt: number,
    decay: number,
    openRight: boolean
  ): void {
    const nx = this.nx
    const ny = this.ny
    const maxX = nx - 1.5
    const maxY = ny - 1.5

    for (let y = 1; y < ny - 1; y++) {
      const row = y * nx
      for (let x = 1; x < nx - 1; x++) {
        const i = row + x
        if (this.obstacle[i]) {
          d[i] = 0
          continue
        }
        let px = x - dt * u[i]
        let py = y - dt * v[i]

        if (px < 0.5) px = 0.5
        if (px > maxX) px = maxX
        if (py < 0.5) py = 0.5
        if (py > maxY) py = maxY

        const i0 = Math.floor(px)
        const i1 = i0 + 1
        const j0 = Math.floor(py)
        const j1 = j0 + 1

        const s1 = px - i0
        const s0 = 1 - s1
        const t1 = py - j0
        const t0 = 1 - t1

        const row0 = j0 * nx
        const row1 = j1 * nx

        d[i] =
          (s0 * (t0 * d0[i0 + row0] + t1 * d0[i0 + row1]) +
            s1 * (t0 * d0[i1 + row0] + t1 * d0[i1 + row1])) *
          decay
      }
    }
    this.setBounds(b, d, openRight)
  }

  step(
    dt: number,
    viscosity: number,
    vorticity: number,
    dissipation: number,
    openRight: boolean
  ): void {
    this.applyVorticity(dt, vorticity)

    // Velocity diffuse
    this.uPrev.set(this.u)
    this.vPrev.set(this.v)
    this.diffuse(1, this.u, this.uPrev, viscosity, dt, openRight)
    this.diffuse(2, this.v, this.vPrev, viscosity, dt, openRight)
    this.project(openRight)

    // Velocity advect
    this.uPrev.set(this.u)
    this.vPrev.set(this.v)
    this.advect(1, this.u, this.uPrev, this.uPrev, this.vPrev, dt, 0.996, openRight)
    this.advect(2, this.v, this.vPrev, this.uPrev, this.vPrev, dt, 0.996, openRight)
    this.project(openRight)

    // Dye advect
    const dyeDecay = 1 - dissipation * dt
    this.rPrev.set(this.r)
    this.gPrev.set(this.g)
    this.bPrev.set(this.b)
    this.advect(0, this.r, this.rPrev, this.u, this.v, dt, dyeDecay, openRight)
    this.advect(0, this.g, this.gPrev, this.u, this.v, dt, dyeDecay, openRight)
    this.advect(0, this.b, this.bPrev, this.u, this.v, dt, dyeDecay, openRight)
  }
}

export const NavierStokesSim: React.FC<NavierStokesSimProps> = ({ showControls }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const solverRef = useRef<FluidSolver | null>(null)

  const [mode, setMode] = useState<FluidMode>('free')
  const [palette, setPalette] = useState<ColorPalette>('cyber')
  const [viscosity, setViscosity] = useState(0.015)
  const [vorticity, setVorticity] = useState(2.8)
  const [dissipation, setDissipation] = useState(0.018)
  const [brushRadius, setBrushRadius] = useState(3.2)
  const [showVectors, setShowVectors] = useState(false)
  const [paused, setPaused] = useState(false)
  const [avgSpeed, setAvgSpeed] = useState(0)

  const paramsRef = useRef({
    mode,
    palette,
    viscosity,
    vorticity,
    dissipation,
    brushRadius,
    showVectors,
    paused,
  })

  useEffect(() => {
    paramsRef.current = {
      mode,
      palette,
      viscosity,
      vorticity,
      dissipation,
      brushRadius,
      showVectors,
      paused,
    }
  }, [mode, palette, viscosity, vorticity, dissipation, brushRadius, showVectors, paused])

  const triggerBurst = useCallback(() => {
    const solver = solverRef.current
    if (!solver) return
    const colors = PALETTES[paramsRef.current.palette]
    const cx = solver.nx * 0.5
    const cy = solver.ny * 0.5
    const count = 8
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.25
      const sx = cx + Math.cos(angle) * 6
      const sy = cy + Math.sin(angle) * 6
      const speed = 26 + Math.random() * 14
      const color = colors[i % colors.length]
      solver.addSplat(
        sx,
        sy,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        color,
        2.8
      )
    }
  }, [])

  const handleClear = useCallback(() => {
    solverRef.current?.clear()
  }, [])

  // Update obstacle when mode changes
  useEffect(() => {
    const solver = solverRef.current
    if (!solver) return
    const isTunnel = mode === 'tunnel'
    solver.setObstacleCircle(
      Math.floor(solver.nx * 0.28),
      Math.floor(solver.ny * 0.5),
      Math.floor(solver.ny * 0.085),
      isTunnel
    )
    if (mode === 'free') {
      triggerBurst()
    } else {
      solver.clear()
    }
  }, [mode, triggerBurst])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const NX = 260
    const NY = 156
    const solver = new FluidSolver(NX, NY)
    solverRef.current = solver

    const offscreen = document.createElement('canvas')
    offscreen.width = NX
    offscreen.height = NY
    const offCtx = offscreen.getContext('2d')!
    const imgData = offCtx.createImageData(NX, NY)

    // Initial welcoming swirl burst
    const initColors = PALETTES[paramsRef.current.palette]
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      const sx = NX * 0.5 + Math.cos(a) * 14
      const sy = NY * 0.5 + Math.sin(a) * 11
      solver.addSplat(
        sx,
        sy,
        -Math.sin(a) * 28 + Math.cos(a) * 8,
        Math.cos(a) * 28 + Math.sin(a) * 8,
        initColors[i % initColors.length],
        3.2
      )
    }

    const resize = () => {
      canvas.width = Math.max(1, canvas.clientWidth)
      canvas.height = Math.max(1, canvas.clientHeight)
    }
    resize()
    window.addEventListener('resize', resize)

    // Pointer interaction
    let isDown = false
    let prevX = 0
    let prevY = 0
    let colorCycle = 0

    const getGridCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect()
      return {
        gx: ((clientX - rect.left) / rect.width) * NX,
        gy: ((clientY - rect.top) / rect.height) * NY,
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      isDown = true
      const { gx, gy } = getGridCoords(e.clientX, e.clientY)
      prevX = gx
      prevY = gy
      const colors = PALETTES[paramsRef.current.palette]
      colorCycle = (colorCycle + 1) % colors.length
      solver.addSplat(gx, gy, 0, 0, colors[colorCycle], paramsRef.current.brushRadius)
    }

    const onPointerMove = (e: PointerEvent) => {
      if (!isDown) return
      const { gx, gy } = getGridCoords(e.clientX, e.clientY)
      const dx = gx - prevX
      const dy = gy - prevY
      prevX = gx
      prevY = gy
      const colors = PALETTES[paramsRef.current.palette]
      const c = colors[Math.floor(performance.now() / 650) % colors.length]
      solver.addSplat(gx, gy, dx * 8.5, dy * 8.5, c, paramsRef.current.brushRadius)
    }

    const onPointerUp = () => {
      isDown = false
    }

    const onDoubleClick = () => {
      triggerBurst()
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('dblclick', onDoubleClick)

    let animId = 0
    let frameCount = 0

    const render = () => {
      const p = paramsRef.current
      const colors = PALETTES[p.palette]
      frameCount++

      if (!p.paused) {
        // Continuous emitters for tunnel & jets modes
        if (p.mode === 'tunnel') {
          const cy = NY * 0.5
          const wobble = Math.sin(frameCount * 0.08) * 1.3
          const emitX = Math.floor(NX * 0.03)
          for (let j = -16; j <= 16; j += 8) {
            const c = colors[Math.abs(Math.floor((j + 16) / 8)) % colors.length]
            solver.addSplat(emitX, cy + j + wobble, 28, wobble * 0.35, c, 2.2)
          }
        } else if (p.mode === 'jets') {
          const cy = NY * 0.5
          const sway = Math.sin(frameCount * 0.05) * 4.5
          solver.addSplat(Math.floor(NX * 0.05), cy - 3 + sway, 34, -sway * 0.3, colors[0], 2.8)
          solver.addSplat(Math.floor(NX * 0.95), cy + 3 - sway, -34, sway * 0.3, colors[2], 2.8)
        }

        solver.step(0.32, p.viscosity, p.vorticity, p.dissipation, p.mode === 'tunnel')
      }

      // Write dye field into offscreen ImageData with subtle tone-mapping
      const data = imgData.data
      let speedSum = 0
      for (let i = 0; i < solver.size; i++) {
        const idx4 = i * 4
        if (solver.obstacle[i]) {
          data[idx4] = 18
          data[idx4 + 1] = 28
          data[idx4 + 2] = 48
          data[idx4 + 3] = 255
          continue
        }
        const r = solver.r[i]
        const g = solver.g[i]
        const b = solver.b[i]
        // Soft filmic boost + dark obsidian base
        data[idx4] = Math.min(255, Math.floor(4 + (1 - Math.exp(-r * 1.75)) * 255))
        data[idx4 + 1] = Math.min(255, Math.floor(7 + (1 - Math.exp(-g * 1.75)) * 255))
        data[idx4 + 2] = Math.min(255, Math.floor(16 + (1 - Math.exp(-b * 1.75)) * 255))
        data[idx4 + 3] = 255

        if (frameCount % 15 === 0) {
          speedSum += Math.hypot(solver.u[i], solver.v[i])
        }
      }

      if (frameCount % 15 === 0) {
        setAvgSpeed((speedSum / solver.size) * 10)
      }

      offCtx.putImageData(imgData, 0, 0)

      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(offscreen, 0, 0, canvas.width, canvas.height)

      // Draw obstacle neon ring in wind tunnel mode
      if (p.mode === 'tunnel') {
        const cx = (Math.floor(NX * 0.28) / NX) * canvas.width
        const cy = (Math.floor(NY * 0.5) / NY) * canvas.height
        const radX = (Math.floor(NY * 0.085) / NX) * canvas.width
        const radY = (Math.floor(NY * 0.085) / NY) * canvas.height
        ctx.save()
        ctx.beginPath()
        ctx.ellipse(cx, cy, radX, radY, 0, 0, Math.PI * 2)
        ctx.fillStyle = '#091022'
        ctx.fill()
        ctx.lineWidth = 2.5
        ctx.strokeStyle = '#00f0ff'
        ctx.shadowColor = '#00f0ff'
        ctx.shadowBlur = 16
        ctx.stroke()
        ctx.restore()
      }

      // Optional velocity vector field overlay
      if (p.showVectors) {
        const stepX = 6
        const stepY = 5
        const scaleX = canvas.width / NX
        const scaleY = canvas.height / NY
        ctx.save()
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.55)'
        ctx.lineWidth = 1.25
        ctx.beginPath()
        for (let y = 3; y < NY - 3; y += stepY) {
          for (let x = 3; x < NX - 3; x += stepX) {
            const i = solver.idx(x, y)
            if (solver.obstacle[i]) continue
            const vx = solver.u[i]
            const vy = solver.v[i]
            const mag = Math.hypot(vx, vy)
            if (mag < 0.08) continue
            const px = x * scaleX
            const py = y * scaleY
            const len = Math.min(24, mag * 6.5)
            const ex = px + (vx / mag) * len
            const ey = py + (vy / mag) * len
            ctx.moveTo(px, py)
            ctx.lineTo(ex, ey)
          }
        }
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
      canvas.removeEventListener('dblclick', onDoubleClick)
    }
  }, [triggerBurst])

  return (
    <>
      <canvas ref={canvasRef} className="sim-canvas" />

      <div className="telemetry-bar">
        <div className="telemetry-chip glass-panel">
          <span className="t-key">Velocidad media</span>
          <span className="t-val accent">{avgSpeed.toFixed(2)} u/s</span>
        </div>
        <div className="telemetry-chip glass-panel">
          <span className="t-key">Grilla</span>
          <span className="t-val">260 × 156</span>
        </div>
      </div>

      <aside className={`control-panel glass-panel ${showControls ? '' : 'collapsed'}`}>
        <div className="panel-header">
          <div className="panel-title">
            <Sliders size={14} />
            <span>Parámetros de Fluido</span>
          </div>
        </div>

        <div className="panel-body">
          <SegmentedControl<FluidMode>
            label="Escenario"
            value={mode}
            columns={3}
            options={[
              { value: 'free', label: 'Libre' },
              { value: 'tunnel', label: 'Túnel' },
              { value: 'jets', label: 'Chorros' },
            ]}
            onChange={setMode}
          />

          <SegmentedControl<ColorPalette>
            label="Paleta de tinta"
            value={palette}
            columns={3}
            options={[
              { value: 'cyber', label: 'Neón' },
              { value: 'plasma', label: 'Plasma' },
              { value: 'aurora', label: 'Aurora' },
            ]}
            onChange={setPalette}
          />

          <div className="panel-divider" />

          <SliderControl
            label="Vorticidad (Turbulencia)"
            value={vorticity}
            min={0}
            max={6}
            step={0.1}
            displayValue={vorticity.toFixed(1)}
            onChange={setVorticity}
          />

          <SliderControl
            label="Viscosidad (ν)"
            value={viscosity}
            min={0}
            max={0.12}
            step={0.002}
            displayValue={viscosity.toFixed(3)}
            onChange={setViscosity}
          />

          <SliderControl
            label="Disipación de tinta"
            value={dissipation}
            min={0.002}
            max={0.08}
            step={0.002}
            displayValue={`${(dissipation * 100).toFixed(1)}%`}
            onChange={setDissipation}
          />

          <SliderControl
            label="Radio del pincel"
            value={brushRadius}
            min={1}
            max={6}
            step={0.25}
            displayValue={`${brushRadius.toFixed(1)} u`}
            onChange={setBrushRadius}
          />

          <ToggleControl
            label="Campo vectorial u(x,y)"
            checked={showVectors}
            onChange={setShowVectors}
          />

          <div className="action-row">
            <button
              type="button"
              className="action-btn primary"
              onClick={triggerBurst}
            >
              <Sparkles size={14} />
              <span>Ráfaga</span>
            </button>
            <button
              type="button"
              className="action-btn"
              onClick={() => setPaused((prev) => !prev)}
            >
              {paused ? <Play size={14} /> : <Pause size={14} />}
              <span>{paused ? 'Seguir' : 'Pausa'}</span>
            </button>
            <button
              type="button"
              className="action-btn"
              onClick={handleClear}
              title="Limpiar lienzo"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
