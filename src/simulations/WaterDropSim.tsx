import React, { useEffect, useRef, useState, useCallback } from 'react'
import { Play, Pause, RotateCcw, Droplets, Sliders } from 'lucide-react'
import { SliderControl, SegmentedControl } from '../components/Controls'

type WaterMode = 'periodic' | 'rain' | 'manual'
type WaterSurface = 'pond' | 'pool' | 'mercury'
type BoundaryMode = 'absorb' | 'reflect'

interface FallingDrop {
  gx: number
  gy: number
  z: number // height above water surface (px)
  vz: number
  strength: number
  radius: number
}

interface SplashParticle {
  x: number
  y: number
  vx: number
  vy: number
  vz: number
  z: number
  life: number
  maxLife: number
  size: number
}

interface DelayedRebound {
  gx: number
  gy: number
  strength: number
  radius: number
  framesLeft: number
}

interface WaterDropSimProps {
  showControls: boolean
}

export const WaterDropSim: React.FC<WaterDropSimProps> = ({ showControls }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  const [mode, setMode] = useState<WaterMode>('periodic')
  const [surface, setSurface] = useState<WaterSurface>('pond')
  const [boundary, setBoundary] = useState<BoundaryMode>('absorb')
  const [dropSize, setDropSize] = useState(4.2)
  const [waveSpeed, setWaveSpeed] = useState(0.24)
  const [damping, setDamping] = useState(0.012)
  const [paused, setPaused] = useState(false)
  const [stats, setStats] = useState({ drops: 0, maxAmp: 0 })

  const paramsRef = useRef({
    mode,
    surface,
    boundary,
    dropSize,
    waveSpeed,
    damping,
    paused,
  })

  useEffect(() => {
    paramsRef.current = {
      mode,
      surface,
      boundary,
      dropSize,
      waveSpeed,
      damping,
      paused,
    }
  }, [mode, surface, boundary, dropSize, waveSpeed, damping, paused])

  const actionRef = useRef<{ type: 'none' | 'drop' | 'clear'; seq: number }>({
    type: 'none',
    seq: 0,
  })

  const triggerDrop = useCallback(() => {
    actionRef.current = { type: 'drop', seq: actionRef.current.seq + 1 }
  }, [])

  const handleClear = useCallback(() => {
    actionRef.current = { type: 'clear', seq: actionRef.current.seq + 1 }
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const NX = 280
    const NY = 172
    const SIZE = NX * NY

    let hPrev = new Float32Array(SIZE)
    let hCurr = new Float32Array(SIZE)
    let hNext = new Float32Array(SIZE)

    // Precompute smooth absorbing boundary sponge (used when boundary === 'absorb')
    const sponge = new Float32Array(SIZE)
    const pad = 16
    for (let y = 0; y < NY; y++) {
      for (let x = 0; x < NX; x++) {
        const dx = Math.min(x, NX - 1 - x)
        const dy = Math.min(y, NY - 1 - y)
        const d = Math.min(dx, dy)
        let s = 1
        if (d < pad) {
          const t = (pad - d) / pad
          s = 1 - t * t * 0.14
        }
        sponge[x + y * NX] = s
      }
    }

    // Precompute subtle underwater bed pattern (stone/caustic grain for pond, soft tiles for pool)
    const bedPond = new Float32Array(SIZE)
    const bedPool = new Float32Array(SIZE)
    for (let y = 0; y < NY; y++) {
      for (let x = 0; x < NX; x++) {
        const i = x + y * NX
        // Organic subtle seabed variation
        const n =
          Math.sin(x * 0.11 + Math.cos(y * 0.09) * 1.4) * 0.5 +
          Math.cos(y * 0.13 - Math.sin(x * 0.07) * 1.2) * 0.5
        bedPond[i] = 0.5 + n * 0.25

        // Soft pool tile grid
        const tileX = x % 18
        const tileY = y % 18
        const grout = tileX === 0 || tileY === 0 ? 0.65 : 1.0
        bedPool[i] = grout * (0.92 + 0.08 * Math.sin(x * 0.18 + y * 0.14))
      }
    }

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

    const fallingDrops: FallingDrop[] = []
    const splashes: SplashParticle[] = []
    const rebounds: DelayedRebound[] = []
    let dropCounter = 0

    // Stamp a realistic crater + raised crown rim into the heightfield
    const applyImpact = (
      gx: number,
      gy: number,
      strength: number,
      radius: number,
      withSplash: boolean
    ) => {
      const rOuter = Math.ceil(radius * 2.4)
      const minX = Math.max(2, Math.floor(gx - rOuter))
      const maxX = Math.min(NX - 3, Math.ceil(gx + rOuter))
      const minY = Math.max(2, Math.floor(gy - rOuter))
      const maxY = Math.min(NY - 3, Math.ceil(gy + rOuter))
      const r2 = radius * radius

      for (let y = minY; y <= maxY; y++) {
        const row = y * NX
        for (let x = minX; x <= maxX; x++) {
          const dx = x - gx
          const dy = y - gy
          const d2 = dx * dx + dy * dy
          // Mexican-hat / crater profile: depressed center + subtle raised rim
          const u = d2 / r2
          if (u > 5.5) continue
          const profile = (1 - 0.55 * u) * Math.exp(-u * 0.85)
          hCurr[row + x] -= strength * profile
        }
      }

      // Schedule Worthington jet central rebound ~8 frames later
      if (withSplash && strength > 0.45) {
        rebounds.push({
          gx,
          gy,
          strength: strength * 0.52,
          radius: radius * 0.65,
          framesLeft: 7,
        })

        // Spawn tiny glistening splash droplets arcing out from impact
        const px = (gx / NX) * canvas.width
        const py = (gy / NY) * canvas.height
        const num = Math.min(10, Math.max(4, Math.round(radius * 1.6)))
        for (let k = 0; k < num; k++) {
          const angle = (k / num) * Math.PI * 2 + (Math.random() - 0.5) * 0.45
          const spd = (55 + Math.random() * 85) * (0.7 + radius * 0.12)
          splashes.push({
            x: px,
            y: py,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd * 0.7,
            vz: 110 + Math.random() * 90,
            z: 2,
            life: 0,
            maxLife: 0.32 + Math.random() * 0.24,
            size: 1.5 + Math.random() * 1.6,
          })
        }
      }

      dropCounter++
    }

    const spawnFallingDrop = (gx: number, gy: number, radius: number) => {
      fallingDrops.push({
        gx,
        gy,
        z: 190 + Math.random() * 70,
        vz: 180,
        strength: 0.75 + radius * 0.22,
        radius,
      })
    }

    // Start with one clean center drop falling right away
    spawnFallingDrop(NX * 0.5, NY * 0.5, paramsRef.current.dropSize)

    // Pointer interaction
    let isDown = false
    let lastDragX = -1
    let lastDragY = -1

    const getGridPos = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect()
      return {
        gx: ((clientX - rect.left) / rect.width) * NX,
        gy: ((clientY - rect.top) / rect.height) * NY,
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      isDown = true
      const { gx, gy } = getGridPos(e.clientX, e.clientY)
      lastDragX = gx
      lastDragY = gy
      const r = paramsRef.current.dropSize
      applyImpact(gx, gy, 0.8 + r * 0.22, r, true)
    }

    const onPointerMove = (e: PointerEvent) => {
      if (!isDown) return
      const { gx, gy } = getGridPos(e.clientX, e.clientY)
      if (Math.hypot(gx - lastDragX, gy - lastDragY) > 2.2) {
        lastDragX = gx
        lastDragY = gy
        const r = Math.max(2.2, paramsRef.current.dropSize * 0.65)
        applyImpact(gx, gy, 0.45 + r * 0.1, r, false)
      }
    }

    const onPointerUp = () => {
      isDown = false
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)

    let lastSeq = actionRef.current.seq
    let lastTime = performance.now()
    let periodicTimer = 0
    let rainTimer = 0
    let tick = 0
    let animId = 0

    // Normalized directional lights for realistic water specular glints
    const l1Len = Math.hypot(-0.45, -0.58, 0.68)
    const l1x = -0.45 / l1Len
    const l1y = -0.58 / l1Len
    const l1z = 0.68 / l1Len

    const l2Len = Math.hypot(0.55, -0.35, 0.75)
    const l2x = 0.55 / l2Len
    const l2y = -0.35 / l2Len
    const l2z = 0.75 / l2Len

    // Half-vectors (viewer straight above: V = (0, 0, 1))
    const h1Len = Math.hypot(l1x, l1y, l1z + 1)
    const h1x = l1x / h1Len
    const h1y = l1y / h1Len
    const h1z = (l1z + 1) / h1Len

    const h2Len = Math.hypot(l2x, l2y, l2z + 1)
    const h2x = l2x / h2Len
    const h2y = l2y / h2Len
    const h2z = (l2z + 1) / h2Len

    const render = (now: number) => {
      const dt = Math.min(0.035, (now - lastTime) / 1000)
      lastTime = now
      const p = paramsRef.current
      tick++

      if (actionRef.current.seq !== lastSeq) {
        lastSeq = actionRef.current.seq
        if (actionRef.current.type === 'clear') {
          hPrev.fill(0)
          hCurr.fill(0)
          hNext.fill(0)
          fallingDrops.length = 0
          splashes.length = 0
          rebounds.length = 0
          dropCounter = 0
        } else if (actionRef.current.type === 'drop') {
          const jx = (Math.random() - 0.5) * 18
          const jy = (Math.random() - 0.5) * 14
          spawnFallingDrop(NX * 0.5 + jx, NY * 0.5 + jy, p.dropSize)
        }
      }

      if (!p.paused) {
        // Automatic droplet scheduling
        if (p.mode === 'periodic') {
          periodicTimer += dt
          if (periodicTimer >= 2.35) {
            periodicTimer = 0
            const jx = (Math.random() - 0.5) * 28
            const jy = (Math.random() - 0.5) * 20
            spawnFallingDrop(NX * 0.5 + jx, NY * 0.5 + jy, p.dropSize)
          }
        } else if (p.mode === 'rain') {
          rainTimer += dt
          if (rainTimer >= 0.24) {
            rainTimer = 0
            const rx = pad + 8 + Math.random() * (NX - (pad + 8) * 2)
            const ry = pad + 8 + Math.random() * (NY - (pad + 8) * 2)
            const rr = Math.max(2.0, p.dropSize * (0.45 + Math.random() * 0.65))
            spawnFallingDrop(rx, ry, rr)
          }
        }

        // Update falling drops
        for (let i = fallingDrops.length - 1; i >= 0; i--) {
          const d = fallingDrops[i]
          d.vz += 1450 * dt
          d.z -= d.vz * dt
          if (d.z <= 0) {
            applyImpact(d.gx, d.gy, d.strength, d.radius, true)
            fallingDrops.splice(i, 1)
          }
        }

        // Process delayed Worthington rebounds
        for (let i = rebounds.length - 1; i >= 0; i--) {
          const rb = rebounds[i]
          rb.framesLeft--
          if (rb.framesLeft <= 0) {
            // Upward central jet rebound
            applyImpact(rb.gx, rb.gy, -rb.strength, rb.radius, false)
            rebounds.splice(i, 1)
          }
        }

        // Update splash droplets
        for (let i = splashes.length - 1; i >= 0; i--) {
          const s = splashes[i]
          s.life += dt
          s.vz -= 780 * dt
          s.x += s.vx * dt
          s.y += s.vy * dt
          s.z += s.vz * dt
          if (s.life >= s.maxLife || s.z < 0) {
            splashes.splice(i, 1)
          }
        }

        // 2D Wave Equation solver (2 substeps for crisp dispersion)
        const c2 = p.waveSpeed
        const baseDamp = 1 - p.damping
        const isAbsorb = p.boundary === 'absorb'

        for (let sub = 0; sub < 2; sub++) {
          for (let y = 1; y < NY - 1; y++) {
            const row = y * NX
            for (let x = 1; x < NX - 1; x++) {
              const i = row + x
              // 9-point isotropic Laplacian for circularly symmetric ripples
              const lap =
                (hCurr[i - 1] + hCurr[i + 1] + hCurr[i - NX] + hCurr[i + NX]) * 0.8 +
                (hCurr[i - NX - 1] +
                  hCurr[i - NX + 1] +
                  hCurr[i + NX - 1] +
                  hCurr[i + NX + 1]) *
                  0.2 -
                4.0 * hCurr[i]
              const damp = isAbsorb ? baseDamp * sponge[i] : baseDamp
              hNext[i] = (2 * hCurr[i] - hPrev[i] + c2 * lap) * damp
            }
          }

          // Neumann reflective walls when boundary === 'reflect'
          if (!isAbsorb) {
            for (let x = 1; x < NX - 1; x++) {
              hNext[x] = hNext[x + NX]
              hNext[(NY - 1) * NX + x] = hNext[(NY - 2) * NX + x]
            }
            for (let y = 1; y < NY - 1; y++) {
              hNext[y * NX] = hNext[y * NX + 1]
              hNext[y * NX + NX - 1] = hNext[y * NX + NX - 2]
            }
          }

          const tmp = hPrev
          hPrev = hCurr
          hCurr = hNext
          hNext = tmp
        }
      }

      // --- NORMAL-MAPPED REALISTIC WATER SHADING ---
      const data = imgData.data
      const surf = p.surface
      const normalStrength = surf === 'mercury' ? 3.8 : 3.2
      let maxAmp = 0

      for (let y = 0; y < NY; y++) {
        const y0 = y > 0 ? y - 1 : 0
        const y1 = y < NY - 1 ? y + 1 : NY - 1
        const row = y * NX
        const row0 = y0 * NX
        const row1 = y1 * NX

        for (let x = 0; x < NX; x++) {
          const x0 = x > 0 ? x - 1 : 0
          const x1 = x < NX - 1 ? x + 1 : NX - 1
          const i = row + x
          const h = hCurr[i]
          if (tick % 12 === 0 && Math.abs(h) > maxAmp) {
            maxAmp = Math.abs(h)
          }

          // Surface gradient & normal vector n = normalize(-dh/dx, -dh/dy, 1)
          const dhdx = (hCurr[row + x1] - hCurr[row + x0]) * normalStrength
          const dhdy = (hCurr[row1 + x] - hCurr[row0 + x]) * normalStrength
          const invLen = 1 / Math.sqrt(dhdx * dhdx + dhdy * dhdy + 1)
          const nx = -dhdx * invLen
          const ny = -dhdy * invLen
          const nz = invLen

          // Specular highlights (Blinn-Phong) from two soft directional lights
          const ndh1 = Math.max(0, nx * h1x + ny * h1y + nz * h1z)
          const ndh2 = Math.max(0, nx * h2x + ny * h2y + nz * h2z)
          const spec1 = Math.pow(ndh1, surf === 'mercury' ? 42 : 68)
          const spec2 = Math.pow(ndh2, 36) * 0.45

          // Diffuse light slope modulation
          const diff = Math.max(0, nx * l1x + ny * l1y + nz * l1z)
          // Fresnel grazing reflection boost
          const fresnel = Math.pow(1 - nz, 2.2)

          // Refracted underwater bed sample (Snell offset)
          const rx = Math.max(0, Math.min(NX - 1, Math.round(x + nx * 9)))
          const ry = Math.max(0, Math.min(NY - 1, Math.round(y + ny * 9)))
          const rIdx = rx + ry * NX

          let r = 0
          let g = 0
          let b = 0

          if (surf === 'pond') {
            // Deep dark reflective pond with moonlight highlights
            const bed = bedPond[rIdx]
            const caustic = Math.max(0, -dhdx - dhdy) * 0.25 + Math.max(0, h) * 0.14
            r = (7 + bed * 10 + diff * 14 + fresnel * 42 + caustic * 18) + spec1 * 235 + spec2 * 130
            g = (14 + bed * 18 + diff * 26 + fresnel * 62 + caustic * 32) + spec1 * 245 + spec2 * 165
            b = (24 + bed * 26 + diff * 40 + fresnel * 88 + caustic * 42) + spec1 * 255 + spec2 * 210
          } else if (surf === 'pool') {
            // Crisp turquoise pool with refracted tiles and bright caustics
            const tile = bedPool[rIdx]
            const caustic = Math.pow(Math.max(0, 0.55 + diff * 0.5 + h * 0.35), 2)
            r = (10 + tile * 24 * caustic + fresnel * 55) + spec1 * 245 + spec2 * 140
            g = (42 + tile * 82 * caustic + fresnel * 85) + spec1 * 250 + spec2 * 190
            b = (68 + tile * 110 * caustic + fresnel * 100) + spec1 * 255 + spec2 * 220
          } else {
            // Liquid mercury / metallic ripples
            const env = Math.max(0, 0.16 + diff * 0.52 + (nx * 0.4 - ny * 0.3) * 0.35)
            const base = env * 135 + fresnel * 75
            r = base * 0.94 + spec1 * 245 + spec2 * 150
            g = base * 0.97 + spec1 * 250 + spec2 * 165
            b = base * 1.04 + spec1 * 255 + spec2 * 185
          }

          const idx4 = i * 4
          data[idx4] = r > 255 ? 255 : r < 0 ? 0 : r
          data[idx4 + 1] = g > 255 ? 255 : g < 0 ? 0 : g
          data[idx4 + 2] = b > 255 ? 255 : b < 0 ? 0 : b
          data[idx4 + 3] = 255
        }
      }

      if (tick % 12 === 0) {
        setStats({ drops: dropCounter, maxAmp })
      }

      offCtx.putImageData(imgData, 0, 0)
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(offscreen, 0, 0, canvas.width, canvas.height)

      // Draw falling water droplets (subtle vertical streak + droplet head)
      if (fallingDrops.length > 0) {
        ctx.save()
        for (let i = 0; i < fallingDrops.length; i++) {
          const d = fallingDrops[i]
          const sx = (d.gx / NX) * canvas.width
          const sy = (d.gy / NY) * canvas.height - d.z
          const alpha = Math.max(0.15, Math.min(0.85, 1 - d.z / 320))
          const streak = Math.min(28, d.vz * 0.025)

          const grad = ctx.createLinearGradient(sx, sy - streak, sx, sy + 4)
          grad.addColorStop(0, 'rgba(226, 244, 255, 0)')
          grad.addColorStop(1, `rgba(226, 244, 255, ${alpha.toFixed(2)})`)
          ctx.strokeStyle = grad
          ctx.lineWidth = Math.max(1.5, d.radius * 0.55)
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(sx, sy - streak)
          ctx.lineTo(sx, sy)
          ctx.stroke()

          ctx.fillStyle = `rgba(240, 249, 255, ${alpha.toFixed(2)})`
          ctx.beginPath()
          ctx.arc(sx, sy, Math.max(2.2, d.radius * 0.65), 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()
      }

      // Draw tiny splash droplets
      if (splashes.length > 0) {
        ctx.save()
        for (let i = 0; i < splashes.length; i++) {
          const s = splashes[i]
          const alpha = Math.max(0, 1 - s.life / s.maxLife) * 0.85
          ctx.fillStyle = `rgba(232, 246, 255, ${alpha.toFixed(2)})`
          ctx.beginPath()
          ctx.arc(s.x, s.y - s.z * 0.6, s.size, 0, Math.PI * 2)
          ctx.fill()
        }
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
          <span className="t-key">Gotas</span>
          <span className="t-val accent">{stats.drops}</span>
        </div>
        <div className="telemetry-chip glass-panel">
          <span className="t-key">Amplitud máx.</span>
          <span className="t-val">{stats.maxAmp.toFixed(2)}</span>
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
          <SegmentedControl<WaterMode>
            label="Emisión"
            value={mode}
            columns={3}
            options={[
              { value: 'periodic', label: 'Periódica' },
              { value: 'rain', label: 'Lluvia' },
              { value: 'manual', label: 'Manual' },
            ]}
            onChange={setMode}
          />

          <SegmentedControl<WaterSurface>
            label="Superficie"
            value={surface}
            columns={3}
            options={[
              { value: 'pond', label: 'Estanque' },
              { value: 'pool', label: 'Piscina' },
              { value: 'mercury', label: 'Mercurio' },
            ]}
            onChange={setSurface}
          />

          <SegmentedControl<BoundaryMode>
            label="Bordes"
            value={boundary}
            columns={2}
            options={[
              { value: 'absorb', label: 'Absorber' },
              { value: 'reflect', label: 'Reflejar' },
            ]}
            onChange={setBoundary}
          />

          <div className="panel-divider" />

          <SliderControl
            label="Tamaño de gota"
            value={dropSize}
            min={2.0}
            max={8.0}
            step={0.2}
            displayValue={dropSize.toFixed(1)}
            onChange={setDropSize}
          />

          <SliderControl
            label="Velocidad de onda (c²)"
            value={waveSpeed}
            min={0.08}
            max={0.38}
            step={0.02}
            displayValue={waveSpeed.toFixed(2)}
            onChange={setWaveSpeed}
          />

          <SliderControl
            label="Amortiguación (γ)"
            value={damping}
            min={0.002}
            max={0.04}
            step={0.002}
            displayValue={damping.toFixed(3)}
            onChange={setDamping}
          />

          <div className="action-row">
            <button
              type="button"
              className="action-btn primary"
              onClick={triggerDrop}
            >
              <Droplets size={14} />
              <span>Gota</span>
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
              title="Calmar agua"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
