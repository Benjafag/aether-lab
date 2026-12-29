import React, { useState, useEffect } from 'react'
import { X, ChevronDown, ChevronUp } from 'lucide-react'
import { SimulationMeta } from '../types'
import { LatexMath } from './LatexMath'

interface PhysicsCardProps {
  meta: SimulationMeta
  visible: boolean
  onClose: () => void
}

export const PhysicsCard: React.FC<PhysicsCardProps> = ({
  meta,
  visible,
  onClose,
}) => {
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    setExpanded(false)
  }, [meta.id])

  return (
    <aside
      className={`physics-card glass-panel ${visible ? '' : 'collapsed'} ${
        expanded ? 'expanded' : ''
      }`}
    >
      <div className="physics-card-header">
        <div>
          <h2 className="physics-card-title">{meta.title}</h2>
          <p className="physics-card-subtitle">{meta.subtitle}</p>
        </div>
        <button
          type="button"
          className="card-close-btn"
          onClick={onClose}
          aria-label="Cerrar tarjeta de teoría"
        >
          <X size={15} />
        </button>
      </div>

      <div className="physics-card-scroll">
        <div className="physics-equation-box">
          <div className="equation-label">{meta.equationLabel}</div>
          <div className="equation-text">
            <LatexMath math={meta.equation} displayMode />
          </div>
        </div>

        <p className="physics-card-desc">{meta.description}</p>

        <div className="theory-toggle-wrap">
          <button
            type="button"
            className="theory-toggle-btn"
            onClick={() => setExpanded((prev) => !prev)}
          >
            <span>{expanded ? 'Ocultar detalle' : 'Ver teoría detallada'}</span>
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
        </div>

        {expanded && (
          <div className="theory-details">
            <section className="theory-section">
              <h3 className="theory-section-title">Variables y términos</h3>
              <ul className="theory-terms-list">
                {meta.theory.terms.map((term, idx) => (
                  <li key={idx} className="theory-term-item">
                    <span className="term-symbol">
                      <LatexMath math={term.symbol} />
                    </span>
                    <span className="term-meaning">{term.meaning}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="theory-section">
              <h3 className="theory-section-title">Ecuaciones relacionadas</h3>
              <div className="theory-extra-eqs">
                {meta.theory.extraEquations.map((eq, idx) => (
                  <div key={idx} className="physics-equation-box compact">
                    <div className="equation-label">{eq.label}</div>
                    <div className="equation-text">
                      <LatexMath math={eq.latex} displayMode />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="theory-section">
              <h3 className="theory-section-title">Qué observar</h3>
              <div className="theory-phenomena-list">
                {meta.theory.keyPhenomena.map((item, idx) => (
                  <div key={idx} className="phenomenon-item">
                    <div className="phenomenon-title">{item.title}</div>
                    <p className="phenomenon-detail">{item.detail}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="theory-history-box">
              <div className="theory-history-label">Contexto</div>
              <p className="theory-history-text">{meta.theory.historicalNote}</p>
            </section>
          </div>
        )}
      </div>

      <div className="physics-hint">{meta.hint}</div>
    </aside>
  )
}
