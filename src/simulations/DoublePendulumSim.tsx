import React, { useEffect, useRef, useState, useCallback } from 'react'
import { Play, Pause, RotateCcw, Sliders } from 'lucide-react'
import { SliderControl, SegmentedControl, ToggleControl } from '../components/Controls'

type PendulumPreset = 'butterfly' | 'extreme' | 'single'

interface PendulumState {
  t1: number
  t2: number
  w1: number
  w2: number
  color: string
  trail: { x: number; y: number }[]
}

interface DoublePendulumSimProps {
  showControls: boolean
}

function derivs(
  t1: number,
  t2: number,
  w1: number,
  w2: number,
  L1: number,
  L2: number,
  m1: number,
  m2: number,
  g: number
): [number, number, number, number] {
  const delta = t1 - t2
  const sinD = Math.sin(delta)
  const cosD = Math.cos(delta)
  const denomBase = 2 * m1 + m2 - m2 * Math.cos(2 * delta)

  const a1 =
    (-g * (2 * m1 + m2) * Math.sin(t1) -
      m2 * g * Math.sin(t1 - 2 * t2) -
      2 * sinD * m2 * (w2 * w2 * L2 + w1 * w1 * L1 * cosD)) /
    (L1 * denomBase)

  const a2 =
    (2 *
      sinD *
      (w1 * w1 * L1 * (m1 + m2) +
        g * (m1 + m2) * Math.cos(t1) +
        w2 * w2 * L2 * m2 * cosD)) /
    (L2 * denomBase)

  return [w1, w2, a1, a2]
}

function stepRK4(
  p: PendulumState,
  dt: number,
  L1: number,
  L2: number,
  m1: number,
  m2: number,
  g: number,
  damping: number
): void {
  const k1 = derivs(p.t1, p.t2, p.w1, p.w2, L1, L2, m1, m2, g)
  const k2 = derivs(
    p.t1 + 0.5 * dt * k1[0],
    p.t2 + 0.5 * dt * k1[1],
    p.w1 + 0.5 * dt * k1[2],
    p.w2 + 0.5 * dt * k1[3],
    L1,
    L2,
    m1,
    m2,
    g
  )
  const k3 = derivs(
    p.t1 + 0.5 * dt * k2[0],
    p.t2 + 0.5 * dt * k2[1],
    p.w1 + 0.5 * dt * k2[2],
    p.w2 + 0.5 * dt * k2[3],
    L1,
    L2,
    m1,
    m2,
    g
  )
  const k4 = derivs(
    p.t1 + dt * k3[0],
    p.t2 + dt * k3[1],
    p.w1 + dt * k3[2],
    p.w2 + dt * k3[3],
    L1,
    L2,
    m1,
    m2,
    g
  )

  p.t1 += (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0])
  p.t2 += (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])
  p.w1 += (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2])
  p.w2 += (dt / 6) * (k1[3] + 2 * k2[3] + 2 * k3[3] + k4[3])

  if (damping > 0) {
    const damp = Math.exp(-damping * dt)
    p.w1 *= damp
    p.w2 *= damp
  }
}

function createEnsemble(
  count: number,
  baseT1: number,
  baseT2: number,
  deltaDeg: number
): PendulumState[] {
  const deltaRad = (deltaDeg * Math.PI) / 180
  const list: PendulumState[] = []
  for (let i = 0; i < count; i++) {
    const hue = count === 1 ? 348 : (330 + (i / count) * 210) % 360
    list.push({
      t1: baseT1 + i * deltaRad,
      t2: baseT2 + i * deltaRad * 0.5,
      w1: 0,
      w2: 0,
      color: `hsl(${hue}, 95%, 64%)`,
      trail: [],
    })
  }
  return list
}

export const DoublePendulumSim: React.FC<DoublePendulumSimProps> = ({
  showControls,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const [preset, setPreset] = useState<PendulumPreset>('butterfly')
  const [count, setCount] = useState(6)
  const [deltaDeg, setDeltaDeg] = useState(0.01)
  const [gravity, setGravity] = useState(9.81)
  const [massRatio, setMassRatio] = useState(1.0)
  const [damping, setDamping] = useState(0)
  const [showRods, setShowRods] = useState(true)
  const [showTrails, setShowTrails] = useState(true)
  const [paused, setPaused] = useState(false)

  const [telemetry, setTelemetry] = useState({
    divergenceDeg: 0,
    elapsed: 0,
    energy: 0,
  })

  const paramsRef = useRef({
    count,
    deltaDeg,
    gravity,
    massRatio,
    damping,
    showRods,
    showTrails,
    paused,
  })

  useEffect(() => {
    paramsRef.current = {
      count,
      deltaDeg,
      gravity,
      massRatio,
      damping,
      showRods,
      showTrails,
      paused,
    }
  }, [count, deltaDeg, gravity, massRatio, damping, showRods, showTrails, paused])

  const resetReqRef = useRef<{
    seq: number
    t1: number
    t2: number
    countOverride?: number
    deltaOverride?: number
  }>({
    seq: 0,
    t1: (138 * Math.PI) / 180,
    t2: (155 * Math.PI) / 180,
  })

  const applyPreset = useCallback((next: PendulumPreset) => {
    setPreset(next)
    if (next === 'butterfly') {
      setCount(6)
      setDeltaDeg(0.01)
      resetReqRef.current = {
        seq: resetReqRef.current.seq + 1,
        t1: (138 * Math.PI) / 180,
        t2: (155 * Math.PI) / 180,
        countOverride: 6,
        deltaOverride: 0.01,
      }
    } else if (next === 'extreme') {
      setCount(12)
      setDeltaDeg(0.002)
      resetReqRef.current = {
        seq: resetReqRef.current.seq + 1,
        t1: (168 * Math.PI) / 180,
        t2: (172 * Math.PI) / 180,
        countOverride: 12,
        deltaOverride: 0.002,
      }
    } else {
      setCount(1)
      resetReqRef.current = {
        seq: resetReqRef.current.seq + 1,
        t1: (130 * Math.PI) / 180,
        t2: (170 * Math.PI) / 180,
        countOverride: 1,
        deltaOverride: 0.01,
      }
    }
  }, [])

  const handleReset = useCallback(() => {
    resetReqRef.current = {
      ...resetReqRef.current,
      seq: resetReqRef.current.seq + 1,
      countOverride: undefined,
      deltaOverride: undefined,
    }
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

    let pendulums = createEnsemble(
      paramsRef.current.count,
      resetReqRef.current.t1,
      resetReqRef.current.t2,
      paramsRef.current.deltaDeg
    )
    let elapsed = 0
    let lastSeq = resetReqRef.current.seq
    let lastCount = paramsRef.current.count
    let lastTime = performance.now()
    let tick = 0

    const onPointerDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      const px = ((e.clientX - rect.left) * width) / rect.width
      const py = ((e.clientY - rect.top) * height) / rect.height
      const ox = width * 0.5
      const oy = height * 0.48
      const angle = Math.atan2(px - ox, py - oy)
      pendulums = createEnsemble(
        paramsRef.current.count,
        angle,
        angle + 0.35,
        paramsRef.current.deltaDeg
      )
      elapsed = 0
    }

    canvas.addEventListener('pointerdown', onPointerDown)

    let animId = 0

    const render = (now: number) => {
      const rawDt = Math.min(0.032, (now - lastTime) / 1000)
      lastTime = now
      const p = paramsRef.current
      tick++

      if (resetReqRef.current.seq !== lastSeq || lastCount !== p.count) {
        lastSeq = resetReqRef.current.seq
        const useCount = resetReqRef.current.countOverride ?? p.count
        const useDelta = resetReqRef.current.deltaOverride ?? p.deltaDeg
        lastCount = useCount
        pendulums = createEnsemble(
          useCount,
          resetReqRef.current.t1,
          resetReqRef.current.t2,
          useDelta
        )
        elapsed = 0
      }

      const ox = width * 0.5
      const oy = height * 0.48
      const armPx = Math.min(window.innerWidth, window.innerHeight) * 0.21
      const L1 = 1.0
      const L2 = 1.0
      const m1 = 1.0
      const m2 = p.massRatio

      if (!p.paused) {
        const substeps = 4
        const dt = (rawDt * 1.15) / substeps
        elapsed += rawDt

        for (let s = 0; s < substeps; s++) {
          for (let i = 0; i < pendulums.length; i++) {
            stepRK4(pendulums[i], dt, L1, L2, m1, m2, p.gravity, p.damping)
          }
        }

        // Record trails
        for (let i = 0; i < pendulums.length; i++) {
          const item = pendulums[i]
          const x1 = ox + armPx * Math.sin(item.t1)
          const y1 = oy + armPx * Math.cos(item.t1)
          const x2 = x1 + armPx * Math.sin(item.t2)
          const y2 = y1 + armPx * Math.cos(item.t2)
          item.trail.push({ x: x2, y: y2 })
          const maxTrail = pendulums.length > 6 ? 130 : 220
          if (item.trail.length > maxTrail) {
            item.trail.shift()
          }
        }

        if (tick % 8 === 0 && pendulums.length > 0) {
          const first = pendulums[0]
          const last = pendulums[pendulums.length - 1]
          const diffRad = Math.abs(first.t2 - last.t2) + Math.abs(first.t1 - last.t1)
          const divergenceDeg = (diffRad * 180) / Math.PI

          // Mechanical energy T + V of primary pendulum
          const v1sq = L1 * L1 * first.w1 * first.w1
          const v2sq =
            v1sq +
            L2 * L2 * first.w2 * first.w2 +
            2 * L1 * L2 * first.w1 * first.w2 * Math.cos(first.t1 - first.t2)
          const T = 0.5 * m1 * v1sq + 0.5 * m2 * v2sq
          const V =
            -(m1 + m2) * p.gravity * L1 * Math.cos(first.t1) -
            m2 * p.gravity * L2 * Math.cos(first.t2)

          setTelemetry({
            divergenceDeg,
            elapsed,
            energy: T + V + (m1 + 2 * m2) * p.gravity,
          })
        }
      }

      // --- DRAWING ---
      ctx.fillStyle = '#040710'
      ctx.fillRect(0, 0, width, height)

      // Subtle concentric reference circles
      ctx.save()
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)'
      ctx.lineWidth = 1
      ctx.setLineDash([4, 6])
      ctx.beginPath()
      ctx.arc(ox, oy, armPx, 0, Math.PI * 2)
      ctx.arc(ox, oy, armPx * 2, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()

      // Draw trails
      if (p.showTrails) {
        ctx.save()
        ctx.lineCap = 'round'
        for (let i = 0; i < pendulums.length; i++) {
          const item = pendulums[i]
          const tr = item.trail
          const len = tr.length
          if (len < 2) continue
          const baseAlpha = pendulums.length > 6 ? 0.55 : 0.78
          for (let k = 1; k < len; k++) {
            const frac = k / len
            ctx.strokeStyle = item.color
            ctx.globalAlpha = frac * frac * baseAlpha
            ctx.lineWidth = 1 + frac * 2.2
            ctx.beginPath()
            ctx.moveTo(tr[k - 1].x, tr[k - 1].y)
            ctx.lineTo(tr[k].x, tr[k].y)
            ctx.stroke()
          }
        }
        ctx.restore()
      }

      // Draw rods & bobs
      if (p.showRods) {
        const rodAlpha = pendulums.length > 6 ? 0.42 : 0.8
        for (let i = 0; i < pendulums.length; i++) {
          const item = pendulums[i]
          const x1 = ox + armPx * Math.sin(item.t1)
          const y1 = oy + armPx * Math.cos(item.t1)
          const x2 = x1 + armPx * Math.sin(item.t2)
          const y2 = y1 + armPx * Math.cos(item.t2)

          ctx.save()
          ctx.globalAlpha = rodAlpha
          ctx.strokeStyle = item.color
          ctx.lineWidth = pendulums.length > 6 ? 1.4 : 2.1
          ctx.beginPath()
          ctx.moveTo(ox, oy)
          ctx.lineTo(x1, y1)
          ctx.lineTo(x2, y2)
          ctx.stroke()

          // Joint 1
          ctx.globalAlpha = 0.85
          ctx.fillStyle = '#e2e8f0'
          ctx.beginPath()
          ctx.arc(x1, y1, 4, 0, Math.PI * 2)
          ctx.fill()

          // Bob 2 with neon glow
          ctx.globalAlpha = 1
          ctx.fillStyle = item.color
          ctx.shadowColor = item.color
          ctx.shadowBlur = 14
          ctx.beginPath()
          ctx.arc(x2, y2, 4.5 + Math.sqrt(m2) * 2.4, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
        }
      }

      // Pivot anchor
      ctx.save()
      ctx.beginPath()
      ctx.arc(ox, oy, 5.5, 0, Math.PI * 2)
      ctx.fillStyle = '#f8fafc'
      ctx.shadowColor = '#fb7185'
      ctx.shadowBlur = 14
      ctx.fill()
      ctx.restore()

      animId = requestAnimationFrame(render)
    }

    animId = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', resize)
      canvas.removeEventListener('pointerdown', onPointerDown)
    }
  }, [])

  return (
    <>
      <canvas ref={canvasRef} className="sim-canvas" />

      <div className="telemetry-bar">
        <div className="telemetry-chip glass-panel">
          <span className="t-key">Divergencia Δθ</span>
          <span className={`t-val ${telemetry.divergenceDeg > 15 ? 'warn' : 'accent'}`}>
            {telemetry.divergenceDeg.toFixed(2)}°
          </span>
        </div>
        <div className="telemetry-chip glass-panel">
          <span className="t-key">Tiempo</span>
          <span className="t-val">{telemetry.elapsed.toFixed(1)} s</span>
        </div>
        <div className="telemetry-chip glass-panel">
          <span className="t-key">Energía E</span>
          <span className="t-val">{telemetry.energy.toFixed(1)} J</span>
        </div>
      </div>

      <aside className={`control-panel glass-panel ${showControls ? '' : 'collapsed'}`}>
        <div className="panel-header">
          <div className="panel-title">
            <Sliders size={14} />
            <span>Controles</span>
          </div>
        </div>

        <div className="panel-body">
          <SegmentedControl<PendulumPreset>
            label="Configuración"
            value={preset}
            columns={3}
            options={[
              { value: 'butterfly', label: '6 péndulos' },
              { value: 'extreme', label: '12 péndulos' },
              { value: 'single', label: '1 péndulo' },
            ]}
            onChange={applyPreset}
          />

          <div className="panel-divider" />

          <SliderControl
            label="Cantidad de péndulos"
            value={count}
            min={1}
            max={12}
            step={1}
            displayValue={`${count}`}
            onChange={setCount}
          />

          <SliderControl
            label="Diferencia inicial (Δθ₀)"
            value={deltaDeg}
            min={0.001}
            max={0.2}
            step={0.001}
            displayValue={`${deltaDeg.toFixed(3)}°`}
            onChange={setDeltaDeg}
          />

          <SliderControl
            label="Gravedad (g)"
            value={gravity}
            min={2}
            max={20}
            step={0.2}
            displayValue={`${gravity.toFixed(1)} m/s²`}
            onChange={setGravity}
          />

          <SliderControl
            label="Relación de masas (m₂/m₁)"
            value={massRatio}
            min={0.3}
            max={3.0}
            step={0.1}
            displayValue={`${massRatio.toFixed(1)}×`}
            onChange={setMassRatio}
          />

          <SliderControl
            label="Amortiguamiento"
            value={damping}
            min={0}
            max={0.25}
            step={0.005}
            displayValue={damping === 0 ? 'Ideal (0)' : damping.toFixed(3)}
            onChange={setDamping}
          />

          <ToggleControl
            label="Mostrar brazos"
            checked={showRods}
            onChange={setShowRods}
          />

          <ToggleControl
            label="Estelas luminosas"
            checked={showTrails}
            onChange={setShowTrails}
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
              title="Soltar nuevamente"
            >
              <RotateCcw size={14} />
              <span>Soltar</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
