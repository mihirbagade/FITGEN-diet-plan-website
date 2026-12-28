import { useId } from 'react'

// "*" for required fields, a quiet "Optional" tag otherwise. Screen readers get the words.
function Mark({ required }) {
  return required
    ? <><span className="req" aria-hidden="true"> *</span><span className="sr-only"> (required)</span></>
    : <span className="opt">Optional</span>
}

// Shared wrapper: label, required/optional marker, control, hint and error message with correct ARIA wiring.
function Wrap({ id, label, unitText, required, hint, error, children }) {
  return (
    <div className={`field${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>
        <span>{label}{unitText && <span className="sr-only"> ({unitText})</span>}</span> <Mark required={required} />
      </label>
      {children}
      {hint && !error && <p className="hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="field-error" id={`${id}-err`} role="alert">⚠ {error}</p>}
    </div>
  )
}

const aria = (id, hint, error) => ({
  'aria-describedby': [hint && !error && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined,
  'aria-invalid': error ? true : undefined,
})

export function TextField({ label, value, onChange, required, hint, error, type = 'text', readOnly, maxLength, placeholder }) {
  const id = useId()
  return (
    <Wrap id={id} label={label} required={required} hint={hint} error={error}>
      <input id={id} type={type} value={value} readOnly={readOnly} maxLength={maxLength} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)} {...aria(id, hint, error)} />
    </Wrap>
  )
}

export function NumberField({ label, value, onChange, required, hint, error, unit, min, max, step = 'any', disabled }) {
  const id = useId()
  return (
    <Wrap id={id} label={label} unitText={unit} required={required} hint={hint} error={error}>
      <div className="input-unit">
        <input id={id} type="number" inputMode="decimal" value={value} min={min} max={max} step={step} disabled={disabled}
          onChange={(e) => onChange(e.target.value)} {...aria(id, hint, error)} />
        {unit && <span className="unit" aria-hidden="true">{unit}</span>}
      </div>
    </Wrap>
  )
}

// Number input with an "I don't know" checkbox. Unknown values are stored as empty + flagged, never guessed.
export function UnknownNumberField({ name, label, unit, value, onChange, unknown, setUnknown, hint, error, min, max }) {
  const isUnknown = unknown.includes(name)
  return (
    <div className="unknown-field">
      <NumberField label={label} unit={unit} value={isUnknown ? '' : value} onChange={onChange} hint={hint} error={error}
        min={min} max={max} disabled={isUnknown} />
      <label className="check inline">
        <input type="checkbox" checked={isUnknown} onChange={(e) => setUnknown(name, e.target.checked)} /> I don’t know
      </label>
    </div>
  )
}

export function SelectField({ label, value, onChange, options, required, hint, error }) {
  const id = useId()
  return (
    <Wrap id={id} label={label} required={required} hint={hint} error={error}>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} {...aria(id, hint, error)}>
        <option value="">Select…</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </Wrap>
  )
}

export function TextAreaField({ label, value, onChange, required, hint, error, maxLength = 1000, rows = 3 }) {
  const id = useId()
  const near = value.length > maxLength * 0.85
  return (
    <Wrap id={id} label={label} required={required} hint={hint} error={error}>
      <textarea id={id} rows={rows} value={value} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} {...aria(id, hint, error)} />
      {near && <span className="char-count" aria-hidden="true">{value.length}/{maxLength}</span>}
    </Wrap>
  )
}

// options: [value, label, description?]
export function RadioGroup({ label, value, onChange, options, required, hint, error }) {
  const id = useId()
  return (
    <fieldset className={`field choice${error ? ' has-error' : ''}`} aria-describedby={error ? `${id}-err` : undefined}>
      <legend>{label} <Mark required={required} /></legend>
      {hint && <p className="hint">{hint}</p>}
      <div className="choice-grid">
        {options.map(([v, l, d]) => (
          <label key={v} className={`choice-card radio${value === v ? ' selected' : ''}`}>
            <input type="radio" name={id} value={v} checked={value === v} onChange={() => onChange(v)} />
            <span><strong>{l}</strong>{d && <small>{d}</small>}</span>
          </label>
        ))}
      </div>
      {error && <p className="field-error" id={`${id}-err`} role="alert">⚠ {error}</p>}
    </fieldset>
  )
}

export function CheckboxGroup({ label, values, onChange, options, hint, required, error }) {
  const id = useId()
  const toggle = (v) => onChange(values.includes(v) ? values.filter((x) => x !== v) : [...values, v])
  return (
    <fieldset className={`field choice${error ? ' has-error' : ''}`}>
      <legend>{label} <Mark required={required} /></legend>
      {hint && <p className="hint">{hint}</p>}
      <div className="choice-grid">
        {options.map(([v, l]) => (
          <label key={v} className={`choice-card checkbox${values.includes(v) ? ' selected' : ''}`}>
            <input type="checkbox" checked={values.includes(v)} onChange={() => toggle(v)} />
            <span><strong>{l}</strong></span>
          </label>
        ))}
      </div>
      {error && <p className="field-error" id={`${id}-err`} role="alert">⚠ {error}</p>}
    </fieldset>
  )
}

// Small inline explainer for technical terms (BMR, BMI, TDEE).
export function Explainer({ title, children }) {
  return (
    <details className="explainer">
      <summary>{title}</summary>
      <p>{children}</p>
    </details>
  )
}
