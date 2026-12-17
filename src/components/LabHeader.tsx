import React from 'react'
import {
  Waves,
  Radio,
  Orbit,
  Activity,
  Sparkles,
  Zap,
  Infinity as InfinityIcon,
  SlidersHorizontal,
  BookOpen,
  Hand,
  Crosshair,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { SIMULATIONS, SimulationId } from '../types'

interface LabHeaderProps {
  activeSim: SimulationId
  onSelectSim: (id: SimulationId) => void
  showControls: boolean
  onToggleControls: () => void
  showInfo: boolean
  onToggleInfo: () => void
  panMode: boolean
  onTogglePanMode: () => void
  isViewModified: boolean
  onResetView: () => void
  zoom: number
  onZoomIn: () => void
  onZoomOut: () => void
}

const ICONS: Record<SimulationId, React.ReactNode> = {
  'navier-stokes': <Waves size={15} />,
  doppler: <Radio size={15} />,
  gravity: <Orbit size={15} />,
  'double-pendulum': <Activity size={15} />,
  'double-slit': <Sparkles size={15} />,
  electromagnetism: <Zap size={15} />,
  lorenz: <InfinityIcon size={15} />,
}

export const LabHeader: React.FC<LabHeaderProps> = ({
  activeSim,
  onSelectSim,
  showControls,
  onToggleControls,
  showInfo,
  onToggleInfo,
  panMode,
  onTogglePanMode,
  isViewModified,
  onResetView,
  zoom,
  onZoomIn,
  onZoomOut,
}) => {
  return (
    <header className="lab-header">
      <div className="brand-pill glass-panel">
        <span className="brand-dot" />
        <span className="brand-name">AETHER</span>
        <span className="brand-tag">LAB // FÍSICA</span>
      </div>

      <nav className="nav-tabs glass-panel" aria-label="Simulaciones de física">
        {SIMULATIONS.map((sim) => {
          const isActive = sim.id === activeSim
          return (
            <button
              key={sim.id}
              type="button"
              className={`nav-tab ${isActive ? 'active' : ''}`}
              aria-label={sim.title}
              title={sim.title}
              style={
                {
                  '--tab-accent': sim.accent,
                  '--tab-glow': sim.accentGlow,
                } as React.CSSProperties
              }
              onClick={() => onSelectSim(sim.id)}
            >
              {ICONS[sim.id]}
              <span>{sim.shortTitle}</span>
            </button>
          )
        })}
      </nav>

      <div className="header-actions">
        <div className="view-tools glass-panel">
          <button
            type="button"
            className="tool-mini-btn"
            onClick={onZoomOut}
            title="Alejar (rueda abajo)"
            aria-label="Alejar"
          >
            <ZoomOut size={14} />
          </button>
          <span className="zoom-readout">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            className="tool-mini-btn"
            onClick={onZoomIn}
            title="Acercar (rueda arriba)"
            aria-label="Acercar"
          >
            <ZoomIn size={14} />
          </button>
          <span className="tool-sep" />
          <button
            type="button"
            className={`tool-mini-btn ${panMode ? 'active-accent' : ''}`}
            onClick={onTogglePanMode}
            title="Mover plano (o Espacio + arrastrar / clic central)"
            aria-label="Mover plano"
          >
            <Hand size={14} />
          </button>
          {isViewModified && (
            <button
              type="button"
              className="tool-mini-btn"
              onClick={onResetView}
              title="Centrar y restablecer zoom (100%)"
              aria-label="Restablecer vista"
            >
              <Crosshair size={14} />
            </button>
          )}
        </div>
        <button
          type="button"
          className={`icon-btn glass-panel ${showInfo ? 'active-accent' : ''}`}
          onClick={onToggleInfo}
          title="Mostrar u ocultar teoría y ecuación"
        >
          <BookOpen size={15} />
          <span>Teoría</span>
        </button>
        <button
          type="button"
          className={`icon-btn glass-panel ${showControls ? 'active-accent' : ''}`}
          onClick={onToggleControls}
          title="Mostrar u ocultar panel de parámetros"
        >
          <SlidersHorizontal size={15} />
          <span>Controles</span>
        </button>
      </div>
    </header>
  )
}
