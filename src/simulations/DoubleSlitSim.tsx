import React, { useEffect, useRef, useState, useCallback } from 'react'
import { Play, Pause, RotateCcw, Sliders } from 'lucide-react'
import { SliderControl, SegmentedControl, ToggleControl } from '../components/Controls'

type SlitMode = 'double' | 'single' | 'sources'

interface DoubleSlitSimProps {
  showControls: boolean
}

export const DoubleSlitSim: React.FC<DoubleSlitSimProps> = ({ showControls }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const [mode, setMode] = useState<SlitMode>('double')
  const [frequency, setFrequency] = useState(0.28)
  const [slitSep, setSlitSep] = useState(26)
  const [slitWidth, setSlitWidth] = useState(8)
  const [showDetector, setShowDetector] = useState(true)
  const [paused, setPaused] = useState(false)

  const paramsRef = useRef({
    mode,
    frequency,
    slitSep,
    slitWidth,
    showDetector,
    paused,
  })

  useEffect(() => {
    paramsRef.current = {
      mode,
      frequency,
      slitSep,
      slitWidth,
      showDetector,
      paused,
    }
  }, [mode, frequency, slitSep, slitWidth, showDetector, paused])

  const resetSeqRef = useRef(0)
  const handleReset = useCallback(() => {
    resetSeqRef.current += 1
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const NX = 260
    const NY = 160
    const SIZE = NX * NY
    const BARRIER_X = Math.floor(NX * 0.41)
    const DETECTOR_X = Math.floor(NX * 0.62)

    let uPrev = new Float32Array(SIZE)
    let uCurr = new Float32Array(SIZE)
    let uNext = new Float32Array(SIZE)
    const wall = new Uint8Array(SIZE)
    const dampingMask = new Float32Array(SIZE)
    const intensity = new Float32Array(NY)

    // Sponge absorbing boundary layer (14 cells) to eliminate edge reflections
    const pad = 14
    for (let y = 0; y < NY; y++) {
      for (let x = 0; x < NX; x++) {
        const dx = Math.min(x, NX - 1 - x)
        const dy = Math.min(y, NY - 1 - y)
        const d = Math.min(dx, dy)
        let damp = 0.9985
        if (d < pad) {
          const t = (pad - d) / pad
          damp = 0.9985 - t * t * 0.16
        }
        dampingMask[x + y * NX] = damp
      }
    }

    const rebuildBarrier = () => {
      wall.fill(0)
      const p = paramsRef.current
      if (p.mode === 'sources') return

      const cy = Math.floor(NY / 2)
      const halfW = Math.max(2, Math.floor(p.slitWidth / 2))
      const halfSep = Math.floor(p.slitSep / 2)

      for (let y = 0; y < NY; y++) {
        let open = false
        if (p.mode === 'single') {
          if (Math.abs(y - cy) <= halfW) open = true
        } else {
          if (
            Math.abs(y - (cy - halfSep)) <= halfW ||
            Math.abs(y - (cy + halfSep)) <= halfW
          ) {
            open = true
          }
        }
        if (!open) {
          for (let bx = BARRIER_X - 1; bx <= BARRIER_X + 1; bx++) {
            wall[bx + y * NX] = 1
          }
        }
      }
    }

    rebuildBarrier()

    const offscreen = document.createElement('canvas')
    offscreen.width = NX
    offscreen.height = NY
    const offCtx = offscreen.getContext('2d')!
    const imgData = offCtx.createImageData(NX, NY)

    const resize = () => {
      canvas.width = Math.max(1, canvas.clientWidth)
      canvas.height = Math.max(1, canvas.clientHeight)
    }
    resize()
    window.addEventListener('resize', resize)

    // Pointer ripple injection
    let isDown = false
    const injectRipple = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect()
      const gx = Math.floor(((clientX - rect.left) / rect.width) * NX)
      const gy = Math.floor(((clientY - rect.top) / rect.height) * NY)
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const x = gx + dx
          const y = gy + dy
          if (x > 2 && x < NX - 2 && y > 2 && y < NY - 2) {
            const idx = x + y * NX
            if (!wall[idx]) {
              const falloff = Math.exp(-(dx * dx + dy * dy) / 4.5)
              uCurr[idx] += 2.6 * falloff
            }
          }
        }
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      isDown = true
      injectRipple(e.clientX, e.clientY)
    }
    const onPointerMove = (e: PointerEvent) => {
      if (!isDown) return
      injectRipple(e.clientX, e.clientY)
    }
    const onPointerUp = () => {
      isDown = false
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)

    let simTime = 0
    let lastReset = resetSeqRef.current
    let lastMode = paramsRef.current.mode
    let lastSep = paramsRef.current.slitSep
    let lastWidth = paramsRef.current.slitWidth
    let animId = 0

    const clearField = () => {
      uPrev.fill(0)
      uCurr.fill(0)
      uNext.fill(0)
      intensity.fill(0)
    }

    const render = () => {
      const p = paramsRef.current

      if (
        lastReset !== resetSeqRef.current ||
        lastMode !== p.mode ||
        lastSep !== p.slitSep ||
        lastWidth !== p.slitWidth
      ) {
        const modeChanged = lastMode !== p.mode || lastReset !== resetSeqRef.current
        lastReset = resetSeqRef.current
        lastMode = p.mode
        lastSep = p.slitSep
        lastWidth = p.slitWidth
        rebuildBarrier()
        intensity.fill(0)
        if (modeChanged) clearField()
      }

      if (!p.paused) {
        const c2 = 0.22 // Courant-stable wave speed squared
        const substeps = 2

        for (let step = 0; step < substeps; step++) {
          simTime += 1
          const phase = Math.sin(simTime * p.frequency)

          // Wave emitters
          if (p.mode === 'sources') {
            const cy = Math.floor(NY / 2)
            const halfSep = Math.floor(p.slitSep / 2)
            const sx = Math.floor(NX * 0.42)
            uCurr[sx + (cy - halfSep) * NX] = phase * 2.8
            uCurr[sx + (cy + halfSep) * NX] = phase * 2.8
          } else {
            // Plane wave generator on the left of the central visible region
            const srcX = Math.floor(NX * 0.24)
            for (let y = pad; y < NY - pad; y++) {
              uCurr[srcX + y * NX] = phase * 1.45
            }
          }

          // FDTD 2D Wave Equation update
          for (let y = 1; y < NY - 1; y++) {
            const row = y * NX
            for (let x = 1; x < NX - 1; x++) {
              const i = row + x
              if (wall[i]) {
                uNext[i] = 0
                continue
              }
              const laplacian =
                uCurr[i - 1] +
                uCurr[i + 1] +
                uCurr[i - NX] +
                uCurr[i + NX] -
                4 * uCurr[i]
              uNext[i] = (2 * uCurr[i] - uPrev[i] + c2 * laplacian) * dampingMask[i]
            }
          }

          // Rotate buffers
          const tmp = uPrev
          uPrev = uCurr
          uCurr = uNext
          uNext = tmp

          // Accumulate time-averaged intensity at detector column
          for (let y = pad; y < NY - pad; y++) {
            const val = uCurr[DETECTOR_X + y * NX]
            intensity[y] = intensity[y] * 0.985 + val * val * 0.015
          }
        }
      }

      // Render wave amplitude to offscreen ImageData
      const data = imgData.data
      for (let i = 0; i < SIZE; i++) {
        const idx4 = i * 4
        if (wall[i]) {
          data[idx4] = 28
          data[idx4 + 1] = 44
          data[idx4 + 2] = 64
          data[idx4 + 3] = 255
          continue
        }

        const val = uCurr[i]
        // Positive crests -> emerald/cyan glow, negative troughs -> deep violet/blue
        if (val >= 0) {
          const t = Math.min(1, val * 1.45)
          data[idx4] = Math.floor(4 + t * 50)
          data[idx4 + 1] = Math.floor(7 + t * 235)
          data[idx4 + 2] = Math.floor(16 + t * 185)
        } else {
          const t = Math.min(1, -val * 1.45)
          data[idx4] = Math.floor(4 + t * 110)
          data[idx4 + 1] = Math.floor(7 + t * 38)
          data[idx4 + 2] = Math.floor(16 + t * 210)
        }
        data[idx4 + 3] = 255
      }

      offCtx.putImageData(imgData, 0, 0)

      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(offscreen, 0, 0, canvas.width, canvas.height)

      const scaleX = canvas.width / NX
      const scaleY = canvas.height / NY

      // Draw crisp glowing slit barrier outline
      if (p.mode !== 'sources') {
        const bx = BARRIER_X * scaleX
        ctx.save()
        ctx.fillStyle = '#0f172a'
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.7)'
        ctx.lineWidth = 1.5
        let segStart = -1
        for (let y = 0; y <= NY; y++) {
          const isWall = y < NY && wall[BARRIER_X + y * NX] === 1
          if (isWall && segStart === -1) {
            segStart = y
          } else if (!isWall && segStart !== -1) {
            const sy = segStart * scaleY
            const sh = (y - segStart) * scaleY
            ctx.fillRect(bx - 4, sy, 8, sh)
            ctx.strokeRect(bx - 4, sy, 8, sh)
            segStart = -1
          }
        }
        ctx.restore()
      }

      // Draw live interference intensity detector screen on the right
      if (p.showDetector) {
        const detX = DETECTOR_X * scaleX
        let maxI = 0.001
        for (let y = pad; y < NY - pad; y++) {
          if (intensity[y] > maxI) maxI = intensity[y]
        }

        ctx.save()
        // Vertical detector line
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)'
        ctx.setLineDash([4, 5])
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(detX, pad * scaleY)
        ctx.lineTo(detX, (NY - pad) * scaleY)
        ctx.stroke()
        ctx.setLineDash([])

        // Bright fringe strip along detector
        for (let y = pad; y < NY - pad; y++) {
          const norm = Math.min(1, intensity[y] / maxI)
          const py = y * scaleY
          ctx.fillStyle = `rgba(52, 211, 153, ${(norm * 0.95).toFixed(3)})`
          ctx.fillRect(detX - 3, py, 6, scaleY + 1)
        }

        // Intensity graph curve to the right of detector
        ctx.beginPath()
        for (let y = pad; y < NY - pad; y++) {
          const norm = Math.min(1, intensity[y] / maxI)
          const gx = detX + 8 + norm * (scaleX * 16)
          const gy = y * scaleY
          if (y === pad) ctx.moveTo(gx, gy)
          else ctx.lineTo(gx, gy)
        }
        ctx.strokeStyle = '#34d399'
        ctx.lineWidth = 2.2
        ctx.shadowColor = '#34d399'
        ctx.shadowBlur = 10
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

  const approxWavelength = ((2 * Math.PI * Math.sqrt(0.22)) / frequency).toFixed(1)

  return (
    <>
      <canvas ref={canvasRef} className="sim-canvas" />

      <div className="telemetry-bar">
        <div className="telemetry-chip glass-panel">
          <span className="t-key">Longitud de onda λ</span>
          <span className="t-val accent">{approxWavelength} u</span>
        </div>
        <div className="telemetry-chip glass-panel">
          <span className="t-key">Separación d</span>
          <span className="t-val">{mode === 'single' ? '—' : `${slitSep} u`}</span>
        </div>
      </div>

      <aside className={`control-panel glass-panel ${showControls ? '' : 'collapsed'}`}>
        <div className="panel-header">
          <div className="panel-title">
            <Sliders size={14} />
            <span>Parámetros de Onda</span>
          </div>
        </div>

        <div className="panel-body">
          <SegmentedControl<SlitMode>
            label="Configuración"
            value={mode}
            columns={3}
            options={[
              { value: 'double', label: '2 Rendijas' },
              { value: 'single', label: '1 Rendija' },
              { value: 'sources', label: '2 Fuentes' },
            ]}
            onChange={setMode}
          />

          <div className="panel-divider" />

          <SliderControl
            label="Frecuencia de onda (ω)"
            value={frequency}
            min={0.14}
            max={0.48}
            step={0.02}
            displayValue={`${frequency.toFixed(2)} rad`}
            onChange={setFrequency}
          />

          {mode !== 'single' && (
            <SliderControl
              label="Separación entre rendijas (d)"
              value={slitSep}
              min={12}
              max={54}
              step={2}
              displayValue={`${slitSep} u`}
              onChange={setSlitSep}
            />
          )}

          {mode !== 'sources' && (
            <SliderControl
              label="Ancho de rendija (a)"
              value={slitWidth}
              min={4}
              max={18}
              step={2}
              displayValue={`${slitWidth} u`}
              onChange={setSlitWidth}
            />
          )}

          <ToggleControl
            label="Pantalla de intensidad I(y)"
            checked={showDetector}
            onChange={setShowDetector}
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
              title="Reiniciar estanque"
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
