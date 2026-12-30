import React, { useState, useEffect, useRef, useCallback } from 'react'
import { SIMULATIONS, SimulationId } from './types'
import { LabHeader } from './components/LabHeader'
import { PhysicsCard } from './components/PhysicsCard'
import { NavierStokesSim } from './simulations/NavierStokesSim'
import { DopplerSim } from './simulations/DopplerSim'
import { GravitySim } from './simulations/GravitySim'
import { DoublePendulumSim } from './simulations/DoublePendulumSim'
import { DoubleSlitSim } from './simulations/DoubleSlitSim'
import { ElectromagnetismSim } from './simulations/ElectromagnetismSim'
import { LorenzSim } from './simulations/LorenzSim'
import { WaterDropSim } from './simulations/WaterDropSim'

const IDLE_TIMEOUT_MS = 3000
const WORLD_SCALE = 2
const MIN_ZOOM = 1 / WORLD_SCALE // 0.5 -> fits the entire 200vw x 200vh plane flush
const MAX_ZOOM = 2.5

function getDefaultZoom(id: SimulationId): number {
  return id === 'navier-stokes' || id === 'water' ? MIN_ZOOM : 1
}

function clampPan(x: number, y: number, zoom: number): { x: number; y: number } {
  const maxX = Math.max(0, (window.innerWidth * (WORLD_SCALE * zoom - 1)) / 2)
  const maxY = Math.max(0, (window.innerHeight * (WORLD_SCALE * zoom - 1)) / 2)
  return {
    x: Math.max(-maxX, Math.min(maxX, x)),
    y: Math.max(-maxY, Math.min(maxY, y)),
  }
}

export default function App() {
  const [activeSim, setActiveSim] = useState<SimulationId>('navier-stokes')
  const [showControls, setShowControls] = useState(true)
  const [showInfo, setShowInfo] = useState(true)
  const [isIdle, setIsIdle] = useState(false)
  const idleTimerRef = useRef<number | null>(null)

  // Plane pan & zoom state
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(() => getDefaultZoom('navier-stokes'))
  const [panMode, setPanMode] = useState(false)
  const [spacePressed, setSpacePressed] = useState(false)
  const [isPanning, setIsPanning] = useState(false)
  const stageRef = useRef<HTMLElement | null>(null)
  const panRef = useRef({ x: 0, y: 0 })
  const zoomRef = useRef(getDefaultZoom('navier-stokes'))
  const panStartRef = useRef({ pointerX: 0, pointerY: 0, panX: 0, panY: 0 })

  useEffect(() => {
    panRef.current = pan
  }, [pan])

  useEffect(() => {
    zoomRef.current = zoom
  }, [zoom])

  const handleSelectSim = useCallback((id: SimulationId) => {
    setActiveSim(id)
    setPan({ x: 0, y: 0 })
    setZoom(getDefaultZoom(id))
  }, [])

  const handleResetView = useCallback(() => {
    setPan({ x: 0, y: 0 })
    setZoom(getDefaultZoom(activeSim))
  }, [activeSim])

  const applyZoom = useCallback((factor: number, anchorX?: number, anchorY?: number) => {
    const prevZoom = zoomRef.current
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prevZoom * factor))
    if (Math.abs(nextZoom - prevZoom) < 0.001) return

    const prevPan = panRef.current
    if (anchorX !== undefined && anchorY !== undefined) {
      const cx = window.innerWidth / 2
      const cy = window.innerHeight / 2
      const ratio = nextZoom / prevZoom
      const rawX = anchorX - cx - (anchorX - cx - prevPan.x) * ratio
      const rawY = anchorY - cy - (anchorY - cy - prevPan.y) * ratio
      setPan(clampPan(rawX, rawY, nextZoom))
    } else {
      setPan(clampPan(prevPan.x, prevPan.y, nextZoom))
    }
    setZoom(nextZoom)
  }, [])

  const handleZoomIn = useCallback(() => {
    applyZoom(1.2)
  }, [applyZoom])

  const handleZoomOut = useCallback(() => {
    applyZoom(1 / 1.2)
  }, [applyZoom])

  // Idle auto-hide timer (3s)
  useEffect(() => {
    const resetIdleTimer = () => {
      setIsIdle(false)
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current)
      }
      idleTimerRef.current = window.setTimeout(() => {
        setIsIdle(true)
      }, IDLE_TIMEOUT_MS)
    }

    const events: (keyof WindowEventMap)[] = [
      'pointermove',
      'pointerdown',
      'keydown',
      'wheel',
      'touchstart',
    ]

    for (const evt of events) {
      window.addEventListener(evt, resetIdleTimer, { passive: true })
    }
    window.addEventListener('scroll', resetIdleTimer, { capture: true, passive: true })

    resetIdleTimer()

    return () => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current)
      }
      for (const evt of events) {
        window.removeEventListener(evt, resetIdleTimer)
      }
      window.removeEventListener('scroll', resetIdleTimer, { capture: true })
    }
  }, [])

  // Spacebar shortcut for temporary panning (like Figma/Photoshop)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return
      e.preventDefault()
      setSpacePressed(true)
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false)
      }
    }
    const onBlur = () => {
      setSpacePressed(false)
      setIsPanning(false)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [])

  // Re-clamp pan if window is resized
  useEffect(() => {
    const onResize = () => {
      setPan((prev) => clampPan(prev.x, prev.y, zoomRef.current))
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Global pointer tracking while dragging the plane
  useEffect(() => {
    if (!isPanning) return
    const onPointerMove = (e: PointerEvent) => {
      const dx = e.clientX - panStartRef.current.pointerX
      const dy = e.clientY - panStartRef.current.pointerY
      setPan(
        clampPan(
          panStartRef.current.panX + dx,
          panStartRef.current.panY + dy,
          zoomRef.current
        )
      )
    }
    const onPointerUp = () => {
      setIsPanning(false)
    }
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
    }
  }, [isPanning])

  const canPanWithLeftClick = panMode || spacePressed
  const defaultZoom = getDefaultZoom(activeSim)
  const isViewModified =
    Math.abs(pan.x) > 2 ||
    Math.abs(pan.y) > 2 ||
    Math.abs(zoom - defaultZoom) > 0.02

  // Native DOM capture listeners so pan & wheel zoom work uniformly on all 7 sims
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return

    const onPointerDownCapture = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (target.closest('.control-panel') || target.closest('.telemetry-bar')) return

      const isMiddleClick = e.button === 1
      const isLeftPan = e.button === 0 && canPanWithLeftClick

      if (isMiddleClick || isLeftPan) {
        e.preventDefault()
        e.stopPropagation()
        panStartRef.current = {
          pointerX: e.clientX,
          pointerY: e.clientY,
          panX: panRef.current.x,
          panY: panRef.current.y,
        }
        setIsPanning(true)
      }
    }

    const onWheelCapture = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (target.closest('.control-panel') || target.closest('.telemetry-bar')) return
      e.preventDefault()
      e.stopPropagation()
      const factor = e.deltaY > 0 ? 0.9 : 1.1
      applyZoom(factor, e.clientX, e.clientY)
    }

    stage.addEventListener('pointerdown', onPointerDownCapture, { capture: true })
    stage.addEventListener('wheel', onWheelCapture, { capture: true, passive: false })
    return () => {
      stage.removeEventListener('pointerdown', onPointerDownCapture, { capture: true })
      stage.removeEventListener('wheel', onWheelCapture, { capture: true })
    }
  }, [canPanWithLeftClick, applyZoom])

  const currentMeta = SIMULATIONS.find((s) => s.id === activeSim) ?? SIMULATIONS[0]

  return (
    <div
      className={`lab-app ${isIdle ? 'hud-idle' : ''} ${
        canPanWithLeftClick ? 'pan-ready' : ''
      } ${isPanning ? 'panning' : ''}`}
      style={
        {
          '--accent': currentMeta.accent,
          '--accent-glow': currentMeta.accentGlow,
          '--pan-x': `${pan.x}px`,
          '--pan-y': `${pan.y}px`,
          '--zoom': zoom,
        } as React.CSSProperties
      }
    >
      <LabHeader
        activeSim={activeSim}
        onSelectSim={handleSelectSim}
        showControls={showControls}
        onToggleControls={() => setShowControls((prev) => !prev)}
        showInfo={showInfo}
        onToggleInfo={() => setShowInfo((prev) => !prev)}
        panMode={panMode}
        onTogglePanMode={() => setPanMode((prev) => !prev)}
        isViewModified={isViewModified}
        onResetView={handleResetView}
        zoom={zoom}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
      />

      <main ref={stageRef} className="sim-stage">
        {activeSim === 'navier-stokes' && (
          <NavierStokesSim showControls={showControls} />
        )}
        {activeSim === 'doppler' && <DopplerSim showControls={showControls} />}
        {activeSim === 'gravity' && <GravitySim showControls={showControls} />}
        {activeSim === 'double-pendulum' && (
          <DoublePendulumSim showControls={showControls} />
        )}
        {activeSim === 'double-slit' && (
          <DoubleSlitSim showControls={showControls} />
        )}
        {activeSim === 'electromagnetism' && (
          <ElectromagnetismSim showControls={showControls} />
        )}
        {activeSim === 'lorenz' && <LorenzSim showControls={showControls} />}
        {activeSim === 'water' && <WaterDropSim showControls={showControls} />}
      </main>

      <PhysicsCard
        meta={currentMeta}
        visible={showInfo}
        onClose={() => setShowInfo(false)}
      />
    </div>
  )
}
