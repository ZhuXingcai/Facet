import { useLayoutEffect, useRef, useState } from 'react'
import { evaluateNumberExpression, stepNumberValue } from './numberExpr'
import '../ui/freeform-v65.css'

export interface InspectorNumberInputProps {
  ariaLabel: string
  value: number
  min?: number
  max?: number
  step?: number | 'any'
  resetKey?: unknown
  onCommit: (value: number) => boolean | void
}

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return ''
  const rounded = Number(value.toFixed(2))
  if (rounded !== 0 || value === 0) return String(rounded)
  return value.toExponential(2).replace('e+', 'e')
}

/**
 * Buffered numeric inspector field: partial input never creates document
 * history. Supports safe arithmetic expressions (e.g. `1080/2`, `+24`, `*1.5`)
 * and ArrowUp/ArrowDown stepping (1px default, 10px with Shift).
 */
export function InspectorNumberInput({
  ariaLabel,
  value,
  min,
  max,
  step = 'any',
  resetKey,
  onCommit,
}: InspectorNumberInputProps) {
  const [draft, setDraft] = useState(() => formatNumber(value))
  const draftRef = useRef(draft)
  const [editing, setEditing] = useState(false)
  const lastValueRef = useRef(value)
  const lastResetKeyRef = useRef(resetKey)
  const cancelBlurRef = useRef(false)
  const editStartDraftRef = useRef(formatNumber(value))
  const userChangedRef = useRef(false)

  useLayoutEffect(() => {
    const externalReset = resetKey !== lastResetKeyRef.current
    if (!editing || value !== lastValueRef.current || externalReset) {
      const formatted = formatNumber(value)
      draftRef.current = formatted
      setDraft(formatted)
      editStartDraftRef.current = formatted
      userChangedRef.current = false
    }
    lastValueRef.current = value
    lastResetKeyRef.current = resetKey
  }, [editing, resetKey, value])

  function reset() {
    const formatted = formatNumber(value)
    draftRef.current = formatted
    setDraft(formatted)
    setEditing(false)
    cancelBlurRef.current = false
    editStartDraftRef.current = formatted
    userChangedRef.current = false
  }

  function commitValue(next: number) {
    const valid = Number.isFinite(next)
      && (min === undefined || next >= min)
      && (max === undefined || next <= max)
    if (!valid || next === value) {
      reset()
      return
    }
    const accepted = onCommit(next)
    if (accepted === false) reset()
    else {
      const formatted = formatNumber(next)
      draftRef.current = formatted
      setDraft(formatted)
      editStartDraftRef.current = formatted
      userChangedRef.current = false
      setEditing(false)
    }
  }

  function commit() {
    if (cancelBlurRef.current) {
      cancelBlurRef.current = false
      return
    }
    const currentDraft = draftRef.current
    if (!userChangedRef.current || currentDraft === editStartDraftRef.current) {
      reset()
      return
    }
    const parsed = evaluateNumberExpression(currentDraft, value)
    if (parsed === null) {
      reset()
      return
    }
    commitValue(parsed)
  }

  function stepBy(direction: 1 | -1, shifted: boolean) {
    const baseStep = typeof step === 'number' && Number.isFinite(step) && step > 0 ? step : 1
    const delta = direction * (shifted ? baseStep * 10 : baseStep)
    const current = evaluateNumberExpression(draftRef.current, value) ?? value
    const next = stepNumberValue(current, delta, min, max)
    commitValue(next)
  }

  return (
    <input
      type="text"
      inputMode="decimal"
      role="spinbutton"
      aria-valuenow={Number.isFinite(value) ? value : undefined}
      aria-valuemin={min}
      aria-valuemax={max}
      className="inspector-number-input"
      data-inspector-number="true"
      aria-label={ariaLabel}
      value={draft}
      onFocus={() => {
        editStartDraftRef.current = draftRef.current
        userChangedRef.current = false
        setEditing(true)
      }}
      onChange={(event) => {
        const nextDraft = event.currentTarget.value
        setEditing(true)
        userChangedRef.current = nextDraft !== editStartDraftRef.current
        draftRef.current = nextDraft
        setDraft(nextDraft)
      }}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault()
          event.stopPropagation()
          stepBy(event.key === 'ArrowUp' ? 1 : -1, event.shiftKey)
        } else if (event.key === 'Enter') {
          event.preventDefault()
          event.currentTarget.blur()
        } else if (event.key === 'Escape') {
          event.preventDefault()
          cancelBlurRef.current = true
          const formatted = formatNumber(value)
          draftRef.current = formatted
          setDraft(formatted)
          setEditing(false)
          userChangedRef.current = false
          event.currentTarget.blur()
        }
      }}
    />
  )
}
