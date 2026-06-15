import React, { useRef } from 'react'
import type { SelectOption } from '@/ui/components/SelectField'

type SegmentFieldProps = {
  id?: string
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  disabled?: boolean
  'aria-label'?: string
  className?: string
}

export function SegmentField({
  id,
  value,
  onChange,
  options,
  disabled = false,
  'aria-label': ariaLabel,
  className = '',
}: SegmentFieldProps) {
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([])

  const focusOption = (index: number) => {
    const clamped = Math.max(0, Math.min(index, options.length - 1))
    optionRefs.current[clamped]?.focus()
  }

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (disabled) return

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault()
      const nextIndex = index + 1 >= options.length ? 0 : index + 1
      onChange(options[nextIndex].value)
      focusOption(nextIndex)
      return
    }

    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault()
      const nextIndex = index - 1 < 0 ? options.length - 1 : index - 1
      onChange(options[nextIndex].value)
      focusOption(nextIndex)
      return
    }

    if (event.key === 'Home') {
      event.preventDefault()
      onChange(options[0].value)
      focusOption(0)
      return
    }

    if (event.key === 'End') {
      event.preventDefault()
      onChange(options[options.length - 1].value)
      focusOption(options.length - 1)
      return
    }
  }

  return (
    <div
      id={id}
      role="radiogroup"
      aria-label={ariaLabel}
      className={`form-segment ${className}`.trim()}
    >
      {options.map((option, index) => {
        const isSelected = option.value === value
        return (
          <button
            key={option.value}
            ref={(el) => {
              optionRefs.current[index] = el
            }}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={disabled}
            className={[
              'form-segment-option',
              isSelected ? 'form-segment-option-active' : '',
              index === 0 ? 'rounded-l-xl' : '',
              index === options.length - 1 ? 'rounded-r-xl' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
