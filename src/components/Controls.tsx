import React from 'react'

interface SliderControlProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  displayValue?: string
  onChange: (value: number) => void
}

export const SliderControl: React.FC<SliderControlProps> = ({
  label,
  value,
  min,
  max,
  step,
  displayValue,
  onChange,
}) => {
  return (
    <div className="control-group">
      <div className="control-label-row">
        <span className="control-label">{label}</span>
        <span className="control-value">{displayValue ?? value.toFixed(2)}</span>
      </div>
      <input
        type="range"
        className="neon-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
    </div>
  )
}

interface SegmentedOption<T extends string> {
  value: T
  label: string
}

interface SegmentedControlProps<T extends string> {
  label?: string
  value: T
  options: SegmentedOption<T>[]
  columns?: 2 | 3
  onChange: (value: T) => void
}

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  columns = 2,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <div className="control-group">
      {label && <span className="control-label">{label}</span>}
      <div className={`segmented-grid cols-${columns}`}>
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className={`seg-btn ${value === opt.value ? 'active' : ''}`}
            onClick={() => onChange(opt.value)}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  )
}

interface ToggleControlProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

export const ToggleControl: React.FC<ToggleControlProps> = ({
  label,
  checked,
  onChange,
}) => {
  return (
    <div
      className="toggle-row"
      role="switch"
      aria-checked={checked}
      tabIndex={0}
      onClick={() => onChange(!checked)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onChange(!checked)
        }
      }}
    >
      <span className="control-label">{label}</span>
      <div className={`toggle-track ${checked ? 'on' : ''}`}>
        <div className="toggle-thumb" />
      </div>
    </div>
  )
}
