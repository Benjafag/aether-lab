import React, { useEffect, useRef, useState, useCallback } from 'react'
import { Play, Pause, RotateCcw, Sliders, Volume2, VolumeX } from 'lucide-react'
import { SliderControl, SegmentedControl, ToggleControl } from '../components/Controls'

type MotionMode = 'linear' | 'orbit' | 'manual'
type WaveStyle = 'doppler' | 'neon'

interface WaveFront {
  x: number
  y: number
  radius: number
  emitAngle: number
  machAtEmit: number
  passedObserver: boolean
}

interface DopplerSimProps {
  showControls: boolean
}

export const DopplerSim: React.FC<DopplerSimProps> = ({ showControls }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const [motionMode, setMotionMode] = useState<MotionMode>('linear')
  const [waveStyle, setWaveStyle] = useState<WaveStyle>('doppler')
  const [machTarget, setMachTarget] = useState(0.75)
  const [waveSpeed, setWaveSpeed] = useState(190)
  const [emitFreq, setEmitFreq] = useState(7.5)
  const [showMachCone, setShowMachCone] = useState(true)
  const [showObserver, setShowObserver] = useState(true)
  const [audioEnabled, setAudioEnabled] = useState(false)
  const [paused, setPaused] = useState(false)

  const [telemetry, setTelemetry] = useState({
    mach: 0.75,
    freqRatio: 1.0,
    machAngleDeg: null as number | null,
  })

  const paramsRef = useRef({
    motionMode,
    waveStyle,
    machTarget,
    waveSpeed,
    emitFreq,
    showMachCone,
    showObserver,
    audioEnabled,
    paused,
  })

  useEffect(() => {
    paramsRef.current = {
      motionMode,
      waveStyle,
      machTarget,
      waveSpeed,
      emitFreq,
      showMachCone,
      showObserver,
      audioEnabled,
      paused,
    }
  }, [
    motionMode,
    waveStyle,
    machTarget,
    waveSpeed,
    emitFreq,
    showMachCone,
    showObserver,
    audioEnabled,
    paused,
  ])

  const resetSignalRef = useRef(0)
  const handleReset = useCallback(() => {
    resetSignalRef.current += 1
  }, [])

  // Web Audio API synth refs
  const audioCtxRef = useRef<AudioContext | null>(null)
  const oscRef = useRef<OscillatorNode | null>(null)
  const gainRef = useRef<GainNode | null>(null)

  useEffect(() => {
    if (audioEnabled) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!audioCtxRef.current) {
        const ctx = new AudioCtx()
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'sine'
        osc.frequency.value = 320
        gain.gain.value = 0.06
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start()
        audioCtxRef.current = ctx
        oscRef.current = osc
        gainRef.current = gain
      } else if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume()
      }
      if (gainRef.current && audioCtxRef.current) {
        gainRef.current.gain.setTargetAtTime(0.06, audioCtxRef.current.currentTime, 0.05)
      }
    } else if (gainRef.current && audioCtxRef.current) {
      gainRef.current.gain.setTargetAtTime(0, audioCtxRef.current.currentTime, 0.05)
    }

    return () => {
      // keep alive until unmount
    }
  }, [audioEnabled])

  useEffect(() => {
    return () => {
      if (oscRef.current) {
        try {
          oscRef.current.stop()
        } catch {
          // ignore
        }
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close()
      }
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

    const waves: WaveFront[] = []
    const source = {
      x: width * 0.36,
      y: height * 0.49,
      vx: 0,
      vy: 0,
      angle: 0,
    }
    const observer = {
      x: width * 0.58,
      y: height * 0.51,
      pulse: 0,
    }

    let orbitTheta = 0
    let emitAccumulator = 0
    let lastReset = resetSignalRef.current
    let dragging: 'none' | 'source' | 'observer' = 'none'
    let pointerX = source.x
    let pointerY = source.y
    let lastTime = performance.now()
    let telemetryTick = 0

    const toCanvasCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect()
      return {
        px: ((clientX - rect.left) * width) / rect.width,
        py: ((clientY - rect.top) * height) / rect.height,
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      const { px, py } = toCanvasCoords(e.clientX, e.clientY)
      pointerX = px
      pointerY = py

      if (paramsRef.current.showObserver && Math.hypot(px - observer.x, py - observer.y) < 30) {
        dragging = 'observer'
        return
      }
      if (paramsRef.current.motionMode === 'manual') {
        dragging = 'source'
      } else if (Math.hypot(px - source.x, py - source.y) < 30) {
        dragging = 'source'
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      const { px, py } = toCanvasCoords(e.clientX, e.clientY)
      pointerX = px
      pointerY = py
      if (dragging === 'observer') {
        observer.x = pointerX
        observer.y = pointerY
      }
    }

    const onPointerUp = () => {
      dragging = 'none'
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)

    let animId = 0

    const render = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000)
      lastTime = now
      const p = paramsRef.current

      if (lastReset !== resetSignalRef.current) {
        lastReset = resetSignalRef.current
        waves.length = 0
        source.x = width * 0.36
        source.y = height * 0.49
        orbitTheta = 0
      }

      const c = p.waveSpeed

      if (!p.paused) {
        const prevX = source.x
        const prevY = source.y

        if (p.motionMode === 'linear') {
          const speed = p.machTarget * c
          source.x += speed * dt
          source.y = height * 0.49
          if (source.x > width * 0.88) {
            source.x = width * 0.12
          }
          source.vx = speed
          source.vy = 0
        } else if (p.motionMode === 'orbit') {
          const orbitRadius = Math.min(window.innerWidth, window.innerHeight) * 0.22
          const speed = p.machTarget * c
          const omega = orbitRadius > 1 ? speed / orbitRadius : 0
          orbitTheta += omega * dt
          source.x = width * 0.5 + Math.cos(orbitTheta) * orbitRadius
          source.y = height * 0.5 + Math.sin(orbitTheta) * orbitRadius
          source.vx = -Math.sin(orbitTheta) * speed
          source.vy = Math.cos(orbitTheta) * speed
        } else {
          // Manual mode: smooth follow pointer when dragging
          if (dragging === 'source') {
            const follow = 1 - Math.exp(-18 * dt)
            source.x += (pointerX - source.x) * follow
            source.y += (pointerY - source.y) * follow
          }
          source.vx = dt > 0.0001 ? (source.x - prevX) / dt : 0
          source.vy = dt > 0.0001 ? (source.y - prevY) / dt : 0
        }

        const currentSpeed = Math.hypot(source.vx, source.vy)
        const currentMach = c > 0 ? currentSpeed / c : 0
        if (currentSpeed > 4) {
          source.angle = Math.atan2(source.vy, source.vx)
        }

        // Emit wave fronts
        emitAccumulator += dt * p.emitFreq
        while (emitAccumulator >= 1) {
          emitAccumulator -= 1
          waves.push({
            x: source.x,
            y: source.y,
            radius: 2,
            emitAngle: source.angle,
            machAtEmit: currentMach,
            passedObserver: false,
          })
        }

        // Expand wave fronts
        const maxDist = Math.hypot(width, height) * 1.1
        for (let i = waves.length - 1; i >= 0; i--) {
          const w = waves[i]
          w.radius += c * dt

          if (p.showObserver && !w.passedObserver) {
            const dObs = Math.hypot(observer.x - w.x, observer.y - w.y)
            if (w.radius >= dObs) {
              w.passedObserver = true
              observer.pulse = 1
            }
          }

          if (w.radius > maxDist) {
            waves.splice(i, 1)
          }
        }

        observer.pulse = Math.max(0, observer.pulse - dt * 3.8)

        // Calculate Doppler frequency shift at observer
        const dxObs = observer.x - source.x
        const dyObs = observer.y - source.y
        const distObs = Math.hypot(dxObs, dyObs) + 1e-5
        // Radial component of source velocity towards observer
        const vRadial = (source.vx * dxObs + source.vy * dyObs) / distObs
        const denom = c - vRadial
        let freqRatio = denom > 15 ? c / denom : 4.5
        freqRatio = Math.max(0.25, Math.min(4.5, freqRatio))

        if (p.audioEnabled && oscRef.current && audioCtxRef.current) {
          const targetHz = Math.max(110, Math.min(1300, 310 * freqRatio))
          oscRef.current.frequency.setTargetAtTime(
            targetHz,
            audioCtxRef.current.currentTime,
            0.04
          )
        }

        telemetryTick++
        if (telemetryTick % 8 === 0) {
          const machAngleDeg =
            currentMach > 1.005
              ? (Math.asin(1 / currentMach) * 180) / Math.PI
              : null
          setTelemetry({
            mach: currentMach,
            freqRatio,
            machAngleDeg,
          })
        }
      }

      // --- DRAWING ---
      ctx.fillStyle = '#040710'
      ctx.fillRect(0, 0, width, height)

      // Subtle scientific radar grid
      ctx.save()
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)'
      ctx.lineWidth = 1
      const gridSize = 48
      ctx.beginPath()
      for (let gx = 0; gx < width; gx += gridSize) {
        ctx.moveTo(gx, 0)
        ctx.lineTo(gx, height)
      }
      for (let gy = 0; gy < height; gy += gridSize) {
        ctx.moveTo(0, gy)
        ctx.lineTo(width, gy)
      }
      ctx.stroke()
      ctx.restore()

      const maxFadeDist = Math.min(width, height) * 0.85

      // Draw Wave Fronts
      for (let i = 0; i < waves.length; i++) {
        const w = waves[i]
        const alpha = Math.max(0, 1 - w.radius / maxFadeDist)
        if (alpha <= 0.01) continue

        if (p.waveStyle === 'doppler' && w.machAtEmit > 0.05) {
          // Forward hemisphere (blueshift: cyan) vs trailing hemisphere (redshift: rose/magenta)
          const a = w.emitAngle
          const grad = ctx.createLinearGradient(
            w.x + Math.cos(a) * w.radius,
            w.y + Math.sin(a) * w.radius,
            w.x - Math.cos(a) * w.radius,
            w.y - Math.sin(a) * w.radius
          )
          const boost = Math.min(1, w.machAtEmit)
          grad.addColorStop(0, `rgba(0, 240, 255, ${(alpha * (0.55 + 0.4 * boost)).toFixed(3)})`)
          grad.addColorStop(0.5, `rgba(192, 132, 252, ${(alpha * 0.55).toFixed(3)})`)
          grad.addColorStop(1, `rgba(255, 46, 120, ${(alpha * (0.45 + 0.35 * boost)).toFixed(3)})`)
          ctx.strokeStyle = grad
        } else {
          ctx.strokeStyle = `rgba(217, 70, 239, ${(alpha * 0.72).toFixed(3)})`
        }

        ctx.lineWidth = w.machAtEmit >= 1 ? 1.85 : 1.5
        ctx.beginPath()
        ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2)
        ctx.stroke()
      }

      // Draw Mach Cone when supersonic
      const currentSpeed = Math.hypot(source.vx, source.vy)
      const currentMach = c > 0 ? currentSpeed / c : 0

      if (p.showMachCone && currentMach > 1.01) {
        const halfAngle = Math.asin(1 / currentMach)
        const coneLen = Math.max(width, height) * 0.85
        const backAngle = source.angle + Math.PI

        ctx.save()
        ctx.strokeStyle = 'rgba(255, 46, 147, 0.85)'
        ctx.lineWidth = 2.2
        ctx.setLineDash([8, 6])
        ctx.shadowColor = '#ff2e93'
        ctx.shadowBlur = 14

        ctx.beginPath()
        ctx.moveTo(source.x, source.y)
        ctx.lineTo(
          source.x + Math.cos(backAngle + halfAngle) * coneLen,
          source.y + Math.sin(backAngle + halfAngle) * coneLen
        )
        ctx.moveTo(source.x, source.y)
        ctx.lineTo(
          source.x + Math.cos(backAngle - halfAngle) * coneLen,
          source.y + Math.sin(backAngle - halfAngle) * coneLen
        )
        ctx.stroke()
        ctx.restore()
      }

      // Draw Observer
      if (p.showObserver) {
        ctx.save()
        // Pulse ring when wave hits observer
        if (observer.pulse > 0.02) {
          ctx.beginPath()
          ctx.arc(observer.x, observer.y, 12 + (1 - observer.pulse) * 24, 0, Math.PI * 2)
          ctx.strokeStyle = `rgba(16, 245, 160, ${observer.pulse * 0.7})`
          ctx.lineWidth = 2
          ctx.stroke()
        }

        ctx.beginPath()
        ctx.arc(observer.x, observer.y, 9, 0, Math.PI * 2)
        ctx.fillStyle = '#06281e'
        ctx.fill()
        ctx.lineWidth = 2.2
        ctx.strokeStyle = '#10f5a0'
        ctx.shadowColor = '#10f5a0'
        ctx.shadowBlur = 14
        ctx.stroke()

        ctx.shadowBlur = 0
        ctx.fillStyle = '#10f5a0'
        ctx.font = '600 11px "JetBrains Mono", monospace'
        ctx.fillText('OBSERVADOR', observer.x + 14, observer.y + 4)
        ctx.restore()
      }

      // Draw Source Emitter
      ctx.save()
      const isSupersonic = currentMach >= 1.0
      const srcColor = isSupersonic ? '#ff2e93' : '#00f0ff'

      // Velocity arrow
      if (currentSpeed > 10) {
        const arrowLen = Math.min(70, currentSpeed * 0.25)
        const ax = source.x + Math.cos(source.angle) * arrowLen
        const ay = source.y + Math.sin(source.angle) * arrowLen
        ctx.beginPath()
        ctx.moveTo(source.x, source.y)
        ctx.lineTo(ax, ay)
        ctx.strokeStyle = srcColor
        ctx.lineWidth = 2
        ctx.stroke()
      }

      ctx.beginPath()
      ctx.arc(source.x, source.y, 8, 0, Math.PI * 2)
      ctx.fillStyle = '#ffffff'
      ctx.shadowColor = srcColor
      ctx.shadowBlur = 22
      ctx.fill()

      ctx.beginPath()
      ctx.arc(source.x, source.y, 13, 0, Math.PI * 2)
      ctx.strokeStyle = srcColor
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.restore()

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

  const isSupersonic = telemetry.mach >= 1.0

  return (
    <>
      <canvas ref={canvasRef} className="sim-canvas" />

      <div className="telemetry-bar">
        <div className="telemetry-chip glass-panel">
          <span className="t-key">Velocidad</span>
          <span className={`t-val ${isSupersonic ? 'warn' : 'accent'}`}>
            Mach {telemetry.mach.toFixed(2)}
          </span>
        </div>
        <div className="telemetry-chip glass-panel">
          <span className="t-key">Frecuencia f′/f₀</span>
          <span className="t-val">{telemetry.freqRatio.toFixed(2)}×</span>
        </div>
        {telemetry.machAngleDeg !== null && (
          <div className="telemetry-chip glass-panel">
            <span className="t-key">Ángulo de Mach θ</span>
            <span className="t-val warn">{telemetry.machAngleDeg.toFixed(1)}°</span>
          </div>
        )}
      </div>

      <aside className={`control-panel glass-panel ${showControls ? '' : 'collapsed'}`}>
        <div className="panel-header">
          <div className="panel-title">
            <Sliders size={14} />
            <span>Parámetros de Onda</span>
          </div>
        </div>

        <div className="panel-body">
          <SegmentedControl<MotionMode>
            label="Trayectoria de la fuente"
            value={motionMode}
            columns={3}
            options={[
              { value: 'linear', label: 'Lineal' },
              { value: 'orbit', label: 'Órbita' },
              { value: 'manual', label: 'Manual' },
            ]}
            onChange={setMotionMode}
          />

          <div className="control-group">
            <span className="control-label">Regímenes rápidos</span>
            <div className="segmented-grid cols-3">
              <button
                type="button"
                className={`seg-btn ${Math.abs(machTarget - 0.5) < 0.05 ? 'active' : ''}`}
                onClick={() => setMachTarget(0.5)}
              >
                Sub (0.5)
              </button>
              <button
                type="button"
                className={`seg-btn ${Math.abs(machTarget - 1.0) < 0.05 ? 'active' : ''}`}
                onClick={() => setMachTarget(1.0)}
              >
                Mach 1.0
              </button>
              <button
                type="button"
                className={`seg-btn ${Math.abs(machTarget - 1.6) < 0.05 ? 'active' : ''}`}
                onClick={() => setMachTarget(1.6)}
              >
                Super (1.6)
              </button>
            </div>
          </div>

          <div className="panel-divider" />

          {motionMode !== 'manual' && (
            <SliderControl
              label="Velocidad de la fuente (Mach)"
              value={machTarget}
              min={0}
              max={2.2}
              step={0.05}
              displayValue={`M ${machTarget.toFixed(2)}`}
              onChange={setMachTarget}
            />
          )}

          <SliderControl
            label="Velocidad de la onda (c)"
            value={waveSpeed}
            min={90}
            max={320}
            step={10}
            displayValue={`${waveSpeed} px/s`}
            onChange={setWaveSpeed}
          />

          <SliderControl
            label="Frecuencia de emisión (f₀)"
            value={emitFreq}
            min={2}
            max={16}
            step={0.5}
            displayValue={`${emitFreq.toFixed(1)} Hz`}
            onChange={setEmitFreq}
          />

          <SegmentedControl<WaveStyle>
            label="Coloración de frentes"
            value={waveStyle}
            columns={2}
            options={[
              { value: 'doppler', label: 'Azul / Rojo' },
              { value: 'neon', label: 'Neón Violeta' },
            ]}
            onChange={setWaveStyle}
          />

          <ToggleControl
            label="Mostrar cono de Mach"
            checked={showMachCone}
            onChange={setShowMachCone}
          />

          <ToggleControl
            label="Mostrar observador móvil"
            checked={showObserver}
            onChange={setShowObserver}
          />

          <div className="action-row">
            <button
              type="button"
              className={`action-btn ${audioEnabled ? 'primary' : ''}`}
              onClick={() => setAudioEnabled((prev) => !prev)}
            >
              {audioEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
              <span>Audio</span>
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
              onClick={handleReset}
              title="Reiniciar ondas"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
