import React, { useEffect, useRef, useState, useCallback } from 'react'
import { Play, Pause, RotateCcw, Trash2, Sliders } from 'lucide-react'
import { SliderControl, SegmentedControl, ToggleControl } from '../components/Controls'

type ElectroPreset = 'dipole' | 'quadrupole' | 'repulsion' | 'capacitor'
type PolarityTool = 'positive' | 'negative'

interface Charge {
  x: number
  y: number
  q: number // positive or negative
}

interface Spark {
  x: number
  y: number
  age: number
  maxAge: number
}

interface ElectromagnetismSimProps {
  showControls: boolean
}

function createPresetCharges(
  preset: ElectroPreset,
  cx: number,
  cy: number
): Charge[] {
  if (preset === 'dipole') {
    return [
      { x: cx - 150, y: cy, q: 1 },
      { x: cx + 150, y: cy, q: -1 },
    ]
  }
  if (preset === 'quadrupole') {
    const d = 120
    return [
      { x: cx - d, y: cy - d, q: 1 },
      { x: cx + d, y: cy - d, q: -1 },
      { x: cx + d, y: cy + d, q: 1 },
      { x: cx - d, y: cy + d, q: -1 },
    ]
  }
  if (preset === 'repulsion') {
    return [
      { x: cx - 135, y: cy, q: 1 },
      { x: cx + 135, y: cy, q: 1 },
    ]
  }
  // Capacitor: parallel plates
  const list: Charge[] = []
  const plateX = 140
  const count = 5
  const spacing = 56
  const startY = cy - ((count - 1) * spacing) / 2
  for (let i = 0; i < count; i++) {
    list.push({ x: cx - plateX, y: startY + i * spacing, q: 0.7 })
    list.push({ x: cx + plateX, y: startY + i * spacing, q: -0.7 })
  }
  return list
}

function evalField(
  x: number,
  y: number,
  charges: Charge[]
): { ex: number; ey: number; mag: number } {
  let ex = 0
  let ey = 0
  const k = 42000
  for (let i = 0; i < charges.length; i++) {
    const c = charges[i]
    const dx = x - c.x
    const dy = y - c.y
    const r2 = dx * dx + dy * dy + 16
    const invR = 1 / Math.sqrt(r2)
    const f = (k * c.q) * invR * invR * invR
    ex += dx * f
    ey += dy * f
  }
  return { ex, ey, mag: Math.hypot(ex, ey) }
}

export const ElectromagnetismSim: React.FC<ElectromagnetismSimProps> = ({
  showControls,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const [preset, setPreset] = useState<ElectroPreset>('dipole')
  const [polarity, setPolarity] = useState<PolarityTool>('positive')
  const [lineDensity, setLineDensity] = useState(14)
  const [showFieldLines, setShowFieldLines] = useState(true)
  const [showSparks, setShowSparks] = useState(true)
  const [showVectorGrid, setShowVectorGrid] = useState(false)
  const [paused, setPaused] = useState(false)

  const [telemetry, setTelemetry] = useState({
    count: 2,
    netCharge: 0,
    cursorE: 0,
  })

  const paramsRef = useRef({
    preset,
    polarity,
    lineDensity,
    showFieldLines,
    showSparks,
    showVectorGrid,
    paused,
  })

  useEffect(() => {
    paramsRef.current = {
      preset,
      polarity,
      lineDensity,
      showFieldLines,
      showSparks,
      showVectorGrid,
      paused,
    }
  }, [preset, polarity, lineDensity, showFieldLines, showSparks, showVectorGrid, paused])

  const actionRef = useRef<{ type: 'none' | 'preset' | 'clear'; seq: number }>({
    type: 'none',
    seq: 0,
  })

  const selectPreset = useCallback((next: ElectroPreset) => {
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

    let charges: Charge[] = createPresetCharges(
      paramsRef.current.preset,
      width * 0.5,
      height * 0.5
    )

    const spawnSpark = (): Spark => {
      const positives = charges.filter((c) => c.q > 0)
      if (positives.length > 0 && Math.random() < 0.7) {
        const c = positives[Math.floor(Math.random() * positives.length)]
        const a = Math.random() * Math.PI * 2
        const r = 16 + Math.random() * 14
        return {
          x: c.x + Math.cos(a) * r,
          y: c.y + Math.sin(a) * r,
          age: 0,
          maxAge: 2.2 + Math.random() * 2.4,
        }
      }
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        age: 0,
        maxAge: 2.2 + Math.random() * 2.4,
      }
    }

    const sparks: Spark[] = Array.from({ length: 420 }, () => {
      const s = spawnSpark()
      s.age = Math.random() * s.maxAge
      return s
    })

    let draggedIndex = -1
    let pointerX = width * 0.5
    let pointerY = height * 0.5

    const findChargeAt = (x: number, y: number): number => {
      for (let i = charges.length - 1; i >= 0; i--) {
        if (Math.hypot(x - charges[i].x, y - charges[i].y) < 22) {
          return i
        }
      }
      return -1
    }

    const toCanvasCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect()
      return {
        px: ((clientX - rect.left) * width) / rect.width,
        py: ((clientY - rect.top) * height) / rect.height,
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 2) return
      const { px, py } = toCanvasCoords(e.clientX, e.clientY)
      pointerX = px
      pointerY = py

      const hit = findChargeAt(px, py)
      if (hit !== -1) {
        draggedIndex = hit
      } else {
        charges.push({
          x: px,
          y: py,
          q: paramsRef.current.polarity === 'positive' ? 1 : -1,
        })
        draggedIndex = charges.length - 1
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      const { px, py } = toCanvasCoords(e.clientX, e.clientY)
      pointerX = px
      pointerY = py
      if (draggedIndex !== -1 && charges[draggedIndex]) {
        charges[draggedIndex].x = pointerX
        charges[draggedIndex].y = pointerY
      }
    }

    const onPointerUp = () => {
      draggedIndex = -1
    }

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault()
      const { px, py } = toCanvasCoords(e.clientX, e.clientY)
      const hit = findChargeAt(px, py)
      if (hit !== -1) {
        charges.splice(hit, 1)
      }
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('contextmenu', onContextMenu)

    let lastSeq = actionRef.current.seq
    let lastTime = performance.now()
    let tick = 0
    let animId = 0

    const traceFieldLine = (
      startX: number,
      startY: number,
      dir: 1 | -1
    ) => {
      let x = startX
      let y = startY
      const stepSize = 7
      const maxSteps = 260

      ctx.beginPath()
      ctx.moveTo(x, y)

      let arrowX = 0
      let arrowY = 0
      let arrowAngle = 0
      let hasArrow = false

      for (let s = 0; s < maxSteps; s++) {
        const f1 = evalField(x, y, charges)
        if (f1.mag < 0.002) break
        const vx1 = (f1.ex / f1.mag) * dir
        const vy1 = (f1.ey / f1.mag) * dir

        const midX = x + vx1 * stepSize * 0.5
        const midY = y + vy1 * stepSize * 0.5
        const f2 = evalField(midX, midY, charges)
        if (f2.mag < 0.002) break
        const vx2 = (f2.ex / f2.mag) * dir
        const vy2 = (f2.ey / f2.mag) * dir

        x += vx2 * stepSize
        y += vy2 * stepSize
        ctx.lineTo(x, y)

        if (s === 20) {
          arrowX = x
          arrowY = y
          // Arrow always points in +E direction
          arrowAngle = Math.atan2(f2.ey, f2.ex)
          hasArrow = true
        }

        if (x < -40 || x > width + 40 || y < -40 || y > height + 40) break

        let hitSink = false
        for (let k = 0; k < charges.length; k++) {
          const c = charges[k]
          if (Math.hypot(x - c.x, y - c.y) < 13) {
            hitSink = true
            break
          }
        }
        if (hitSink) break
      }

      ctx.stroke()

      if (hasArrow) {
        const sz = 5.5
        ctx.beginPath()
        ctx.moveTo(arrowX, arrowY)
        ctx.lineTo(
          arrowX - Math.cos(arrowAngle - 0.45) * sz,
          arrowY - Math.sin(arrowAngle - 0.45) * sz
        )
        ctx.moveTo(arrowX, arrowY)
        ctx.lineTo(
          arrowX - Math.cos(arrowAngle + 0.45) * sz,
          arrowY - Math.sin(arrowAngle + 0.45) * sz
        )
        ctx.stroke()
      }
    }

    const render = (now: number) => {
      const dt = Math.min(0.035, (now - lastTime) / 1000)
      lastTime = now
      const p = paramsRef.current
      tick++

      if (actionRef.current.seq !== lastSeq) {
        lastSeq = actionRef.current.seq
        if (actionRef.current.type === 'clear') {
          charges = []
        } else {
          charges = createPresetCharges(p.preset, width * 0.5, height * 0.5)
        }
      }

      // Telemetry update
      if (tick % 8 === 0) {
        let netQ = 0
        for (let i = 0; i < charges.length; i++) netQ += charges[i].q
        const cursorField = evalField(pointerX, pointerY, charges)
        setTelemetry({
          count: charges.length,
          netCharge: netQ,
          cursorE: cursorField.mag,
        })
      }

      // --- DRAWING ---
      ctx.fillStyle = '#040710'
      ctx.fillRect(0, 0, width, height)

      // Subtle background grid
      ctx.save()
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.05)'
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let gx = 0; gx < width; gx += 48) {
        ctx.moveTo(gx, 0)
        ctx.lineTo(gx, height)
      }
      for (let gy = 0; gy < height; gy += 48) {
        ctx.moveTo(0, gy)
        ctx.lineTo(width, gy)
      }
      ctx.stroke()
      ctx.restore()

      // Optional Vector Field Grid
      if (p.showVectorGrid && charges.length > 0) {
        const spacing = 36
        ctx.save()
        ctx.lineWidth = 1.25
        for (let y = spacing * 0.5; y < height; y += spacing) {
          for (let x = spacing * 0.5; x < width; x += spacing) {
            const f = evalField(x, y, charges)
            if (f.mag < 0.05) continue
            const norm = Math.min(1, Math.log1p(f.mag * 0.25) / 2.2)
            const len = 7 + norm * 11
            const ang = Math.atan2(f.ey, f.ex)
            const ex = x + Math.cos(ang) * len
            const ey = y + Math.sin(ang) * len
            ctx.strokeStyle = `hsla(${210 - norm * 60}, 95%, ${55 + norm * 25}%, ${0.25 + norm * 0.55})`
            ctx.beginPath()
            ctx.moveTo(x, y)
            ctx.lineTo(ex, ey)
            ctx.stroke()
          }
        }
        ctx.restore()
      }

      // Electric Field Lines
      if (p.showFieldLines && charges.length > 0) {
        ctx.save()
        ctx.strokeStyle = 'rgba(96, 165, 250, 0.42)'
        ctx.lineWidth = 1.35

        const hasPositives = charges.some((c) => c.q > 0)
        const linesPerCharge = p.lineDensity

        for (let i = 0; i < charges.length; i++) {
          const c = charges[i]
          const shouldSeed = c.q > 0 || !hasPositives
          if (!shouldSeed) continue
          const dir: 1 | -1 = c.q > 0 ? 1 : -1
          const count = Math.max(6, Math.round(linesPerCharge * Math.abs(c.q)))
          for (let k = 0; k < count; k++) {
            const angle = (k / count) * Math.PI * 2
            const sx = c.x + Math.cos(angle) * 15
            const sy = c.y + Math.sin(angle) * 15
            traceFieldLine(sx, sy, dir)
          }
        }
        ctx.restore()
      }

      // Animated Test Sparks flowing along E
      if (p.showSparks && charges.length > 0) {
        ctx.save()
        for (let i = 0; i < sparks.length; i++) {
          const s = sparks[i]
          if (!p.paused) {
            const f = evalField(s.x, s.y, charges)
            if (f.mag > 0.01) {
              const speed = 75 + Math.min(260, Math.log1p(f.mag) * 48)
              s.x += (f.ex / f.mag) * speed * dt
              s.y += (f.ey / f.mag) * speed * dt
            }
            s.age += dt

            let absorbed = false
            for (let k = 0; k < charges.length; k++) {
              if (charges[k].q < 0 && Math.hypot(s.x - charges[k].x, s.y - charges[k].y) < 15) {
                absorbed = true
                break
              }
            }

            if (
              absorbed ||
              s.age >= s.maxAge ||
              s.x < -20 ||
              s.x > width + 20 ||
              s.y < -20 ||
              s.y > height + 20
            ) {
              sparks[i] = spawnSpark()
              continue
            }
          }

          const life = Math.sin((s.age / s.maxAge) * Math.PI)
          ctx.fillStyle = `rgba(125, 211, 252, ${(life * 0.9).toFixed(3)})`
          ctx.beginPath()
          ctx.arc(s.x, s.y, 2.1, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()
      }

      // Draw Charges (+ and -)
      for (let i = 0; i < charges.length; i++) {
        const c = charges[i]
        const isPos = c.q > 0
        const col = isPos ? '#fb7185' : '#38bdf8'
        const glow = isPos ? 'rgba(251, 113, 133, 0.85)' : 'rgba(56, 189, 248, 0.85)'

        ctx.save()
        ctx.shadowColor = glow
        ctx.shadowBlur = 22
        ctx.beginPath()
        ctx.arc(c.x, c.y, 14, 0, Math.PI * 2)
        ctx.fillStyle = isPos ? '#4c0519' : '#082f49'
        ctx.fill()
        ctx.lineWidth = 2.4
        ctx.strokeStyle = col
        ctx.stroke()

        // + or - glyph
        ctx.shadowBlur = 0
        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 2.2
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(c.x - 5, c.y)
        ctx.lineTo(c.x + 5, c.y)
        if (isPos) {
          ctx.moveTo(c.x, c.y - 5)
          ctx.lineTo(c.x, c.y + 5)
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
      canvas.removeEventListener('contextmenu', onContextMenu)
    }
  }, [])

  return (
    <>
      <canvas ref={canvasRef} className="sim-canvas" />

      <div className="telemetry-bar">
        <div className="telemetry-chip glass-panel">
          <span className="t-key">Cargas</span>
          <span className="t-val accent">{telemetry.count}</span>
        </div>
        <div className="telemetry-chip glass-panel">
          <span className="t-key">Carga neta Q</span>
          <span className="t-val">
            {telemetry.netCharge > 0 ? '+' : ''}
            {telemetry.netCharge.toFixed(1)} q
          </span>
        </div>
        <div className="telemetry-chip glass-panel">
          <span className="t-key">|E| en cursor</span>
          <span className="t-val">{telemetry.cursorE.toFixed(1)} N/C</span>
        </div>
      </div>

      <aside className={`control-panel glass-panel ${showControls ? '' : 'collapsed'}`}>
        <div className="panel-header">
          <div className="panel-title">
            <Sliders size={14} />
            <span>Parámetros Eléctricos</span>
          </div>
        </div>

        <div className="panel-body">
          <SegmentedControl<ElectroPreset>
            label="Configuraciones"
            value={preset}
            columns={2}
            options={[
              { value: 'dipole', label: 'Dipolo' },
              { value: 'quadrupole', label: 'Cuadrupolo' },
              { value: 'repulsion', label: 'Repulsión' },
              { value: 'capacitor', label: 'Capacitor' },
            ]}
            onChange={selectPreset}
          />

          <SegmentedControl<PolarityTool>
            label="Carga al hacer clic"
            value={polarity}
            columns={2}
            options={[
              { value: 'positive', label: 'Positiva (+q)' },
              { value: 'negative', label: 'Negativa (−q)' },
            ]}
            onChange={setPolarity}
          />

          <div className="panel-divider" />

          <SliderControl
            label="Densidad de líneas"
            value={lineDensity}
            min={6}
            max={24}
            step={2}
            displayValue={`${lineDensity}`}
            onChange={setLineDensity}
          />

          <ToggleControl
            label="Líneas de campo eléctrico"
            checked={showFieldLines}
            onChange={setShowFieldLines}
          />

          <ToggleControl
            label="Partículas de prueba"
            checked={showSparks}
            onChange={setShowSparks}
          />

          <ToggleControl
            label="Grilla de vectores E(r)"
            checked={showVectorGrid}
            onChange={setShowVectorGrid}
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
              title="Reiniciar configuración"
            >
              <RotateCcw size={14} />
              <span>Reset</span>
            </button>
            <button
              type="button"
              className="action-btn"
              onClick={handleClear}
              title="Quitar todas las cargas"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
